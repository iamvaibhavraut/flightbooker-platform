import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import { randomUUID } from 'crypto';

// Test database utilities for isolated testing
export class TestDatabase {
  private static instance: TestDatabase;
  private prisma: PrismaClient;
  private databaseUrl: string;

  private constructor() {
    // Generate unique test database URL
    const testId = randomUUID().slice(0, 8);
    this.databaseUrl = `${process.env.DATABASE_URL}_test_${testId}`;
    
    this.prisma = new PrismaClient({
      datasources: {
        db: {
          url: this.databaseUrl,
        },
      },
    });
  }

  static getInstance(): TestDatabase {
    if (!TestDatabase.instance) {
      TestDatabase.instance = new TestDatabase();
    }
    return TestDatabase.instance;
  }

  async setup(): Promise<void> {
    try {
      // Run migrations
      execSync(`DATABASE_URL="${this.databaseUrl}" npx prisma migrate deploy`, {
        stdio: 'pipe',
      });

      // Seed test data
      await this.seedTestData();
    } catch (error) {
      console.error('Test database setup failed:', error);
      throw error;
    }
  }

  async cleanup(): Promise<void> {
    try {
      await this.prisma.$executeRaw`DROP SCHEMA public CASCADE`;
      await this.prisma.$executeRaw`CREATE SCHEMA public`;
      await this.prisma.$disconnect();
    } catch (error) {
      console.error('Test database cleanup failed:', error);
    }
  }

  async clearTables(): Promise<void> {
    const tablenames = await this.prisma.$queryRaw<
      Array<{ tablename: string }>
    >`SELECT tablename FROM pg_tables WHERE schemaname='public'`;

    const tables = tablenames
      .map(({ tablename }) => tablename)
      .filter((name) => name !== '_prisma_migrations')
      .map((name) => `"public"."${name}"`)
      .join(', ');

    try {
      await this.prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} CASCADE;`);
    } catch (error) {
      console.log({ error });
    }
  }

  getPrisma(): PrismaClient {
    return this.prisma;
  }

  private async seedTestData(): Promise<void> {
    // Create test airlines
    await this.prisma.airline.createMany({
      data: [
        {
          id: 'airline-1',
          code: 'AA',
          name: 'American Airlines',
          logo: 'https://example.com/aa-logo.png',
        },
        {
          id: 'airline-2',
          code: 'UA',
          name: 'United Airlines',
          logo: 'https://example.com/ua-logo.png',
        },
      ],
    });

    // Create test airports
    await this.prisma.airport.createMany({
      data: [
        {
          id: 'airport-jfk',
          code: 'JFK',
          name: 'John F. Kennedy International Airport',
          city: 'New York',
          country: 'United States',
          timezone: 'America/New_York',
        },
        {
          id: 'airport-lax',
          code: 'LAX',
          name: 'Los Angeles International Airport',
          city: 'Los Angeles',
          country: 'United States',
          timezone: 'America/Los_Angeles',
        },
      ],
    });

    // Create test aircraft
    await this.prisma.aircraft.createMany({
      data: [
        {
          id: 'aircraft-1',
          model: 'Boeing 737',
          manufacturer: 'Boeing',
          capacity: 180,
        },
        {
          id: 'aircraft-2',
          model: 'Airbus A320',
          manufacturer: 'Airbus',
          capacity: 150,
        },
      ],
    });

    // Create test users
    await this.prisma.user.createMany({
      data: [
        {
          id: 'user-1',
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
          passwordHash: '$2a$10$dummy.hash.for.testing',
          role: 'USER',
          emailVerified: true,
        },
        {
          id: 'user-admin',
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          passwordHash: '$2a$10$dummy.hash.for.testing',
          role: 'ADMIN',
          emailVerified: true,
        },
      ],
    });
  }
}

// Global test setup helper
export const setupTestEnvironment = async (): Promise<PrismaClient> => {
  const testDb = TestDatabase.getInstance();
  await testDb.setup();
  return testDb.getPrisma();
};

export const cleanupTestEnvironment = async (): Promise<void> => {
  const testDb = TestDatabase.getInstance();
  await testDb.cleanup();
};

export const clearTestData = async (): Promise<void> => {
  const testDb = TestDatabase.getInstance();
  await testDb.clearTables();
};