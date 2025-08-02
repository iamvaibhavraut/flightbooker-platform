'use client';

import React from 'react';
import { 
  ArrowLeftRight, 
  Calendar, 
  Users, 
  Edit3,
  Plane,
  MapPin
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn, formatFlightDate } from '@/lib/utils';

interface SearchHeaderProps {
  searchParams: {
    from: string;
    to: string;
    departDate: string;
    returnDate?: string | null;
    passengers: {
      adults: number;
      children: number;
      infants: number;
    };
    travelClass: 'economy' | 'premium-economy' | 'business' | 'first';
    tripType: 'round-trip' | 'one-way' | 'multi-city';
  };
  resultsCount: number;
  onModifySearch: () => void;
  className?: string;
}

const classLabels = {
  'economy': 'Economy',
  'premium-economy': 'Premium Economy',
  'business': 'Business',
  'first': 'First Class',
};

export const SearchHeader: React.FC<SearchHeaderProps> = ({
  searchParams,
  resultsCount,
  onModifySearch,
  className,
}) => {
  const totalPassengers = searchParams.passengers.adults + 
                          searchParams.passengers.children + 
                          searchParams.passengers.infants;

  const departDate = new Date(searchParams.departDate);
  const returnDate = searchParams.returnDate ? new Date(searchParams.returnDate) : null;

  return (
    <div className={cn('bg-white border-b border-neutral-200 shadow-sm', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between">
          {/* Search Summary */}
          <div className="flex-1">
            <div className="flex items-center space-x-6 mb-2">
              {/* Route */}
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-neutral-500" />
                <span className="text-lg font-semibold text-neutral-900">
                  {searchParams.from}
                </span>
                <ArrowLeftRight className="w-4 h-4 text-neutral-400" />
                <span className="text-lg font-semibold text-neutral-900">
                  {searchParams.to}
                </span>
              </div>

              {/* Trip Type Badge */}
              <Badge variant="outline" className="capitalize">
                {searchParams.tripType.replace('-', ' ')}
              </Badge>
            </div>

            {/* Travel Details */}
            <div className="flex items-center space-x-6 text-sm text-neutral-600">
              {/* Dates */}
              <div className="flex items-center space-x-1">
                <Calendar className="w-4 h-4" />
                <span>{formatFlightDate(departDate)}</span>
                {returnDate && (
                  <>
                    <span className="mx-1">-</span>
                    <span>{formatFlightDate(returnDate)}</span>
                  </>
                )}
              </div>

              {/* Passengers */}
              <div className="flex items-center space-x-1">
                <Users className="w-4 h-4" />
                <span>
                  {totalPassengers} passenger{totalPassengers !== 1 ? 's' : ''}
                </span>
                {searchParams.passengers.children > 0 && (
                  <span className="text-neutral-500">
                    ({searchParams.passengers.children} child{searchParams.passengers.children !== 1 ? 'ren' : ''})
                  </span>
                )}
                {searchParams.passengers.infants > 0 && (
                  <span className="text-neutral-500">
                    ({searchParams.passengers.infants} infant{searchParams.passengers.infants !== 1 ? 's' : ''})
                  </span>
                )}
              </div>

              {/* Class */}
              <div className="flex items-center space-x-1">
                <Plane className="w-4 h-4" />
                <span>{classLabels[searchParams.travelClass]}</span>
              </div>
            </div>

            {/* Results Count */}
            <div className="mt-3">
              <p className="text-sm text-neutral-600">
                <span className="font-semibold text-neutral-900">
                  {resultsCount.toLocaleString()}
                </span>
                {' '}flight{resultsCount !== 1 ? 's' : ''} found
              </p>
            </div>
          </div>

          {/* Modify Search Button */}
          <div>
            <Button
              onClick={onModifySearch}
              variant="outline"
              size="lg"
              leftIcon={<Edit3 className="w-4 h-4" />}
              className="whitespace-nowrap"
            >
              Modify Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};