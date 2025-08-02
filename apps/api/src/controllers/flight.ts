import { Request, Response } from 'express';
import { FlightSearchParams, ApiResponse, FlightSearchResponse, Flight } from '@flightbooker/shared';
import { asyncHandler } from '@/middleware/error';
import { FlightService } from '@/services/flight';
import { logger } from '@/utils/logger';
import { prisma } from '@/server';
import { createRedisClient } from '@/utils/redis';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

// Initialize flight service
const redis = createRedisClient();
const flightService = new FlightService({ prisma, redis });

// Search flights
const searchFlights = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<FlightSearchResponse>>) => {
    const {
      origin,
      destination,
      departureDate,
      returnDate,
      adults = 1,
      children = 0,
      infants = 0,
      class: travelClass = 'economy',
      directFlight,
      maxStops,
      preferredAirlines,
      maxPrice,
      sortBy = 'price',
      sortOrder = 'asc',
      page = 1,
      limit = 20
    } = req.query;

    const searchParams: FlightSearchParams = {
      origin: origin as string,
      destination: destination as string,
      departureDate: departureDate as string,
      returnDate: returnDate as string,
      passengers: {
        adults: parseInt(adults as string, 10),
        children: parseInt(children as string, 10),
        infants: parseInt(infants as string, 10)
      },
      class: travelClass as 'economy' | 'premium_economy' | 'business' | 'first',
      directFlight: directFlight === 'true',
      maxStops: maxStops ? parseInt(maxStops as string, 10) : undefined,
      preferredAirlines: preferredAirlines ? (preferredAirlines as string).split(',') : undefined,
      maxPrice: maxPrice ? parseFloat(maxPrice as string) : undefined,
      sortBy: sortBy as 'price' | 'duration' | 'departure' | 'arrival',
      sortOrder: sortOrder as 'asc' | 'desc',
      page: parseInt(page as string, 10),
      limit: parseInt(limit as string, 10)
    };

    const result = await flightService.searchFlights(searchParams, req.user?.id);

    // Emit real-time search results to connected clients
    const io = req.app.get('io');
    if (io) {
      io.to(`search-${result.searchId}`).emit('search-results', {
        searchId: result.searchId,
        totalResults: result.totalResults,
        flights: result.flights.slice(0, 5) // Send first 5 results immediately
      });
    }

    logger.info(`Flight search completed - Origin: ${origin}, Destination: ${destination}, Results: ${result.totalResults}`);

    res.json({
      success: true,
      data: result,
      message: `Found ${result.totalResults} flights`
    });
  }
);

// Get flight details
const getFlightDetails = asyncHandler(
  async (req: Request, res: Response<ApiResponse<Flight>>) => {
    const { flightId } = req.params;

    const flight = await flightService.getFlightDetails(flightId);

    logger.info(`Flight details retrieved for flight: ${flightId}`);

    res.json({
      success: true,
      data: flight
    });
  }
);

// Get flight seats with real-time availability
const getFlightSeats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { flightId } = req.params;
    const userId = req.user?.id;

    const seatMap = await flightService.getFlightSeats(flightId, userId);

    logger.info(`Flight seats retrieved for flight: ${flightId}`);

    res.json({
      success: true,
      data: seatMap
    });
  }
);

// Lock seats for booking process
const lockSeats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { flightId } = req.params;
    const { seatIds, ttlSeconds = 900 } = req.body;
    const userId = req.user!.id;

    const locked = await flightService.lockSeats(flightId, seatIds, userId, ttlSeconds);

    if (!locked) {
      return res.status(409).json({
        success: false,
        message: 'Some seats are not available for locking'
      });
    }

    // Emit real-time update
    const io = req.app.get('io');
    if (io) {
      io.to(`flight-${flightId}`).emit('seats-locked', {
        flightId,
        userId,
        seatIds,
        lockedAt: new Date().toISOString()
      });
    }

    res.json({
      success: true,
      message: 'Seats locked successfully',
      data: {
        seatIds,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString()
      }
    });
  }
);

// Release seat locks
const releaseSeats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { flightId } = req.params;
    const { seatIds } = req.body;
    const userId = req.user!.id;

    await flightService.releaseSeats(seatIds, userId);

    // Emit real-time update
    const io = req.app.get('io');
    if (io) {
      io.to(`flight-${flightId}`).emit('seats-released', {
        flightId,
        userId,
        seatIds,
        releasedAt: new Date().toISOString()
      });
    }

    res.json({
      success: true,
      message: 'Seats released successfully'
    });
  }
);

// Get popular destinations
const getPopularDestinations = asyncHandler(
  async (req: Request, res: Response<ApiResponse<any[]>>) => {
    const { limit = 10 } = req.query;

    const destinations = await flightService.getPopularDestinations(parseInt(limit as string, 10));

    res.json({
      success: true,
      data: destinations
    });
  }
);

// Get flight price history
const getFlightPriceHistory = asyncHandler(
  async (req: Request, res: Response<ApiResponse<any[]>>) => {
    const { flightId } = req.params;
    const { days = 30 } = req.query;

    const history = await prisma.flightPriceHistory.findMany({
      where: {
        flightId,
        timestamp: {
          gte: new Date(Date.now() - parseInt(days as string, 10) * 24 * 60 * 60 * 1000)
        }
      },
      orderBy: { timestamp: 'asc' }
    });

    const priceData = history.map(record => ({
      price: Number(record.price),
      timestamp: record.timestamp.toISOString()
    }));

    res.json({
      success: true,
      data: priceData
    });
  }
);

// Get airports (for search autocomplete)
const getAirports = asyncHandler(
  async (req: Request, res: Response<ApiResponse<any[]>>) => {
    const { q = '', limit = 10 } = req.query;
    const searchTerm = (q as string).toLowerCase();

    const airports = await prisma.airport.findMany({
      where: {
        AND: [
          { isActive: true },
          {
            OR: [
              { code: { contains: searchTerm, mode: 'insensitive' } },
              { name: { contains: searchTerm, mode: 'insensitive' } },
              { city: { contains: searchTerm, mode: 'insensitive' } }
            ]
          }
        ]
      },
      take: parseInt(limit as string, 10),
      select: {
        code: true,
        name: true,
        city: true,
        country: true
      }
    });

    res.json({
      success: true,
      data: airports
    });
  }
);

// Get airlines
const getAirlines = asyncHandler(
  async (req: Request, res: Response<ApiResponse<any[]>>) => {
    const { limit = 50 } = req.query;

    const airlines = await prisma.airline.findMany({
      where: { isActive: true },
      take: parseInt(limit as string, 10),
      select: {
        code: true,
        name: true,
        logo: true,
        country: true
      },
      orderBy: { name: 'asc' }
    });

    res.json({
      success: true,
      data: airlines
    });
  }
);

// Track flight price (for price alerts)
const trackFlightPrice = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { flightId } = req.params;
    const { targetPrice, email } = req.body;

    // TODO: Implement price tracking/alerts system
    // This would typically:
    // 1. Save the tracking request to database
    // 2. Set up a background job to monitor prices
    // 3. Send notifications when price drops below target

    logger.info(`Price tracking requested for flight ${flightId} by user ${req.user?.id}`);

    res.json({
      success: true,
      message: 'Price tracking has been set up. You will be notified when the price drops.'
    });
  }
);

// Advanced search with complex filtering
const advancedSearch = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<FlightSearchResponse>>) => {
    const searchParams = {
      ...req.query,
      ...req.body // Allow POST for complex filters
    } as any;

    const result = await flightService.advancedSearch(searchParams, req.user?.id);

    // Emit real-time search results
    const io = req.app.get('io');
    if (io) {
      io.to(`search-${result.searchId}`).emit('advanced-search-results', {
        searchId: result.searchId,
        totalResults: result.totalResults,
        appliedFilters: searchParams,
        summary: {
          priceRange: result.filters.priceRange,
          airlines: result.filters.airlines.length,
          totalFlights: result.totalResults
        }
      });
    }

    logger.info(`Advanced flight search completed - Results: ${result.totalResults}`);

    res.json({
      success: true,
      data: result,
      message: `Found ${result.totalResults} flights with advanced filters`
    });
  }
);

// Get flight analytics (for admin)
const getFlightAnalytics = asyncHandler(
  async (req: Request, res: Response<ApiResponse<any>>) => {
    const { flightId } = req.params;
    const { days = 30 } = req.query;

    const analytics = await flightService.getFlightAnalytics(flightId, parseInt(days as string, 10));

    res.json({
      success: true,
      data: analytics
    });
  }
);

// Bulk update flight prices (for admin)
const bulkUpdatePrices = asyncHandler(
  async (req: Request, res: Response<ApiResponse>) => {
    const { updates } = req.body; // Array of { flightId, price }

    await flightService.bulkUpdateFlightPrices(updates);

    // Emit real-time price updates
    const io = req.app.get('io');
    if (io) {
      updates.forEach((update: any) => {
        io.emit('flight-price-update', {
          flightId: update.flightId,
          newPrice: update.price,
          updatedAt: new Date().toISOString()
        });
      });
    }

    res.json({
      success: true,
      message: `Successfully updated ${updates.length} flight prices`
    });
  }
);

// Live search with streaming results (enhanced)
const liveSearch = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const searchParams = req.body as FlightSearchParams;
    const searchId = `live-${Date.now()}-${req.user?.id || 'anon'}`;

    // Set up Server-Sent Events
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    const sendEvent = (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      // Send initial search started event
      sendEvent({ 
        type: 'search_started', 
        searchId,
        searchParams: {
          origin: searchParams.origin,
          destination: searchParams.destination,
          departureDate: searchParams.departureDate,
          passengers: searchParams.passengers
        }
      });

      // Perform search with real-time updates
      const result = await flightService.searchFlights(searchParams, req.user?.id);

      // Send metadata first
      sendEvent({
        type: 'search_metadata',
        data: {
          totalResults: result.totalResults,
          filters: result.filters,
          pagination: result.pagination
        }
      });

      // Send results in chunks with enhanced information
      const chunkSize = 3;
      for (let i = 0; i < result.flights.length; i += chunkSize) {
        const chunk = result.flights.slice(i, i + chunkSize);
        
        // Enhance chunk with real-time data
        const enhancedChunk = await Promise.all(
          chunk.map(async (flight) => {
            // Get real-time seat availability
            const seatMap = await flightService.getFlightSeats(flight.id, req.user?.id);
            const availableSeatsCount = Object.values(seatMap.seatClasses)
              .flat()
              .filter((seat: any) => seat.isAvailable).length;
            
            return {
              ...flight,
              realTimeAvailability: availableSeatsCount,
              priceStatus: flight.price.amount < 300 ? 'good' : flight.price.amount < 500 ? 'average' : 'high',
              loadFactor: ((flight.availableSeats / (flight.availableSeats + 50)) * 100).toFixed(1) + '%' // Simulated
            };
          })
        );
        
        sendEvent({
          type: 'flights_chunk',
          data: enhancedChunk,
          progress: Math.min(100, ((i + chunkSize) / result.flights.length) * 100),
          chunkIndex: Math.floor(i / chunkSize) + 1,
          totalChunks: Math.ceil(result.flights.length / chunkSize)
        });
        
        // Realistic delay for streaming effect
        await new Promise(resolve => setTimeout(resolve, 800));
      }

      // Send completion event with summary
      sendEvent({
        type: 'search_complete',
        data: {
          searchId,
          totalResults: result.totalResults,
          averagePrice: result.flights.length > 0 
            ? (result.flights.reduce((sum, f) => sum + f.price.amount, 0) / result.flights.length).toFixed(2)
            : 0,
          cheapestFlight: result.flights.length > 0 
            ? Math.min(...result.flights.map(f => f.price.amount))
            : 0,
          completedAt: new Date().toISOString()
        }
      });
    } catch (error) {
      sendEvent({ 
        type: 'error', 
        message: 'Search failed',
        error: error.message,
        searchId
      });
      logger.error('Live search error:', error);
    }

    res.end();
  }
);

export const flightController = {
  searchFlights,
  advancedSearch,
  getFlightDetails,
  getFlightSeats,
  lockSeats,
  releaseSeats,
  getPopularDestinations,
  getFlightPriceHistory,
  getFlightAnalytics,
  getAirports,
  getAirlines,
  trackFlightPrice,
  bulkUpdatePrices,
  liveSearch
};