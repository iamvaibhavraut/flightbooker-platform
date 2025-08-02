export interface Airport {
  code: string;
  name: string;
  city: string;
  country?: string;
  terminal?: string;
  timezone?: string;
}

export interface Airline {
  code: string;
  name: string;
  logo?: string;
}

export interface Aircraft {
  model: string;
  manufacturer?: string;
  totalSeats: number;
}

export interface BaggagePolicy {
  carryOn: {
    included: number;
    maxWeight: number;
  };
  checked: {
    included: number;
    additionalFees?: Array<{
      weight: number;
      price: number;
    }>;
  };
}

export interface Route {
  stops: number;
  distance: number;
  stopAirports?: Airport[];
}

export interface BookingClass {
  fareBasis: string;
  rules: {
    refundable: boolean;
    changeable: boolean;
    changeFee?: number;
  };
}

export interface PriceBreakdown {
  baseFare: number;
  taxes: number;
  fees: number;
  total: number;
}

export interface Deal {
  type: string;
  discount: number;
  description: string;
  validUntil?: string;
}

export type FlightStatus = 'SCHEDULED' | 'DELAYED' | 'CANCELLED' | 'BOARDING' | 'DEPARTED' | 'ARRIVED';
export type CabinClass = 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';

export interface Flight {
  id: string;
  flightNumber: string;
  airline: Airline;
  aircraft: Aircraft;
  departureAirport: Airport;
  arrivalAirport: Airport;
  departureTime: Date;
  arrivalTime: Date;
  duration: number; // in minutes
  price: number;
  originalPrice?: number;
  currency: string;
  totalSeats: number;
  availableSeats: number;
  status: FlightStatus;
  cabinClass: CabinClass;
  amenities: string[];
  baggage: BaggagePolicy;
  route: Route;
  bookingClass: BookingClass;
  priceBreakdown: PriceBreakdown;
  deals?: Deal[];
  delay?: number; // delay in minutes
  waitlistAvailable?: boolean;
}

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
  cabinClass: CabinClass;
  directFlightsOnly?: boolean;
  maxStops?: number;
  preferredAirlines?: string[];
  priceRange?: {
    min: number;
    max: number;
  };
}

export interface FlightSearchResult {
  flights: Flight[];
  totalResults: number;
  filters: {
    airlines: Array<{ code: string; name: string; count: number }>;
    priceRange: { min: number; max: number };
    duration: { min: number; max: number };
    stops: Array<{ value: number; count: number }>;
    departureTime: Array<{ period: string; count: number }>;
  };
  sorting: {
    options: Array<{ value: string; label: string }>;
    current: string;
  };
}

export interface FlightCard {
  flight: Flight;
  onSelect: (flight: Flight) => void;
  selected?: boolean;
  showDetails?: boolean;
  compact?: boolean;
  showPriceAlert?: boolean;
}