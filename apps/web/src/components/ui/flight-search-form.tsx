import * as React from 'react';
import { 
  Plane, 
  Calendar, 
  Users, 
  ArrowLeftRight, 
  MapPin,
  Plus,
  Minus,
  Search
} from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
}

export interface Passenger {
  adults: number;
  children: number;
  infants: number;
}

export interface FlightSearchParams {
  from: Airport | null;
  to: Airport | null;
  departDate: Date | null;
  returnDate: Date | null;
  passengers: Passenger;
  travelClass: 'economy' | 'premium-economy' | 'business' | 'first';
  tripType: 'round-trip' | 'one-way' | 'multi-city';
}

interface FlightSearchFormProps {
  onSearch: (params: FlightSearchParams) => void;
  loading?: boolean;
  popularDestinations?: Airport[];
  className?: string;
}

const travelClasses = [
  { value: 'economy', label: 'Economy' },
  { value: 'premium-economy', label: 'Premium Economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First Class' },
] as const;

const tripTypes = [
  { value: 'round-trip', label: 'Round Trip' },
  { value: 'one-way', label: 'One Way' },
  { value: 'multi-city', label: 'Multi-city' },
] as const;

export const FlightSearchForm: React.FC<FlightSearchFormProps> = ({
  onSearch,
  loading = false,
  popularDestinations = [],
  className,
}) => {
  const [searchParams, setSearchParams] = React.useState<FlightSearchParams>({
    from: null,
    to: null,
    departDate: null,
    returnDate: null,
    passengers: {
      adults: 1,
      children: 0,
      infants: 0,
    },
    travelClass: 'economy',
    tripType: 'round-trip',
  });

  const [showPassengerDropdown, setShowPassengerDropdown] = React.useState(false);
  const [showClassDropdown, setShowClassDropdown] = React.useState(false);

  const updatePassengers = (type: keyof Passenger, delta: number) => {
    setSearchParams(prev => ({
      ...prev,
      passengers: {
        ...prev.passengers,
        [type]: Math.max(0, prev.passengers[type] + delta),
      },
    }));
  };

  const swapLocations = () => {
    setSearchParams(prev => ({
      ...prev,
      from: prev.to,
      to: prev.from,
    }));
  };

  const handleSearch = () => {
    if (searchParams.from && searchParams.to && searchParams.departDate) {
      onSearch(searchParams);
    }
  };

  const totalPassengers = searchParams.passengers.adults + 
                          searchParams.passengers.children + 
                          searchParams.passengers.infants;

  const isSearchValid = searchParams.from && 
                       searchParams.to && 
                       searchParams.departDate &&
                       (searchParams.tripType === 'one-way' || searchParams.returnDate);

  return (
    <div className={cn(
      'bg-white rounded-2xl shadow-strong p-6 space-y-6',
      className
    )}>
      {/* Trip Type Selection */}
      <div className="flex space-x-1 bg-neutral-100 rounded-lg p-1">
        {tripTypes.map((type) => (
          <button
            key={type.value}
            onClick={() => setSearchParams(prev => ({ ...prev, tripType: type.value }))}
            className={cn(
              'flex-1 py-2 px-4 text-sm font-medium rounded-md transition-all',
              searchParams.tripType === type.value
                ? 'bg-white text-brand-600 shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            )}
          >
            {type.label}
          </button>
        ))}
      </div>\n\n      {/* Location Selection */}\n      <div className=\"space-y-4\">\n        {/* From/To Container */}\n        <div className=\"relative\">\n          <div className=\"grid grid-cols-1 sm:grid-cols-2 gap-4\">\n            {/* From Location */}\n            <div className=\"relative\">\n              <label className=\"block text-sm font-medium text-neutral-700 mb-2\">\n                From\n              </label>\n              <div className=\"relative\">\n                <MapPin className=\"absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400\" />\n                <input\n                  type=\"text\"\n                  placeholder=\"Departure city or airport\"\n                  value={searchParams.from?.city || ''}\n                  className=\"w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all\"\n                  readOnly\n                />\n              </div>\n            </div>\n\n            {/* To Location */}\n            <div className=\"relative\">\n              <label className=\"block text-sm font-medium text-neutral-700 mb-2\">\n                To\n              </label>\n              <div className=\"relative\">\n                <MapPin className=\"absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400\" />\n                <input\n                  type=\"text\"\n                  placeholder=\"Destination city or airport\"\n                  value={searchParams.to?.city || ''}\n                  className=\"w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all\"\n                  readOnly\n                />\n              </div>\n            </div>\n          </div>\n\n          {/* Swap Button */}\n          <Button\n            onClick={swapLocations}\n            variant=\"outline\"\n            size=\"sm\"\n            className=\"absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-10 bg-white border-2 shadow-md hover:shadow-lg\"\n          >\n            <ArrowLeftRight className=\"w-4 h-4\" />\n          </Button>\n        </div>\n\n        {/* Popular Destinations */}\n        {popularDestinations.length > 0 && (\n          <div>\n            <p className=\"text-sm font-medium text-neutral-700 mb-3\">Popular destinations</p>\n            <div className=\"flex flex-wrap gap-2\">\n              {popularDestinations.slice(0, 6).map((destination) => (\n                <button\n                  key={destination.code}\n                  onClick={() => setSearchParams(prev => ({ ...prev, to: destination }))}\n                  className=\"px-3 py-1.5 text-sm bg-neutral-100 hover:bg-brand-50 hover:text-brand-600 rounded-full transition-colors\"\n                >\n                  {destination.city}\n                </button>\n              ))}\n            </div>\n          </div>\n        )}\n      </div>\n\n      {/* Date Selection */}\n      <div className=\"grid grid-cols-1 sm:grid-cols-2 gap-4\">\n        {/* Departure Date */}\n        <div>\n          <label className=\"block text-sm font-medium text-neutral-700 mb-2\">\n            Departure\n          </label>\n          <div className=\"relative\">\n            <Calendar className=\"absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400\" />\n            <input\n              type=\"date\"\n              value={searchParams.departDate?.toISOString().split('T')[0] || ''}\n              onChange={(e) => setSearchParams(prev => ({\n                ...prev,\n                departDate: e.target.value ? new Date(e.target.value) : null\n              }))}\n              className=\"w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all\"\n              min={new Date().toISOString().split('T')[0]}\n            />\n          </div>\n        </div>\n\n        {/* Return Date */}\n        {searchParams.tripType === 'round-trip' && (\n          <div>\n            <label className=\"block text-sm font-medium text-neutral-700 mb-2\">\n              Return\n            </label>\n            <div className=\"relative\">\n              <Calendar className=\"absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400\" />\n              <input\n                type=\"date\"\n                value={searchParams.returnDate?.toISOString().split('T')[0] || ''}\n                onChange={(e) => setSearchParams(prev => ({\n                  ...prev,\n                  returnDate: e.target.value ? new Date(e.target.value) : null\n                }))}\n                className=\"w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all\"\n                min={searchParams.departDate?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0]}\n              />\n            </div>\n          </div>\n        )}\n      </div>\n\n      {/* Passengers and Class */}\n      <div className=\"grid grid-cols-1 sm:grid-cols-2 gap-4\">\n        {/* Passengers */}\n        <div className=\"relative\">\n          <label className=\"block text-sm font-medium text-neutral-700 mb-2\">\n            Passengers\n          </label>\n          <button\n            onClick={() => setShowPassengerDropdown(!showPassengerDropdown)}\n            className=\"w-full flex items-center justify-between pl-10 pr-4 py-3 border border-neutral-300 rounded-lg hover:border-neutral-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all text-left\"\n          >\n            <Users className=\"absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400\" />\n            <span>\n              {totalPassengers} passenger{totalPassengers !== 1 ? 's' : ''}\n            </span>\n          </button>\n\n          {showPassengerDropdown && (\n            <div className=\"absolute top-full left-0 right-0 mt-2 bg-white border border-neutral-200 rounded-lg shadow-lg z-20 p-4 space-y-4\">\n              {/* Adults */}\n              <div className=\"flex items-center justify-between\">\n                <div>\n                  <p className=\"font-medium text-neutral-900\">Adults</p>\n                  <p className=\"text-sm text-neutral-500\">12+ years</p>\n                </div>\n                <div className=\"flex items-center space-x-3\">\n                  <Button\n                    variant=\"outline\"\n                    size=\"sm\"\n                    onClick={() => updatePassengers('adults', -1)}\n                    disabled={searchParams.passengers.adults <= 1}\n                  >\n                    <Minus className=\"w-4 h-4\" />\n                  </Button>\n                  <span className=\"w-8 text-center font-medium\">\n                    {searchParams.passengers.adults}\n                  </span>\n                  <Button\n                    variant=\"outline\"\n                    size=\"sm\"\n                    onClick={() => updatePassengers('adults', 1)}\n                  >\n                    <Plus className=\"w-4 h-4\" />\n                  </Button>\n                </div>\n              </div>\n\n              {/* Children */}\n              <div className=\"flex items-center justify-between\">\n                <div>\n                  <p className=\"font-medium text-neutral-900\">Children</p>\n                  <p className=\"text-sm text-neutral-500\">2-11 years</p>\n                </div>\n                <div className=\"flex items-center space-x-3\">\n                  <Button\n                    variant=\"outline\"\n                    size=\"sm\"\n                    onClick={() => updatePassengers('children', -1)}\n                    disabled={searchParams.passengers.children <= 0}\n                  >\n                    <Minus className=\"w-4 h-4\" />\n                  </Button>\n                  <span className=\"w-8 text-center font-medium\">\n                    {searchParams.passengers.children}\n                  </span>\n                  <Button\n                    variant=\"outline\"\n                    size=\"sm\"\n                    onClick={() => updatePassengers('children', 1)}\n                  >\n                    <Plus className=\"w-4 h-4\" />\n                  </Button>\n                </div>\n              </div>\n\n              {/* Infants */}\n              <div className=\"flex items-center justify-between\">\n                <div>\n                  <p className=\"font-medium text-neutral-900\">Infants</p>\n                  <p className=\"text-sm text-neutral-500\">Under 2 years</p>\n                </div>\n                <div className=\"flex items-center space-x-3\">\n                  <Button\n                    variant=\"outline\"\n                    size=\"sm\"\n                    onClick={() => updatePassengers('infants', -1)}\n                    disabled={searchParams.passengers.infants <= 0}\n                  >\n                    <Minus className=\"w-4 h-4\" />\n                  </Button>\n                  <span className=\"w-8 text-center font-medium\">\n                    {searchParams.passengers.infants}\n                  </span>\n                  <Button\n                    variant=\"outline\"\n                    size=\"sm\"\n                    onClick={() => updatePassengers('infants', 1)}\n                  >\n                    <Plus className=\"w-4 h-4\" />\n                  </Button>\n                </div>\n              </div>\n\n              <Button\n                onClick={() => setShowPassengerDropdown(false)}\n                variant=\"outline\"\n                size=\"sm\"\n                className=\"w-full\"\n              >\n                Done\n              </Button>\n            </div>\n          )}\n        </div>\n\n        {/* Travel Class */}\n        <div className=\"relative\">\n          <label className=\"block text-sm font-medium text-neutral-700 mb-2\">\n            Class\n          </label>\n          <button\n            onClick={() => setShowClassDropdown(!showClassDropdown)}\n            className=\"w-full flex items-center justify-between pl-10 pr-4 py-3 border border-neutral-300 rounded-lg hover:border-neutral-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all text-left\"\n          >\n            <Plane className=\"absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400\" />\n            <span>\n              {travelClasses.find(c => c.value === searchParams.travelClass)?.label}\n            </span>\n          </button>\n\n          {showClassDropdown && (\n            <div className=\"absolute top-full left-0 right-0 mt-2 bg-white border border-neutral-200 rounded-lg shadow-lg z-20 overflow-hidden\">\n              {travelClasses.map((travelClass) => (\n                <button\n                  key={travelClass.value}\n                  onClick={() => {\n                    setSearchParams(prev => ({ ...prev, travelClass: travelClass.value }));\n                    setShowClassDropdown(false);\n                  }}\n                  className={cn(\n                    'w-full px-4 py-3 text-left hover:bg-neutral-50 transition-colors',\n                    searchParams.travelClass === travelClass.value && 'bg-brand-50 text-brand-600'\n                  )}\n                >\n                  {travelClass.label}\n                </button>\n              ))}\n            </div>\n          )}\n        </div>\n      </div>\n\n      {/* Search Button */}\n      <Button\n        onClick={handleSearch}\n        size=\"lg\"\n        className=\"w-full\"\n        disabled={!isSearchValid || loading}\n        loading={loading}\n        loadingText=\"Searching flights...\"\n        leftIcon={<Search className=\"w-5 h-5\" />}\n      >\n        Search Flights\n      </Button>\n\n      {/* Trust Indicators */}\n      <div className=\"flex items-center justify-center space-x-6 text-xs text-neutral-500\">\n        <span className=\"flex items-center\">\n          <div className=\"w-2 h-2 bg-success-500 rounded-full mr-2\" />\n          No booking fees\n        </span>\n        <span className=\"flex items-center\">\n          <div className=\"w-2 h-2 bg-success-500 rounded-full mr-2\" />\n          Price match guarantee\n        </span>\n        <span className=\"flex items-center\">\n          <div className=\"w-2 h-2 bg-success-500 rounded-full mr-2\" />\n          24/7 support\n        </span>\n      </div>\n    </div>\n  );\n};