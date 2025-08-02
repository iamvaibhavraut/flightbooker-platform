'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { 
  Calendar,
  Plane,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
  Plus,
  Settings,
  Bell,
  CreditCard,
  Users,
  MapPin,
  Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LoadingState } from '@/components/ui/loading-states';
import { useAuth } from '@/lib/auth-context';
import { cn, formatCurrency, formatFlightDate, formatFlightTime } from '@/lib/utils';
import { bookingApi } from '@/lib/api/bookings';

interface Booking {
  id: string;
  bookingReference: string;
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed';
  totalAmount: number;
  currency: string;
  createdAt: string;
  flights: Array<{
    id: string;
    airline: {
      name: string;
      code: string;
      logo: string;
    };
    flightNumber: string;
    departure: {
      airport: { code: string; name: string; city: string };
      time: string;
      terminal?: string;
      gate?: string;
    };
    arrival: {
      airport: { code: string; name: string; city: string };
      time: string;
      terminal?: string;
      gate?: string;
    };
    duration: number;
    class: string;
    status: 'scheduled' | 'boarding' | 'departed' | 'arrived' | 'delayed' | 'cancelled';
  }>;
  passengers: Array<{
    id: string;
    firstName: string;
    lastName: string;
    type: 'adult' | 'child' | 'infant';
    seatNumber?: string;
  }>;
  canCancel: boolean;
  canChange: boolean;
}

interface DashboardStats {
  totalBookings: number;
  upcomingTrips: number;
  totalSpent: number;
  milesEarned: number;
}

const statusConfig = {
  confirmed: { color: 'text-success-600', bg: 'bg-success-50', icon: CheckCircle, label: 'Confirmed' },
  pending: { color: 'text-warning-600', bg: 'bg-warning-50', icon: Clock, label: 'Pending' },
  cancelled: { color: 'text-error-600', bg: 'bg-error-50', icon: XCircle, label: 'Cancelled' },
  completed: { color: 'text-neutral-600', bg: 'bg-neutral-50', icon: CheckCircle, label: 'Completed' },
};

const flightStatusConfig = {
  scheduled: { color: 'text-neutral-600', label: 'Scheduled' },
  boarding: { color: 'text-brand-600', label: 'Boarding' },
  departed: { color: 'text-blue-600', label: 'Departed' },
  arrived: { color: 'text-success-600', label: 'Arrived' },
  delayed: { color: 'text-warning-600', label: 'Delayed' },
  cancelled: { color: 'text-error-600', label: 'Cancelled' },
};

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [selectedTab, setSelectedTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');

  // Check authentication
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login?redirect=/dashboard');
    }
  }, [isAuthenticated, authLoading, router]);

  // Fetch user bookings
  const {
    data: bookings,
    isLoading: bookingsLoading,
    error: bookingsError,
    refetch: refetchBookings
  } = useQuery({
    queryKey: ['bookings', selectedTab],
    queryFn: async () => {
      const now = new Date().toISOString();
      const params: any = { limit: 20 };
      
      if (selectedTab === 'upcoming') {
        params.startDate = now;
      } else if (selectedTab === 'past') {
        params.endDate = now;
      }
      
      return bookingApi.getUserBookings(params);
    },
    enabled: isAuthenticated,
    staleTime: 30000,
  });

  // Fetch dashboard stats
  const {
    data: stats,
    isLoading: statsLoading
  } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => bookingApi.getUserStats(),
    enabled: isAuthenticated,
    staleTime: 60000,
  });

  const handleCancelBooking = async (bookingId: string) => {
    if (confirm('Are you sure you want to cancel this booking?')) {
      try {
        await bookingApi.cancelBooking(bookingId);
        refetchBookings();
      } catch (error) {
        console.error('Failed to cancel booking:', error);
      }
    }
  };

  const handleDownloadTicket = async (bookingId: string) => {
    try {
      const ticket = await bookingApi.downloadTicket(bookingId);
      // Handle ticket download
      console.log('Downloading ticket:', ticket);
    } catch (error) {
      console.error('Failed to download ticket:', error);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <LoadingState message="Loading your dashboard..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect to login
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Dashboard Header */}
      <div className="bg-white border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-neutral-900">
                Welcome back, {user?.firstName}!
              </h1>
              <p className="text-neutral-600 mt-1">
                Manage your bookings and travel preferences
              </p>
            </div>
            
            <div className="flex items-center space-x-4">
              <Button
                variant="outline"
                leftIcon={<Settings className="w-4 h-4" />}
                onClick={() => router.push('/profile')}
              >
                Settings
              </Button>
              <Button
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => router.push('/')}
              >
                New Booking
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl p-6 shadow-soft">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Calendar className="w-8 h-8 text-brand-500" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-neutral-600">Total Bookings</p>
                <p className="text-2xl font-bold text-neutral-900">
                  {statsLoading ? '...' : stats?.totalBookings || 0}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 shadow-soft">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Plane className="w-8 h-8 text-success-500" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-neutral-600">Upcoming Trips</p>
                <p className="text-2xl font-bold text-neutral-900">
                  {statsLoading ? '...' : stats?.upcomingTrips || 0}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 shadow-soft">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <CreditCard className="w-8 h-8 text-warning-500" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-neutral-600">Total Spent</p>
                <p className="text-2xl font-bold text-neutral-900">
                  {statsLoading ? '...' : formatCurrency(stats?.totalSpent || 0)}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 shadow-soft">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-brand-500 to-brand-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs font-bold">M</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-neutral-600">Miles Earned</p>
                <p className="text-2xl font-bold text-neutral-900">
                  {statsLoading ? '...' : (stats?.milesEarned || 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bookings Section */}
        <div className="bg-white rounded-xl shadow-soft overflow-hidden">
          {/* Tabs */}
          <div className="border-b border-neutral-200">
            <nav className="flex space-x-8 px-6">
              {[
                { key: 'upcoming', label: 'Upcoming', count: stats?.upcomingTrips },
                { key: 'past', label: 'Past Trips', count: null },
                { key: 'all', label: 'All Bookings', count: stats?.totalBookings },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setSelectedTab(tab.key as any)}
                  className={cn(
                    'py-4 px-1 border-b-2 font-medium text-sm transition-colors',
                    selectedTab === tab.key
                      ? 'border-brand-500 text-brand-600'
                      : 'border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300'
                  )}
                >
                  {tab.label}
                  {tab.count !== null && tab.count !== undefined && (
                    <span className="ml-2 bg-neutral-100 text-neutral-600 py-0.5 px-2 rounded-full text-xs">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Bookings List */}
          <div className="p-6">
            {bookingsLoading ? (
              <LoadingState message="Loading your bookings..." />
            ) : bookingsError ? (
              <div className="text-center py-12">
                <AlertCircle className="w-12 h-12 text-error-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-neutral-900 mb-2">
                  Failed to load bookings
                </h3>
                <p className="text-neutral-600 mb-4">
                  We couldn't load your bookings. Please try again.
                </p>
                <Button onClick={() => refetchBookings()}>
                  Try Again
                </Button>
              </div>
            ) : !bookings?.bookings?.length ? (
              <div className="text-center py-12">
                <Plane className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-neutral-900 mb-2">
                  No bookings found
                </h3>
                <p className="text-neutral-600 mb-6">
                  {selectedTab === 'upcoming' 
                    ? "You don't have any upcoming trips. Start planning your next adventure!"
                    : "You haven't made any bookings yet. Book your first flight today!"}
                </p>
                <Button
                  onClick={() => router.push('/')}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Book a Flight
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {bookings.bookings.map((booking: Booking) => {
                  const statusInfo = statusConfig[booking.status];
                  const StatusIcon = statusInfo.icon;
                  
                  return (
                    <div key={booking.id} className="border border-neutral-200 rounded-xl p-6 hover:shadow-md transition-shadow">
                      {/* Booking Header */}
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-4">
                          <div className={cn('flex items-center px-3 py-1 rounded-full', statusInfo.bg)}>
                            <StatusIcon className={cn('w-4 h-4 mr-2', statusInfo.color)} />
                            <span className={cn('text-sm font-medium', statusInfo.color)}>
                              {statusInfo.label}
                            </span>
                          </div>
                          <div>
                            <p className="font-semibold text-neutral-900">
                              Booking #{booking.bookingReference}
                            </p>
                            <p className="text-sm text-neutral-500">
                              Booked on {formatFlightDate(new Date(booking.createdAt))}
                            </p>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <p className="text-lg font-bold text-neutral-900">
                            {formatCurrency(booking.totalAmount, booking.currency)}
                          </p>
                          <p className="text-sm text-neutral-500">
                            {booking.passengers.length} passenger{booking.passengers.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>

                      {/* Flight Details */}
                      {booking.flights.map((flight, flightIndex) => {
                        const flightStatusInfo = flightStatusConfig[flight.status];
                        
                        return (
                          <div key={flight.id} className="mb-4 last:mb-0">
                            {flightIndex > 0 && <hr className="my-4 border-neutral-200" />}
                            
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-6">
                                {/* Airline Logo */}
                                <div className="flex-shrink-0">
                                  {flight.airline.logo ? (
                                    <img
                                      src={flight.airline.logo}
                                      alt={flight.airline.name}
                                      className="w-10 h-10 rounded"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 bg-neutral-100 rounded flex items-center justify-center">
                                      <Plane className="w-5 h-5 text-neutral-600" />
                                    </div>
                                  )}
                                </div>
                                
                                {/* Flight Route */}
                                <div className="flex items-center space-x-4">
                                  <div className="text-center">
                                    <p className="text-lg font-semibold text-neutral-900">
                                      {formatFlightTime(new Date(flight.departure.time))}
                                    </p>
                                    <p className="text-sm font-medium text-neutral-700">
                                      {flight.departure.airport.code}
                                    </p>
                                    <p className="text-xs text-neutral-500">
                                      {flight.departure.airport.city}
                                    </p>
                                  </div>
                                  
                                  <div className="flex flex-col items-center min-w-24">
                                    <div className="flex items-center w-full">
                                      <div className="flex-1 h-px bg-neutral-200"></div>
                                      <Plane className="w-4 h-4 text-brand-500 mx-2 rotate-90" />
                                      <div className="flex-1 h-px bg-neutral-200"></div>
                                    </div>
                                    <p className="text-xs text-neutral-500 mt-1">
                                      {flight.airline.name} {flight.flightNumber}
                                    </p>
                                  </div>
                                  
                                  <div className="text-center">
                                    <p className="text-lg font-semibold text-neutral-900">
                                      {formatFlightTime(new Date(flight.arrival.time))}
                                    </p>
                                    <p className="text-sm font-medium text-neutral-700">
                                      {flight.arrival.airport.code}
                                    </p>
                                    <p className="text-xs text-neutral-500">
                                      {flight.arrival.airport.city}
                                    </p>
                                  </div>
                                </div>
                              </div>
                              
                              {/* Flight Status & Class */}
                              <div className="text-right">
                                <Badge
                                  variant="outline"
                                  className={cn('mb-2', flightStatusInfo.color)}
                                >
                                  {flightStatusInfo.label}
                                </Badge>
                                <p className="text-sm text-neutral-600 capitalize">
                                  {flight.class} Class
                                </p>
                                {flight.departure.gate && (
                                  <p className="text-sm text-neutral-500">
                                    Gate {flight.departure.gate}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* Booking Actions */}
                      <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
                        <div className="flex items-center space-x-4">
                          {booking.passengers.map((passenger, index) => (
                            <div key={passenger.id} className="text-sm">
                              <span className="font-medium text-neutral-900">
                                {passenger.firstName} {passenger.lastName}
                              </span>
                              {passenger.seatNumber && (
                                <span className="text-neutral-500 ml-2">
                                  (Seat {passenger.seatNumber})
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                        
                        <div className="flex items-center space-x-3">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadTicket(booking.id)}
                            leftIcon={<Download className="w-4 h-4" />}
                          >
                            Download
                          </Button>
                          
                          {booking.canChange && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => router.push(`/booking/modify/${booking.id}`)}
                            >
                              Modify
                            </Button>
                          )}
                          
                          {booking.canCancel && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleCancelBooking(booking.id)}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                
                {/* Load More */}
                {bookings.pagination?.hasNext && (
                  <div className="text-center pt-6">
                    <Button variant="outline">
                      Load More Bookings
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}