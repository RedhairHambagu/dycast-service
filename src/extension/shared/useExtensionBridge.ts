import { computed, onBeforeUnmount, readonly, ref } from 'vue';
import type { DyMessage } from '@/core/dycast';
import {
  type BlacklistState,
  createEmptyBlacklist,
  normalizeBlacklistInput
} from '@/core/blacklist';
import {
  clampGiftThreshold,
  createRequestId,
  DEFAULT_GIFT_THRESHOLD,
  type CookieStatus,
  type NetworkStageState,
  type RoomCandidate,
  type RuntimeEvent,
  type RuntimeSnapshot,
  type UiCommand
} from '@/extension/shared/protocol';
import { extensionStorage } from '@/extension/shared/storage';

type BatchListener = (messages: DyMessage[]) => void;
type SnapshotListener = (snapshot: RuntimeSnapshot) => void;

export const useExtensionBridge = () => {
  const snapshot = ref<RuntimeSnapshot>();
  const candidate = ref<RoomCandidate>();
  const cookieStatus = ref<CookieStatus>();
  const giftThreshold = ref<number>(DEFAULT_GIFT_THRESHOLD);
  const blacklist = ref<BlacklistState>(createEmptyBlacklist());
  const blacklistSet = computed(() => new Set(blacklist.value.ids));
  const networkStage = ref<NetworkStageState>({
    code: 'idle',
    status: 'idle',
    message: '等待连接'
  });
  const error = ref('');
  const batchListeners = new Set<BatchListener>();
  const snapshotListeners = new Set<SnapshotListener>();
  const port = chrome.runtime.connect({ name: 'dycast-ui' });

  const send = (command: UiCommand): void => {
    port.postMessage({ ...command, requestId: command.requestId || createRequestId() });
  };

  port.onMessage.addListener((event: RuntimeEvent) => {
    switch (event.type) {
      case 'RUNTIME_READY':
      case 'ROOM_DETECTED':
        candidate.value = event.candidate;
        break;
      case 'COOKIE_STATUS':
        cookieStatus.value = event.cookieStatus;
        break;
      case 'NETWORK_STAGE':
        networkStage.value = event.stage;
        if (event.stage.status !== 'failed') error.value = '';
        break;
      case 'STATE_SNAPSHOT':
        snapshot.value = event.snapshot;
        networkStage.value = event.snapshot.networkStage;
        error.value = event.snapshot.error || '';
        snapshotListeners.forEach(listener => listener(event.snapshot));
        break;
      case 'STATUS_CHANGED':
        if (snapshot.value) {
          snapshot.value = {
            ...snapshot.value,
            connectionStatus: event.status,
            error: event.reason || snapshot.value.error,
            updatedAt: Date.now()
          };
        }
        break;
      case 'MESSAGE_BATCH':
        if (snapshot.value) {
          snapshot.value = {
            ...snapshot.value,
            messages: [...snapshot.value.messages, ...event.messages].slice(-1000),
            roomStats: event.roomStats,
            updatedAt: Date.now()
          };
        }
        batchListeners.forEach(listener => listener(event.messages));
        break;
      case 'ERROR':
        error.value = event.message;
        break;
    }
  });

  port.onDisconnect.addListener(() => {
    error.value = '扩展后台连接已断开，请重新打开面板';
  });

  const initialize = async (): Promise<string> => {
    send({ type: 'GET_COOKIE_STATUS' });
    send({ type: 'DETECT_ROOM' });
    send({ type: 'GET_SNAPSHOT' });
    const [storedThreshold, storedIds, storedEnabled] = await Promise.all([
      extensionStorage.getGiftThreshold(),
      extensionStorage.getBlacklist(),
      extensionStorage.getBlacklistEnabled()
    ]);
    if (typeof storedThreshold === 'number') giftThreshold.value = clampGiftThreshold(storedThreshold);
    blacklist.value = { ids: storedIds, enabled: storedEnabled };
    return extensionStorage.getLastRoom();
  };

  const connect = async (roomNum: string): Promise<void> => {
    await extensionStorage.setLastRoom(roomNum);
    error.value = '';
    send({ type: 'CONNECT', roomNum });
  };

  const setGiftThreshold = async (value: number): Promise<void> => {
    const next = clampGiftThreshold(value);
    giftThreshold.value = next;
    await extensionStorage.setGiftThreshold(next);
  };

  const setBlacklist = async (raw: string): Promise<void> => {
    const ids = normalizeBlacklistInput(raw);
    blacklist.value = { ...blacklist.value, ids };
    await extensionStorage.setBlacklist(ids);
  };

  const setBlacklistEnabled = async (enabled: boolean): Promise<void> => {
    blacklist.value = { ...blacklist.value, enabled };
    await extensionStorage.setBlacklistEnabled(enabled);
  };

  const disconnect = (): void => send({ type: 'DISCONNECT' });

  const onMessageBatch = (listener: BatchListener): (() => void) => {
    batchListeners.add(listener);
    return () => batchListeners.delete(listener);
  };

  const isBlacklisted = (user?: { id?: string; displayId?: string }): boolean => {
    if (!blacklist.value.enabled) return false;
    const set = blacklistSet.value;
    if (!set.size) return false;
    if (user?.id && set.has(user.id)) return true;
    if (user?.displayId && set.has(user.displayId)) return true;
    return false;
  };

  const onSnapshot = (listener: SnapshotListener): (() => void) => {
    snapshotListeners.add(listener);
    if (snapshot.value) listener(snapshot.value);
    return () => snapshotListeners.delete(listener);
  };

  onBeforeUnmount(() => port.disconnect());

  return {
    snapshot: readonly(snapshot),
    candidate: readonly(candidate),
    cookieStatus: readonly(cookieStatus),
    giftThreshold: readonly(giftThreshold),
    blacklist: readonly(blacklist),
    networkStage: readonly(networkStage),
    error: readonly(error),
    initialize,
    connect,
    disconnect,
    setGiftThreshold,
    setBlacklist,
    setBlacklistEnabled,
    isBlacklisted,
    onMessageBatch,
    onSnapshot
  };
};
