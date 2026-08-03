import type {
  CookieStatus,
  ExtensionMessage,
  RuntimeEvent,
  RuntimeSnapshot,
  UiCommand
} from '@/extension/shared/protocol';
import { isUiCommand } from '@/extension/shared/protocol';
import { extensionStorage } from '@/extension/shared/storage';

const uiPorts = new Set<chrome.runtime.Port>();
let runtimeTabId: number | undefined;

const broadcast = (message: RuntimeEvent): void => {
  for (const port of uiPorts) {
    try {
      port.postMessage(message);
    } catch {
      uiPorts.delete(port);
    }
  }
};

const getCookieStatus = async (): Promise<CookieStatus> => {
  const cookies = await chrome.cookies.getAll({ domain: '.douyin.com' });
  const names = new Set(cookies.map(cookie => cookie.name));
  return {
    available: cookies.length > 0,
    authenticated: names.has('sessionid') || names.has('sessionid_ss') || names.has('passport_csrf_token'),
    cookieCount: cookies.length
  };
};

const publishCookieStatus = async (requestId?: string): Promise<void> => {
  try {
    broadcast({
      type: 'COOKIE_STATUS',
      requestId,
      cookieStatus: await getCookieStatus()
    });
  } catch (error) {
    broadcast({
      type: 'ERROR',
      requestId,
      code: 'cookie-read-failed',
      message: error instanceof Error ? error.message : '无法读取抖音登录态'
    });
  }
};

const getActiveTabId = async (): Promise<number | undefined> => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id;
};

const routeToRuntime = async (command: UiCommand): Promise<void> => {
  const tabId = await getActiveTabId();
  if (!tabId) {
    broadcast({
      type: 'ERROR',
      requestId: command.requestId,
      code: 'no-active-tab',
      message: '未找到当前标签页'
    });
    return;
  }

  try {
    await chrome.tabs.sendMessage(tabId, command);
  } catch {
    broadcast({
      type: 'ERROR',
      requestId: command.requestId,
      code: 'no-live-tab',
      message: '请先打开一个抖音直播页，再使用 Dycast'
    });
  }
};

const handleUiCommand = async (command: UiCommand): Promise<void> => {
  if (command.type === 'GET_COOKIE_STATUS') {
    await publishCookieStatus(command.requestId);
    return;
  }
  await routeToRuntime(command);
};

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'dycast-ui') return;
  uiPorts.add(port);

  port.onMessage.addListener((message: ExtensionMessage) => {
    if (isUiCommand(message)) void handleUiCommand(message);
  });
  port.onDisconnect.addListener(() => uiPorts.delete(port));

  void extensionStorage.getSessionSnapshot<RuntimeSnapshot>().then(snapshot => {
    if (snapshot) port.postMessage({ type: 'STATE_SNAPSHOT', snapshot } satisfies RuntimeEvent);
  });
  void publishCookieStatus();
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender) => {
  if (isUiCommand(message)) return;

  const event: RuntimeEvent = {
    ...message,
    tabId: sender.tab?.id ?? message.tabId
  };
  if (sender.tab?.id) runtimeTabId = sender.tab.id;

  if (event.type === 'STATE_SNAPSHOT') {
    void extensionStorage.setSessionSnapshot(event.snapshot);
  }
  broadcast(event);
});

chrome.tabs.onRemoved.addListener(tabId => {
  if (tabId !== runtimeTabId) return;
  runtimeTabId = undefined;
  void extensionStorage.clearSessionSnapshot();
  broadcast({
    type: 'ERROR',
    code: 'runtime-tab-closed',
    message: '承载连接的抖音直播页已关闭'
  });
  broadcast({
    type: 'STATUS_CHANGED',
    status: 3,
    reason: '直播页已关闭'
  });
});
