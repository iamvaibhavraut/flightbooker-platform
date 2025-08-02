import { apiClient } from './client';
import { Flight } from '@/components/search/flight-results';

export interface FlightSearchParams {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  passengers: {
    adults: number;
    children: number;
    infants: number;
  };
  class: 'economy' | 'premium-economy' | 'business' | 'first';
  sortBy?: 'price' | 'duration' | 'departure';
  sortOrder?: 'asc' | 'desc';
  filters?: {
    minPrice?: number;
    maxPrice?: number;
    airlines?: string[];
    maxStops?: number;
    departureTimeRange?: string[];
    maxDuration?: number;
    amenities?: string[];
  };
  page?: number;
  limit?: number;
}

export interface FlightSearchResponse {
  flights: Flight[];
  searchId?: string;
  totalResults: number;
  availableAirlines: Array<{
    code: string;
    name: string;
    count: number;
  }>;
  priceRange: [number, number];
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface FlightDetailsResponse {
  flight: Flight;
  seatMap?: {
    available: number;
    total: number;
    layout: any; // Seat map data structure
  };
  policies: {
    cancellation: string;
    changes: string;
    baggage: {
      carry: string;
      checked: string;
    };
  };
}

export interface SeatLockRequest {
  seatIds: string[];
  ttlSeconds?: number;
}

export interface SeatLockResponse {
  lockId: string;
  expiresAt: string;
  lockedSeats: Array<{
    seatId: string;
    seatNumber: string;
    price: number;
  }>;
}

class FlightApi {
  /**
   * Search for flights with advanced filtering and sorting
   */
  async searchFlights(params: FlightSearchParams): Promise<FlightSearchResponse> {
    const queryParams = new URLSearchParams();
    
    // Required parameters
    queryParams.append('origin', params.origin);
    queryParams.append('destination', params.destination);
    queryParams.append('departureDate', params.departureDate);
    queryParams.append('adults', params.passengers.adults.toString());
    queryParams.append('children', params.passengers.children.toString());
    queryParams.append('infants', params.passengers.infants.toString());
    queryParams.append('class', params.class);
    
    // Optional parameters
    if (params.returnDate) {
      queryParams.append('returnDate', params.returnDate);
    }
    if (params.sortBy) {
      queryParams.append('sortBy', params.sortBy);
    }
    if (params.sortOrder) {
      queryParams.append('sortOrder', params.sortOrder);
    }
    if (params.page) {
      queryParams.append('page', params.page.toString());
    }
    if (params.limit) {
      queryParams.append('limit', params.limit.toString());
    }
    
    // Filters
    if (params.filters) {
      if (params.filters.minPrice) {
        queryParams.append('minPrice', params.filters.minPrice.toString());
      }
      if (params.filters.maxPrice) {
        queryParams.append('maxPrice', params.filters.maxPrice.toString());
      }
      if (params.filters.airlines && params.filters.airlines.length > 0) {
        queryParams.append('airlines', params.filters.airlines.join(','));
      }
      if (params.filters.maxStops !== undefined) {
        queryParams.append('maxStops', params.filters.maxStops.toString());
      }
      if (params.filters.departureTimeRange && params.filters.departureTimeRange.length > 0) {
        queryParams.append('departureTimeRange', params.filters.departureTimeRange.join(','));
      }
      if (params.filters.maxDuration) {
        queryParams.append('maxDuration', params.filters.maxDuration.toString());
      }
      if (params.filters.amenities && params.filters.amenities.length > 0) {
        queryParams.append('amenities', params.filters.amenities.join(','));
      }
    }
    
    return apiClient.get(`/flights/search?${queryParams}`);
  }

  /**
   * Get detailed information about a specific flight
   */
  async getFlightDetails(flightId: string): Promise<FlightDetailsResponse> {
    return apiClient.get(`/flights/${flightId}`);
  }

  /**
   * Get real-time seat availability for a flight
   */
  async getFlightSeats(flightId: string) {
    return apiClient.get(`/flights/${flightId}/seats`);
  }

  /**
   * Lock seats for booking (temporary hold)
   */
  async lockSeats(flightId: string, request: SeatLockRequest): Promise<SeatLockResponse> {
    return apiClient.post(`/flights/${flightId}/seats/lock`, request);
  }

  /**
   * Release locked seats
   */
  async releaseSeats(flightId: string, seatIds: string[]) {
    return apiClient.post(`/flights/${flightId}/seats/release`, { seatIds });
  }

  /**
   * Get flight price history for trends
   */
  async getFlightPriceHistory(flightId: string, days: number = 30) {
    return apiClient.get(`/flights/${flightId}/price-history?days=${days}`);
  }

  /**
   * Get flight analytics (on-time performance, etc.)
   */
  async getFlightAnalytics(flightId: string, days: number = 30) {
    return apiClient.get(`/flights/${flightId}/analytics?days=${days}`);
  }

  /**
   * Search flights with live streaming results
   */
  async searchFlightsLive(params: FlightSearchParams) {
    return apiClient.post('/flights/search/live', params);
  }

  /**
   * Advanced flight search with more detailed filtering
   */
  async advancedFlightSearch(params: {
    origin: string;
    destination: string;
    departureDate: string;
    passengers: { adults: number; children: number; infants: number };
    class: string;
    departureTimeRange?: {
      start: string;
      end: string;
    };
    durationRange?: {
      min: number;
      max: number;
    };
    amenities?: string[];
    aircraftTypes?: string[];
    maxPrice?: number;
  }) {
    return apiClient.post('/flights/search/advanced', params);
  }
}

export const flightApi = new FlightApi();
export default flightApi;