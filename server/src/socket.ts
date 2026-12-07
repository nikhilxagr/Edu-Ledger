import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
import { isOriginAllowed } from './config/cors.js';
import { User } from './models/User.js';
import { logger } from './utils/logger.js';

let activeIo: SocketIOServer | null = null;

interface SocketTicketClaims {
  purpose: 'socket-ticket';
  userId: string;
  role: string;
  memberId?: string | null;
  tokenVersion: number;
}

export function createSocketTicket(user: {
  _id: unknown;
  role: string;
  memberId?: string | null;
  tokenVersion?: number;
}): string {
  return jwt.sign(
    {
      purpose: 'socket-ticket',
      userId: String(user._id),
      role: user.role,
      memberId: user.memberId ?? null,
      tokenVersion: user.tokenVersion ?? 0,
    },
    env.JWT_SECRET,
    { expiresIn: '60s' }
  );
}

async function verifySocketTicket(token: unknown): Promise<SocketTicketClaims> {
  if (typeof token !== 'string' || !token) {
    throw new Error('Missing socket ticket');
  }
  const decoded = jwt.verify(token, env.JWT_SECRET) as SocketTicketClaims;
  if (decoded?.purpose !== 'socket-ticket' || !decoded.userId) {
    throw new Error('Invalid socket ticket');
  }
  const user = await User.findById(decoded.userId).lean();
  if (!user || user.status !== 'active') {
    throw new Error('Inactive or missing account');
  }
  if ((user.tokenVersion ?? 0) !== decoded.tokenVersion) {
    throw new Error('Session revoked');
  }
  return decoded;
}

export function createSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    serveClient: false,
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Unauthorized origin'));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const origin = socket.handshake.headers.origin;
    if (!isOriginAllowed(origin)) {
      logger.warn('socket.origin_rejected', { socketId: socket.id, origin });
      return next(new Error('Unauthorized origin'));
    }

    const ticket = socket.handshake.auth?.ticket;
    if (!ticket) {
      socket.data.isGuest = true;
      socket.data.identity = null;
      return next();
    }

    try {
      const identity = await verifySocketTicket(ticket);
      socket.data.isGuest = false;
      socket.data.identity = identity;
      return next();
    } catch {
      return next(new Error('Unauthorized socket session'));
    }
  });

  activeIo = io;

  io.on('connection', (socket) => {
    if (socket.data.isGuest) {
      socket.join('public');
      logger.info('socket.connected_public', { socketId: socket.id });
      return;
    }

    socket.join('authenticated');
    const claims = socket.data.identity as SocketTicketClaims;
    if (claims?.role === 'admin' || claims?.role === 'super_admin') {
      socket.join('admin');
    }
    logger.info('socket.connected', { socketId: socket.id, role: claims?.role });

    const interval = setInterval(async () => {
      try {
        const currentClaims = socket.data.identity as SocketTicketClaims;
        const user = await User.findById(currentClaims.userId).lean();
        if (
          !user ||
          user.status !== 'active' ||
          (user.tokenVersion ?? 0) !== currentClaims.tokenVersion
        ) {
          socket.disconnect(true);
        }
      } catch {
        socket.disconnect(true);
      }
    }, 15_000);
    interval.unref();

    socket.once('disconnect', () => clearInterval(interval));
  });

  return io;
}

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

const PRIVATE_DOMAIN_EVENTS = new Set<DomainSocketEvent>([
  'hostel-fees:updated',
  'budgets:updated',
  'room-fees:updated',
  'expenses:updated',
  'stay:updated',
  'deposit:updated',
  'payment:updated',
]);

export function broadcastDomainEvent(
  eventName: DomainSocketEvent,
  payload: Record<string, unknown> = {}
): boolean {
  if (!activeIo) return false;
  const eventPayload = { ...payload, timestamp: Date.now() };
  if (PRIVATE_DOMAIN_EVENTS.has(eventName)) {
    activeIo.to('authenticated').emit(eventName, eventPayload);
  } else {
    activeIo.emit(eventName, eventPayload);
  }
  return true;
}
