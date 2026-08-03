import { describe, expect, it } from 'vitest';
import { normalizeBlacklistInput } from '@/extension/shared/protocol';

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