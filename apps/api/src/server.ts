import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';

import { errorHandler, notFound } from '@/middleware/error';
import { logger } from '@/utils/logger';
import { config } from '@/config';

// Routes
import authRoutes from '@/routes/auth';
import flightRoutes from '@/routes/flights';
import bookingRoutes from '@/routes/bookings';
import userRoutes from '@/routes/users';
import adminRoutes from '@/routes/admin';
import paymentRoutes from '@/routes/payments';

// Initialize Express app
const app = express();
const server = createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

// Initialize Prisma
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(compression());

// Logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim()) } }));
}

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/flights', flightRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);

// Socket.IO connection handling with enhanced real-time features
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);

  // Flight search rooms
  socket.on('join-search', (searchId: string) => {
    socket.join(`search-${searchId}`);
    logger.info(`Client ${socket.id} joined search room: ${searchId}`);
  });

  socket.on('leave-search', (searchId: string) => {
    socket.leave(`search-${searchId}`);
    logger.info(`Client ${socket.id} left search room: ${searchId}`);
  });

  // Flight-specific rooms for seat updates
  socket.on('join-flight', (flightId: string) => {
    socket.join(`flight-${flightId}`);
    logger.info(`Client ${socket.id} joined flight room: ${flightId}`);
  });

  socket.on('leave-flight', (flightId: string) => {
    socket.leave(`flight-${flightId}`);
    logger.info(`Client ${socket.id} left flight room: ${flightId}`);
  });

  // User-specific rooms for booking updates
  socket.on('join-user-room', (userId: string) => {
    socket.join(`user-${userId}`);
    logger.info(`Client ${socket.id} joined user room: ${userId}`);
  });

  socket.on('leave-user-room', (userId: string) => {
    socket.leave(`user-${userId}`);
    logger.info(`Client ${socket.id} left user room: ${userId}`);
  });

  // Admin real-time dashboard
  socket.on('join-admin-dashboard', () => {
    socket.join('admin-dashboard');
    logger.info(`Client ${socket.id} joined admin dashboard`);
  });

  socket.on('leave-admin-dashboard', () => {
    socket.leave('admin-dashboard');
    logger.info(`Client ${socket.id} left admin dashboard`);
  });

  // Handle heartbeat for connection monitoring
  socket.on('heartbeat', () => {
    socket.emit('heartbeat-ack', { timestamp: new Date().toISOString() });
  });

  socket.on('disconnect', (reason) => {
    logger.info(`Client disconnected: ${socket.id}, reason: ${reason}`);
  });

  socket.on('error', (error) => {
    logger.error(`Socket error for ${socket.id}:`, error);
  });
});

// Make io available globally
app.set('io', io);

// Set up periodic broadcasts for real-time updates
setInterval(() => {
  // Broadcast system status to admin dashboard
  io.to('admin-dashboard').emit('system-status', {
    timestamp: new Date().toISOString(),
    activeConnections: io.sockets.sockets.size,
    serverUptime: process.uptime()
  });
}, 30000); // Every 30 seconds

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await prisma.$disconnect();
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await prisma.$disconnect();
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

const PORT = process.env.PORT || 3001;

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    logger.info(`Server running on port ${PORT} in ${process.env.NODE_ENV} mode`);
  });
}

export { app, server, io };