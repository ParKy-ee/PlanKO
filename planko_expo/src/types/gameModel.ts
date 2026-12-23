export type BridgeConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'off';
export type ImuNodeStatus = 'live' | 'missing' | 'stale';

export interface GameImuTelemetry {
  seq: number;
  ts: number;
  pitch: number;
  roll: number;
  yaw: number;
  dropped: number;
  isMock: boolean;
  accel: [number, number, number] | null;
  gyro: [number, number, number] | null;
  bio: {
    bpm: number | null;
    spo2: number | null;
    temperature?: number | null;
    finger: boolean;
  };
}

export interface GameBioTelemetry {
  status: ImuNodeStatus;
  nodeId: number | null;
  bpm: number | null;
  spo2: number | null;
  temperature: number | null;
  finger: boolean;
  receivedAt: number | null;
}

export type PadPressEventKind = 'press_start' | 'holding' | 'released';

export interface GamePadEvent {
  type: 'pad_event';
  sensorId: string;
  value: number;
  event?: PadPressEventKind;
  channel?: number;
  raw?: number;
  ms?: number;
  mask?: number;
  gatewayId?: string;
  receivedAt: number;
}

export interface GameModelPrediction {
  action: string;
  stage: string;
  score: number | null;
  phaseScore: number | null;
  scoreKind: string;
  modelVersion: string;
  reason: string;
  calibrated: boolean;
  mountSite?: string;
  bodyPart?: string;
  heldMs?: number;
}

export interface GameImuNode {
  nodeId: number;
  status: ImuNodeStatus;
  telemetry: GameImuTelemetry | null;
  prediction: GameModelPrediction;
  missingFields: string[];
}

export interface GameSensorFrame {
  type: 'game_snapshot';
  mqttStatus: 'connecting' | 'connected' | 'disconnected';
  mqttError: string | null;
  topic: string;
  receivedAt: number | null;
  gateway: { uptimeMs: number; connectedNodes: number; clientId?: string; mqttSeq?: number | null } | null;
  pressure: { raw: number; voltage: number; pressed: boolean } | null;
  rfpMask?: number;
  pressedPads?: string[];
  bio?: GameBioTelemetry | null;
  droppedPayloads: number;
  model: {
    bundle: string;
    versions: string[];
    requiresCalibration: boolean;
    windowSeconds: number;
    samplingHz: number;
  };
  nodes: GameImuNode[];
}

export type GameModelFrameHandler = (frame: GameSensorFrame) => void;
export type GamePadEventHandler = (event: GamePadEvent) => void;
export type BridgeStatusHandler = (status: BridgeConnectionStatus, error?: string) => void;
