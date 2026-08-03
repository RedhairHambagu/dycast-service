import type { DyMessage, LiveRoom } from '@/core/dycast';

const DEFAULT_LIMIT = 1000;

export class ExtensionMessageStore {
  private readonly limit: number;
  private readonly messages: DyMessage[] = [];
  private readonly messageIds = new Set<string>();
  private roomStats: LiveRoom = {};

  constructor(limit: number = DEFAULT_LIMIT) {
    this.limit = limit;
  }

  append(incoming: DyMessage[]): DyMessage[] {
    const accepted: DyMessage[] = [];

    for (const message of incoming) {
      if (!message.id || this.messageIds.has(message.id)) continue;
      this.messageIds.add(message.id);
      this.messages.push(message);
      accepted.push(message);
      if (message.room) Object.assign(this.roomStats, message.room);
    }

    while (this.messages.length > this.limit) {
      const removed = this.messages.shift();
      if (removed?.id) this.messageIds.delete(removed.id);
    }

    return accepted;
  }

  clear(): void {
    this.messages.length = 0;
    this.messageIds.clear();
    this.roomStats = {};
  }

  snapshot(): DyMessage[] {
    return [...this.messages];
  }

  getRoomStats(): LiveRoom {
    return { ...this.roomStats };
  }
}
