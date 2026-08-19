/**
 * 黑名单匹配相关的纯逻辑。
 * 扩展和网页版共用，不依赖任何 chrome.* API 或具体存储后端。
 */

export interface BlacklistState {
  ids: string[];
  enabled: boolean;
}

export const createEmptyBlacklist = (): BlacklistState => ({ ids: [], enabled: false });

/**
 * 把用户输入的原始字符串拆成去重后的 ID 数组。
 * 支持中文逗号、分号、空白、换行等分隔符；保留大小写以匹配 sec_uid。
 */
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

/**
 * 判断某个用户对象是否命中黑名单。
 * 命中条件：黑名单启用 + 列表非空 + (user.id 或 user.displayId) 严格相等。
 */
export const isUserBlacklisted = (
  blacklist: BlacklistState,
  user?: { id?: string; displayId?: string }
): boolean => {
  if (!blacklist.enabled) return false;
  const set = blacklist.ids;
  if (!set.length) return false;
  if (user?.id && set.includes(user.id)) return true;
  if (user?.displayId && set.includes(user.displayId)) return true;
  return false;
};