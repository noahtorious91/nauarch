// A single-consumer async queue: drivers push events, the orchestrator's pump
// iterates them. Closing ends the iteration after the buffer drains.

export interface EventChannel<T> {
  push(item: T): void;
  close(): void;
  readonly closed: boolean;
  events: AsyncIterable<T>;
}

export function createEventChannel<T>(): EventChannel<T> {
  const buffer: T[] = [];
  let wake: (() => void) | null = null;
  let closed = false;

  const signal = () => {
    const fn = wake;
    wake = null;
    fn?.();
  };

  const channel: EventChannel<T> = {
    push(item) {
      if (closed) return;
      buffer.push(item);
      signal();
    },
    close() {
      if (closed) return;
      closed = true;
      signal();
    },
    get closed() {
      return closed;
    },
    events: {
      async *[Symbol.asyncIterator]() {
        for (;;) {
          while (buffer.length > 0) yield buffer.shift() as T;
          if (closed) return;
          await new Promise<void>((resolve) => {
            wake = resolve;
          });
        }
      },
    },
  };
  return channel;
}
