import { PrismaClient } from '@prisma/client';
import { FlightSearchParams, FlightSearchResponse, Flight } from '@flightbooker/shared';
import { Redis } from 'ioredis';
import { addMinutes, parseISO, isAfter, isBefore } from 'date-fns';
import { logger } from '@/utils/logger';
import { createError } from '@/middleware/error';

interface FlightServiceDeps {
  prisma: PrismaClient;
  redis: Redis;
}

export class FlightService {
  private prisma: PrismaClient;
  private redis: Redis;
  private readonly CACHE_TTL = 300; // 5 minutes
  private readonly SEARCH_CACHE_PREFIX = 'flight_search:';
  private readonly FLIGHT_CACHE_PREFIX = 'flight:';
  private readonly SEAT_LOCK_PREFIX = 'seat_lock:';
  private readonly SEAT_LOCK_TTL = 900; // 15 minutes

  constructor({ prisma, redis }: FlightServiceDeps) {
    this.prisma = prisma;
    this.redis = redis;
  }

  async searchFlights(params: FlightSearchParams, userId?: string): Promise<FlightSearchResponse> {
    const searchId = this.generateSearchId(params);
    const cacheKey = `${this.SEARCH_CACHE_PREFIX}${searchId}`;

    try {
      // Check cache first
      const cachedResult = await this.redis.get(cacheKey);
      if (cachedResult) {
        logger.info(`Flight search cache hit for search ID: ${searchId}`);
        const result: FlightSearchResponse = JSON.parse(cachedResult);
        
        // Update prices in background if cache is getting stale
        this.updatePricesInBackground(result.flights);
        
        return result;
      }

      // Build search query
      const query = this.buildSearchQuery(params);
      
      // Execute search
      const [flights, totalCount] = await Promise.all([
        this.prisma.flight.findMany({
          ...query,
          include: {
            airline: true,
            aircraft: true,
            departureAirport: true,
            arrivalAirport: true,
            flightSeats: {
              where: { isAvailable: true },
              select: {
                class: true,
                price: true,
                id: true
              }
            }
          }
        }),
        this.prisma.flight.count({ where: query.where })
      ]);

      // Transform to API format
      const transformedFlights = await this.transformFlightsToApiFormat(flights);
      
      // Generate filters
      const filters = this.generateFilters(transformedFlights);
      
      // Build response
      const response: FlightSearchResponse = {
        flights: transformedFlights,
        totalResults: totalCount,
        searchId,
        filters,
        pagination: {
          page: params.page || 1,
          limit: params.limit || 20,
          totalPages: Math.ceil(totalCount / (params.limit || 20))
        }
      };

      // Cache the result
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(response));
      
      // Save search history if user is logged in
      if (userId) {
        await this.saveSearchHistory(userId, params, searchId);
      }

      logger.info(`Flight search completed for search ID: ${searchId}, found ${totalCount} flights`);
      
      return response;
    } catch (error) {
      logger.error('Flight search error:', error);
      throw createError('Flight search failed', 500, 'SEARCH_ERROR');
    }
  }

  async getFlightDetails(flightId: string): Promise<Flight> {
    const cacheKey = `${this.FLIGHT_CACHE_PREFIX}${flightId}`;
    
    try {
      // Check cache first
      const cachedFlight = await this.redis.get(cacheKey);
      if (cachedFlight) {
        return JSON.parse(cachedFlight);
      }

      const flight = await this.prisma.flight.findUnique({
        where: { id: flightId },
        include: {
          airline: true,
          aircraft: true,
          departureAirport: true,
          arrivalAirport: true,
          flightSeats: {
            where: { isAvailable: true },
            select: {
              class: true,
              price: true,
              seatNumber: true,
              features: true
            }
          }
        }
      });

      if (!flight) {
        throw createError('Flight not found', 404, 'FLIGHT_NOT_FOUND');
      }

      const transformedFlight = await this.transformFlightToApiFormat(flight);
      
      // Cache for shorter time since prices change frequently
      await this.redis.setex(cacheKey, 60, JSON.stringify(transformedFlight));
      
      return transformedFlight;
    } catch (error) {
      if (error.code === 'FLIGHT_NOT_FOUND') throw error;
      logger.error('Get flight details error:', error);
      throw createError('Failed to get flight details', 500, 'FLIGHT_DETAILS_ERROR');
    }
  }

  async getFlightSeats(flightId: string, userId?: string) {
    try {
      const flight = await this.prisma.flight.findUnique({
        where: { id: flightId },
        include: {
          aircraft: true,
          flightSeats: {
            orderBy: { seatNumber: 'asc' }
          }
        }
      });

      if (!flight) {
        throw createError('Flight not found', 404, 'FLIGHT_NOT_FOUND');
      }

      // Group seats by class and create seat map
      const seatMap = {
        aircraft: {
          model: flight.aircraft.model,
          manufacturer: flight.aircraft.manufacturer,
          configuration: flight.aircraft.configuration
        },
        seatClasses: {
          ECONOMY: [],
          PREMIUM_ECONOMY: [],
          BUSINESS: [],
          FIRST: []
        }
      };

      flight.flightSeats.forEach(seat => {
        seatMap.seatClasses[seat.class].push({
          id: seat.id,
          seatNumber: seat.seatNumber,
          isAvailable: seat.isAvailable,
          price: seat.price,
          features: seat.features || {}
        });
      });

      // If userId provided, include lock information
      if (userId) {
        return this.getFlightSeatsWithLocks(flightId, userId);
      }
      
      return seatMap;
    } catch (error) {
      if (error.code === 'FLIGHT_NOT_FOUND') throw error;
      logger.error('Get flight seats error:', error);
      throw createError('Failed to get flight seats', 500, 'FLIGHT_SEATS_ERROR');
    }
  }

  async updateFlightPrice(flightId: string, newPrice: number): Promise<void> {
    try {
      // Update flight price
      await this.prisma.flight.update({
        where: { id: flightId },
        data: { price: newPrice }
      });

      // Add to price history
      await this.prisma.flightPriceHistory.create({
        data: {
          flightId,
          price: newPrice
        }
      });

      // Invalidate cache
      await this.redis.del(`${this.FLIGHT_CACHE_PREFIX}${flightId}`);
      
      logger.info(`Flight price updated: ${flightId} -> $${newPrice}`);
    } catch (error) {
      logger.error('Update flight price error:', error);
      throw createError('Failed to update flight price', 500, 'PRICE_UPDATE_ERROR');
    }
  }

  // Enhanced seat management with real-time locking
  async lockSeats(flightId: string, seatIds: string[], userId: string, ttlSeconds: number = 900): Promise<boolean> {
    try {
      const pipeline = this.redis.pipeline();
      const lockKeys = seatIds.map(seatId => `${this.SEAT_LOCK_PREFIX}${seatId}`);
      
      for (const lockKey of lockKeys) {
        pipeline.set(lockKey, userId, 'EX', ttlSeconds, 'NX');
      }
      
      const results = await pipeline.exec();
      const allLocked = results?.every(result => result && result[1] === 'OK');
      
      if (!allLocked) {
        // Release any successfully locked seats if not all could be locked
        await this.releaseSeats(seatIds, userId);
        return false;
      }
      
      logger.info(`Seats locked: ${seatIds.join(', ')} for user ${userId}`);
      return true;
    } catch (error) {
      logger.error('Lock seats error:', error);
      return false;
    }
  }

  async releaseSeats(seatIds: string[], userId: string): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();
      
      for (const seatId of seatIds) {
        const lockKey = `${this.SEAT_LOCK_PREFIX}${seatId}`;
        // Use Lua script to ensure we only delete locks owned by this user
        pipeline.eval(
          'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end',
          1,
          lockKey,
          userId
        );
      }
      
      await pipeline.exec();
      logger.info(`Seats released: ${seatIds.join(', ')} by user ${userId}`);
    } catch (error) {
      logger.error('Release seats error:', error);
    }
  }

  async checkSeatLocks(seatIds: string[]): Promise<Record<string, string | null>> {
    try {
      const pipeline = this.redis.pipeline();
      
      for (const seatId of seatIds) {
        pipeline.get(`${this.SEAT_LOCK_PREFIX}${seatId}`);
      }
      
      const results = await pipeline.exec();
      const locks: Record<string, string | null> = {};
      
      seatIds.forEach((seatId, index) => {
        locks[seatId] = results?.[index]?.[1] as string | null;
      });
      
      return locks;
    } catch (error) {
      logger.error('Check seat locks error:', error);
      return {};
    }
  }

  // Real-time seat availability with WebSocket updates
  async getFlightSeatsWithLocks(flightId: string, userId?: string) {
    try {
      const flight = await this.prisma.flight.findUnique({
        where: { id: flightId },
        include: {
          aircraft: true,
          flightSeats: {
            orderBy: { seatNumber: 'asc' }
          }
        }
      });

      if (!flight) {
        throw createError('Flight not found', 404, 'FLIGHT_NOT_FOUND');
      }

      // Check locks for all seats
      const seatIds = flight.flightSeats.map(seat => seat.id);
      const locks = await this.checkSeatLocks(seatIds);

      // Group seats by class and create seat map with lock status
      const seatMap = {
        aircraft: {
          model: flight.aircraft.model,
          manufacturer: flight.aircraft.manufacturer,
          configuration: flight.aircraft.configuration
        },
        seatClasses: {
          ECONOMY: [],
          PREMIUM_ECONOMY: [],
          BUSINESS: [],
          FIRST: []
        }
      };

      flight.flightSeats.forEach(seat => {
        const lockUserId = locks[seat.id];
        const isLocked = lockUserId && lockUserId !== userId;
        const isLockedByUser = lockUserId === userId;
        
        seatMap.seatClasses[seat.class].push({
          id: seat.id,
          seatNumber: seat.seatNumber,
          isAvailable: seat.isAvailable && !isLocked,
          isLocked,
          isLockedByUser,
          price: seat.price,
          features: seat.features || {}
        });
      });

      return seatMap;
    } catch (error) {
      if (error.code === 'FLIGHT_NOT_FOUND') throw error;
      logger.error('Get flight seats with locks error:', error);
      throw createError('Failed to get flight seats', 500, 'FLIGHT_SEATS_ERROR');
    }
  }

  // Advanced search with multiple filters and sorting
  async advancedSearch(params: FlightSearchParams & {
    departureTimeRange?: { start: string; end: string };
    arrivalTimeRange?: { start: string; end: string };
    durationRange?: { min: number; max: number };
    stopOptions?: number[];
    aircraftTypes?: string[];
    amenities?: string[];
  }, userId?: string): Promise<FlightSearchResponse> {
    const searchId = this.generateAdvancedSearchId(params);
    const cacheKey = `${this.SEARCH_CACHE_PREFIX}advanced:${searchId}`;

    try {
      // Check cache first with shorter TTL for advanced searches
      const cachedResult = await this.redis.get(cacheKey);
      if (cachedResult) {
        logger.info(`Advanced flight search cache hit for search ID: ${searchId}`);
        return JSON.parse(cachedResult);
      }

      // Build advanced search query
      const query = this.buildAdvancedSearchQuery(params);
      
      // Execute search with performance optimizations
      const [flights, totalCount] = await Promise.all([
        this.prisma.flight.findMany({
          ...query,
          include: {
            airline: { select: { code: true, name: true, logo: true } },
            aircraft: { select: { model: true, manufacturer: true } },
            departureAirport: { select: { code: true, name: true, city: true, country: true, timezone: true } },
            arrivalAirport: { select: { code: true, name: true, city: true, country: true, timezone: true } },
            flightSeats: {
              where: { isAvailable: true },
              select: { class: true, price: true, id: true },
              take: 10 // Limit for performance
            }
          }
        }),
        this.prisma.flight.count({ where: query.where })
      ]);

      // Transform and apply additional filters
      const transformedFlights = await this.transformFlightsToApiFormat(flights);
      const filteredFlights = this.applyAdvancedFilters(transformedFlights, params);
      
      // Generate enhanced filters
      const filters = this.generateAdvancedFilters(filteredFlights);
      
      const response: FlightSearchResponse = {
        flights: filteredFlights,
        totalResults: filteredFlights.length,
        searchId,
        filters,
        pagination: {
          page: params.page || 1,
          limit: params.limit || 20,
          totalPages: Math.ceil(filteredFlights.length / (params.limit || 20))
        }
      };

      // Cache with shorter TTL for advanced searches
      await this.redis.setex(cacheKey, 180, JSON.stringify(response));
      
      // Save search history
      if (userId) {
        await this.saveAdvancedSearchHistory(userId, params, searchId);
      }

      logger.info(`Advanced flight search completed for search ID: ${searchId}, found ${filteredFlights.length} flights`);
      
      return response;
    } catch (error) {
      logger.error('Advanced flight search error:', error);
      throw createError('Advanced flight search failed', 500, 'ADVANCED_SEARCH_ERROR');
    }
  }

  async getPopularDestinations(limit: number = 10) {
    try {
      const destinations = await this.prisma.searchHistory.groupBy({
        by: ['destination'],
        _count: {
          destination: true
        },
        orderBy: {
          _count: {
            destination: 'desc'
          }
        },
        take: limit
      });

      // Get airport details for each destination
      const destinationCodes = destinations.map(d => d.destination);
      const airports = await this.prisma.airport.findMany({
        where: {
          code: { in: destinationCodes }
        }
      });

      return destinations.map(dest => {
        const airport = airports.find(a => a.code === dest.destination);
        return {
          code: dest.destination,
          name: airport?.name || 'Unknown',
          city: airport?.city || 'Unknown',
          country: airport?.country || 'Unknown',
          searchCount: dest._count.destination
        };
      });
    } catch (error) {
      logger.error('Get popular destinations error:', error);
      throw createError('Failed to get popular destinations', 500, 'DESTINATIONS_ERROR');
    }
  }

  private generateSearchId(params: FlightSearchParams): string {
    const searchString = JSON.stringify({
      origin: params.origin,
      destination: params.destination,
      departureDate: params.departureDate,
      returnDate: params.returnDate,
      passengers: params.passengers,
      class: params.class
    });
    return Buffer.from(searchString).toString('base64').slice(0, 16);
  }

  private buildSearchQuery(params: FlightSearchParams) {
    const where: any = {
      departureAirport: { code: params.origin },
      arrivalAirport: { code: params.destination },
      departureTime: {
        gte: parseISO(params.departureDate),
        lt: addMinutes(parseISO(params.departureDate), 24 * 60) // Same day
      },
      status: 'SCHEDULED',
      availableSeats: {
        gte: Object.values(params.passengers).reduce((sum, count) => sum + count, 0)
      }
    };

    if (params.maxPrice) {
      where.price = { lte: params.maxPrice };
    }

    if (params.preferredAirlines?.length) {
      where.airline = { code: { in: params.preferredAirlines } };
    }

    const orderBy: any = [];
    
    switch (params.sortBy) {
      case 'price':
        orderBy.push({ price: params.sortOrder || 'asc' });
        break;
      case 'duration':
        orderBy.push({ duration: params.sortOrder || 'asc' });
        break;
      case 'departure':
        orderBy.push({ departureTime: params.sortOrder || 'asc' });
        break;
      case 'arrival':
        orderBy.push({ arrivalTime: params.sortOrder || 'asc' });
        break;
      default:
        orderBy.push({ price: 'asc' }, { departureTime: 'asc' });
    }

    return {
      where,
      orderBy,
      skip: ((params.page || 1) - 1) * (params.limit || 20),
      take: params.limit || 20
    };
  }

  private async transformFlightsToApiFormat(flights: any[]): Promise<Flight[]> {
    return flights.map(flight => this.transformFlightToApiFormat(flight));
  }

  private transformFlightToApiFormat(flight: any): Flight {
    const seatClasses = this.groupSeatsByClass(flight.flightSeats || []);
    
    return {
      id: flight.id,
      flightNumber: flight.flightNumber,
      airline: {
        code: flight.airline.code,
        name: flight.airline.name,
        logo: flight.airline.logo
      },
      aircraft: {
        model: flight.aircraft.model,
        manufacturer: flight.aircraft.manufacturer
      },
      departure: {
        airport: {
          code: flight.departureAirport.code,
          name: flight.departureAirport.name,
          city: flight.departureAirport.city,
          country: flight.departureAirport.country,
          timezone: flight.departureAirport.timezone
        },
        time: flight.departureTime.toISOString(),
        terminal: flight.terminal,
        gate: flight.gate
      },
      arrival: {
        airport: {
          code: flight.arrivalAirport.code,
          name: flight.arrivalAirport.name,
          city: flight.arrivalAirport.city,
          country: flight.arrivalAirport.country,
          timezone: flight.arrivalAirport.timezone
        },
        time: flight.arrivalTime.toISOString()
      },
      duration: flight.duration,
      stops: 0, // Direct flights only for now
      price: {
        amount: Number(flight.price),
        currency: 'USD',
        breakdown: [
          { type: 'base_fare', label: 'Base Fare', amount: Number(flight.price) * 0.8, currency: 'USD' },
          { type: 'taxes', label: 'Taxes & Fees', amount: Number(flight.price) * 0.2, currency: 'USD' }
        ]
      },
      availableSeats: flight.availableSeats,
      seatClasses,
      amenities: ['WiFi', 'Entertainment', 'Power Outlets'],
      baggage: {
        carryOn: { included: true, weight: 7, dimensions: '56x36x23cm' },
        checked: { included: 1, weight: 23, additionalPrice: 50 }
      },
      status: flight.status.toLowerCase() as any
    };
  }

  private groupSeatsByClass(seats: any[]) {
    const classes = ['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'];
    return classes.map(cls => {
      const classSeats = seats.filter(seat => seat.class === cls);
      return {
        class: cls.toLowerCase().replace('_', '_') as any,
        price: classSeats.length > 0 ? Number(classSeats[0].price) : 0,
        availableSeats: classSeats.filter(seat => seat.isAvailable).length,
        features: this.getClassFeatures(cls)
      };
    }).filter(cls => cls.availableSeats > 0);
  }

  private getClassFeatures(seatClass: string): string[] {
    const features = {
      ECONOMY: ['Standard seat', 'Complimentary snacks'],
      PREMIUM_ECONOMY: ['Extra legroom', 'Priority boarding', 'Enhanced meal'],
      BUSINESS: ['Lie-flat seat', 'Premium dining', 'Priority check-in', 'Lounge access'],
      FIRST: ['Private suite', 'Gourmet dining', 'Dedicated concierge', 'Premium lounge']
    };
    return features[seatClass] || [];
  }

  private generateFilters(flights: Flight[]) {
    const airlines = new Map();
    const airports = new Map();
    let minPrice = Infinity, maxPrice = 0;
    let minDuration = Infinity, maxDuration = 0;
    const stops = new Map();
    const departureTimeSlots = {
      early_morning: 0, // 06:00-09:00
      morning: 0,       // 09:00-12:00
      afternoon: 0,     // 12:00-18:00
      evening: 0,       // 18:00-22:00
      night: 0          // 22:00-06:00
    };

    flights.forEach(flight => {
      // Airlines
      const airlineKey = flight.airline.code;
      airlines.set(airlineKey, {
        code: flight.airline.code,
        name: flight.airline.name,
        count: (airlines.get(airlineKey)?.count || 0) + 1
      });

      // Airports
      const depAirportKey = flight.departure.airport.code;
      airports.set(depAirportKey, {
        code: flight.departure.airport.code,
        name: flight.departure.airport.name,
        city: flight.departure.airport.city,
        count: (airports.get(depAirportKey)?.count || 0) + 1
      });

      // Price range
      minPrice = Math.min(minPrice, flight.price.amount);
      maxPrice = Math.max(maxPrice, flight.price.amount);

      // Duration range
      minDuration = Math.min(minDuration, flight.duration);
      maxDuration = Math.max(maxDuration, flight.duration);

      // Stops
      const stopCount = flight.stops;
      stops.set(stopCount, (stops.get(stopCount) || 0) + 1);

      // Departure time slots
      const depHour = new Date(flight.departure.time).getHours();
      if (depHour >= 6 && depHour < 9) departureTimeSlots.early_morning++;
      else if (depHour >= 9 && depHour < 12) departureTimeSlots.morning++;
      else if (depHour >= 12 && depHour < 18) departureTimeSlots.afternoon++;
      else if (depHour >= 18 && depHour < 22) departureTimeSlots.evening++;
      else departureTimeSlots.night++;
    });

    return {
      airlines: Array.from(airlines.values()),
      airports: Array.from(airports.values()),
      priceRange: { min: minPrice, max: maxPrice },
      durationRange: { min: minDuration, max: maxDuration },
      stops: Array.from(stops.entries()).map(([count, flightCount]) => ({
        count: Number(count),
        label: count === 0 ? 'Direct' : `${count} stop${count > 1 ? 's' : ''}`,
        flightCount
      })),
      departureTime: [
        { period: 'early_morning', label: 'Early Morning', range: '06:00-09:00', count: departureTimeSlots.early_morning },
        { period: 'morning', label: 'Morning', range: '09:00-12:00', count: departureTimeSlots.morning },
        { period: 'afternoon', label: 'Afternoon', range: '12:00-18:00', count: departureTimeSlots.afternoon },
        { period: 'evening', label: 'Evening', range: '18:00-22:00', count: departureTimeSlots.evening },
        { period: 'night', label: 'Night', range: '22:00-06:00', count: departureTimeSlots.night }
      ].filter(slot => slot.count > 0) as any
    };
  }

  private async saveSearchHistory(userId: string, params: FlightSearchParams, searchId: string) {
    try {
      await this.prisma.searchHistory.create({
        data: {
          userId,
          origin: params.origin,
          destination: params.destination,
          departureDate: parseISO(params.departureDate),
          returnDate: params.returnDate ? parseISO(params.returnDate) : null,
          passengers: Object.values(params.passengers).reduce((sum, count) => sum + count, 0),
          class: params.class
        }
      });
    } catch (error) {
      logger.error('Save search history error:', error);
      // Don't throw error, it's not critical
    }
  }

  private async updatePricesInBackground(flights: Flight[]) {
    // Simulate price updates (in real app, this would call external APIs)
    setTimeout(async () => {
      try {
        for (const flight of flights.slice(0, 5)) { // Update first 5 flights
          const priceChange = (Math.random() - 0.5) * 100; // ±$50 change
          const newPrice = Math.max(50, flight.price.amount + priceChange);
          
          if (Math.abs(priceChange) > 10) { // Only update if significant change
            await this.updateFlightPrice(flight.id, newPrice);
          }
        }
      } catch (error) {
        logger.error('Background price update error:', error);
      }
    }, 10000); // Update after 10 seconds
  }

  private generateAdvancedSearchId(params: any): string {
    const searchString = JSON.stringify({
      ...params,
      timestamp: Math.floor(Date.now() / 300000) // 5-minute window for cache efficiency
    });
    return Buffer.from(searchString).toString('base64').slice(0, 24);
  }

  private buildAdvancedSearchQuery(params: any) {
    const where: any = {
      departureAirport: { code: params.origin },
      arrivalAirport: { code: params.destination },
      departureTime: {
        gte: parseISO(params.departureDate),
        lt: addMinutes(parseISO(params.departureDate), 24 * 60)
      },
      status: 'SCHEDULED',
      availableSeats: {
        gte: Object.values(params.passengers).reduce((sum: number, count: any) => sum + count, 0)
      }
    };

    // Advanced time filters
    if (params.departureTimeRange) {
      where.departureTime = {
        ...where.departureTime,
        gte: parseISO(params.departureTimeRange.start),
        lte: parseISO(params.departureTimeRange.end)
      };
    }

    if (params.maxPrice) {
      where.price = { lte: params.maxPrice };
    }

    if (params.preferredAirlines?.length) {
      where.airline = { code: { in: params.preferredAirlines } };
    }

    if (params.aircraftTypes?.length) {
      where.aircraft = { model: { in: params.aircraftTypes } };
    }

    const orderBy: any = [];
    
    switch (params.sortBy) {
      case 'price':
        orderBy.push({ price: params.sortOrder || 'asc' });
        break;
      case 'duration':
        orderBy.push({ duration: params.sortOrder || 'asc' });
        break;
      case 'departure':
        orderBy.push({ departureTime: params.sortOrder || 'asc' });
        break;
      case 'arrival':
        orderBy.push({ arrivalTime: params.sortOrder || 'asc' });
        break;
      default:
        orderBy.push({ price: 'asc' }, { departureTime: 'asc' });
    }

    return {
      where,
      orderBy,
      skip: ((params.page || 1) - 1) * (params.limit || 20),
      take: params.limit || 20
    };
  }

  private applyAdvancedFilters(flights: Flight[], params: any): Flight[] {
    let filtered = flights;

    // Duration range filter
    if (params.durationRange) {
      filtered = filtered.filter(flight => 
        flight.duration >= params.durationRange.min && 
        flight.duration <= params.durationRange.max
      );
    }

    // Stop options filter
    if (params.stopOptions?.length) {
      filtered = filtered.filter(flight => 
        params.stopOptions.includes(flight.stops)
      );
    }

    // Amenities filter
    if (params.amenities?.length) {
      filtered = filtered.filter(flight => 
        params.amenities.every((amenity: string) => 
          flight.amenities.includes(amenity)
        )
      );
    }

    return filtered;
  }

  private generateAdvancedFilters(flights: Flight[]) {
    const baseFilters = this.generateFilters(flights);
    
    // Add advanced filter options
    const aircraftTypes = new Map();
    const amenitiesCount = new Map();
    
    flights.forEach(flight => {
      // Aircraft types
      const aircraftKey = flight.aircraft.model;
      aircraftTypes.set(aircraftKey, {
        model: flight.aircraft.model,
        manufacturer: flight.aircraft.manufacturer,
        count: (aircraftTypes.get(aircraftKey)?.count || 0) + 1
      });
      
      // Amenities
      flight.amenities.forEach(amenity => {
        amenitiesCount.set(amenity, (amenitiesCount.get(amenity) || 0) + 1);
      });
    });

    return {
      ...baseFilters,
      aircraftTypes: Array.from(aircraftTypes.values()),
      amenities: Array.from(amenitiesCount.entries()).map(([amenity, count]) => ({
        name: amenity,
        count
      }))
    };
  }

  private async saveAdvancedSearchHistory(userId: string, params: any, searchId: string) {
    try {
      await this.prisma.searchHistory.create({
        data: {
          userId,
          origin: params.origin,
          destination: params.destination,
          departureDate: parseISO(params.departureDate),
          returnDate: params.returnDate ? parseISO(params.returnDate) : null,
          passengers: Object.values(params.passengers).reduce((sum: number, count: any) => sum + count, 0),
          class: params.class,
          searchResults: {
            searchId,
            filters: params,
            timestamp: new Date().toISOString()
          }
        }
      });
    } catch (error) {
      logger.error('Save advanced search history error:', error);
    }
  }

  // Bulk operations for admin
  async bulkUpdateFlightPrices(updates: Array<{ flightId: string; price: number }>): Promise<void> {
    try {
      const operations = updates.map(update => 
        this.prisma.flight.update({
          where: { id: update.flightId },
          data: { price: update.price }
        })
      );

      await this.prisma.$transaction(operations);
      
      // Invalidate cache for updated flights
      const cacheKeys = updates.map(update => `${this.FLIGHT_CACHE_PREFIX}${update.flightId}`);
      if (cacheKeys.length > 0) {
        await this.redis.del(...cacheKeys);
      }
      
      logger.info(`Bulk updated ${updates.length} flight prices`);
    } catch (error) {
      logger.error('Bulk update flight prices error:', error);
      throw createError('Failed to bulk update flight prices', 500, 'BULK_UPDATE_ERROR');
    }
  }

  async getFlightAnalytics(flightId: string, days: number = 30) {
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      const [bookingStats, priceHistory, searchCount] = await Promise.all([
        this.prisma.booking.groupBy({
          by: ['status'],
          where: {
            flightId,
            createdAt: { gte: since }
          },
          _count: { status: true }
        }),
        this.prisma.flightPriceHistory.findMany({
          where: {
            flightId,
            timestamp: { gte: since }
          },
          orderBy: { timestamp: 'asc' }
        }),
        this.prisma.searchHistory.count({
          where: {
            searchResults: {
              path: ['flightIds'],
              array_contains: flightId
            },
            createdAt: { gte: since }
          }
        })
      ]);

      return {
        bookingStats: bookingStats.reduce((acc, stat) => {
          acc[stat.status.toLowerCase()] = stat._count.status;
          return acc;
        }, {} as Record<string, number>),
        priceHistory: priceHistory.map(p => ({
          price: Number(p.price),
          timestamp: p.timestamp.toISOString()
        })),
        searchCount,
        period: `${days} days`
      };
    } catch (error) {
      logger.error('Get flight analytics error:', error);
      throw createError('Failed to get flight analytics', 500, 'ANALYTICS_ERROR');
    }
  }
}

export default FlightService;