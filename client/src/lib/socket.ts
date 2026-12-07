import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiClient, SOCKET_BASE_URL } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { invalidateAllLedgerQueries } from './queryClient';

export type DomainSocketEvent =
  | 'meal:updated'
  | 'mess:updated'
  | 'outside-expenses:updated'
  | 'hostel-fees:updated'
  | 'budgets:updated'
  | 'report:published'
  | 'room-fees:updated'
  | 'expenses:updated'
  | 'stay:updated'
  | 'deposit:updated'
  | 'payment:updated'
  | 'settlement:updated';

const ALL_LEDGER_REALTIME_EVENTS: DomainSocketEvent[] = [
  'meal:updated',
  'mess:updated',
  'outside-expenses:updated',
  'hostel-fees:updated',
  'budgets:updated',
  'report:published',
  'payment:updated',
  'settlement:updated',
];

let sharedSocket: Socket | null = null;
let sharedSocketMode: 'guest' | 'auth' | null = null;
let connectingPromise: Promise<Socket | null> | null = null;
let refreshingTicket = false;

export function disconnectAuthenticatedSocket() {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }
  sharedSocketMode = null;
}

async function fetchSocketTicket(): Promise<string | null> {
  try {
    const ticketRes = await apiClient.get<{ success: boolean; data: { socketTicket: string } }>(
      '/auth/socket-ticket'
    );
    return ticketRes.data?.socketTicket || null;
  } catch {
    return null;
  }
}

export async function getRealtimeSocket(authenticated: boolean): Promise<Socket | null> {
  const targetMode: 'guest' | 'auth' = authenticated ? 'auth' : 'guest';

  if (sharedSocket && sharedSocketMode !== targetMode) {
    disconnectAuthenticatedSocket();
  }

  if (sharedSocket && sharedSocket.connected && sharedSocketMode === targetMode) {
    return sharedSocket;
  }

  if (connectingPromise) {
    const sock = await connectingPromise;
    if (sharedSocketMode === targetMode) return sock;
  }

  connectingPromise = (async () => {
    try {
      let authPayload: { ticket: string } | undefined;
      if (authenticated) {
        const ticket = await fetchSocketTicket();
        if (!ticket) return null;
        authPayload = { ticket };
      }

      if (sharedSocket && sharedSocketMode === targetMode) {
        if (authPayload) {
          sharedSocket.auth = authPayload;
        }
        sharedSocket.connect();
        return sharedSocket;
      }

      const socket = io(SOCKET_BASE_URL, {
        path: '/socket.io',
        ...(authPayload ? { auth: authPayload } : {}),
        withCredentials: true,
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 10000,
      });

      if (authenticated) {
        socket.on('connect_error', () => {
          if (sharedSocketMode !== 'auth' || refreshingTicket) return;
          refreshingTicket = true;
          void fetchSocketTicket()
            .then((nextTicket) => {
              if (nextTicket && sharedSocket === socket) {
                socket.auth = { ticket: nextTicket };
              }
            })
            .finally(() => {
              refreshingTicket = false;
            });
        });
      }

      sharedSocket = socket;
      sharedSocketMode = targetMode;
      return socket;
    } catch {
      return null;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

export async function getAuthenticatedSocket(): Promise<Socket | null> {
  return getRealtimeSocket(true);
}

/**
 * Subscribe cleanly to one or more real-time backend domain invalidation events.
 * Supports both authenticated sessions (ticketed) and public visitors (read-only room).
 */
export function useRealtimeDomainEvents(
  events: DomainSocketEvent[],
  onInvalidate: (payload?: any) => void
) {
  const { isAuthenticated, isLoading } = useAuth();
  const callbackRef = useRef(onInvalidate);
  callbackRef.current = onInvalidate;
  const eventKey = events.join(',');

  useEffect(() => {
    if (isLoading) return;

    let mounted = true;
    let activeSocket: Socket | null = null;
    let debounceTimer: number | null = null;

    const handler = (payload: any) => {
      if (!mounted) return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        if (mounted) callbackRef.current(payload);
      }, 120);
    };

    void getRealtimeSocket(isAuthenticated).then((sock) => {
      if (!mounted || !sock) return;
      activeSocket = sock;
      for (const ev of events) {
        sock.on(ev, handler);
      }
    });

    return () => {
      mounted = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      if (activeSocket) {
        for (const ev of events) {
          activeSocket.off(ev, handler);
        }
      }
    };
  }, [isAuthenticated, isLoading, eventKey]);
}

/**
 * Keeps all React Query ledger caches (overview, calendar, analytics) fresh in real time.
 */
export function useLedgerRealtimeSync() {
  useRealtimeDomainEvents(ALL_LEDGER_REALTIME_EVENTS, () => {
    void invalidateAllLedgerQueries();
  });
}
