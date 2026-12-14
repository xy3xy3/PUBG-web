// WebSocket.OPEN and the host's reliable, ordered channel adapter both use 1.
// No dependency on a WebSocket implementation (the host may be a Worker).
export const OPEN = 1

export interface ArenaSocket {
  readonly readyState: number
  readonly bufferedAmount: number
  send(frame: string): void
  close(code: number): void
  terminate(): void
  ping(): void
  on(event: 'error' | 'close' | 'pong', listener: () => void): void
  on(event: 'message', listener: (data: { toString(): string }, binary: boolean) => void): void
}
