import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listenToHub } from './listen-to-hub';

describe('listenToHub', () => {
  const start = vi.fn<() => Promise<void>>();
  let close: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    start.mockReset().mockResolvedValue(undefined);
    vi.spyOn(HubConnectionBuilder.prototype, 'build').mockReturnValue({
      on: () => undefined,
      onclose: (handler: () => void) => close = handler,
      start
    } as unknown as HubConnection);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tries again when the server is not reachable', async () => {
    start.mockRejectedValueOnce(new Error('not reachable'));
    listenToHub('axis', 'PositionChanged', () => undefined);

    await vi.advanceTimersByTimeAsync(5000);
    expect(start).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(60000);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('connects again when the connection is lost', async () => {
    const isConnected = listenToHub('axis', 'PositionChanged', () => undefined);
    expect(isConnected()).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(isConnected()).toBe(true);

    close();
    expect(isConnected()).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(isConnected()).toBe(true);

    expect(start).toHaveBeenCalledTimes(2);
  });
});
