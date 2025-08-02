import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create some sample airports
  const jfk = await prisma.airport.upsert({
    where: { code: 'JFK' },
    update: {},
    create: {
      code: 'JFK',
      name: 'John F. Kennedy International Airport',
      city: 'New York',
      country: 'United States',
      timezone: 'America/New_York'
    }
  });

  const lax = await prisma.airport.upsert({
    where: { code: 'LAX' },
    update: {},
    create: {
      code: 'LAX',
      name: 'Los Angeles International Airport',
      city: 'Los Angeles',
      country: 'United States',
      timezone: 'America/Los_Angeles'
    }
  });

  const lhr = await prisma.airport.upsert({
    where: { code: 'LHR' },
    update: {},
    create: {
      code: 'LHR',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      timezone: 'Europe/London'
    }
  });

  // Create sample airline
  const airline = await prisma.airline.upsert({
    where: { code: 'AA' },
    update: {},
    create: {
      code: 'AA',
      name: 'American Airlines',
      logo: 'https://example.com/aa-logo.png',
      website: 'https://www.aa.com'
    }
  });

  // Create sample flight
  const flight = await prisma.flight.create({
    data: {
      flightNumber: 'AA100',
      departureAirportId: jfk.id,
      arrivalAirportId: lax.id,
      airlineId: airline.id,
      departureTime: new Date('2024-03-15T08:00:00Z'),
      arrivalTime: new Date('2024-03-15T14:30:00Z'),
      duration: 390, // 6.5 hours
      aircraft: 'Boeing 777-200',
      basePrice: 299.99,
    }
  });

  console.log('✅ Database seeded successfully!');
  console.log({ airports: [jfk, lax, lhr], airline, flight });
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });