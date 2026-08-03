const LAST_ROOM_KEY = 'dycast_extension_last_room';
const SNAPSHOT_KEY = 'dycast_extension_snapshot';
const GIFT_THRESHOLD_KEY = 'dycast_extension_gift_threshold';
const BLACKLIST_KEY = 'dycast_extension_blacklist';
const BLACKLIST_ENABLED_KEY = 'dycast_extension_blacklist_enabled';

export const extensionStorage = {
  async getLastRoom(): Promise<string> {
    const result = await chrome.storage.local.get(LAST_ROOM_KEY);
    return typeof result[LAST_ROOM_KEY] === 'string' ? result[LAST_ROOM_KEY] : '';
  },

  async setLastRoom(roomNum: string): Promise<void> {
    await chrome.storage.local.set({ [LAST_ROOM_KEY]: roomNum });
  },

  async getGiftThreshold(): Promise<number | undefined> {
    const result = await chrome.storage.local.get(GIFT_THRESHOLD_KEY);
    return typeof result[GIFT_THRESHOLD_KEY] === 'number' ? result[GIFT_THRESHOLD_KEY] : undefined;
  },

  async setGiftThreshold(value: number): Promise<void> {
    await chrome.storage.local.set({ [GIFT_THRESHOLD_KEY]: value });
  },

  async getBlacklist(): Promise<string[]> {
    const result = await chrome.storage.local.get(BLACKLIST_KEY);
    return Array.isArray(result[BLACKLIST_KEY]) ? result[BLACKLIST_KEY].filter((entry): entry is string => typeof entry === 'string') : [];
  },

  async setBlacklist(ids: string[]): Promise<void> {
    await chrome.storage.local.set({ [BLACKLIST_KEY]: ids });
  },

  async getBlacklistEnabled(): Promise<boolean> {
    const result = await chrome.storage.local.get(BLACKLIST_ENABLED_KEY);
    return result[BLACKLIST_ENABLED_KEY] === true;
  },

  async setBlacklistEnabled(enabled: boolean): Promise<void> {
    await chrome.storage.local.set({ [BLACKLIST_ENABLED_KEY]: enabled });
  },

  async getSessionSnapshot<T>(): Promise<T | undefined> {
    const result = await chrome.storage.session.get(SNAPSHOT_KEY);
    return result[SNAPSHOT_KEY] as T | undefined;
  },

  async setSessionSnapshot<T>(snapshot: T): Promise<void> {
    await chrome.storage.session.set({ [SNAPSHOT_KEY]: snapshot });
  },

  async clearSessionSnapshot(): Promise<void> {
    await chrome.storage.session.remove(SNAPSHOT_KEY);
  }
};
