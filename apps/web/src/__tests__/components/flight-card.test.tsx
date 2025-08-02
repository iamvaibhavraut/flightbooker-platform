import React from 'react';
import { render, screen, fireEvent, waitFor } from '../utils/test-utils';
import { FlightCard } from '@/components/ui/flight-card';
import { mockFlightData } from '../utils/test-utils';

describe('FlightCard', () => {
  const mockOnSelect = jest.fn();

  const defaultProps = {
    flight: mockFlightData.flight,
    tripType: 'round-trip' as const,
    onSelect: mockOnSelect,
    isSelected: false,
  };

  beforeEach(() => {
    mockOnSelect.mockClear();
  });

  describe('rendering', () => {
    it('should render flight basic information', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('AA123')).toBeInTheDocument();
      expect(screen.getByText('American Airlines')).toBeInTheDocument();
      expect(screen.getByText('Boeing 737')).toBeInTheDocument();
    });

    it('should render departure and arrival information', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('JFK')).toBeInTheDocument();
      expect(screen.getByText('New York')).toBeInTheDocument();
      expect(screen.getByText('LAX')).toBeInTheDocument();
      expect(screen.getByText('Los Angeles')).toBeInTheDocument();
    });

    it('should render flight times', () => {
      render(<FlightCard {...defaultProps} />);

      // Times should be formatted and displayed
      expect(screen.getByText(/10:00/)).toBeInTheDocument();
      expect(screen.getByText(/16:00/)).toBeInTheDocument();
    });

    it('should render flight duration', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('6h 0m')).toBeInTheDocument();
    });

    it('should render price information', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('$299.99')).toBeInTheDocument();
      expect(screen.getByText('USD')).toBeInTheDocument();
    });

    it('should render available seats count', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('150 seats available')).toBeInTheDocument();
    });

    it('should render flight status', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('Scheduled')).toBeInTheDocument();
    });

    it('should render airline logo', () => {
      render(<FlightCard {...defaultProps} />);

      const logo = screen.getByAltText('American Airlines logo');
      expect(logo).toBeInTheDocument();
      expect(logo).toHaveAttribute('src', 'https://example.com/aa-logo.png');
    });
  });

  describe('flight details', () => {
    it('should render stops information', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('Direct flight')).toBeInTheDocument();
    });

    it('should render stops count for connecting flights', () => {
      const flightWithStops = {
        ...mockFlightData.flight,
        stops: 1,
      };

      render(<FlightCard {...defaultProps} flight={flightWithStops} />);

      expect(screen.getByText('1 stop')).toBeInTheDocument();
    });

    it('should render multiple stops', () => {
      const flightWithMultipleStops = {
        ...mockFlightData.flight,
        stops: 2,
      };

      render(<FlightCard {...defaultProps} flight={flightWithMultipleStops} />);

      expect(screen.getByText('2 stops')).toBeInTheDocument();
    });

    it('should render amenities', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('WiFi')).toBeInTheDocument();
      expect(screen.getByText('Entertainment')).toBeInTheDocument();
      expect(screen.getByText('Meals')).toBeInTheDocument();
    });

    it('should render baggage information', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('Carry-on included')).toBeInTheDocument();
      expect(screen.getByText('1 checked bag included')).toBeInTheDocument();
    });

    it('should render seat classes', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('Economy')).toBeInTheDocument();
      expect(screen.getByText('Premium Economy')).toBeInTheDocument();
      expect(screen.getByText('Business')).toBeInTheDocument();
    });
  });

  describe('price breakdown', () => {
    it('should show price breakdown when expanded', async () => {
      render(<FlightCard {...defaultProps} />);

      const priceBreakdownButton = screen.getByRole('button', { name: /price breakdown/i });
      fireEvent.click(priceBreakdownButton);

      await waitFor(() => {
        expect(screen.getByText('Base fare')).toBeInTheDocument();
        expect(screen.getByText('$249.99')).toBeInTheDocument();
        expect(screen.getByText('Taxes and fees')).toBeInTheDocument();
        expect(screen.getByText('$50.00')).toBeInTheDocument();
      });
    });

    it('should hide price breakdown when collapsed', async () => {
      render(<FlightCard {...defaultProps} />);

      const priceBreakdownButton = screen.getByRole('button', { name: /price breakdown/i });
      
      // Expand
      fireEvent.click(priceBreakdownButton);
      await waitFor(() => {
        expect(screen.getByText('Base fare')).toBeInTheDocument();
      });

      // Collapse
      fireEvent.click(priceBreakdownButton);
      await waitFor(() => {
        expect(screen.queryByText('Base fare')).not.toBeInTheDocument();
      });
    });
  });

  describe('interactions', () => {
    it('should call onSelect when flight is clicked', () => {
      render(<FlightCard {...defaultProps} />);

      const flightCard = screen.getByRole('article');
      fireEvent.click(flightCard);

      expect(mockOnSelect).toHaveBeenCalledWith(mockFlightData.flight.id);
    });

    it('should call onViewDetails when details button is clicked', () => {
      render(<FlightCard {...defaultProps} />);

      const detailsButton = screen.getByRole('button', { name: /view details/i });
      fireEvent.click(detailsButton);

      expect(mockOnViewDetails).toHaveBeenCalledWith(mockFlightData.flight.id);
    });

    it('should not call onSelect when details button is clicked', () => {
      render(<FlightCard {...defaultProps} />);

      const detailsButton = screen.getByRole('button', { name: /view details/i });
      fireEvent.click(detailsButton);

      expect(mockOnSelect).not.toHaveBeenCalled();
    });

    it('should handle keyboard navigation', () => {
      render(<FlightCard {...defaultProps} />);

      const flightCard = screen.getByRole('article');
      
      // Should be focusable
      flightCard.focus();
      expect(document.activeElement).toBe(flightCard);

      // Should respond to Enter key
      fireEvent.keyDown(flightCard, { key: 'Enter', code: 'Enter' });
      expect(mockOnSelect).toHaveBeenCalledWith(mockFlightData.flight.id);

      // Should respond to Space key
      fireEvent.keyDown(flightCard, { key: ' ', code: 'Space' });
      expect(mockOnSelect).toHaveBeenCalledTimes(2);
    });
  });

  describe('selected state', () => {
    it('should show selected styling when selected', () => {
      render(<FlightCard {...defaultProps} selected={true} />);

      const flightCard = screen.getByRole('article');
      expect(flightCard).toHaveClass('ring-2', 'ring-brand-500');
    });

    it('should show normal styling when not selected', () => {
      render(<FlightCard {...defaultProps} selected={false} />);

      const flightCard = screen.getByRole('article');
      expect(flightCard).not.toHaveClass('ring-2', 'ring-brand-500');
    });

    it('should show selected indicator', () => {
      render(<FlightCard {...defaultProps} selected={true} />);

      expect(screen.getByText('Selected')).toBeInTheDocument();
      expect(screen.getByTestId('check-circle-icon')).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('should show loading spinner when loading', () => {
      render(<FlightCard {...defaultProps} loading={true} />);

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading flight details...')).toBeInTheDocument();
    });

    it('should disable interactions when loading', () => {
      render(<FlightCard {...defaultProps} loading={true} />);

      const flightCard = screen.getByRole('article');
      fireEvent.click(flightCard);

      expect(mockOnSelect).not.toHaveBeenCalled();
    });

    it('should show skeleton content when loading', () => {
      render(<FlightCard {...defaultProps} loading={true} />);

      // Check for skeleton placeholders
      expect(screen.getAllByTestId('skeleton')).toHaveLength(5); // Multiple skeleton elements
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<FlightCard {...defaultProps} />);

      const flightCard = screen.getByRole('article');
      expect(flightCard).toHaveAttribute('aria-label', 
        'Flight AA123 from New York to Los Angeles, $299.99'
      );
    });

    it('should have proper button labels', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByRole('button', { name: /view details for flight AA123/i }))
        .toBeInTheDocument();
    });

    it('should support screen readers', () => {
      render(<FlightCard {...defaultProps} />);

      // Check for aria-describedby and other screen reader attributes
      const flightCard = screen.getByRole('article');
      expect(flightCard).toHaveAttribute('tabIndex', '0');
    });

    it('should have proper heading structure', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByRole('heading', { level: 3, name: /AA123/i }))
        .toBeInTheDocument();
    });
  });

  describe('responsive design', () => {
    it('should adapt layout for mobile screens', () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });

      render(<FlightCard {...defaultProps} />);

      // Should still render all essential information
      expect(screen.getByText('AA123')).toBeInTheDocument();
      expect(screen.getByText('JFK')).toBeInTheDocument();
      expect(screen.getByText('LAX')).toBeInTheDocument();
      expect(screen.getByText('$299.99')).toBeInTheDocument();
    });

    it('should show condensed layout on small screens', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 320,
      });

      render(<FlightCard {...defaultProps} />);

      // Price and duration might be stacked differently
      const flightCard = screen.getByRole('article');
      expect(flightCard).toHaveClass('flex-col'); // Mobile layout classes
    });
  });

  describe('flight status variants', () => {
    it('should render delayed flight with warning styling', () => {
      const delayedFlight = {
        ...mockFlightData.flight,
        status: 'delayed' as const,
      };

      render(<FlightCard {...defaultProps} flight={delayedFlight} />);

      expect(screen.getByText('Delayed')).toBeInTheDocument();
      expect(screen.getByTestId('warning-icon')).toBeInTheDocument();
    });

    it('should render cancelled flight with error styling', () => {
      const cancelledFlight = {
        ...mockFlightData.flight,
        status: 'cancelled' as const,
      };

      render(<FlightCard {...defaultProps} flight={cancelledFlight} />);

      expect(screen.getByText('Cancelled')).toBeInTheDocument();
      expect(screen.getByTestId('x-circle-icon')).toBeInTheDocument();
    });

    it('should disable selection for unavailable flights', () => {
      const unavailableFlight = {
        ...mockFlightData.flight,
        availableSeats: 0,
      };

      render(<FlightCard {...defaultProps} flight={unavailableFlight} />);

      const flightCard = screen.getByRole('article');
      expect(flightCard).toHaveClass('opacity-50', 'cursor-not-allowed');
      
      fireEvent.click(flightCard);
      expect(mockOnSelect).not.toHaveBeenCalled();
    });
  });

  describe('price formatting', () => {
    it('should format prices correctly', () => {
      const flightWithDifferentPrice = {
        ...mockFlightData.flight,
        price: { amount: 1234.56, currency: 'EUR', breakdown: [] },
      };

      render(<FlightCard {...defaultProps} flight={flightWithDifferentPrice} />);

      expect(screen.getByText('€1,234.56')).toBeInTheDocument();
    });

    it('should handle different currencies', () => {
      const flightWithGBP = {
        ...mockFlightData.flight,
        price: { amount: 250.00, currency: 'GBP', breakdown: [] },
      };

      render(<FlightCard {...defaultProps} flight={flightWithGBP} />);

      expect(screen.getByText('£250.00')).toBeInTheDocument();
    });
  });

  describe('performance', () => {
    it('should not re-render unnecessarily', () => {
      const renderSpy = jest.fn();
      const TestComponent = (props: any) => {
        renderSpy();
        return <FlightCard {...props} />;
      };

      const { rerender } = render(<TestComponent {...defaultProps} />);
      
      expect(renderSpy).toHaveBeenCalledTimes(1);

      // Re-render with same props
      rerender(<TestComponent {...defaultProps} />);
      
      // Should be memoized and not re-render
      expect(renderSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle large flight data efficiently', () => {
      const flightWithManyAmenities = {
        ...mockFlightData.flight,
        amenities: Array.from({ length: 20 }, (_, i) => `amenity-${i}`),
      };

      const startTime = performance.now();
      render(<FlightCard {...defaultProps} flight={flightWithManyAmenities} />);
      const endTime = performance.now();

      // Should render quickly even with many amenities
      expect(endTime - startTime).toBeLessThan(100);
    });
  });
});