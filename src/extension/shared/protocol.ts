import type { ConnectStatus, DyLiveInfo, DyMessage, LiveRoom } from '@/core/dycast';

export type NetworkStageCode =
  | 'idle'
  | 'sdk-csp'
  | 'live-http'
  | 'im-fetch'
  | 'ws-handshake'
  | 'ws-no-message'
  | 'ready';

export type NetworkStageStatus = 'idle' | 'checking' | 'passed' | 'failed';

export interface NetworkStageState {
  code: NetworkStageCode;
  status: NetworkStageStatus;
  message: string;
}

export interface RoomCandidate {
  roomNum: string;
  url: string;
}

export interface CookieStatus {
  available: boolean;
  authenticated: boolean;
  cookieCount: number;
}

export const DEFAULT_GIFT_THRESHOLD = 1000;

export const clampGiftThreshold = (value: number): number => {
  if (!Number.isFinite(value)) return DEFAULT_GIFT_THRESHOLD;
  return Math.max(0, Math.round(value));
};

export const normalizeBlacklistInput = (raw: string): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const piece of raw.split(/[\s,，;；\n\r\t]+/)) {
    const trimmed = piece.trim();
    if (!trimmed) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
};

export interface BlacklistState {
  ids: string[];
  enabled: boolean;
}

export interface RuntimeSnapshot {
  sessionId: string;
  roomNum: string;
  connectionStatus: ConnectStatus;
  liveInfo?: DyLiveInfo;
  roomStats: LiveRoom;
  messages: DyMessage[];
  networkStage: NetworkStageState;
  error?: string;
  updatedAt: number;
}

interface BaseMessage {
  requestId?: string;
  sessionId?: string;
  tabId?: number;
}

export type UiCommand = BaseMessage &
  (
    | { type: 'DETECT_ROOM' }
    | { type: 'CONNECT'; roomNum: string }
    | { type: 'DISCONNECT' }
    | { type: 'GET_SNAPSHOT' }
    | { type: 'GET_COOKIE_STATUS' }
  );

export type RuntimeEvent = BaseMessage &
  (
    | { type: 'RUNTIME_READY'; candidate?: RoomCandidate }
    | { type: 'ROOM_DETECTED'; candidate?: RoomCandidate }
    | { type: 'STATE_SNAPSHOT'; snapshot: RuntimeSnapshot }
    | { type: 'STATUS_CHANGED'; status: ConnectStatus; reason?: string }
    | { type: 'MESSAGE_BATCH'; messages: DyMessage[]; roomStats: LiveRoom }
    | { type: 'NETWORK_STAGE'; stage: NetworkStageState }
    | { type: 'COOKIE_STATUS'; cookieStatus: CookieStatus }
    | { type: 'ERROR'; code: string; message: string }
  );

export type ExtensionMessage = UiCommand | RuntimeEvent;

export const createRequestId = (): string => crypto.randomUUID();

export const isUiCommand = (message: unknown): message is UiCommand => {
  if (!message || typeof message !== 'object' || !('type' in message)) return false;
  return ['DETECT_ROOM', 'CONNECT', 'DISCONNECT', 'GET_SNAPSHOT', 'GET_COOKIE_STATUS'].includes(
    String(message.type)
  );
};
