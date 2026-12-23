"""Subscribe to planko/imu, planko/meta, planko/bio, planko/pressure (RFP-605), and planko/pad, run the local model, and stream results to the app."""

from __future__ import annotations

import argparse
import asyncio
import json
import logging
import threading
import time
import uuid
from pathlib import Path

import paho.mqtt.client as mqtt
from websockets.asyncio.server import ServerConnection, serve

from .pipeline import ImuPipeline
from .sample_protocol import (
    build_rfp_pad_map,
    parse_pad_payload,
    parse_pressure_payload,
)

ROOT = Path(__file__).resolve().parents[1]
LOG = logging.getLogger("planko_model_bridge")


class ModelBridge:
    def __init__(self, settings_path: Path) -> None:
        self.settings_path = settings_path.resolve()
        self.settings = json.loads(self.settings_path.read_text(encoding="utf-8"))
        self.pipeline = ImuPipeline(ROOT, self.settings)
        self.rfp_pad_map = build_rfp_pad_map(self.settings.get("rfpPadMap"))
        self.rfp_pressed_mask = 0

        mqtt_cfg = self.settings["mqtt"]
        self.imu_topic = str(mqtt_cfg["topic"])
        self.meta_topic = str(mqtt_cfg.get("metaTopic", "planko/meta"))
        self.bio_topic = str(mqtt_cfg.get("bioTopic", "planko/bio"))
        self.pad_topic = str(mqtt_cfg.get("padTopic", "planko/pad"))
        self.pressure_topic = str(mqtt_cfg.get("pressureTopic", "planko/pressure"))
        self.subscribed_topics = tuple(
            dict.fromkeys(
                [
                    self.imu_topic,
                    self.meta_topic,
                    self.bio_topic,
                    self.pressure_topic,
                    self.pad_topic,
                ]
            )
        )
        self.loop: asyncio.AbstractEventLoop | None = None
        self.payload_queue: asyncio.Queue[tuple[str, bytes]] = asyncio.Queue(maxsize=128)
        self.stopping = threading.Event()
        self.mqtt_client = self._create_mqtt_client()
        self.websocket_clients: set[ServerConnection] = set()

    def _create_mqtt_client(self) -> mqtt.Client:
        client = mqtt.Client(
            mqtt.CallbackAPIVersion.VERSION2,
            client_id=f"PlanKO_App_{uuid.uuid4().hex[:12]}",
            clean_session=True,
        )
        client.on_connect = self._on_mqtt_connect
        client.on_disconnect = self._on_mqtt_disconnect
        client.on_message = self._on_mqtt_message
        return client

    def _on_mqtt_connect(self, client, userdata, flags, reason_code, properties) -> None:
        if reason_code.is_failure:
            self.pipeline.set_mqtt_status("disconnected", str(reason_code))
            LOG.error("MQTT connection was rejected: %s", reason_code)
            return
        qos = int(self.settings["mqtt"].get("qos", 0))
        for topic in self.subscribed_topics:
            result, _ = client.subscribe(topic, qos=qos)
            if result != mqtt.MQTT_ERR_SUCCESS:
                self.pipeline.set_mqtt_status("disconnected", f"subscribe_failed:{topic}")
                LOG.error("MQTT subscribe failed for %s (code %s)", topic, result)
                return
        self.pipeline.set_mqtt_status("connected")
        LOG.info("MQTT connected; subscribed to %s", ", ".join(self.subscribed_topics))

    def _on_mqtt_disconnect(self, client, userdata, disconnect_flags, reason_code, properties) -> None:
        if self.stopping.is_set():
            self.pipeline.set_mqtt_status("disconnected")
            return
        self.pipeline.set_mqtt_status("disconnected", str(reason_code))
        LOG.warning("MQTT disconnected: %s", reason_code)

    def _on_mqtt_message(self, client, userdata, message) -> None:
        if message.topic not in self.subscribed_topics or message.retain:
            return
        if len(message.payload) > 256 * 1024:
            LOG.warning("Skipped an oversized MQTT payload (%s bytes)", len(message.payload))
            return
        loop = self.loop
        if loop is not None and loop.is_running():
            if message.topic == self.pressure_topic:
                loop.call_soon_threadsafe(self._handle_pressure_message, bytes(message.payload))
            elif message.topic == self.pad_topic:
                loop.call_soon_threadsafe(self._handle_pad_message, bytes(message.payload))
            else:
                loop.call_soon_threadsafe(
                    self._enqueue_payload, message.topic, bytes(message.payload)
                )

    def _emit_pad_event(
        self,
        sensor_id: str,
        value: int,
        event_name: str,
        *,
        channel: int | None = None,
        raw: int | None = None,
        ms: int | None = None,
        mask: int | None = None,
        gateway_id: str = "",
    ) -> None:
        payload: dict[str, object] = {
            "type": "pad_event",
            "sensorId": sensor_id,
            "value": value,
            "event": event_name,
            "gatewayId": gateway_id,
            "receivedAt": int(time.time() * 1000),
        }
        if channel is not None:
            payload["channel"] = channel
        if raw is not None:
            payload["raw"] = raw
        if ms is not None:
            payload["ms"] = ms
        if mask is not None:
            payload["mask"] = mask
        asyncio.create_task(self._broadcast_json(json.dumps(payload, separators=(",", ":"))))

    def _reconcile_rfp_mask(self, new_mask: int, gateway_id: str = "", skip_channels: set[int] | None = None) -> None:
        """QoS-0 recovery: reconcile live pressed bitmask so missed press/release packets self-heal."""
        old_mask = self.rfp_pressed_mask
        if new_mask == old_mask:
            return
        skipped = skip_channels or set()
        for ch, pad_id in self.rfp_pad_map.items():
            if ch in skipped:
                continue
            was_pressed = (old_mask & (1 << ch)) != 0
            now_pressed = (new_mask & (1 << ch)) != 0
            if not was_pressed and now_pressed:
                LOG.info(
                    "RFP mask recover PRESS %s (ch=%d, mask=%d) -> %d client(s)",
                    pad_id,
                    ch,
                    new_mask,
                    len(self.websocket_clients),
                )
                self._emit_pad_event(
                    pad_id,
                    1,
                    "press_start",
                    channel=ch,
                    mask=new_mask,
                    gateway_id=gateway_id,
                )
            elif was_pressed and not now_pressed:
                self._emit_pad_event(
                    pad_id,
                    0,
                    "released",
                    channel=ch,
                    mask=new_mask,
                    gateway_id=gateway_id,
                )
        self.rfp_pressed_mask = new_mask
        self.pipeline.set_rfp_mask(new_mask)

    def _handle_pressure_message(self, payload: bytes) -> None:
        """Handle real-time RFP-605 `planko/pressure`: {"m": mask, "r": [[ch, ms, raw, ev], ...]}."""
        try:
            parsed = parse_pressure_payload(payload, self.rfp_pad_map)
        except ValueError as error:
            LOG.warning("Skipped invalid %s payload: %s", self.pressure_topic, error)
            return

        new_mask = int(parsed["mask"])
        handled_channels: set[int] = set()
        gateway_id = (self.pipeline.meta or {}).get("gatewayId", "")

        for item in parsed["events"]:
            ch = item["channel"]
            pad_id = item["sensorId"]
            ev = item["ev"]
            raw_adc = item["raw"]
            ms = item["ms"]
            handled_channels.add(ch)
            was_pressed = (self.rfp_pressed_mask & (1 << ch)) != 0

            if ev == 1:
                self.rfp_pressed_mask |= 1 << ch
                LOG.info(
                    "RFP press_start %s (ch=%d, raw=%d, mask=%d) -> %d client(s)",
                    pad_id,
                    ch,
                    raw_adc,
                    new_mask,
                    len(self.websocket_clients),
                )
                self._emit_pad_event(
                    pad_id,
                    1,
                    "press_start",
                    channel=ch,
                    raw=raw_adc,
                    ms=ms,
                    mask=new_mask,
                    gateway_id=gateway_id,
                )
            elif ev == 2:
                self.rfp_pressed_mask |= 1 << ch
                if not was_pressed:
                    # QoS-0 dropped ev=1; recover press_start on first holding packet!
                    LOG.info(
                        "RFP hold->press_start recover %s (ch=%d, raw=%d) -> %d client(s)",
                        pad_id,
                        ch,
                        raw_adc,
                        len(self.websocket_clients),
                    )
                    self._emit_pad_event(
                        pad_id,
                        1,
                        "press_start",
                        channel=ch,
                        raw=raw_adc,
                        ms=ms,
                        mask=new_mask,
                        gateway_id=gateway_id,
                    )
                else:
                    self._emit_pad_event(
                        pad_id,
                        2,
                        "holding",
                        channel=ch,
                        raw=raw_adc,
                        ms=ms,
                        mask=new_mask,
                        gateway_id=gateway_id,
                    )
            elif ev == 0:
                self.rfp_pressed_mask &= ~(1 << ch)
                self._emit_pad_event(
                    pad_id,
                    0,
                    "released",
                    channel=ch,
                    raw=raw_adc,
                    ms=ms,
                    mask=new_mask,
                    gateway_id=gateway_id,
                )

        # Reconcile any remaining channels whose bit changed without an explicit row
        self._reconcile_rfp_mask(new_mask, gateway_id=gateway_id, skip_channels=handled_channels)
        self.rfp_pressed_mask = new_mask
        self.pipeline.set_rfp_mask(new_mask)

    def _handle_pad_message(self, payload: bytes) -> None:
        try:
            parsed = parse_pad_payload(payload)
        except ValueError as error:
            LOG.warning("Skipped invalid %s payload: %s", self.pad_topic, error)
            return
        if parsed["value"] < 0:
            return
        event_name = "press_start" if parsed["value"] > 0 else "released"
        if parsed["value"] > 0:
            LOG.info(
                "Pad press %s (value=%s, gateway=%s) -> %d client(s)",
                parsed["sensorId"],
                parsed["value"],
                parsed["gatewayId"] or "unknown",
                len(self.websocket_clients),
            )
        self._emit_pad_event(
            parsed["sensorId"],
            parsed["value"],
            event_name,
            gateway_id=parsed["gatewayId"],
        )

    async def _broadcast_json(self, payload: str) -> None:
        if not self.websocket_clients:
            return
        clients = tuple(self.websocket_clients)
        results = await asyncio.gather(
            *(client.send(payload) for client in clients),
            return_exceptions=True,
        )
        for client, result in zip(clients, results):
            if isinstance(result, Exception):
                self.websocket_clients.discard(client)

    def _enqueue_payload(self, topic: str, payload: bytes) -> None:
        if self.payload_queue.full():
            dropped = 0
            while not self.payload_queue.empty():
                try:
                    self.payload_queue.get_nowait()
                    self.payload_queue.task_done()
                    dropped += 1
                except asyncio.QueueEmpty:
                    break
            self.pipeline.note_dropped_payloads(dropped)
            self.pipeline.reset_streams()
            LOG.warning("Inference fell behind; dropped %s queued samples and reset windows", dropped)
        self.payload_queue.put_nowait((topic, payload))

    async def _consume_payloads(self) -> None:
        while True:
            topic, payload = await self.payload_queue.get()
            try:
                if topic == self.bio_topic:
                    await asyncio.to_thread(self.pipeline.process_bio_payload, payload)
                elif topic == self.meta_topic:
                    info = await asyncio.to_thread(self.pipeline.process_meta_payload, payload)
                    if info.get("bootChanged"):
                        self._reconcile_rfp_mask(0, gateway_id=info.get("gatewayId", ""))
                    if isinstance(info.get("rfpMask"), int):
                        self._reconcile_rfp_mask(
                            info["rfpMask"], gateway_id=info.get("gatewayId", "")
                        )
                else:
                    info = await asyncio.to_thread(self.pipeline.process_payload, payload)
                    if isinstance(info.get("rfpMask"), int):
                        self._reconcile_rfp_mask(
                            info["rfpMask"], gateway_id=info.get("gatewayId", "")
                        )
            except ValueError as error:
                LOG.warning("Skipped invalid %s payload: %s", topic, error)
            except Exception:
                LOG.exception("Model inference failed for a %s payload", topic)
            finally:
                self.payload_queue.task_done()

    async def _stream_updates(self) -> None:
        while True:
            if self.websocket_clients:
                payload = json.dumps(self.pipeline.snapshot(), separators=(",", ":"))
                await self._broadcast_json(payload)
            await asyncio.sleep(0.2)

    async def _handle_websocket(self, connection: ServerConnection) -> None:
        if connection.request.path != self.settings["bridge"].get("path", "/ws"):
            await connection.close(code=1008, reason="Use the configured /ws path")
            return
        self.websocket_clients.add(connection)
        LOG.info("Game UI connected to the model bridge")
        try:
            await connection.send(
                json.dumps(self.pipeline.snapshot(), separators=(",", ":"))
            )
            await connection.wait_closed()
        finally:
            self.websocket_clients.discard(connection)
            LOG.info("Game UI disconnected from the model bridge")

    async def run(self) -> None:
        self.loop = asyncio.get_running_loop()
        bridge = self.settings["bridge"]
        mqtt_settings = self.settings["mqtt"]
        consume_task = asyncio.create_task(self._consume_payloads())
        stream_task = asyncio.create_task(self._stream_updates())
        self.mqtt_client.connect_async(
            mqtt_settings["host"], int(mqtt_settings["port"]), keepalive=30
        )
        self.mqtt_client.loop_start()
        try:
            async with serve(
                self._handle_websocket,
                bridge["host"],
                int(bridge["port"]),
                ping_interval=20,
                ping_timeout=20,
                max_size=64 * 1024,
            ):
                LOG.info(
                    "Game model bridge listening on ws://%s:%s%s (MQTT %s:%s | RFP map: %s)",
                    bridge["host"],
                    bridge["port"],
                    bridge.get("path", "/ws"),
                    mqtt_settings["host"],
                    mqtt_settings["port"],
                    self.rfp_pad_map,
                )
                await asyncio.Future()
        finally:
            self.stopping.set()
            consume_task.cancel()
            stream_task.cancel()
            self.mqtt_client.disconnect()
            self.mqtt_client.loop_stop()
            await asyncio.gather(consume_task, stream_task, return_exceptions=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--settings",
        type=Path,
        default=ROOT / "Model" / "settings.json",
        help="Path to the MQTT, node, and model settings JSON file.",
    )
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args()
    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    bridge = ModelBridge(args.settings)
    try:
        asyncio.run(bridge.run())
    except KeyboardInterrupt:
        LOG.info("Stopping the game model bridge")


if __name__ == "__main__":
    main()
