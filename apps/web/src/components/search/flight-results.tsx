'use client';

import React from 'react';
import { 
  ArrowUpDown, 
  Clock, 
  Plane, 
  Wifi, 
  Coffee, 
  Tv, 
  Star,
  TrendingDown,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn, formatCurrency, formatDuration, formatFlightTime } from '@/lib/utils';
import { FlightCard } from '../ui/flight-card';

export interface Flight {
  id: string;
  airline: {
    code: string;
    name: string;
    logo: string;
  };
  flightNumber: string;
  aircraft: string;
  departure: {
    airport: {
      code: string;
      name: string;
      city: string;
    };
    time: string;
    terminal?: string;
    gate?: string;
  };
  arrival: {
    airport: {
      code: string;
      name: string;
      city: string;
    };
    time: string;
    terminal?: string;
    gate?: string;
  };
  duration: number; // in minutes
  stops: number;
  stopDetails?: Array<{
    airport: { code: string; name: string; city: string };
    duration: number;
  }>;
  price: number;
  priceChange?: number;
  originalPrice?: number;
  class: 'economy' | 'premium-economy' | 'business' | 'first';
  amenities: string[];
  seatsAvailable: number;
  bookingClass: string;
  cancelPolicy: string;
  changePolicy: string;
  baggage: {
    carry: string;
    checked: string;
  };
  carbonFootprint?: number;
  onTimePerformance?: number;
}

interface FlightResultsProps {
  flights: Flight[];
  sortBy: 'price' | 'duration' | 'departure';
  sortOrder: 'asc' | 'desc';
  onSortChange: (field: 'price' | 'duration' | 'departure', order: 'asc' | 'desc') => void;
  tripType: 'round-trip' | 'one-way' | 'multi-city';
  isRealTime?: boolean;
  className?: string;
}

const sortOptions = [
  { value: 'price', label: 'Price', icon: ArrowUpDown },
  { value: 'duration', label: 'Duration', icon: Clock },
  { value: 'departure', label: 'Departure', icon: Plane },
];

const amenityIcons: Record<string, React.ElementType> = {
  WiFi: Wifi,
  Entertainment: Tv,
  Meals: Coffee,
};

export const FlightResults: React.FC<FlightResultsProps> = ({
  flights,
  sortBy,
  sortOrder,
  onSortChange,
  tripType,
  isRealTime = false,
  className,
}) => {
  const handleSortClick = (field: typeof sortBy) => {
    if (sortBy === field) {
      onSortChange(field, sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      onSortChange(field, 'asc');
    }
  };

  if (flights.length === 0) {
    return (
      <div className={cn('bg-white rounded-2xl p-8 text-center', className)}>
        <div className="max-w-md mx-auto">
          <Plane className="w-16 h-16 text-neutral-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-neutral-900 mb-2">
            No flights found
          </h3>
          <p className="text-neutral-600 mb-6">
            Try adjusting your search criteria or filters to find more options.
          </p>
          <Button variant="outline">
            Modify Search
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-6', className)}>
      {/* Sort Controls */}
      <div className="bg-white rounded-xl p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1">
            <span className="text-sm font-medium text-neutral-700">
              Sort by:
            </span>
            {sortOptions.map((option) => {
              const Icon = option.icon;
              const isActive = sortBy === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => handleSortClick(option.value as typeof sortBy)}
                  className={cn(
                    'flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-all',
                    isActive
                      ? 'bg-brand-100 text-brand-700'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{option.label}</span>
                  {isActive && (
                    <ArrowUpDown 
                      className={cn(
                        'w-3 h-3 transition-transform',
                        sortOrder === 'desc' && 'rotate-180'
                      )} 
                    />
                  )}
                </button>
              );
            })}
          </div>
          
          {isRealTime && (
            <div className="flex items-center space-x-2 text-sm text-success-600">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-success-500 rounded-full animate-pulse" />
                <div className="w-2 h-2 bg-success-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 bg-success-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
              </div>
              <span className="font-medium">Live pricing</span>
            </div>
          )}
        </div>
      </div>

      {/* Flight Cards */}
      <div className="space-y-4">
        {flights.map((flight, index) => (
          <FlightCard
            key={flight.id}
            flight={flight}
            tripType={tripType}
            className={cn(
              'animate-fade-in-up',
              `animation-delay-${index * 100}`
            )}
          />
        ))}
      </div>

      {/* Load More (for pagination) */}
      {flights.length >= 20 && (
        <div className="text-center pt-8">
          <Button variant="outline" size="lg">
            Load More Flights
          </Button>
        </div>
      )}
    </div>
  );
};