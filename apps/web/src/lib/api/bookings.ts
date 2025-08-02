import { apiClient } from './client';
import { BookingData } from '@/app/booking/page';

export interface BookingCreateRequest {
  flightId: string;
  passengers: Array<{
    type: 'adult' | 'child' | 'infant';
    title: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: 'male' | 'female' | 'other';
    nationality: string;
    passportNumber?: string;
    passportExpiry?: string;
    knownTravelerNumber?: string;
    redressNumber?: string;
  }>;
  seatSelections: Array<{
    seatId: string;
    seatNumber: string;
    class: string;
    price: number;
    passengerId: string;
  }>;
  contactInfo: {
    email: string;
    phone: string;
    emergencyContact?: {
      name: string;
      phone: string;
      relationship: string;
    };
  };
  preferences?: {
    mealPreferences?: string[];
    specialRequests?: string;
    frequentFlyerNumbers?: Record<string, string>;
  };
  insurance?: {
    selected: boolean;
    type?: string;
    cost?: number;
  };
  paymentMethodId: string;
}

export interface BookingResponse {
  id: string;
  bookingReference: string;
  status: 'confirmed' | 'pending' | 'cancelled';
  totalAmount: number;
  currency: string;
  createdAt: string;
  flights: any[];
  passengers: any[];
  paymentStatus: 'paid' | 'pending' | 'failed';
  tickets: Array<{
    passengerId: string;
    ticketNumber: string;
    downloadUrl: string;
  }>;
}

export interface UserBookingsResponse {
  bookings: any[];
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface UserStatsResponse {
  totalBookings: number;
  upcomingTrips: number;
  totalSpent: number;
  milesEarned: number;
  favoriteDestinations: Array<{
    destination: string;
    count: number;
  }>;
  bookingTrends: Array<{
    month: string;
    bookings: number;
    amount: number;
  }>;
}

class BookingApi {
  /**
   * Create a new booking
   */
  async createBooking(bookingData: BookingCreateRequest): Promise<BookingResponse> {
    return apiClient.post('/bookings', bookingData);
  }

  /**
   * Validate booking data before creation
   */
  async validateBooking(bookingData: Partial<BookingCreateRequest>) {
    return apiClient.post('/bookings/validate', bookingData);
  }

  /**
   * Get user's bookings with filtering and pagination
   */
  async getUserBookings(params: {
    status?: 'confirmed' | 'pending' | 'cancelled' | 'completed';
    startDate?: string;
    endDate?: string;
    flightNumber?: string;
    destination?: string;
    minAmount?: number;
    maxAmount?: number;
    page?: number;
    limit?: number;
  } = {}): Promise<UserBookingsResponse> {
    const queryParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, value.toString());
      }
    });
    
    return apiClient.get(`/bookings?${queryParams}`);
  }

  /**
   * Get specific booking details
   */
  async getBooking(bookingId: string): Promise<BookingResponse> {
    return apiClient.get(`/bookings/${bookingId}`);
  }

  /**
   * Cancel a booking
   */
  async cancelBooking(bookingId: string, reason?: string) {
    return apiClient.post(`/bookings/${bookingId}/cancel`, { reason });
  }

  /**
   * Modify a booking
   */
  async modifyBooking(bookingId: string, modifications: any) {
    return apiClient.put(`/bookings/${bookingId}`, modifications);
  }

  /**
   * Get user booking statistics
   */
  async getUserStats(days: number = 365): Promise<UserStatsResponse> {
    return apiClient.get(`/bookings/stats?days=${days}`);
  }

  /**
   * Download booking ticket/confirmation
   */
  async downloadTicket(bookingId: string, format: 'pdf' | 'email' = 'pdf') {
    return apiClient.get(`/bookings/${bookingId}/ticket?format=${format}`);
  }

  /**
   * Check-in for a flight
   */
  async checkIn(bookingId: string, flightId: string, passengerIds: string[]) {
    return apiClient.post(`/bookings/${bookingId}/checkin`, {
      flightId,
      passengerIds
    });
  }

  /**
   * Get real-time booking updates stream
   */
  async getBookingUpdatesStream() {
    // This would typically connect to Server-Sent Events
    return apiClient.get('/bookings/updates/stream');
  }

  /**
   * Add special requests to existing booking
   */
  async addSpecialRequest(bookingId: string, request: {
    type: 'meal' | 'accessibility' | 'seat' | 'other';
    description: string;
    passengerId?: string;
  }) {
    return apiClient.post(`/bookings/${bookingId}/requests`, request);
  }

  /**
   * Get booking change options
   */
  async getChangeOptions(bookingId: string) {
    return apiClient.get(`/bookings/${bookingId}/change-options`);
  }

  /**
   * Get refund options
   */
  async getRefundOptions(bookingId: string) {
    return apiClient.get(`/bookings/${bookingId}/refund-options`);
  }

  /**
   * Process a refund
   */
  async processRefund(bookingId: string, refundData: {
    amount?: number;
    reason: string;
    refundMethod: 'original' | 'credit';
  }) {
    return apiClient.post(`/bookings/${bookingId}/refund`, refundData);
  }

  /**
   * Get booking analytics for admin
   */
  async getBookingAnalytics(params: {
    startDate?: string;
    endDate?: string;
    groupBy?: 'day' | 'week' | 'month';
  } = {}) {
    const queryParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, value.toString());
      }
    });
    
    return apiClient.get(`/admin/bookings/analytics?${queryParams}`);
  }

  /**
   * Bulk operations for admin
   */
  async bulkUpdateBookings(updates: Array<{
    bookingId: string;
    updates: Partial<BookingResponse>;
  }>) {
    return apiClient.post('/admin/bookings/bulk-update', { updates });
  }

  /**
   * Export bookings data
   */
  async exportBookings(params: {
    format: 'csv' | 'json' | 'excel';
    startDate?: string;
    endDate?: string;
    status?: string;
  }) {
    const queryParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, value.toString());
      }
    });
    
    return apiClient.get(`/admin/bookings/export?${queryParams}`);
  }
}

export const bookingApi = new BookingApi();
export default bookingApi;