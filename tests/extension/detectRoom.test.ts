import { describe, expect, it } from 'vitest';
import { detectRoomCandidate } from '@/extension/content/detectRoom';

describe('detectRoomCandidate', () => {
  it('extracts a room number from a Douyin live URL', () => {
    expect(detectRoomCandidate('https://live.douyin.com/12345678901?enter_from=web')).toEqual({
      roomNum: '12345678901',
      url: 'https://live.douyin.com/12345678901?enter_from=web'
    });
  });

  it('uses canonical URL when the current path has no room number', () => {
    expect(
      detectRoomCandidate('https://live.douyin.com/', 'https://live.douyin.com/9876543210')?.roomNum
    ).toBe('9876543210');
  });

  it('returns undefined for unrelated paths', () => {
    expect(detectRoomCandidate('https://live.douyin.com/category/hot')).toBeUndefined();
  });
});
