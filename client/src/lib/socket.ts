import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiClient, SOCKET_BASE_URL } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';

export type DomainSocketEvent =
  | 'meal:updated'
  | 'room-fees:updated'
  | 'expenses:updated'
  | 'stay:updated'
  | 'deposit:updated'
  | 'payment:updated'
  | 'settlement:updated';

let sharedSocket: Socket | null = null;
let connectingPromise: Promise<Socket | null> | null = null;

export async function getAuthenticatedSocket(): Promise<Socket | null> {
  if (sharedSocket && sharedSocket.connected) return sharedSocket;
  if (connectingPromise) return connectingPromise;

  connectingPromise = (async () => {
    try {
      const ticketRes = await apiClient.get<{ success: boolean; data: { socketTicket: string } }>(
        '/auth/socket-ticket'
      );
      const ticket = ticketRes.data?.socketTicket;
      if (!ticket) return null;

      if (sharedSocket) {
        sharedSocket.auth = { ticket };
        sharedSocket.connect();
        return sharedSocket;
      }

      const socket = io(SOCKET_BASE_URL, {
        path: '/socket.io',
        auth: { ticket },
        withCredentials: true,
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 2000,
      });

      sharedSocket = socket;
      return socket;
    } catch {
      return null;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

export function disconnectAuthenticatedSocket() {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }
}

/**
 * Subscribe cleanly to one or more real-time backend domain invalidation events.
 * Falls back gracefully when unauthenticated or when Socket.IO is unavailable.
 */
export function useRealtimeDomainEvents(
  events: DomainSocketEvent[],
  onInvalidate: (payload?: any) => void
) {
  const { isAuthenticated } = useAuth();
  const callbackRef = useRef(onInvalidate);
  callbackRef.current = onInvalidate;
  const eventKey = events.join(',');

  useEffect(() => {
    if (!isAuthenticated) {
      disconnectAuthenticatedSocket();
      return;
    }

    let mounted = true;
    let activeSocket: Socket | null = null;

    const handler = (payload: any) => {
      if (mounted) callbackRef.current(payload);
    };

    void getAuthenticatedSocket().then((sock) => {
      if (!mounted || !sock) return;
      activeSocket = sock;
      for (const ev of events) {
        sock.on(ev, handler);
      }
    });

    return () => {
      mounted = false;
      if (activeSocket) {
        for (const ev of events) {
          activeSocket.off(ev, handler);
        }
      }
    };
  }, [isAuthenticated, eventKey]);
}
