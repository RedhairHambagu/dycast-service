import type { RoomCandidate } from '@/extension/shared/protocol';

export const detectRoomCandidate = (
  href: string,
  canonicalHref?: string
): RoomCandidate | undefined => {
  for (const urlValue of [href, canonicalHref || '']) {
    if (!urlValue) continue;
    try {
      const url = new URL(urlValue, href);
      const roomNum = url.pathname
        .split('/')
        .filter(Boolean)
        .find(part => /^\d{8,20}$/.test(part));
      if (roomNum) return { roomNum, url: url.href };
    } catch {
      // Ignore malformed candidate URLs.
    }
  }
  return undefined;
};
