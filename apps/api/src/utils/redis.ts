import { Redis } from 'ioredis';
import { logger } from './logger';
import config from '@/config';

let redis: Redis | null = null;

export const createRedisClient = (): Redis => {
  if (!redis) {
    redis = new Redis(config.REDIS_URL, {
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
      lazyConnect: true,
      family: 4,
    });

    redis.on('connect', () => {
      logger.info('Redis client connected');
    });

    redis.on('ready', () => {
      logger.info('Redis client ready');
    });

    redis.on('error', (error) => {
      logger.error('Redis client error:', error);
    });

    redis.on('close', () => {
      logger.warn('Redis client connection closed');
    });

    redis.on('reconnecting', () => {
      logger.info('Redis client reconnecting');
    });
  }

  return redis;
};

export const closeRedisConnection = async (): Promise<void> => {
  if (redis) {
    await redis.quit();
    redis = null;
    logger.info('Redis connection closed');
  }
};

export default createRedisClient;