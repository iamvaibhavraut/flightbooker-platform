import React from 'react';
import { render, screen } from '@testing-library/react';
import { FlightCard } from '@/components/ui/flight-card';

// Simple test to check basic functionality
describe('FlightCard Simple Test', () => {
  const simpleFlight = {
    id: 'test-flight',
    airline: {
      code: 'AA',
      name: 'American Airlines',
      logo: 'test-logo.png',
    },
    flightNumber: 'AA123',
    aircraft: 'Boeing 737',
    departure: {
      airport: {
        code: 'JFK',
        name: 'JFK Airport',
        city: 'New York',
      },
      time: '2024-03-15T10:00:00Z',
      terminal: 'T4',
    },
    arrival: {
      airport: {
        code: 'LAX',
        name: 'LAX Airport',
        city: 'Los Angeles',
      },
      time: '2024-03-15T16:00:00Z',
      terminal: 'TBIT',
    },
    duration: 360,
    stops: 0,
    price: 299.99,
    class: 'economy' as const,
    amenities: ['WiFi'],
    seatsAvailable: 150,
    bookingClass: 'M',
    cancelPolicy: 'Non-refundable',
    changePolicy: 'Changes allowed',
    baggage: {
      carry: '1 x 22kg',
      checked: '1 x 23kg',
    },
  };

  it('should render without crashing', () => {
    render(
      <FlightCard 
        flight={simpleFlight}
        tripType="round-trip"
      />
    );
    
    expect(screen.getByText('American Airlines')).toBeInTheDocument();
  });

  it('should display flight number', () => {
    render(
      <FlightCard 
        flight={simpleFlight}
        tripType="round-trip"
      />
    );
    
    expect(screen.getByText(/AA123/)).toBeInTheDocument();
  });

  it('should display price', () => {
    render(
      <FlightCard 
        flight={simpleFlight}
        tripType="round-trip"
      />
    );
    
    // Look for the formatted price
    expect(screen.getByText(/\$299\.99/)).toBeInTheDocument();
  });
});