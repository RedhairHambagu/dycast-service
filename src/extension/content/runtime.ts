import {
  DIRECT_DOUYIN_RUNTIME_OPTIONS,
  DyCast,
  type ConnectStatus,
  type DyLiveInfo,
  type DyMessage
} from '@/core/dycast';
import { verifyRoomNum } from '@/utils/verifyUtil';
import { runNetworkProbe } from '@/extension/content/networkProbe';
import { detectRoomCandidate } from '@/extension/content/detectRoom';
import { ExtensionMessageStore } from '@/extension/shared/messageStore';
import {
  isUiCommand,
  type NetworkStageState,
  type RoomCandidate,
  type RuntimeEvent,
  type RuntimeSnapshot,
  type UiCommand
} from '@/extension/shared/protocol';

const MESSAGE_BATCH_DELAY = 100;
const FIRST_MESSAGE_TIMEOUT = 30000;

const store = new ExtensionMessageStore(1000);
let cast: DyCast | undefined;
let sessionId = crypto.randomUUID();
let roomNum = '';
let connectionStatus: ConnectStatus = 0;
let liveInfo: DyLiveInfo | undefined;
let networkStage: NetworkStageState = {
  code: 'idle',
  status: 'idle',
  message: '等待连接'
};
let errorMessage = '';
let pendingMessages: DyMessage[] = [];
let batchTimer: number | undefined;
let firstMessageTimer: number | undefined;
let lastDetectedRoom = '';

const sendEvent = (event: RuntimeEvent): void => {
  void chrome.runtime.sendMessage({ ...event, sessionId }).catch(() => undefined);
};

const detectRoom = (): RoomCandidate | undefined => {
  return detectRoomCandidate(
    location.href,
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href
  );
};

const publishDetectedRoom = (): void => {
  const candidate = detectRoom();
  const nextRoom = candidate?.roomNum || '';
  if (nextRoom === lastDetectedRoom) return;
  lastDetectedRoom = nextRoom;
  sendEvent({ type: 'ROOM_DETECTED', candidate });
};

const createSnapshot = (): RuntimeSnapshot => ({
  sessionId,
  roomNum,
  connectionStatus,
  liveInfo,
  roomStats: store.getRoomStats(),
  messages: store.snapshot(),
  networkStage,
  error: errorMessage || undefined,
  updatedAt: Date.now()
});

const publishSnapshot = (): void => {
  sendEvent({ type: 'STATE_SNAPSHOT', snapshot: createSnapshot() });
};

const setNetworkStage = (stage: NetworkStageState): void => {
  networkStage = stage;
  sendEvent({ type: 'NETWORK_STAGE', stage });
};

const clearTimers = (): void => {
  if (batchTimer) window.clearTimeout(batchTimer);
  if (firstMessageTimer) window.clearTimeout(firstMessageTimer);
  batchTimer = undefined;
  firstMessageTimer = undefined;
};

const flushMessageBatch = (): void => {
  batchTimer = undefined;
  if (!pendingMessages.length) return;
  const messages = pendingMessages;
  pendingMessages = [];
  sendEvent({
    type: 'MESSAGE_BATCH',
    messages,
    roomStats: store.getRoomStats()
  });
};

const queueMessages = (messages: DyMessage[]): void => {
  pendingMessages.push(...messages);
  if (!batchTimer) batchTimer = window.setTimeout(flushMessageBatch, MESSAGE_BATCH_DELAY);
};

const stopCast = (reason: string = '用户断开连接'): void => {
  clearTimers();
  pendingMessages = [];
  if (cast) {
    cast.close(1000, reason);
    cast = undefined;
  }
};

const connect = async (nextRoomNum: string): Promise<void> => {
  if (!verifyRoomNum(nextRoomNum)) {
    sendEvent({ type: 'ERROR', code: 'invalid-room', message: '房间号应为 8 到 12 位数字' });
    return;
  }

  stopCast('切换直播间');
  sessionId = crypto.randomUUID();
  roomNum = nextRoomNum;
  connectionStatus = 0;
  liveInfo = undefined;
  errorMessage = '';
  store.clear();
  publishSnapshot();

  try {
    const probe = await runNetworkProbe(roomNum, setNetworkStage);
    liveInfo = probe.liveInfo;
    publishSnapshot();
  } catch (error) {
    const message = error instanceof Error ? error.message : '网络检测失败';
    networkStage = { ...networkStage, status: 'failed', message };
    connectionStatus = 2;
    errorMessage = message;
    sendEvent({ type: 'NETWORK_STAGE', stage: networkStage });
    sendEvent({ type: 'ERROR', code: networkStage.code, message });
    publishSnapshot();
    return;
  }

  setNetworkStage({ code: 'ws-handshake', status: 'checking', message: '正在建立弹幕连接' });
  const nextCast = new DyCast(roomNum, DIRECT_DOUYIN_RUNTIME_OPTIONS);
  cast = nextCast;

  nextCast.on('open', (_event, info) => {
    if (cast !== nextCast) return;
    liveInfo = info;
    connectionStatus = 1;
    errorMessage = '';
    setNetworkStage({ code: 'ws-handshake', status: 'passed', message: 'WebSocket 连接成功' });
    sendEvent({ type: 'STATUS_CHANGED', status: 1 });
    publishSnapshot();

    firstMessageTimer = window.setTimeout(() => {
      if (cast !== nextCast || store.snapshot().length > 0) return;
      const message = '连接已建立，但 30 秒内未收到弹幕数据';
      connectionStatus = 2;
      errorMessage = message;
      setNetworkStage({ code: 'ws-no-message', status: 'failed', message });
      sendEvent({ type: 'ERROR', code: 'ws-no-message', message });
      nextCast.close(1000, '未收到弹幕数据');
      publishSnapshot();
    }, FIRST_MESSAGE_TIMEOUT);
  });

  nextCast.on('message', messages => {
    if (cast !== nextCast) return;
    if (firstMessageTimer) {
      window.clearTimeout(firstMessageTimer);
      firstMessageTimer = undefined;
    }
    const accepted = store.append(messages);
    if (!accepted.length) return;
    if (networkStage.code !== 'ready') {
      setNetworkStage({ code: 'ready', status: 'passed', message: '弹幕数据接收正常' });
    }
    queueMessages(accepted);
  });

  nextCast.on('reconnecting', count => {
    if (cast !== nextCast) return;
    setNetworkStage({
      code: 'ws-handshake',
      status: 'checking',
      message: `连接中断，正在第 ${count || 1} 次重连`
    });
    sendEvent({ type: 'STATUS_CHANGED', status: 0, reason: '正在重连' });
  });

  nextCast.on('reconnect', () => {
    if (cast !== nextCast) return;
    connectionStatus = 1;
    sendEvent({ type: 'STATUS_CHANGED', status: 1, reason: '重连成功' });
  });

  nextCast.on('error', error => {
    if (cast !== nextCast) return;
    connectionStatus = 2;
    errorMessage = error.message || '弹幕连接出错';
    sendEvent({ type: 'ERROR', code: 'dycast-error', message: errorMessage });
    publishSnapshot();
  });

  nextCast.on('close', (code, reason) => {
    if (cast !== nextCast) return;
    clearTimers();
    cast = undefined;
    connectionStatus = code === 1000 ? 3 : 2;
    errorMessage = code === 1000 ? '' : reason || `连接已关闭 (${code})`;
    sendEvent({ type: 'STATUS_CHANGED', status: connectionStatus, reason });
    publishSnapshot();
  });

  await nextCast.connect();
};

const handleCommand = async (command: UiCommand): Promise<void> => {
  switch (command.type) {
    case 'DETECT_ROOM':
      sendEvent({ type: 'ROOM_DETECTED', requestId: command.requestId, candidate: detectRoom() });
      break;
    case 'CONNECT':
      await connect(command.roomNum);
      break;
    case 'DISCONNECT':
      stopCast();
      connectionStatus = 3;
      networkStage = { code: 'idle', status: 'idle', message: '已断开连接' };
      errorMessage = '';
      sendEvent({ type: 'STATUS_CHANGED', status: 3, reason: '用户断开连接' });
      publishSnapshot();
      break;
    case 'GET_SNAPSHOT':
      publishSnapshot();
      break;
    case 'GET_COOKIE_STATUS':
      break;
  }
};

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isUiCommand(message)) return;
  void handleCommand(message)
    .then(() => sendResponse({ ok: true }))
    .catch(error => sendResponse({ ok: false, message: String(error) }));
  return true;
});

window.addEventListener('popstate', publishDetectedRoom);
window.addEventListener('beforeunload', () => {
  stopCast('直播页已关闭');
  sendEvent({ type: 'STATUS_CHANGED', status: 3, reason: '直播页已关闭' });
});
window.setInterval(publishDetectedRoom, 1000);

const initialCandidate = detectRoom();
lastDetectedRoom = initialCandidate?.roomNum || '';
sendEvent({ type: 'RUNTIME_READY', candidate: initialCandidate });
publishSnapshot();
