"""Validation and unit conversion for ESP32 `planko/imu` (v2/v4 Plan B), `planko/meta`, `planko/bio`, `planko/pressure` (RFP-605), and `planko/pad` payloads."""

from __future__ import annotations

import json
import math
from typing import Any

G = 9.80665
GYRO_RAW_TO_RADS = 0.01745329252 / 65.5

VALID_PAD_IDS = frozenset(
    {f"{side}{num}" for side in ("L", "R") for num in range(1, 9)}
)

DEFAULT_RFP_PAD_MAP: dict[int, str] = {
    0: "L1",
    1: "L2",
    2: "L3",
    3: "R1",
    4: "R2",
    5: "R3",
}

SITE_ENUM = (
    "other",
    "upper_back",
    "lumbar",
    "wrist",
    "chest",
    "pelvis",
    "neck",
    "head",
    "left_forearm",
    "right_forearm",
    "left_upper_arm",
    "right_upper_arm",
    "shoulder",
    "elbow",
    "left_thigh",
    "right_thigh",
    "left_shin",
    "right_shin",
)
BODY_ENUM = (
    "other",
    "back",
    "wrist",
    "lumbar",
    "pelvis",
    "neck",
    "elbow",
    "shoulder",
)
SIDE_ENUM = ("unknown", "left", "right")


def _enum_lookup(table: tuple[str, ...], value: Any, default: str) -> str:
    if isinstance(value, int) and not isinstance(value, bool) and 0 <= value < len(table):
        return table[value]
    return default


def _finite_number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _integer(value: Any) -> int | None:
    number = _finite_number(value)
    if number is None or number < 0 or not number.is_integer():
        return None
    return int(number)


def _signed_int(value: Any) -> int | None:
    number = _finite_number(value)
    if number is None or not number.is_integer():
        return None
    return int(number)


def _vector(value: Any) -> list[float] | None:
    if not isinstance(value, (list, tuple)) or len(value) != 3:
        return None
    values = [_finite_number(item) for item in value]
    return values if all(item is not None for item in values) else None


def _first_vector(payload: dict[str, Any], array_key: str, axis_keys: tuple[str, ...]):
    vector = _vector(payload.get(array_key))
    if vector is not None:
        return vector
    if all(axis in payload for axis in axis_keys):
        return _vector([payload[axis] for axis in axis_keys])
    return None


def _parse_temperature(obj: dict[str, Any]) -> float | None:
    raw = obj.get("temperature", obj.get("temp"))
    temp = _finite_number(raw)
    if temp is not None and 20.0 <= temp <= 45.0:
        return round(temp, 1)
    return None


def build_rfp_pad_map(raw_map: dict[str, Any] | None) -> dict[int, str]:
    """Build channel(int) -> padId(L1..L8/R1..R8) lookup from settings.json."""
    if not isinstance(raw_map, dict):
        return dict(DEFAULT_RFP_PAD_MAP)
    result: dict[int, str] = {}
    for key, val in raw_map.items():
        ch = _integer(key)
        pad_id = str(val).strip().upper()
        if ch is not None and 0 <= ch <= 15 and pad_id in VALID_PAD_IDS:
            result[ch] = pad_id
    return result or dict(DEFAULT_RFP_PAD_MAP)


def parse_meta_payload(raw: str | bytes) -> dict[str, Any]:
    """Parse `planko/meta` 1 Hz slow metadata & diagnostics payload."""
    try:
        payload = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError) as error:
        raise ValueError("invalid_meta_json") from error
    if not isinstance(payload, dict):
        raise ValueError("unexpected_meta_payload")

    nodes_map: dict[int, dict[str, Any]] = {}
    raw_nodes = payload.get("n")
    if isinstance(raw_nodes, list):
        for item in raw_nodes:
            if not isinstance(item, dict):
                continue
            node_id = _integer(item.get("i"))
            if node_id is None:
                continue
            nodes_map[node_id] = item

    return {
        "gatewayId": str(payload.get("gw", "")),
        "bootId": _integer(payload.get("b")),
        "rfpMask": _integer(payload.get("rfpMask")),
        "rfpActive": _integer(payload.get("rfpActive")),
        "nodes": nodes_map,
        "raw": payload,
    }


def _parse_imu_v4_compact(
    payload: dict[str, Any], meta: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Decode `planko-imu-v4` Compact Plan B: {"t","q","m","n":[[id,siteE,bodyE,sideE,boot16,rows],...]}."""
    uptime_ms = _integer(payload.get("t"))
    raw_nodes = payload.get("n")
    if uptime_ms is None or not isinstance(raw_nodes, list):
        raise ValueError("invalid_v4_imu_fields")

    rfp_mask = _integer(payload.get("m"))
    meta_nodes = meta.get("nodes", {}) if isinstance(meta, dict) else {}
    gateway_id = (meta.get("gatewayId") if isinstance(meta, dict) else "") or "PlanKO_GW"

    normalized_nodes: list[dict[str, Any]] = []
    seen_node_ids: set[int] = set()

    for item in raw_nodes:
        if not isinstance(item, list) or len(item) < 6:
            continue
        node_id = _integer(item[0])
        if node_id is None or node_id in seen_node_ids:
            continue
        seen_node_ids.add(node_id)

        site_name = _enum_lookup(SITE_ENUM, item[1], "other")
        body_name = _enum_lookup(BODY_ENUM, item[2], "other")
        side_name = _enum_lookup(SIDE_ENUM, item[3], "unknown")
        boot16 = _integer(item[4]) or 0
        raw_rows = item[5] if isinstance(item[5], list) else []

        meta_node = meta_nodes.get(node_id, {}) if isinstance(meta_nodes, dict) else {}
        boot_id = _integer(meta_node.get("b32")) or boot16
        sensor_uid = str(meta_node.get("uid") or f"{gateway_id}:node_{node_id}")
        dropped = _integer(meta_node.get("drop")) or 0

        parsed_samples: list[dict[str, Any]] = []
        for row in raw_rows:
            if not isinstance(row, list) or len(row) < 12:
                continue
            seq = _integer(row[0])
            ts_ms = _integer(row[1])
            vals = [_signed_int(row[idx]) for idx in range(2, 11)]
            cal = _integer(row[11])
            if seq is None or ts_ms is None or cal is None or any(v is None for v in vals):
                continue
            p100, r100, y100, ax100, ay100, az100, rgx, rgy, rgz = vals  # type: ignore[misc]
            parsed_samples.append(
                {
                    "nodeId": node_id,
                    "seq": seq,
                    "ts": ts_ms,
                    "pitch": p100 / 100.0,
                    "roll": r100 / 100.0,
                    "yaw": y100 / 100.0,
                    "dropped": dropped,
                    "isMock": False,
                    "accel": [ax100 / 100.0, ay100 / 100.0, az100 / 100.0],
                    "gyro": [
                        round(rgx * GYRO_RAW_TO_RADS, 5),
                        round(rgy * GYRO_RAW_TO_RADS, 5),
                        round(rgz * GYRO_RAW_TO_RADS, 5),
                    ],
                    "bio": {
                        "bpm": None,
                        "spo2": None,
                        "temperature": None,
                        "finger": False,
                    },
                    "calibrated": cal == 1,
                    "relativeOrientationValid": False,
                    "relativeRoll": None,
                    "relativePitch": None,
                    "calibrationId": "",
                    "calibrationMethodVersion": 0,
                    "valid": True,
                    "streamEpoch": boot_id,
                    "sensorUid": sensor_uid,
                    "mountSite": site_name,
                    "bodyPart": body_name,
                    "side": side_name,
                }
            )

        if not parsed_samples:
            continue
        latest = dict(parsed_samples[-1])
        latest["samples"] = parsed_samples
        normalized_nodes.append(latest)

    return {
        "gateway": {
            "uptimeMs": uptime_ms,
            "connectedNodes": len(raw_nodes),
            "clientId": gateway_id,
            "mqttSeq": _integer(payload.get("q")),
        },
        "pressure": None,
        "rfpMask": rfp_mask,
        "nodes": normalized_nodes,
    }


def parse_imu_payload(
    raw: str | bytes, meta: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Parse `planko/imu` in either Compact Plan B (`planko-imu-v4`) or legacy `imu_stream` (v2/v3) format."""
    try:
        payload = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError) as error:
        raise ValueError("invalid_json") from error
    if not isinstance(payload, dict):
        raise ValueError("unexpected_payload_type")

    # Detect Compact Plan B (planko-imu-v4): {"t": ..., "q": ..., "n": [...]}
    if "t" in payload and "n" in payload and payload.get("type") is None:
        return _parse_imu_v4_compact(payload, meta=meta)

    if payload.get("type") != "imu_stream":
        raise ValueError("unexpected_payload_type")

    gateway = payload.get("gateway")
    pressure = payload.get("pressure")
    nodes = payload.get("nodes")
    if not isinstance(gateway, dict) or not isinstance(nodes, list):
        raise ValueError("missing_gateway_or_nodes")

    connected_nodes = _integer(gateway.get("connectedNodes"))
    uptime_ms = _integer(gateway.get("uptimeMs"))
    if connected_nodes is None or uptime_ms is None:
        raise ValueError("invalid_gateway_fields")

    parsed_pressure: dict[str, Any] | None = None
    if isinstance(pressure, dict):
        raw_pressure = _finite_number(pressure.get("raw"))
        voltage = _finite_number(pressure.get("voltage"))
        pressed = pressure.get("pressed")
        if raw_pressure is not None and voltage is not None and isinstance(pressed, bool):
            parsed_pressure = {
                "raw": raw_pressure,
                "voltage": voltage,
                "pressed": pressed,
            }

    normalized_nodes = []
    seen_node_ids: set[int] = set()
    for node in nodes:
        if not isinstance(node, dict):
            continue
        if node.get("connected") is False:
            continue
        node_id = _integer(node.get("nodeId"))
        seq = _integer(node.get("seq"))
        ts_ms = _integer(node.get("ts"))
        if node_id is None or seq is None or ts_ms is None or node_id in seen_node_ids:
            continue
        seen_node_ids.add(node_id)

        accel = _first_vector(node, "accel", ("ax", "ay", "az"))
        gyro = _first_vector(node, "gyro", ("gx", "gy", "gz"))
        angles = {
            key: _finite_number(node.get(key))
            for key in ("pitch", "roll", "yaw")
        }
        if any(value is None for value in angles.values()):
            continue

        bio = node.get("bio") if isinstance(node.get("bio"), dict) else {}
        bpm = _finite_number(bio.get("bpm"))
        spo2 = _finite_number(bio.get("spo2"))
        finger = bio.get("finger") is True
        temperature = _parse_temperature(bio)
        calibration_id = node.get("calibrationId", node.get("calibration_id", ""))
        if not isinstance(calibration_id, str):
            calibration_id = ""

        normalized_nodes.append(
            {
                "nodeId": node_id,
                "seq": seq,
                "ts": ts_ms,
                "pitch": angles["pitch"],
                "roll": angles["roll"],
                "yaw": angles["yaw"],
                "dropped": _integer(node.get("dropped")) or 0,
                "isMock": node.get("isMock") is True,
                "accel": accel,
                "gyro": gyro,
                "bio": {
                    "bpm": round(bpm, 1) if finger and bpm and bpm > 0 else None,
                    "spo2": round(spo2) if finger and spo2 and 0 < spo2 <= 100 else None,
                    "temperature": temperature,
                    "finger": finger,
                },
                "calibrated": node.get("calibrated") is True,
                "relativeOrientationValid": node.get(
                    "relative_orientation_valid",
                    node.get("relativeOrientationValid", False),
                ) is True,
                "relativeRoll": _finite_number(
                    node.get("relative_roll_deg", node.get("relativeRollDeg"))
                ),
                "relativePitch": _finite_number(
                    node.get("relative_pitch_deg", node.get("relativePitchDeg"))
                ),
                "calibrationId": calibration_id,
                "calibrationMethodVersion": _integer(
                    node.get("calibration_method_version", node.get("calibrationMethodVersion"))
                ) or 0,
                "valid": node.get("valid", True) is True,
                "streamEpoch": _integer(node.get("boot_id", node.get("streamEpoch"))) or 0,
                "sensorUid": str(node.get("sensor_uid", node.get("sensorUid", f"imu-node-{node_id}"))),
            }
        )

    return {
        "gateway": {"uptimeMs": uptime_ms, "connectedNodes": connected_nodes},
        "pressure": parsed_pressure,
        "rfpMask": _integer(payload.get("m")),
        "nodes": normalized_nodes,
    }


def parse_pressure_payload(
    raw: str | bytes, pad_map: dict[int, str] | None = None
) -> dict[str, Any]:
    """Parse `planko/pressure` RFP-605 compact array rows: {"m": mask, "r": [[ch, ms, raw, ev], ...]}."""
    try:
        payload = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError) as error:
        raise ValueError("invalid_pressure_json") from error
    if not isinstance(payload, dict):
        raise ValueError("unexpected_pressure_payload")

    mask = _integer(payload.get("m"))
    rows = payload.get("r")
    if mask is None or not isinstance(rows, list):
        raise ValueError("missing_pressure_mask_or_rows")

    mapping = pad_map if pad_map is not None else DEFAULT_RFP_PAD_MAP
    events: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, list) or len(row) < 4:
            continue
        ch = _integer(row[0])
        ms = _integer(row[1])
        raw_adc = _integer(row[2])
        ev = _integer(row[3])
        if ch is None or ms is None or raw_adc is None or ev not in (0, 1, 2):
            continue
        sensor_id = mapping.get(ch)
        if sensor_id is None:
            continue
        events.append(
            {
                "channel": ch,
                "sensorId": sensor_id,
                "ms": ms,
                "raw": raw_adc,
                "ev": ev,
            }
        )

    return {
        "mask": mask,
        "events": events,
    }


def parse_bio_payload(raw: str | bytes) -> dict[str, Any]:
    """Parse `planko/bio` JSON published by the ESP32 Gateway (MAX30102 + optional temp)."""
    try:
        payload = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError) as error:
        raise ValueError("invalid_bio_json") from error
    if not isinstance(payload, dict):
        raise ValueError("unexpected_bio_payload")

    node_id = _integer(payload.get("nodeId"))
    if node_id is None:
        node_id = 1
    finger = payload.get("finger") is True
    bpm = _finite_number(payload.get("bpm"))
    spo2 = _finite_number(payload.get("spo2"))
    temperature = _parse_temperature(payload)

    return {
        "nodeId": node_id,
        "finger": finger,
        "bpm": round(bpm, 1) if finger and bpm and 20 <= bpm <= 240 else None,
        "spo2": round(spo2) if finger and spo2 and 50 <= spo2 <= 100 else None,
        "temperature": temperature,
    }


def parse_pad_payload(raw: str | bytes) -> dict[str, Any]:
    """Parse `planko/pad` JSON published by the ESP32 Gateway or remote simulator."""
    try:
        payload = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError, TypeError) as error:
        raise ValueError("invalid_pad_json") from error
    if not isinstance(payload, dict):
        raise ValueError("unexpected_pad_payload")

    sensor_id = str(payload.get("sensorId", "")).strip().upper()
    if sensor_id not in VALID_PAD_IDS:
        raise ValueError(f"unknown_pad_id:{sensor_id}")

    value = _finite_number(payload.get("value"))
    if value is None:
        raise ValueError("invalid_pad_value")

    gateway_id = str(payload.get("gatewayId", ""))
    return {
        "sensorId": sensor_id,
        "value": int(value),
        "gatewayId": gateway_id,
    }


def make_model_row(
    node: dict[str, Any],
    accel_unit: str,
    gyro_unit: str,
    mount_site: str,
    body_part: str,
    side: str,
) -> tuple[dict[str, Any] | None, list[str]]:
    """Convert one MQTT IMU sample to the units/schema used by the trained bundle."""
    missing = []
    accel = node.get("accel")
    gyro = node.get("gyro")
    if accel is None:
        missing.append("accel")
    if gyro is None:
        missing.append("gyro")
    if node.get("relativeRoll") is None or node.get("relativePitch") is None:
        missing.append("relative_orientation")
    if not node["calibrated"]:
        missing.append("calibration")
    if not node["calibrationId"]:
        missing.append("calibration_id")

    row: dict[str, Any] = {
        "seq": node["seq"],
        "device_time_s": node["ts"] / 1000.0,
        "stream_epoch": node["streamEpoch"],
        "sensor_uid": node["sensorUid"],
        "mount_site": mount_site,
        "body_part": body_part,
        "side": side,
        "valid": node["valid"],
        "calibrated": node["calibrated"],
        "relative_orientation_valid": node["relativeOrientationValid"],
        "relative_roll_deg": node["relativeRoll"],
        "relative_pitch_deg": node["relativePitch"],
        "calibration_id": node["calibrationId"],
        "calibration_method_version": node["calibrationMethodVersion"],
    }
    if accel is not None:
        if accel_unit == "g":
            accel = [value * G for value in accel]
        elif accel_unit != "m/s^2":
            raise ValueError(f"Unsupported accelUnit: {accel_unit}")
        row.update({f"accel_{axis}": value for axis, value in zip("xyz", accel)})
    if gyro is not None:
        if gyro_unit == "deg/s":
            gyro = [math.radians(value) for value in gyro]
        elif gyro_unit != "rad/s":
            raise ValueError(f"Unsupported gyroUnit: {gyro_unit}")
        row.update({f"gyro_{axis}": value for axis, value in zip("xyz", gyro)})
    return (row if not missing else None), missing
