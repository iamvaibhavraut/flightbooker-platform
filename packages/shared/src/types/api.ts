// Flight Search Types (kept for backward compatibility)

export interface FlightSearchResponse {
  flights: Flight[];
  totalResults: number;
  searchId: string;
  filters: SearchFilters;
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface Flight {
  id: string;
  flightNumber: string;
  airline: {
    code: string;
    name: string;
    logo?: string;
  };
  aircraft: {
    model: string;
    manufacturer: string;
  };
  departure: {
    airport: Airport;
    time: string;
    terminal?: string;
    gate?: string;
  };
  arrival: {
    airport: Airport;
    time: string;
    terminal?: string;
    gate?: string;
  };
  duration: number; // in minutes
  stops: number;
  price: {
    amount: number;
    currency: string;
    breakdown: PriceBreakdown[];
  };
  availableSeats: number;
  seatClasses: SeatClass[];
  amenities: string[];
  baggage: BaggageInfo;
  status: 'scheduled' | 'delayed' | 'cancelled' | 'boarding' | 'departed' | 'arrived';
}

export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
}

export interface SeatClass {
  class: 'economy' | 'premium_economy' | 'business' | 'first';
  price: number;
  availableSeats: number;
  features: string[];
}

export interface PriceBreakdown {
  type: 'base_fare' | 'taxes' | 'fees' | 'baggage';
  label: string;
  amount: number;
  currency: string;
}

export interface BaggageInfo {
  carryOn: {
    included: boolean;
    weight?: number;
    dimensions?: string;
    price?: number;
  };
  checked: {
    included: number;
    weight?: number;
    additionalPrice?: number;
  };
}

export interface SearchFilters {
  airlines: Array<{
    code: string;
    name: string;
    count: number;
  }>;
  airports: Array<{
    code: string;
    name: string;
    city: string;
    count: number;
  }>;
  priceRange: {
    min: number;
    max: number;
  };
  durationRange: {
    min: number;
    max: number;
  };
  stops: Array<{
    count: number;
    label: string;
    flightCount: number;
  }>;
  departureTime: Array<{
    period: 'early_morning' | 'morning' | 'afternoon' | 'evening' | 'night';
    label: string;
    range: string;
    count: number;
  }>;
}

// Booking Types
export interface BookingRequest {
  flightId: string;
  passengers: PassengerInfo[];
  seatSelections?: SeatSelection[];
  contactInfo: ContactInfo;
  paymentMethodId?: string;
  specialRequests?: string;
}

// Extended FlightSearchParams with pagination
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
  class: 'economy' | 'premium_economy' | 'business' | 'first';
  directFlight?: boolean;
  maxStops?: number;
  preferredAirlines?: string[];
  maxPrice?: number;
  sortBy?: 'price' | 'duration' | 'departure' | 'arrival';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PassengerInfo {
  type: 'adult' | 'child' | 'infant';
  title: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  passportNumber?: string;
  passportExpiry?: string;
  nationality: string;
  specialRequests?: string;
}

export interface SeatSelection {
  passengerId?: string;
  seatId: string;
  seatNumber: string;
  class: 'economy' | 'premium_economy' | 'business' | 'first';
  price: number;
}

export interface ContactInfo {
  email: string;
  phone: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
}

export interface Booking {
  id: string;
  bookingReference: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  flight: Flight;
  passengers: PassengerInfo[];
  seats: SeatSelection[];
  totalAmount: number;
  currency: string;
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
  contactInfo: ContactInfo;
  createdAt: string;
  updatedAt: string;
}

// User Types
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dateOfBirth?: string;
  role: 'user' | 'admin' | 'super_admin';
  isVerified: boolean;
  profile?: UserProfile;
  preferences?: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  avatar?: string;
  passportNumber?: string;
  passportExpiry?: string;
  nationality?: string;
  frequentFlyerNumber?: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  travelPreferences?: {
    seatPreference?: 'window' | 'aisle' | 'middle';
    mealPreference?: string;
    specialAssistance?: string[];
  };
}

export interface UserPreferences {
  seatPreference?: 'window' | 'aisle' | 'middle';
  mealPreference?: string;
  classPreference?: 'economy' | 'premium_economy' | 'business' | 'first';
  emailNotifications: boolean;
  smsNotifications: boolean;
}

// Authentication Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dateOfBirth?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Array<{
    field?: string;
    message: string;
  }>;
  meta?: {
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    filters?: any;
  };
}

export interface ApiError {
  message: string;
  code?: string;
  status?: number;
  details?: any;
}

// Payment Types
export interface PaymentIntent {
  id: string;
  clientSecret: string;
  amount: number;
  currency: string;
  status: string;
}

export interface PaymentMethod {
  id: string;
  type: string;
  card?: {
    brand: string;
    last4: string;
    expiryMonth: number;
    expiryYear: number;
  };
  isDefault: boolean;
}

// Socket Events
export interface SocketEvents {
  // Flight search real-time updates
  'flight-price-update': {
    flightId: string;
    newPrice: number;
    priceChange: number;
  };
  
  'flight-availability-update': {
    flightId: string;
    availableSeats: number;
  };
  
  'flight-status-update': {
    flightId: string;
    status: string;
    delay?: number;
    gate?: string;
  };
  
  // Booking updates
  'booking-status-update': {
    bookingId: string;
    status: string;
    message?: string;
  };
  
  'payment-status-update': {
    bookingId: string;
    paymentStatus: string;
    message?: string;
  };
}