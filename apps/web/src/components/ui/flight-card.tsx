import * as React from 'react';
import { 
  Plane, 
  Clock, 
  Users, 
  Wifi, 
  Coffee, 
  Monitor, 
  Star,
  AlertCircle,
  CheckCircle,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Zap
} from 'lucide-react';
import { Button } from './button';
import { Badge } from './badge';
import { cn, formatCurrency, formatDuration, formatFlightTime } from '@/lib/utils';
import { Flight } from '../search/flight-results';

// Using Flight interface from flight-results.tsx

interface FlightCardProps {
  flight: Flight;
  tripType: 'round-trip' | 'one-way' | 'multi-city';
  onSelect?: (flightId: string) => void;
  onCompare?: (flightId: string) => void;
  isSelected?: boolean;
  isComparing?: boolean;
  showDetails?: boolean;
  className?: string;
}

const statusConfig = {
  'on-time': { color: 'text-success-600', icon: CheckCircle, bg: 'bg-success-50', label: 'On Time' },
  'delayed': { color: 'text-warning-600', icon: AlertCircle, bg: 'bg-warning-50', label: 'Delayed' },
  'cancelled': { color: 'text-error-600', icon: AlertCircle, bg: 'bg-error-50', label: 'Cancelled' },
  'boarding': { color: 'text-brand-600', icon: Plane, bg: 'bg-brand-50', label: 'Boarding' },
};

const classConfig = {
  'economy': { name: 'Economy', color: 'text-neutral-600' },
  'premium-economy': { name: 'Premium Economy', color: 'text-purple-600' },
  'business': { name: 'Business Class', color: 'text-warning-600' },
  'first': { name: 'First Class', color: 'text-yellow-600' },
};

export const FlightCard: React.FC<FlightCardProps> = ({
  flight,
  tripType,
  onSelect,
  onCompare,
  isSelected = false,
  isComparing = false,
  showDetails = false,
  className,
}) => {
  const [expanded, setExpanded] = React.useState(showDetails);
  const classInfo = classConfig[flight.class];
  const hasPriceChange = flight.priceChange && flight.priceChange !== 0;
  const priceDropped = hasPriceChange && flight.priceChange! < 0;
  const priceIncreased = hasPriceChange && flight.priceChange! > 0;
  
  const departureTime = new Date(flight.departure.time);
  const arrivalTime = new Date(flight.arrival.time);

  return (
    <div
      className={cn(
        'group relative rounded-xl border bg-white shadow-soft transition-all duration-200 hover:shadow-medium',
        isSelected && 'ring-2 ring-brand-500 shadow-medium',
        isComparing && 'ring-2 ring-warning-500',
        className
      )}
    >
      {/* Header Section */}
      <div className="p-4 sm:p-6">
        <div className="flex items-start justify-between">
          {/* Flight Route & Time */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-4">
                {/* Airline Logo */}
                {flight.airline.logo ? (
                  <img
                    src={flight.airline.logo}
                    alt={flight.airline.name}
                    className="w-8 h-8 rounded"
                  />
                ) : (
                  <div className="w-8 h-8 rounded bg-neutral-100 flex items-center justify-center">
                    <Plane className="w-4 h-4 text-neutral-600" />
                  </div>
                )}
                
                {/* Airline & Flight Info */}
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    {flight.airline.name}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {flight.flightNumber} • {flight.aircraft}
                  </p>
                </div>
              </div>
              
              {/* Real-time Price Change Indicator */}
              {hasPriceChange && (
                <div className={cn(
                  'flex items-center px-2 py-1 rounded-md animate-pulse',
                  priceDropped ? 'bg-success-50' : 'bg-warning-50'
                )}>
                  {priceDropped ? (
                    <TrendingDown className="w-3 h-3 mr-1 text-success-600" />
                  ) : (
                    <TrendingUp className="w-3 h-3 mr-1 text-warning-600" />
                  )}
                  <span className={cn(
                    'text-xs font-medium',
                    priceDropped ? 'text-success-600' : 'text-warning-600'
                  )}>
                    ${Math.abs(flight.priceChange!)}
                  </span>
                </div>
              )}
            </div>

            {/* Route Information */}
            <div className="flex items-center space-x-4 mb-4">
              {/* Departure */}
              <div className="text-center">
                <p className="text-2xl font-bold text-neutral-900">
                  {formatFlightTime(departureTime)}
                </p>
                <p className="text-sm font-medium text-neutral-700">
                  {flight.departure.airport.code}
                </p>
                <p className="text-xs text-neutral-500 max-w-20 truncate">
                  {flight.departure.airport.city}
                </p>
                {flight.departure.terminal && (
                  <p className="text-xs text-neutral-400">
                    Terminal {flight.departure.terminal}
                  </p>
                )}
              </div>

              {/* Flight Path */}
              <div className="flex-1 flex flex-col items-center min-w-0">
                <div className="flex items-center w-full">
                  <div className="flex-1 h-px bg-neutral-200"></div>
                  <div className="mx-2 flex flex-col items-center">
                    <Plane className="w-4 h-4 text-brand-500 rotate-90" />
                    <p className="text-xs text-neutral-500 mt-1">
                      {formatDuration(flight.duration)}
                    </p>
                  </div>
                  <div className="flex-1 h-px bg-neutral-200"></div>
                </div>
                
                {flight.stops > 0 && (
                  <p className="text-xs text-neutral-500 mt-1">
                    {flight.stops} stop{flight.stops > 1 ? 's' : ''}
                  </p>
                )}
                
                {flight.stops === 0 && (
                  <Badge variant="outline" className="text-xs mt-1 bg-success-50 text-success-700 border-success-200">
                    Nonstop
                  </Badge>
                )}
              </div>

              {/* Arrival */}
              <div className="text-center">
                <p className="text-2xl font-bold text-neutral-900">
                  {formatFlightTime(arrivalTime)}
                </p>
                <p className="text-sm font-medium text-neutral-700">
                  {flight.arrival.airport.code}
                </p>
                <p className="text-xs text-neutral-500 max-w-20 truncate">
                  {flight.arrival.airport.city}
                </p>
                {flight.arrival.terminal && (
                  <p className="text-xs text-neutral-400">
                    Terminal {flight.arrival.terminal}
                  </p>
                )}
              </div>
            </div>

            {/* Amenities & Info */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                {/* Class */}
                <Badge variant="secondary" className={classInfo.color}>
                  {classInfo.name}
                </Badge>
                
                {/* Amenities */}
                <div className="flex items-center space-x-2">
                  {flight.amenities.includes('WiFi') && (
                    <div className="flex items-center" title="WiFi Available">
                      <Wifi className="w-4 h-4 text-success-500" />
                    </div>
                  )}
                  {flight.amenities.includes('Meals') && (
                    <div className="flex items-center" title="Meals Included">
                      <Coffee className="w-4 h-4 text-success-500" />
                    </div>
                  )}
                  {flight.amenities.includes('Entertainment') && (
                    <div className="flex items-center" title="In-flight Entertainment">
                      <Monitor className="w-4 h-4 text-success-500" />
                    </div>
                  )}
                </div>
                
                {/* On-time Performance */}
                {flight.onTimePerformance && (
                  <div className="flex items-center" title="On-time Performance">
                    <Clock className="w-4 h-4 text-neutral-400 mr-1" />
                    <span className="text-sm text-neutral-600">
                      {flight.onTimePerformance}%
                    </span>
                  </div>
                )}
              </div>

              {/* Seats Available */}
              <div className="flex items-center space-x-4">
                {flight.seatsAvailable <= 5 && (
                  <div className="flex items-center text-sm text-warning-600">
                    <AlertCircle className="w-4 h-4 mr-1" />
                    <span>Only {flight.seatsAvailable} left!</span>
                  </div>
                )}
                {flight.seatsAvailable > 5 && (
                  <div className="flex items-center text-sm text-neutral-500">
                    <Users className="w-4 h-4 mr-1" />
                    <span>{flight.seatsAvailable} seats</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Price & Actions */}
          <div className="ml-6 text-right">
            <div className="mb-4">
              {hasPriceChange && flight.originalPrice && (
                <p className="text-lg text-neutral-400 line-through">
                  {formatCurrency(flight.originalPrice)}
                </p>
              )}
              <div className="flex items-center justify-end space-x-2">
                <p className={cn(
                  'text-3xl font-bold',
                  priceDropped ? 'text-success-600' : 'text-neutral-900'
                )}>
                  {formatCurrency(flight.price)}
                </p>
                {hasPriceChange && (
                  <div className="flex items-center">
                    <Zap className={cn(
                      'w-4 h-4',
                      priceDropped ? 'text-success-500' : 'text-warning-500'
                    )} />
                  </div>
                )}
              </div>
              <p className="text-sm text-neutral-500">per person</p>
            </div>

            <div className="space-y-2">
              <Button
                onClick={() => onSelect?.(flight.id)}
                variant={isSelected ? 'success' : 'default'}
                size="lg"
                className="w-full min-w-32"
              >
                {isSelected ? 'Selected' : 'Select Flight'}
              </Button>
              
              {onCompare && (
                <Button
                  onClick={() => onCompare(flight.id)}
                  variant={isComparing ? 'warning' : 'outline'}
                  size="sm"
                  className="w-full"
                >
                  {isComparing ? 'Comparing' : 'Compare'}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Details Toggle */}
        {flight.stopDetails && flight.stopDetails.length > 0 && (
          <Button
            onClick={() => setExpanded(!expanded)}
            variant="ghost"
            size="sm"
            className="w-full mt-4 text-brand-600"
            rightIcon={
              <ArrowRight 
                className={cn(
                  'w-4 h-4 transition-transform',
                  expanded ? 'rotate-90' : 'rotate-0'
                )}
              />
            }
          >
            {expanded ? 'Hide Details' : 'Show Stop Details'}
          </Button>
        )}
      </div>

      {/* Expanded Details */}
      {expanded && flight.stopDetails && flight.stopDetails.length > 0 && (
        <div className="border-t bg-neutral-50 p-4 sm:p-6 space-y-4">
          <h4 className="font-medium text-neutral-900 mb-3">Stop Details</h4>
          {flight.stopDetails.map((stop, index) => (
            <div key={index} className="flex items-center justify-between p-4 rounded-lg bg-white border">
              <div className="flex items-center space-x-4">
                <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center">
                  <span className="text-sm font-medium text-brand-600">{index + 1}</span>
                </div>
                <div>
                  <p className="font-medium text-neutral-900">
                    {stop.airport.name}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {stop.airport.city} ({stop.airport.code})
                  </p>
                </div>
              </div>
              
              <div className="text-right">
                <div className="flex items-center text-sm text-neutral-500">
                  <Clock className="w-4 h-4 mr-1" />
                  <span>{formatDuration(stop.duration)} layover</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Trust Indicators */}
      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <div className="flex items-center space-x-4">
            {flight.cancelPolicy.includes('free') && (
              <span className="text-success-600">Free cancellation</span>
            )}
            {flight.changePolicy.includes('free') && (
              <span className="text-success-600">Free changes</span>
            )}
            <span>{flight.baggage.carry} carry-on</span>
            <span>{flight.baggage.checked} checked</span>
          </div>
          
          {flight.carbonFootprint && (
            <span>CO₂: {flight.carbonFootprint}kg</span>
          )}
        </div>
      </div>
    </div>
  );
};

// Export the Flight type for use in other components
export type { Flight };