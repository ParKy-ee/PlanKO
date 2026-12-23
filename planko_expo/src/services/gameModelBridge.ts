import { NativeModules, Platform } from 'react-native';
import Constants from 'expo-constants';
import type {
  BridgeStatusHandler,
  GameModelFrameHandler,
  GamePadEvent,
  GamePadEventHandler,
  GameSensorFrame,
} from '../types/gameModel';

const BRIDGE_PORT = 8765;
const BRIDGE_PATH = '/ws';
const RETRY_DELAY_MS = 3000;

const getBridgeUrls = (): string[] => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return [`${scheme}//${window.location.hostname}:${BRIDGE_PORT}${BRIDGE_PATH}`];
  }

  const urls: string[] = [];
  const pushHost = (host: string | undefined | null, isHttps = false) => {
    if (!host) return;
    const cleanHost = host.replace(/^https?:\/\//i, '').split(/[/:?#]/)[0];
    if (!cleanHost) return;
    const scheme = isHttps ? 'wss:' : 'ws:';
    const candidate = `${scheme}//${cleanHost}:${BRIDGE_PORT}${BRIDGE_PATH}`;
    if (!urls.includes(candidate)) urls.push(candidate);
  };

  // Expo SDK 58 (Bridgeless / New Architecture) reliable dev host discovery
  const expoHostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoClient?: { hostUri?: string } } } })
      .manifest2?.extra?.expoClient?.hostUri ??
    (Constants as unknown as { manifest?: { debuggerHost?: string } }).manifest?.debuggerHost;
  pushHost(expoHostUri, false);

  const scriptURL = NativeModules.SourceCode?.scriptURL;
  if (typeof scriptURL === 'string') {
    const host = scriptURL.match(/^https?:\/\/([^/:?#]+)/i)?.[1];
    pushHost(host, scriptURL.toLowerCase().startsWith('https:'));
  }

  if (Platform.OS === 'android') {
    const emulatorUrl = `ws://10.0.2.2:${BRIDGE_PORT}${BRIDGE_PATH}`;
    if (!urls.includes(emulatorUrl)) urls.push(emulatorUrl);
    const localUrl = `ws://127.0.0.1:${BRIDGE_PORT}${BRIDGE_PATH}`;
    if (!urls.includes(localUrl)) urls.push(localUrl);
  }

  return urls;
};

const isGameSensorFrame = (value: unknown): value is GameSensorFrame => {
  if (!value || typeof value !== 'object') return false;
  const frame = value as Record<string, unknown>;
  return (
    frame.type === 'game_snapshot' &&
    Array.isArray(frame.nodes) &&
    !!frame.model &&
    typeof frame.model === 'object'
  );
};

const isGamePadEvent = (value: unknown): value is GamePadEvent => {
  if (!value || typeof value !== 'object') return false;
  const event = value as Record<string, unknown>;
  return (
    event.type === 'pad_event' &&
    typeof event.sensorId === 'string' &&
    typeof event.value === 'number'
  );
};

export const connectGameModelBridge = (
  onFrame: GameModelFrameHandler,
  onStatus: BridgeStatusHandler,
  onPadEvent?: GamePadEventHandler,
): (() => void) => {
  const urls = getBridgeUrls();
  if (urls.length === 0) {
    onStatus('off', 'หา address ของ Expo development server ไม่พบ');
    return () => {};
  }

  let active = true;
  let socket: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let urlIndex = 0;

  const connect = () => {
    if (!active) return;
    const url = urls[urlIndex % urls.length];
    onStatus('connecting');

    try {
      socket = new WebSocket(url);
    } catch (error) {
      onStatus('disconnected', error instanceof Error ? error.message : 'สร้าง WebSocket ไม่สำเร็จ');
      urlIndex += 1;
      retryTimer = setTimeout(connect, RETRY_DELAY_MS);
      return;
    }

    socket.onopen = () => {
      if (active) onStatus('connected');
    };
    socket.onmessage = (event) => {
      if (!active || typeof event.data !== 'string') return;
      try {
        const parsed: unknown = JSON.parse(event.data);
        if (isGamePadEvent(parsed)) {
          onPadEvent?.(parsed);
          return;
        }
        if (isGameSensorFrame(parsed)) onFrame(parsed);
      } catch {
        // Ignore a malformed bridge frame and wait for its next snapshot.
      }
    };
    socket.onerror = () => {
      if (active) onStatus('disconnected', `เชื่อมต่อ model bridge ไม่ได้ (${url})`);
    };
    socket.onclose = () => {
      if (!active) return;
      onStatus('disconnected');
      urlIndex += 1;
      retryTimer = setTimeout(connect, RETRY_DELAY_MS);
    };
  };

  connect();
  return () => {
    active = false;
    if (retryTimer) clearTimeout(retryTimer);
    socket?.close();
  };
};

export const INITIAL_GAME_MODEL_FRAME: GameSensorFrame = {
  type: 'game_snapshot',
  mqttStatus: 'connecting',
  mqttError: null,
  topic: 'planko/imu',
  receivedAt: null,
  gateway: null,
  pressure: null,
  bio: {
    status: 'missing',
    nodeId: null,
    bpm: null,
    spo2: null,
    temperature: null,
    finger: false,
    receivedAt: null,
  },
  droppedPayloads: 0,
  model: {
    bundle: 'model',
    versions: [],
    requiresCalibration: true,
    windowSeconds: 0.5,
    samplingHz: 20,
  },
  nodes: [1, 2, 3].map((nodeId) => ({
    nodeId,
    status: 'missing',
    telemetry: null,
    prediction: {
      action: 'unknown',
      stage: 'unknown',
      score: null,
      phaseScore: null,
      scoreKind: 'unavailable',
      modelVersion: 'unavailable',
      reason: 'waiting_for_imu',
      calibrated: false,
    },
    missingFields: [],
  })),
};
