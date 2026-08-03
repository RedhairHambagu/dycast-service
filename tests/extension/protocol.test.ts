import { describe, expect, it } from 'vitest';
import { isUiCommand } from '@/extension/shared/protocol';

describe('extension protocol', () => {
  it('recognizes UI commands', () => {
    expect(isUiCommand({ type: 'CONNECT', roomNum: '12345678' })).toBe(true);
    expect(isUiCommand({ type: 'GET_SNAPSHOT' })).toBe(true);
  });

  it('rejects runtime events and invalid values', () => {
    expect(isUiCommand({ type: 'MESSAGE_BATCH', messages: [] })).toBe(false);
    expect(isUiCommand(null)).toBe(false);
  });
});
