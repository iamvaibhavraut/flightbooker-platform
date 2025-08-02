import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '../utils/test-utils';
import { FlightCard } from '@/components/ui/flight-card';
import { Flight } from '@/types/flight';
import userEvent from '@testing-library/user-event';
import { format, addHours } from 'date-fns';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  },
  AnimatePresence: ({ children }: any) => children,
}));

// Mock next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt, ...props }: any) => <img src={src} alt={alt} {...props} />,
}));

// Mock react-hot-toast
jest.mock('react-hot-toast', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    loading: jest.fn(),
  },
}));

// Mock price alert hook
const mockCreatePriceAlert = jest.fn();
jest.mock('@/hooks/usePriceAlerts', () => ({
  usePriceAlerts: () => ({
    createAlert: mockCreatePriceAlert,
    loading: false,
  }),
}));

// Mock router
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe('FlightCard', () => {
  const mockFlight: Flight = {
    id: 'flight-1',
    flightNumber: 'AA123',
    airline: {
      code: 'AA',
      name: 'American Airlines',
      logo: '/airlines/aa-logo.png',
    },
    aircraft: {
      model: 'Boeing 737-800',
      totalSeats: 180,
    },
    departureAirport: {
      code: 'JFK',
      name: 'John F. Kennedy International Airport',
      city: 'New York',
      terminal: 'T4',
    },
    arrivalAirport: {
      code: 'LAX',
      name: 'Los Angeles International Airport',
      city: 'Los Angeles',
      terminal: 'TBIT',
    },
    departureTime: new Date('2024-03-15T08:00:00Z'),
    arrivalTime: new Date('2024-03-15T14:30:00Z'),
    duration: 390, // 6.5 hours in minutes
    price: 299.99,
    originalPrice: 349.99,
    currency: 'USD',
    totalSeats: 180,
    availableSeats: 45,
    status: 'SCHEDULED',
    cabinClass: 'ECONOMY',
    amenities: ['wifi', 'entertainment', 'power_outlets'],
    baggage: {
      carryOn: { included: 1, maxWeight: 22 },
      checked: { included: 0, additionalFees: [{ weight: 23, price: 30 }] },
    },
    route: {
      stops: 0,
      distance: 2475,
    },
    bookingClass: {
      fareBasis: 'M',
      rules: {
        refundable: false,
        changeable: true,
        changeFee: 200,
      },
    },
    priceBreakdown: {
      baseFare: 249.99,
      taxes: 30.00,
      fees: 20.00,
      total: 299.99,
    },
    deals: [
      {
        type: 'EARLY_BIRD',
        discount: 50.00,
        description: 'Book 7 days in advance',
      },
    ],
  };

  const defaultProps = {
    flight: mockFlight,
    onSelect: jest.fn(),
    selected: false,
    showDetails: false,
    compact: false,
    showPriceAlert: true,
  };

  const user = userEvent.setup();

  beforeEach(() => {
    jest.clearAllMocks();
    mockPush.mockClear();
    mockCreatePriceAlert.mockClear();
  });

  describe('Basic Rendering', () => {
    it('should render flight information correctly', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('AA123')).toBeInTheDocument();
      expect(screen.getByText('American Airlines')).toBeInTheDocument();
      expect(screen.getByText('JFK')).toBeInTheDocument();
      expect(screen.getByText('LAX')).toBeInTheDocument();
      expect(screen.getByText('New York')).toBeInTheDocument();
      expect(screen.getByText('Los Angeles')).toBeInTheDocument();
      expect(screen.getByText('$299.99')).toBeInTheDocument();
    });

    it('should display flight times correctly', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('8:00 AM')).toBeInTheDocument();
      expect(screen.getByText('2:30 PM')).toBeInTheDocument();
    });

    it('should show flight duration', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('6h 30m')).toBeInTheDocument();
    });

    it('should display non-stop for direct flights', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('Non-stop')).toBeInTheDocument();
    });

    it('should show stops information for connecting flights', () => {
      const flightWithStops = {
        ...mockFlight,
        route: { stops: 1, distance: 2475 },
      };

      render(<FlightCard {...defaultProps} flight={flightWithStops} />);

      expect(screen.getByText('1 stop')).toBeInTheDocument();
    });

    it('should display airline logo', () => {
      render(<FlightCard {...defaultProps} />);

      const logo = screen.getByAltText('American Airlines logo');
      expect(logo).toBeInTheDocument();
      expect(logo).toHaveAttribute('src', '/airlines/aa-logo.png');
    });

    it('should show price discount if available', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('$349.99')).toBeInTheDocument();
      expect(screen.getByText('$349.99')).toHaveClass('line-through');
      expect(screen.getByText('Save $50')).toBeInTheDocument();
    });
  });

  describe('Interactive Features', () => {
    it('should call onSelect when flight is clicked', async () => {
      render(<FlightCard {...defaultProps} />);

      const card = screen.getByTestId('flight-card');
      await user.click(card);

      expect(defaultProps.onSelect).toHaveBeenCalledWith(mockFlight);
    });

    it('should show selected state', () => {
      render(<FlightCard {...defaultProps} selected={true} />);

      const card = screen.getByTestId('flight-card');
      expect(card).toHaveClass('ring-2 ring-brand-500');
    });

    it('should toggle details view when details button is clicked', async () => {
      render(<FlightCard {...defaultProps} />);

      const detailsButton = screen.getByRole('button', { name: /view details/i });
      await user.click(detailsButton);

      await waitFor(() => {
        expect(screen.getByText('Flight Details')).toBeInTheDocument();
        expect(screen.getByText('Boeing 737-800')).toBeInTheDocument();
        expect(screen.getByText('Terminal T4')).toBeInTheDocument();
        expect(screen.getByText('Terminal TBIT')).toBeInTheDocument();
      });
    });

    it('should create price alert when alert button is clicked', async () => {
      mockCreatePriceAlert.mockResolvedValue({ success: true });

      render(<FlightCard {...defaultProps} />);

      const alertButton = screen.getByRole('button', { name: /price alert/i });
      await user.click(alertButton);

      expect(mockCreatePriceAlert).toHaveBeenCalledWith({
        flightId: 'flight-1',
        targetPrice: 299.99,
      });
    });

    it('should navigate to booking when book button is clicked', async () => {
      render(<FlightCard {...defaultProps} />);

      const bookButton = screen.getByRole('button', { name: /book now/i });
      await user.click(bookButton);

      expect(mockPush).toHaveBeenCalledWith('/booking?flightId=flight-1');
    });
  });

  describe('Details View', () => {
    beforeEach(async () => {
      render(<FlightCard {...defaultProps} showDetails={true} />);
    });

    it('should display amenities', () => {
      expect(screen.getByText('Wi-Fi')).toBeInTheDocument();
      expect(screen.getByText('Entertainment')).toBeInTheDocument();
      expect(screen.getByText('Power Outlets')).toBeInTheDocument();
    });

    it('should show baggage information', () => {
      expect(screen.getByText('Carry-on: 1 bag (22kg)')).toBeInTheDocument();
      expect(screen.getByText('Checked: $30 for first bag')).toBeInTheDocument();
    });

    it('should display fare rules', () => {
      expect(screen.getByText('Non-refundable')).toBeInTheDocument();
      expect(screen.getByText('Changes allowed ($200 fee)')).toBeInTheDocument();
    });

    it('should show price breakdown', () => {
      expect(screen.getByText('Base fare: $249.99')).toBeInTheDocument();
      expect(screen.getByText('Taxes: $30.00')).toBeInTheDocument();
      expect(screen.getByText('Fees: $20.00')).toBeInTheDocument();
    });

    it('should display deals and discounts', () => {
      expect(screen.getByText('Early Bird Discount')).toBeInTheDocument();
      expect(screen.getByText('Book 7 days in advance')).toBeInTheDocument();
      expect(screen.getByText('Save $50.00')).toBeInTheDocument();
    });
  });

  describe('Compact View', () => {
    it('should render in compact mode', () => {
      render(<FlightCard {...defaultProps} compact={true} />);

      const card = screen.getByTestId('flight-card');
      expect(card).toHaveClass('compact');
      
      // Should show essential info only
      expect(screen.getByText('AA123')).toBeInTheDocument();
      expect(screen.getByText('JFK → LAX')).toBeInTheDocument();
      expect(screen.getByText('$299.99')).toBeInTheDocument();
    });

    it('should hide detailed information in compact mode', () => {
      render(<FlightCard {...defaultProps} compact={true} />);

      expect(screen.queryByText('Terminal T4')).not.toBeInTheDocument();
      expect(screen.queryByText('Boeing 737-800')).not.toBeInTheDocument();
    });
  });

  describe('Flight Status', () => {
    it('should show on-time status', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByText('On time')).toBeInTheDocument();
      expect(screen.getByTestId('status-indicator')).toHaveClass('text-green-600');
    });

    it('should show delayed status', () => {
      const delayedFlight = {
        ...mockFlight,
        status: 'DELAYED' as const,
        delay: 30,
      };

      render(<FlightCard {...defaultProps} flight={delayedFlight} />);

      expect(screen.getByText('Delayed 30 min')).toBeInTheDocument();
      expect(screen.getByTestId('status-indicator')).toHaveClass('text-orange-600');
    });

    it('should show cancelled status', () => {
      const cancelledFlight = {
        ...mockFlight,
        status: 'CANCELLED' as const,
      };

      render(<FlightCard {...defaultProps} flight={cancelledFlight} />);

      expect(screen.getByText('Cancelled')).toBeInTheDocument();
      expect(screen.getByTestId('status-indicator')).toHaveClass('text-red-600');
    });
  });

  describe('Availability Indicators', () => {
    it('should show low availability warning', () => {
      const lowAvailabilityFlight = {
        ...mockFlight,
        availableSeats: 3,
      };

      render(<FlightCard {...defaultProps} flight={lowAvailabilityFlight} />);

      expect(screen.getByText('Only 3 seats left!')).toBeInTheDocument();
      expect(screen.getByTestId('availability-warning')).toHaveClass('text-orange-600');
    });

    it('should show sold out status', () => {
      const soldOutFlight = {
        ...mockFlight,
        availableSeats: 0,
      };

      render(<FlightCard {...defaultProps} flight={soldOutFlight} />);

      expect(screen.getByText('Sold out')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /book now/i })).toBeDisabled();
    });

    it('should show waitlist option for sold out flights', () => {
      const soldOutFlight = {
        ...mockFlight,
        availableSeats: 0,
        waitlistAvailable: true,
      };

      render(<FlightCard {...defaultProps} flight={soldOutFlight} />);

      expect(screen.getByRole('button', { name: /join waitlist/i })).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<FlightCard {...defaultProps} />);

      expect(screen.getByRole('article')).toHaveAttribute('aria-label', 'Flight AA123 from New York to Los Angeles');
      expect(screen.getByRole('button', { name: /view details/i })).toHaveAttribute('aria-expanded', 'false');
    });

    it('should support keyboard navigation', async () => {
      render(<FlightCard {...defaultProps} />);

      const card = screen.getByTestId('flight-card');
      card.focus();

      await user.keyboard('{Enter}');
      expect(defaultProps.onSelect).toHaveBeenCalledWith(mockFlight);

      await user.keyboard('{Space}');
      expect(defaultProps.onSelect).toHaveBeenCalledTimes(2);
    });

    it('should announce dynamic content changes', async () => {
      render(<FlightCard {...defaultProps} />);

      const detailsButton = screen.getByRole('button', { name: /view details/i });
      await user.click(detailsButton);

      await waitFor(() => {
        expect(detailsButton).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByTestId('details-section')).toHaveAttribute('aria-live', 'polite');
      });
    });

    it('should support screen reader announcements for price changes', () => {
      const { rerender } = render(<FlightCard {...defaultProps} />);

      const updatedFlight = { ...mockFlight, price: 249.99 };
      rerender(<FlightCard {...defaultProps} flight={updatedFlight} />);

      expect(screen.getByTestId('price-announcement')).toHaveAttribute('aria-live', 'polite');
      expect(screen.getByTestId('price-announcement')).toHaveTextContent('Price updated to $249.99');
    });
  });

  describe('Responsive Design', () => {
    it('should adapt layout for mobile screens', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });

      render(<FlightCard {...defaultProps} />);

      const card = screen.getByTestId('flight-card');
      expect(card).toHaveClass('mobile-layout');
    });

    it('should stack elements vertically on small screens', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 320,
      });

      render(<FlightCard {...defaultProps} />);

      const timeSection = screen.getByTestId('time-section');
      expect(timeSection).toHaveClass('flex-col');
    });

    it('should hide secondary information on very small screens', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 280,
      });

      render(<FlightCard {...defaultProps} />);

      expect(screen.queryByText('Boeing 737-800')).not.toBeInTheDocument();
      expect(screen.queryByText('Non-stop')).not.toBeInTheDocument();
    });
  });

  describe('Performance', () => {
    it('should memoize expensive calculations', () => {
      const { rerender } = render(<FlightCard {...defaultProps} />);
      
      const firstRender = screen.getByText('6h 30m');
      expect(firstRender).toBeInTheDocument();

      // Re-render with same props
      rerender(<FlightCard {...defaultProps} />);
      
      const secondRender = screen.getByText('6h 30m');
      expect(firstRender).toBe(secondRender); // Should be the same DOM node
    });

    it('should lazy load details content', async () => {
      render(<FlightCard {...defaultProps} />);

      // Details should not be in DOM initially
      expect(screen.queryByText('Flight Details')).not.toBeInTheDocument();

      const detailsButton = screen.getByRole('button', { name: /view details/i });
      await user.click(detailsButton);

      // Details should be loaded after clicking
      await waitFor(() => {
        expect(screen.getByText('Flight Details')).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle missing airline logo gracefully', () => {
      const flightWithoutLogo = {
        ...mockFlight,
        airline: { ...mockFlight.airline, logo: undefined },
      };

      render(<FlightCard {...defaultProps} flight={flightWithoutLogo} />);

      expect(screen.getByTestId('airline-fallback')).toBeInTheDocument();
      expect(screen.getByText('AA')).toBeInTheDocument();
    });

    it('should handle price alert creation failure', async () => {
      mockCreatePriceAlert.mockRejectedValue(new Error('Network error'));

      render(<FlightCard {...defaultProps} />);

      const alertButton = screen.getByRole('button', { name: /price alert/i });
      await user.click(alertButton);

      await waitFor(() => {
        expect(screen.getByText('Failed to create price alert')).toBeInTheDocument();
      });
    });

    it('should handle invalid flight data gracefully', () => {
      const invalidFlight = {
        ...mockFlight,
        departureTime: null,
        arrivalTime: null,
      } as any;

      render(<FlightCard {...defaultProps} flight={invalidFlight} />);

      expect(screen.getByText('Time unavailable')).toBeInTheDocument();
    });
  });

  describe('Animation and Transitions', () => {
    it('should animate hover states', async () => {
      render(<FlightCard {...defaultProps} />);

      const card = screen.getByTestId('flight-card');
      
      await user.hover(card);

      expect(card).toHaveClass('transform', 'scale-105');
    });

    it('should animate selection state changes', () => {
      const { rerender } = render(<FlightCard {...defaultProps} selected={false} />);

      rerender(<FlightCard {...defaultProps} selected={true} />);

      const card = screen.getByTestId('flight-card');
      expect(card).toHaveClass('animate-pulse');
    });

    it('should animate details expansion', async () => {
      render(<FlightCard {...defaultProps} />);

      const detailsButton = screen.getByRole('button', { name: /view details/i });
      await user.click(detailsButton);

      const detailsSection = await screen.findByTestId('details-section');
      expect(detailsSection).toHaveClass('animate-slideDown');
    });
  });

  describe('Context Menu', () => {
    it('should show context menu on right click', async () => {
      render(<FlightCard {...defaultProps} />);

      const card = screen.getByTestId('flight-card');
      fireEvent.contextMenu(card);

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: /share flight/i })).toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: /compare prices/i })).toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: /view on map/i })).toBeInTheDocument();
      });
    });

    it('should handle share flight action', async () => {
      Object.assign(navigator, {
        share: jest.fn().mockResolvedValue(undefined),
      });

      render(<FlightCard {...defaultProps} />);

      const card = screen.getByTestId('flight-card');
      fireEvent.contextMenu(card);

      const shareItem = await screen.findByRole('menuitem', { name: /share flight/i });
      await user.click(shareItem);

      expect(navigator.share).toHaveBeenCalledWith({
        title: 'Flight AA123 - American Airlines',
        text: 'JFK to LAX for $299.99',
        url: expect.stringContaining('flight-1'),
      });
    });
  });

  describe('Time Zone Handling', () => {
    it('should display times in local timezone', () => {
      const flightWithTimezone = {
        ...mockFlight,
        departureAirport: {
          ...mockFlight.departureAirport,
          timezone: 'America/New_York',
        },
        arrivalAirport: {
          ...mockFlight.arrivalAirport,
          timezone: 'America/Los_Angeles',
        },
      };

      render(<FlightCard {...defaultProps} flight={flightWithTimezone} />);

      expect(screen.getByText('8:00 AM EST')).toBeInTheDocument();
      expect(screen.getByText('11:30 AM PST')).toBeInTheDocument();
    });

    it('should show timezone indicator for cross-timezone flights', () => {
      const crossTimzoneFlight = {
        ...mockFlight,
        departureAirport: {
          ...mockFlight.departureAirport,
          timezone: 'America/New_York',
        },
        arrivalAirport: {
          ...mockFlight.arrivalAirport,
          timezone: 'Asia/Tokyo',
        },
      };

      render(<FlightCard {...defaultProps} flight={crossTimzoneFlight} />);

      expect(screen.getByTestId('timezone-indicator')).toBeInTheDocument();
      expect(screen.getByText('+13h timezone difference')).toBeInTheDocument();
    });
  });
});