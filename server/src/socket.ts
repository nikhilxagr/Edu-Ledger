import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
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
  const normalizedClientOrigin = env.CLIENT_ORIGIN.replace(/\/$/, '');
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    serveClient: false,
    cors: {
      origin: env.NODE_ENV === 'production' ? normalizedClientOrigin : true,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const origin = String(socket.handshake.headers.origin || '').replace(/\/$/, '');
    const isAllowed =
      origin === normalizedClientOrigin ||
      (env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));

    if (!isAllowed) {
      logger.warn('socket.origin_rejected', { socketId: socket.id, origin });
      return next(new Error('Unauthorized origin'));
    }

    try {
      const identity = await verifySocketTicket(socket.handshake.auth?.ticket);
      socket.data.identity = identity;
      return next();
    } catch {
      return next(new Error('Unauthorized socket session'));
    }
  });

  activeIo = io;

  io.on('connection', (socket) => {
    logger.info('socket.connected', { socketId: socket.id });

    const interval = setInterval(async () => {
      try {
        const claims = socket.data.identity as SocketTicketClaims;
        const user = await User.findById(claims.userId).lean();
        if (!user || user.status !== 'active' || (user.tokenVersion ?? 0) !== claims.tokenVersion) {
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

export function broadcastDomainEvent(
  eventName:
    | 'meal:updated'
    | 'room-fees:updated'
    | 'expenses:updated'
    | 'stay:updated'
    | 'deposit:updated'
    | 'payment:updated'
    | 'settlement:updated',
  payload: Record<string, unknown> = {}
): boolean {
  if (!activeIo) return false;
  activeIo.emit(eventName, { ...payload, timestamp: Date.now() });
  return true;
}
