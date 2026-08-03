import { describe, expect, it } from 'vitest';
import { ExtensionMessageStore } from '@/extension/shared/messageStore';
import type { CastMethod, DyMessage } from '@/core/dycast';

const message = (id: string, likeCount?: number): DyMessage => ({
  id,
  method: 'WebcastChatMessage' as CastMethod,
  content: id,
  room: likeCount === undefined ? undefined : { likeCount }
});

describe('ExtensionMessageStore', () => {
  it('deduplicates messages and merges room stats', () => {
    const store = new ExtensionMessageStore(3);

    expect(store.append([message('1', 10), message('1', 20), message('2')])).toHaveLength(2);
    expect(store.snapshot().map(item => item.id)).toEqual(['1', '2']);
    expect(store.getRoomStats()).toEqual({ likeCount: 10 });
  });

  it('keeps a bounded ring and accepts an evicted id again', () => {
    const store = new ExtensionMessageStore(2);
    store.append([message('1'), message('2'), message('3')]);

    expect(store.snapshot().map(item => item.id)).toEqual(['2', '3']);
    expect(store.append([message('1')])).toHaveLength(1);
    expect(store.snapshot().map(item => item.id)).toEqual(['3', '1']);
  });

  it('clears messages and room stats', () => {
    const store = new ExtensionMessageStore();
    store.append([message('1', 5)]);
    store.clear();

    expect(store.snapshot()).toEqual([]);
    expect(store.getRoomStats()).toEqual({});
  });
});
