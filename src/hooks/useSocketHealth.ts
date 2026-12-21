import { useEffect, useRef, useState, useCallback } from 'react';
import { stompClient } from '../api/websocket/StompClient';

export type SocketHealth = 'connected' | 'stale' | 'disconnected';

const STALE_THRESHOLD_MS  = 5_000;   // No message for 5s → stale
const DISCONNECTED_MS     = 15_000;  // No message for 15s → disconnected banner

/**
 * useSocketHealth — monitors the live health of the STOMP WebSocket.
 *
 * Works by timestamping every received message and checking staleness
 * on an interval. Requires consumers to call `pingReceived()` whenever
 * they process a message from any subscribed topic.
 *
 * Returns:
 *  - health: 'connected' | 'stale' | 'disconnected'
 *  - lastMessageMs: epoch ms of most recent received message
 *  - pingReceived: call this every time ANY message arrives
 */
export function useSocketHealth() {
  const lastMessageRef = useRef<number>(Date.now());
  const [health, setHealth] = useState<SocketHealth>('connected');

  const pingReceived = useCallback(() => {
    lastMessageRef.current = Date.now();
    // Immediately clear any stale/disconnected banner when messages resume
    setHealth('connected');
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const age = Date.now() - lastMessageRef.current;

      if (!stompClient.isConnected || age > DISCONNECTED_MS) {
        setHealth('disconnected');
      } else if (age > STALE_THRESHOLD_MS) {
        setHealth('stale');
      } else {
        setHealth('connected');
      }
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  return { health, lastMessageMs: lastMessageRef.current, pingReceived };
}
