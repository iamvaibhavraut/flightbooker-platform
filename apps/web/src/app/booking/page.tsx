'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { BookingWizard } from '@/components/booking/booking-wizard';
import { FlightSummary } from '@/components/booking/flight-summary';
import { PassengerForm } from '@/components/booking/passenger-form';
import { SeatSelection } from '@/components/booking/seat-selection';
import { PaymentForm } from '@/components/booking/payment-form';
import { BookingConfirmation } from '@/components/booking/booking-confirmation';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/ui/loading-states';

export type BookingStep = 'flight' | 'passengers' | 'seats' | 'payment' | 'confirmation';

export interface BookingData {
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
  preferences: {
    mealPreferences: string[];
    specialRequests: string;
    frequentFlyerNumbers: Record<string, string>;
  };
  insurance?: {
    selected: boolean;
    type?: string;
    cost?: number;
  };
}

const initialBookingData: BookingData = {
  flightId: '',
  passengers: [],
  seatSelections: [],
  contactInfo: {
    email: '',
    phone: '',
  },
  preferences: {
    mealPreferences: [],
    specialRequests: '',
    frequentFlyerNumbers: {},
  },
};

export default function BookingPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  
  const [currentStep, setCurrentStep] = useState<BookingStep>('flight');
  const [bookingData, setBookingData] = useState<BookingData>(initialBookingData);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const flightId = searchParams.get('flightId');
  const tripType = searchParams.get('tripType') || 'round-trip';

  useEffect(() => {
    if (!flightId) {
      router.push('/search');
      return;
    }
    
    setBookingData(prev => ({ ...prev, flightId }));
  }, [flightId, router]);

  const updateBookingData = (updates: Partial<BookingData>) => {
    setBookingData(prev => ({ ...prev, ...updates }));
  };

  const nextStep = () => {
    const steps: BookingStep[] = ['flight', 'passengers', 'seats', 'payment', 'confirmation'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1]);
    }
  };

  const prevStep = () => {
    const steps: BookingStep[] = ['flight', 'passengers', 'seats', 'payment', 'confirmation'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(steps[currentIndex - 1]);
    }
  };

  const goToStep = (step: BookingStep) => {
    setCurrentStep(step);
  };

  if (!flightId) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <LoadingState message="Loading booking details..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Booking Progress Header */}
      <div className="bg-white border-b border-neutral-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <BookingWizard
            currentStep={currentStep}
            onStepClick={goToStep}
            completedSteps={[]} // This would be calculated based on validation
          />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="lg:grid lg:grid-cols-3 lg:gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-soft overflow-hidden">
              {currentStep === 'flight' && (
                <FlightSummary
                  flightId={flightId}
                  tripType={tripType as any}
                  onContinue={nextStep}
                  onModify={() => router.push('/search')}
                />
              )}
              
              {currentStep === 'passengers' && (
                <PassengerForm
                  bookingData={bookingData}
                  onUpdate={updateBookingData}
                  onNext={nextStep}
                  onBack={prevStep}
                  isAuthenticated={isAuthenticated}
                  user={user}
                  isLoading={isLoading}
                />
              )}
              
              {currentStep === 'seats' && (
                <SeatSelection
                  flightId={flightId}
                  passengers={bookingData.passengers}
                  selectedSeats={bookingData.seatSelections}
                  onSeatSelect={(seatSelections) => updateBookingData({ seatSelections })}
                  onNext={nextStep}
                  onBack={prevStep}
                  isLoading={isLoading}
                />
              )}
              
              {currentStep === 'payment' && (
                <PaymentForm
                  bookingData={bookingData}
                  onUpdate={updateBookingData}
                  onNext={nextStep}
                  onBack={prevStep}
                  isLoading={isLoading}
                  setIsLoading={setIsLoading}
                />
              )}
              
              {currentStep === 'confirmation' && (
                <BookingConfirmation
                  bookingData={bookingData}
                  onNewSearch={() => router.push('/')}
                />
              )}
            </div>
          </div>

          {/* Booking Summary Sidebar */}
          <div className="lg:col-span-1 mt-8 lg:mt-0">
            <div className="sticky top-8">
              <FlightSummary
                flightId={flightId}
                tripType={tripType as any}
                bookingData={bookingData}
                currentStep={currentStep}
                compact
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}