import { onBeforeUnmount, readonly, ref } from 'vue';
import {
  createEmptyBlacklist,
  isUserBlacklisted,
  normalizeBlacklistInput,
  type BlacklistState
} from '@/core/blacklist';

const STORAGE_KEY = 'dycast_web_blacklist';

/**
 * 网页版黑名单持久化。
 * 用 localStorage 而非 chrome.storage.local——扩展场景请用 useExtensionBridge。
 * 跨标签页同步依赖 window 'storage' 事件，仅当同源、同浏览器进程时生效。
 */

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(entry => typeof entry === 'string');

const readFromStorage = (): BlacklistState => {
  if (typeof localStorage === 'undefined') return createEmptyBlacklist();
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return createEmptyBlacklist();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyBlacklist();
    const obj = parsed as { ids?: unknown; enabled?: unknown };
    return {
      ids: isStringArray(obj.ids) ? [...obj.ids] : [],
      enabled: obj.enabled === true
    };
  } catch {
    return createEmptyBlacklist();
  }
};

const writeToStorage = (state: BlacklistState): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // quota exceeded / privacy mode — 静默忽略，不阻塞 UI
  }
};

export const useBlacklist = () => {
  const blacklist = ref<BlacklistState>(readFromStorage());

  const persist = (next: BlacklistState): void => {
    blacklist.value = next;
    writeToStorage(next);
  };

  const setBlacklist = (raw: string): void => {
    const ids = normalizeBlacklistInput(raw);
    persist({ ...blacklist.value, ids });
  };

  const setBlacklistEnabled = (enabled: boolean): void => {
    persist({ ...blacklist.value, enabled });
  };

  const isBlacklisted = (user?: { id?: string; displayId?: string }): boolean =>
    isUserBlacklisted(blacklist.value, user);

  if (typeof window !== 'undefined') {
    const handler = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      blacklist.value = readFromStorage();
    };
    window.addEventListener('storage', handler);
    onBeforeUnmount(() => window.removeEventListener('storage', handler));
  }

  return {
    blacklist: readonly(blacklist),
    setBlacklist,
    setBlacklistEnabled,
    isBlacklisted
  };
};