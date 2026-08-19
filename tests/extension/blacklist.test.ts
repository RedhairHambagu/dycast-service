import { describe, expect, it } from 'vitest';
import {
  createEmptyBlacklist,
  isUserBlacklisted,
  normalizeBlacklistInput
} from '@/core/blacklist';

describe('blacklist parsing', () => {
  it('splits by whitespace, commas and semicolons and trims entries', () => {
    expect(normalizeBlacklistInput('user-1, user-2;user-3\nuser-1  user-4')).toEqual([
      'user-1',
      'user-2',
      'user-3',
      'user-4'
    ]);
  });

  it('preserves exact matching of sec_uid and displayId', () => {
    expect(normalizeBlacklistInput('  abc_123  ,  ABC123  ')).toEqual(['abc_123', 'ABC123']);
  });

  it('returns an empty array for blank input', () => {
    expect(normalizeBlacklistInput('   \n\t  ')).toEqual([]);
  });
});

describe('isUserBlacklisted', () => {
  const enabled = (ids: string[]) => ({ ids, enabled: true });

  it('returns false when disabled even if ids match', () => {
    const state = { ids: ['abc'], enabled: false };
    expect(isUserBlacklisted(state, { id: 'abc' })).toBe(false);
  });

  it('returns false when list is empty', () => {
    expect(isUserBlacklisted(enabled([]), { id: 'abc' })).toBe(false);
  });

  it('matches by user.id', () => {
    expect(isUserBlacklisted(enabled(['sec-1']), { id: 'sec-1' })).toBe(true);
  });

  it('matches by user.displayId', () => {
    expect(isUserBlacklisted(enabled(['userDisplayId']), { displayId: 'userDisplayId' })).toBe(true);
  });

  it('treats ids as case-sensitive', () => {
    expect(isUserBlacklisted(enabled(['Abc']), { id: 'abc' })).toBe(false);
  });

  it('returns false when user is undefined', () => {
    expect(isUserBlacklisted(enabled(['abc']), undefined)).toBe(false);
  });
});

describe('createEmptyBlacklist', () => {
  it('returns a disabled state with no ids', () => {
    expect(createEmptyBlacklist()).toEqual({ ids: [], enabled: false });
  });

  it('returns a fresh object each call', () => {
    const a = createEmptyBlacklist();
    a.ids.push('x');
    expect(createEmptyBlacklist().ids).toEqual([]);
  });
});