'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { FlightResults } from '@/components/search/flight-results';
import { SearchFilters } from '@/components/search/search-filters';
import { SearchHeader } from '@/components/search/search-header';
import { LoadingState } from '@/components/ui/loading-states';
import { useSocket, useSocketEvent } from '@/lib/socket-context';
import { flightApi } from '@/lib/api/flights';
import { cn } from '@/lib/utils';
import { toast } from 'react-hot-toast';

interface SearchFilters {
  priceRange: [number, number];
  airlines: string[];
  stops: string[];
  departureTime: string[];
  duration: [number, number];
  amenities: string[];
}

const defaultFilters: SearchFilters = {
  priceRange: [0, 2000],
  airlines: [],
  stops: [],
  departureTime: [],
  duration: [0, 1440], // 24 hours in minutes
  amenities: [],
};

export default function SearchPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { socket, isConnected } = useSocket();
  
  const [filters, setFilters] = useState<SearchFilters>(defaultFilters);
  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'departure'>('price');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [searchId, setSearchId] = useState<string | null>(null);
  const [realTimeResults, setRealTimeResults] = useState<any[]>([]);

  // Extract search parameters
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const departDate = searchParams.get('departDate');
  const returnDate = searchParams.get('returnDate');
  const adults = parseInt(searchParams.get('adults') || '1');
  const children = parseInt(searchParams.get('children') || '0');
  const infants = parseInt(searchParams.get('infants') || '0');
  const travelClass = searchParams.get('class') || 'economy';
  const tripType = searchParams.get('tripType') || 'round-trip';

  // Search flights query
  const {
    data: searchResults,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['flights', 'search', {
      from, to, departDate, returnDate, adults, children, infants, travelClass, tripType,
      filters, sortBy, sortOrder
    }],
    queryFn: async () => {
      if (!from || !to || !departDate) {
        throw new Error('Missing required search parameters');
      }

      const response = await flightApi.searchFlights({
        origin: from,
        destination: to,
        departureDate: departDate,
        returnDate: returnDate || undefined,
        passengers: { adults, children, infants },
        class: travelClass as any,
        sortBy,
        sortOrder,
        filters: {
          minPrice: filters.priceRange[0],
          maxPrice: filters.priceRange[1],
          airlines: filters.airlines,
          maxStops: filters.stops.includes('nonstop') ? 0 : undefined,
          departureTimeRange: filters.departureTime,
          maxDuration: filters.duration[1],
          amenities: filters.amenities,
        }
      });

      if (response.searchId) {
        setSearchId(response.searchId);
      }

      return response;
    },
    enabled: !!(from && to && departDate),
    staleTime: 30000, // 30 seconds
  });

  // Listen for real-time price updates
  useSocketEvent('flight-price-update', (data: any) => {
    if (searchResults?.flights) {
      const updatedFlights = searchResults.flights.map((flight: any) => 
        flight.id === data.flightId 
          ? { ...flight, price: data.newPrice, priceChange: data.priceChange }
          : flight
      );
      setRealTimeResults(updatedFlights);
      
      if (data.priceChange < 0) {
        toast.success(`Price dropped by $${Math.abs(data.priceChange)} for ${data.route}!`);
      }
    }
  });

  // Join search room for real-time updates
  useEffect(() => {
    if (socket && isConnected && searchId) {
      socket.emit('join-search', searchId);
      return () => {
        socket.emit('leave-search', searchId);
      };
    }
  }, [socket, isConnected, searchId]);

  // Redirect to home if no search params
  useEffect(() => {
    if (!from || !to || !departDate) {
      router.push('/');
    }
  }, [from, to, departDate, router]);

  const handleFilterChange = (newFilters: Partial<SearchFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const handleSortChange = (field: typeof sortBy, order: typeof sortOrder) => {
    setSortBy(field);
    setSortOrder(order);
  };

  const displayResults = realTimeResults.length > 0 ? realTimeResults : searchResults?.flights || [];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <LoadingState 
            message="Searching for the best flights..."
            subMessage="This may take a few moments"
          />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-neutral-900 mb-4">Search Error</h2>
          <p className="text-neutral-600 mb-6">Unable to search for flights. Please try again.</p>
          <button 
            onClick={() => refetch()}
            className="bg-brand-500 text-white px-6 py-3 rounded-lg hover:bg-brand-600 transition-colors"
          >
            Retry Search
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Search Header */}
      <SearchHeader
        searchParams={{
          from: from!,
          to: to!,
          departDate: departDate!,
          returnDate,
          passengers: { adults, children, infants },
          travelClass: travelClass as any,
          tripType: tripType as any
        }}
        resultsCount={displayResults.length}
        onModifySearch={() => router.push('/')}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="lg:grid lg:grid-cols-4 lg:gap-8">
          {/* Search Filters Sidebar */}
          <div className="lg:col-span-1">
            <SearchFilters
              filters={filters}
              onFilterChange={handleFilterChange}
              availableAirlines={searchResults?.availableAirlines || []}
              priceRange={searchResults?.priceRange || [0, 2000]}
              className="sticky top-8"
            />
          </div>

          {/* Flight Results */}
          <div className="lg:col-span-3 mt-8 lg:mt-0">
            <FlightResults
              flights={displayResults}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
              tripType={tripType as any}
              isRealTime={realTimeResults.length > 0}
            />
          </div>
        </div>
      </div>
    </div>
  );
}