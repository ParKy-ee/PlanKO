"""Maintain independent live telemetry and inference state for IMU nodes, bio, meta, and RFP-605 pads."""

from __future__ import annotations

import threading
import time
from pathlib import Path
from typing import Any

from .model_runtime import NodeModel
from .sample_protocol import (
    build_rfp_pad_map,
    make_model_row,
    parse_bio_payload,
    parse_imu_payload,
    parse_meta_payload,
)


class ImuPipeline:
    def __init__(self, root: Path, settings: dict[str, Any]) -> None:
        self.root = root
        self.settings = settings
        self.node_ids = [int(node_id) for node_id in settings["nodes"]]
        self.stale_after = float(settings["staleAfterSeconds"])
        self.bio_stale_after = float(settings.get("bioStaleAfterSeconds", 5.0))
        self.accel_unit = str(settings["accelUnit"])
        self.gyro_unit = str(settings["gyroUnit"])
        self.rfp_pad_map = build_rfp_pad_map(settings.get("rfpPadMap"))
        model_settings = settings["model"]
        bundle_path = (root / "Model" / model_settings["bundle"]).resolve()
        model_root = (root / "Model").resolve()
        if not bundle_path.is_relative_to(model_root):
            raise ValueError("Model bundle must stay inside the Model directory")
        if not bundle_path.is_file():
            raise FileNotFoundError(f"Model bundle not found: {bundle_path}")

        self.model_nodes: dict[int, NodeModel] = {
            node_id: NodeModel(
                bundle_path,
                str(model_settings["bodyPart"]),
                str(model_settings["mountSite"]),
                str(model_settings["side"]),
            )
            for node_id in self.node_ids
        }
        self.lock = threading.RLock()
        self.mqtt_status = "connecting"
        self.mqtt_error: str | None = None
        self.last_received_at_ms: int | None = None
        self.gateway: dict[str, Any] | None = None
        self.gateway_epoch = 0
        self.meta: dict[str, Any] | None = None
        self.pressure: dict[str, Any] | None = None
        self.rfp_mask: int = 0
        self.bio_state: dict[str, Any] = {
            "nodeId": None,
            "bpm": None,
            "spo2": None,
            "temperature": None,
            "finger": False,
            "receivedAt": None,
            "lastSeenMonotonic": None,
        }
        self.dropped_payloads = 0
        self.nodes = {
            node_id: {
                "nodeId": node_id,
                "status": "missing",
                "lastSeenMonotonic": None,
                "lastSignature": None,
                "telemetry": None,
                "prediction": self._unknown_for(node_id, "waiting_for_imu"),
                "missingFields": [],
            }
            for node_id in self.node_ids
        }

    def _unknown_for(self, node_id: int, reason: str) -> dict[str, Any]:
        model = self.model_nodes[node_id]
        return {
            "action": "unknown",
            "stage": "unknown",
            "score": None,
            "phaseScore": None,
            "scoreKind": model.bundle.get("score_kind", "unavailable"),
            "modelVersion": model.bundle.get("model_version", "unavailable"),
            "reason": reason,
            "calibrated": False,
            "mountSite": model.mount_site,
            "bodyPart": model.body_part,
        }

    def set_mqtt_status(self, status: str, error: str | None = None) -> None:
        with self.lock:
            self.mqtt_status = status
            self.mqtt_error = error

    def set_rfp_mask(self, mask: int) -> None:
        with self.lock:
            self.rfp_mask = mask

    def reset_streams(self) -> None:
        with self.lock:
            for node_model in self.model_nodes.values():
                node_model.reset()

    def note_dropped_payloads(self, amount: int) -> None:
        with self.lock:
            self.dropped_payloads += amount

    def process_meta_payload(self, raw: str | bytes) -> dict[str, Any]:
        parsed = parse_meta_payload(raw)
        now_wall_ms = int(time.time() * 1000)
        with self.lock:
            prev_boot = self.meta.get("bootId") if self.meta else None
            new_boot = parsed.get("bootId")
            boot_changed = (
                prev_boot is not None
                and new_boot is not None
                and new_boot != prev_boot
            )
            if boot_changed:
                self.gateway_epoch += 1
                for node_id, node_model in self.model_nodes.items():
                    node_model.reset()
                    self.nodes[node_id]["lastSignature"] = None
                    self.nodes[node_id]["lastSeenMonotonic"] = None
            self.meta = parsed
            self.last_received_at_ms = now_wall_ms
            return {
                "bootChanged": boot_changed,
                "rfpMask": parsed.get("rfpMask"),
                "gatewayId": parsed.get("gatewayId", ""),
            }

    def process_bio_payload(self, raw: str | bytes) -> None:
        parsed = parse_bio_payload(raw)
        now_monotonic = time.monotonic()
        now_wall_ms = int(time.time() * 1000)
        with self.lock:
            self.bio_state = {
                "nodeId": parsed["nodeId"],
                "bpm": parsed["bpm"],
                "spo2": parsed["spo2"],
                "temperature": parsed["temperature"],
                "finger": parsed["finger"],
                "receivedAt": now_wall_ms,
                "lastSeenMonotonic": now_monotonic,
            }
            self.last_received_at_ms = now_wall_ms

    def _ingest_node_sample(
        self, state: dict[str, Any], node_id: int, sample: dict[str, Any], now_monotonic: float
    ) -> None:
        signature = (
            self.gateway_epoch,
            sample["streamEpoch"],
            sample["seq"],
            sample["ts"],
        )
        sample_is_new = signature != state["lastSignature"]
        if sample_is_new:
            state["lastSeenMonotonic"] = now_monotonic
            state["lastSignature"] = signature

        state["telemetry"] = {
            "seq": sample["seq"],
            "ts": sample["ts"],
            "pitch": sample["pitch"],
            "roll": sample["roll"],
            "yaw": sample["yaw"],
            "dropped": sample["dropped"],
            "isMock": sample["isMock"],
            "accel": sample["accel"],
            "gyro": sample["gyro"],
            "bio": sample["bio"],
        }

        if not sample_is_new:
            return

        node_model = self.model_nodes[node_id]
        if sample["isMock"]:
            state["prediction"] = self._unknown_for(node_id, "mock_sample")
            state["missingFields"] = []
            node_model.reset()
            return

        row, missing_fields = make_model_row(
            sample,
            self.accel_unit,
            self.gyro_unit,
            node_model.mount_site,
            node_model.body_part,
            node_model.side,
        )
        state["missingFields"] = missing_fields
        if row is None:
            reason = "missing_" + "_and_".join(missing_fields)
            state["prediction"] = self._unknown_for(node_id, reason)
            node_model.reset()
            return

        try:
            state["prediction"] = node_model.predict(row)
        except (KeyError, TypeError, ValueError, FloatingPointError) as error:
            state["prediction"] = self._unknown_for(
                node_id, f"invalid_model_input: {error}"
            )
            node_model.reset()

    def process_payload(self, raw: str | bytes) -> dict[str, Any]:
        with self.lock:
            current_meta = self.meta
        parsed = parse_imu_payload(raw, meta=current_meta)
        now_monotonic = time.monotonic()
        now_wall_ms = int(time.time() * 1000)
        with self.lock:
            previous_uptime = self.gateway.get("uptimeMs") if self.gateway else None
            if previous_uptime is not None and parsed["gateway"]["uptimeMs"] < previous_uptime:
                self.gateway_epoch += 1
                for node_id, node_model in self.model_nodes.items():
                    node_model.reset()
                    self.nodes[node_id]["lastSignature"] = None
                    self.nodes[node_id]["lastSeenMonotonic"] = None
            self.gateway = parsed["gateway"]
            if parsed["pressure"] is not None:
                self.pressure = parsed["pressure"]
            self.last_received_at_ms = now_wall_ms

            for node in parsed["nodes"]:
                node_id = node["nodeId"]
                state = self.nodes.get(node_id)
                if state is None:
                    continue
                samples = node.get("samples")
                if isinstance(samples, list) and samples:
                    for sample in samples:
                        self._ingest_node_sample(state, node_id, sample, now_monotonic)
                else:
                    self._ingest_node_sample(state, node_id, node, now_monotonic)

            return {
                "rfpMask": parsed.get("rfpMask"),
                "gatewayId": parsed["gateway"].get("clientId", ""),
            }

    def snapshot(self) -> dict[str, Any]:
        now_monotonic = time.monotonic()
        with self.lock:
            nodes = []
            for node_id in self.node_ids:
                state = self.nodes[node_id]
                last_seen = state["lastSeenMonotonic"]
                if last_seen is None:
                    status = "missing"
                elif now_monotonic - last_seen > self.stale_after:
                    status = "stale"
                else:
                    status = "live"
                nodes.append(
                    {
                        "nodeId": node_id,
                        "status": status,
                        "telemetry": state["telemetry"],
                        "prediction": (
                            state["prediction"]
                            if status == "live"
                            else self._unknown_for(node_id, "node_not_live")
                        ),
                        "missingFields": state["missingFields"],
                    }
                )

            model_settings = self.settings["model"]
            model_versions = sorted(
                {model.bundle["model_version"] for model in self.model_nodes.values()}
            )
            bio_last_seen = self.bio_state["lastSeenMonotonic"]
            if bio_last_seen is None:
                bio_status = "missing"
            elif now_monotonic - bio_last_seen > self.bio_stale_after:
                bio_status = "stale"
            else:
                bio_status = "live"

            bio_snapshot = {
                "status": bio_status,
                "nodeId": self.bio_state["nodeId"],
                "bpm": self.bio_state["bpm"] if bio_status == "live" else None,
                "spo2": self.bio_state["spo2"] if bio_status == "live" else None,
                "temperature": self.bio_state["temperature"] if bio_status == "live" else None,
                "finger": self.bio_state["finger"] if bio_status == "live" else False,
                "receivedAt": self.bio_state["receivedAt"],
            }

            pressed_pads = [
                pad_id
                for ch, pad_id in sorted(self.rfp_pad_map.items())
                if (self.rfp_mask & (1 << ch)) != 0
            ]

            return {
                "type": "game_snapshot",
                "mqttStatus": self.mqtt_status,
                "mqttError": self.mqtt_error,
                "topic": self.settings["mqtt"]["topic"],
                "receivedAt": self.last_received_at_ms,
                "gateway": self.gateway,
                "pressure": self.pressure,
                "rfpMask": self.rfp_mask,
                "pressedPads": pressed_pads,
                "bio": bio_snapshot,
                "droppedPayloads": self.dropped_payloads,
                "model": {
                    "bundle": model_settings["bundle"],
                    "versions": model_versions,
                    "requiresCalibration": any(
                        model.bundle.get("requires_calibration", False)
                        for model in self.model_nodes.values()
                    ),
                    "windowSeconds": max(
                        float(model.bundle["window_seconds"])
                        for model in self.model_nodes.values()
                    ),
                    "samplingHz": max(
                        float(model.bundle["sampling_hz"])
                        for model in self.model_nodes.values()
                    ),
                },
                "nodes": nodes,
            }
