import type { ConnectStatus, DyLiveInfo, DyMessage, LiveRoom } from '@/core/dycast';

// 黑名单纯逻辑放 core/blacklist.ts（扩展和网页版共用）；礼物阈值仅扩展持久化，留在这里
export {
  type BlacklistState,
  normalizeBlacklistInput,
  isUserBlacklisted,
  createEmptyBlacklist
} from '@/core/blacklist';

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
