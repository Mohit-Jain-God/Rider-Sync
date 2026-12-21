import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import * as SecureStore from 'expo-secure-store';
import { getSockJsUrl } from '../../utils/networkConfig';

const WS_URL = getSockJsUrl();

// ── Subscription descriptor ───────────────────────────────────────────────────
// Stored so they can be replayed after any reconnect.
interface PendingSubscription {
  topic:    string;
  callback: (message: any) => void;
}

// ── Connection state enum ─────────────────────────────────────────────────────
type ConnectionState = 'disconnected' | 'connecting' | 'connected';

/**
 * StompClientService — production-hardened singleton
 *
 * Design rules (learned from Rever/Strava realtime infra):
 *
 *  1. SINGLE CONNECT POINT: All callers share one underlying Client.
 *     The client can be connecting/connected/disconnected — callers
 *     should not care which state it is in.
 *
 *  2. SUBSCRIPTION QUEUE: Every subscribe() call is registered in
 *     `pendingSubscriptions` regardless of connection state. On each
 *     (re)connect the full list is replayed. This means:
 *     - A remounted screen gets its subscriptions re-attached automatically.
 *     - A reconnect after network loss gets all subscriptions back.
 *     - There is no "connected but deaf" failure mode.
 *
 *  3. SEND QUEUE: Messages sent before connection is ready are queued
 *     and flushed on connect. Prevents silent drops on startup.
 *
 *  4. CALLBACKS: onConnect/onError are stored per-connect call and are
 *     invoked after every reconnect, not just the first.
 */
export class StompClientService {
  private static instance: StompClientService;
  private client: Client | null = null;

  // Map of topic → active STOMP subscription handle
  private activeSubscriptions: Map<string, any> = new Map();

  // The canonical list: all topics this session needs. Replayed on every reconnect.
  private pendingSubscriptions: Map<string, PendingSubscription> = new Map();

  // Messages queued while disconnected
  private sendQueue: Array<{ destination: string; body: any }> = [];

  private state: ConnectionState = 'disconnected';

  // Per-connect callbacks stored for reconnect cycles
  private onConnectCb?: () => void;
  private onErrorCb?:   (err: any) => void;

  private constructor() {}

  static getInstance(): StompClientService {
    if (!StompClientService.instance) {
      StompClientService.instance = new StompClientService();
    }
    return StompClientService.instance;
  }

  // ── CONNECT ──────────────────────────────────────────────────────────────────
  /**
   * Connect (or ensure connected).
   *
   * Safe to call multiple times — if already connected it will
   * immediately fire onConnect and replay subscriptions.
   * If connecting, it will wait for the existing attempt.
   */
  async connect(onConnect?: () => void, onError?: (err: any) => void): Promise<void> {
    // Store callbacks so they fire again after every reconnect
    this.onConnectCb = onConnect;
    this.onErrorCb   = onError;

    // Already live — fire callback immediately and ensure subscriptions are live
    if (this.state === 'connected' && this.client?.active) {
      console.log('[STOMP] Already connected — replaying subscriptions');
      this.replaySubscriptions();
      onConnect?.();
      return;
    }

    // Already in the middle of connecting — don't start a second attempt
    if (this.state === 'connecting') {
      console.log('[STOMP] Connect in progress — queuing callback');
      return;
    }

    this.state = 'connecting';

    let token: string | null = null;
    try {
      token = await SecureStore.getItemAsync('access_token');
    } catch {
      // SecureStore may not be available in Expo Go without bare workflow
      console.warn('[STOMP] Could not read auth token from SecureStore');
    }

    this.client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      connectHeaders:   token ? { Authorization: `Bearer ${token}` } : {},
      beforeConnect: async () => {
        const latest = await SecureStore.getItemAsync('access_token');
        if (this.client) this.client.connectHeaders = latest ? { Authorization: `Bearer ${latest}` } : {};
      },

      // ── Reconnect policy (Google-style exponential-ish backoff) ──────────
      // 2s initial, STOMP.js does not support exponential but 2s is acceptable
      // for a mobile app where reconnects happen constantly (tunnel/signal loss)
      reconnectDelay:    2000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        console.log('[STOMP] Connected ✓');
        this.state = 'connected';

        // ── KEY FIX: replay ALL registered subscriptions on EVERY connect ──
        // This is what was missing. Without this, a remounted screen or a
        // network reconnect leaves the client "connected but deaf".
        this.replaySubscriptions();

        // Flush any messages that were sent while disconnected
        this.flushSendQueue();

        // Fire caller callback
        this.onConnectCb?.();
      },

      onDisconnect: () => {
        console.warn('[STOMP] Disconnected — will auto-reconnect');
        this.state = 'disconnected';
        // Don't clear pendingSubscriptions — they will be replayed on reconnect
        this.activeSubscriptions.clear();
      },

      onStompError: (frame) => {
        console.error('[STOMP] Broker error:', frame.headers['message'], frame.body);
        this.state = 'disconnected';
        this.onErrorCb?.(frame);
      },

      onWebSocketError: (event) => {
        console.error('[STOMP] WebSocket error:', event);
        this.state = 'disconnected';
        this.onErrorCb?.(event);
      },
    });

    this.client.activate();
  }

  // ── DISCONNECT ───────────────────────────────────────────────────────────────
  /**
   * Full teardown — call on logout only, not on screen unmount.
   */
  disconnect(): void {
    if (this.client) {
      this.client.deactivate();
      this.client = null;
    }
    this.activeSubscriptions.clear();
    this.pendingSubscriptions.clear();
    this.sendQueue = [];
    this.state = 'disconnected';
    console.log('[STOMP] Disconnected and cleaned up');
  }

  // ── SUBSCRIBE ────────────────────────────────────────────────────────────────
  /**
   * Register a subscription. Safe to call before connect().
   *
   * The subscription is stored permanently in pendingSubscriptions and will
   * survive reconnects. The active STOMP sub handle is stored in
   * activeSubscriptions and is recreated on every reconnect.
   */
  subscribe(topic: string, callback: (message: any) => void): void {
    // Register in the canonical list (survives reconnects)
    this.pendingSubscriptions.set(topic, { topic, callback });

    // If already connected, activate immediately
    if (this.state === 'connected' && this.client?.active) {
      this.activateSub(topic, callback);
    }
    // If not connected yet, it will be activated when onConnect fires
  }

  // ── UNSUBSCRIBE ──────────────────────────────────────────────────────────────
  /**
   * Remove a subscription permanently. The topic will NOT be replayed
   * on the next reconnect.
   */
  unsubscribe(topic: string): void {
    // Remove from pending list so it doesn't come back on reconnect
    this.pendingSubscriptions.delete(topic);

    // Tear down the live handle if it exists
    const sub = this.activeSubscriptions.get(topic);
    if (sub) {
      try { sub.unsubscribe(); } catch { /* already gone */ }
      this.activeSubscriptions.delete(topic);
    }
  }

  // ── SEND ─────────────────────────────────────────────────────────────────────
  /**
   * Publish a STOMP message. If not yet connected, queues the message
   * and sends it when the connection is ready.
   */
  send(destination: string, body: any): void {
    if (this.state === 'connected' && this.client?.active) {
      this.client.publish({
        destination,
        body: JSON.stringify(body),
      });
    } else {
      // Queue for flush on connect
      console.warn('[STOMP] Not connected — queuing message to', destination);
      if (this.sendQueue.length < 100) this.sendQueue.push({ destination, body });
    }
  }

  // ── INTERNAL HELPERS ─────────────────────────────────────────────────────────

  /** Re-activate every registered subscription on the live client. */
  private replaySubscriptions(): void {
    // Clear stale handles (may be invalid after reconnect)
    this.activeSubscriptions.clear();

    for (const [topic, sub] of this.pendingSubscriptions) {
      this.activateSub(topic, sub.callback);
    }
    console.log(`[STOMP] Replayed ${this.pendingSubscriptions.size} subscription(s)`);
  }

  /** Wire a single topic to the live STOMP client. */
  private activateSub(topic: string, callback: (message: any) => void): void {
    if (!this.client?.active) return;
    try {
      const handle = this.client.subscribe(topic, (frame) => {
        if (frame.body) {
          try {
            callback(JSON.parse(frame.body));
          } catch (e) {
            console.error('[STOMP] Failed to parse message on', topic, e);
          }
        }
      });
      this.activeSubscriptions.set(topic, handle);
    } catch (e) {
      console.error('[STOMP] Failed to subscribe to', topic, e);
    }
  }

  /** Send all queued messages that accumulated while disconnected. */
  private flushSendQueue(): void {
    if (this.sendQueue.length === 0) return;
    console.log(`[STOMP] Flushing ${this.sendQueue.length} queued message(s)`);
    const queue = [...this.sendQueue];
    this.sendQueue = [];
    for (const msg of queue) {
      this.client?.publish({
        destination: msg.destination,
        body: JSON.stringify(msg.body),
      });
    }
  }

  // ── HEALTH CHECK ─────────────────────────────────────────────────────────────
  get isConnected(): boolean {
    return this.state === 'connected' && (this.client?.active ?? false);
  }

  get connectionState(): ConnectionState {
    return this.state;
  }
}

export const stompClient = StompClientService.getInstance();
