import React from 'react';
import { render, screen, fireEvent, waitFor } from '../utils/test-utils';
import userEvent from '@testing-library/user-event';
import { FlightSearchForm } from '@/components/ui/flight-search-form';

// Mock date picker
jest.mock('react-datepicker', () => {
  return function MockDatePicker({ selected, onChange, placeholderText, ...props }: any) {
    return (
      <input
        data-testid="date-picker"
        placeholder={placeholderText}
        value={selected ? selected.toISOString().split('T')[0] : ''}
        onChange={(e) => onChange && onChange(new Date(e.target.value))}
        {...props}
      />
    );
  };
});

describe('FlightSearchForm', () => {
  const mockOnSearch = jest.fn();
  const mockOnReset = jest.fn();

  const defaultProps = {
    onSearch: mockOnSearch,
    onReset: mockOnReset,
    loading: false,
  };

  beforeEach(() => {
    mockOnSearch.mockClear();
    mockOnReset.mockClear();
  });

  describe('rendering', () => {
    it('should render all form fields', () => {
      render(<FlightSearchForm {...defaultProps} />);

      expect(screen.getByLabelText(/from/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/to/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/departure date/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/passengers/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /search flights/i })).toBeInTheDocument();
    });

    it('should render trip type selector', () => {
      render(<FlightSearchForm {...defaultProps} />);

      expect(screen.getByRole('radio', { name: /one way/i })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: /round trip/i })).toBeInTheDocument();
    });

    it('should render cabin class selector', () => {
      render(<FlightSearchForm {...defaultProps} />);

      expect(screen.getByLabelText(/cabin class/i)).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /economy/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /premium economy/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /business/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /first class/i })).toBeInTheDocument();
    });

    it('should show return date field for round trip', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const roundTripRadio = screen.getByRole('radio', { name: /round trip/i });
      await user.click(roundTripRadio);

      expect(screen.getByLabelText(/return date/i)).toBeInTheDocument();
    });

    it('should hide return date field for one way', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      // Start with round trip
      const roundTripRadio = screen.getByRole('radio', { name: /round trip/i });
      await user.click(roundTripRadio);

      expect(screen.getByLabelText(/return date/i)).toBeInTheDocument();

      // Switch to one way
      const oneWayRadio = screen.getByRole('radio', { name: /one way/i });
      await user.click(oneWayRadio);

      expect(screen.queryByLabelText(/return date/i)).not.toBeInTheDocument();
    });
  });

  describe('form validation', () => {
    it('should require origin airport', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/origin is required/i)).toBeInTheDocument();
      expect(mockOnSearch).not.toHaveBeenCalled();
    });

    it('should require destination airport', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      await user.type(fromField, 'JFK');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/destination is required/i)).toBeInTheDocument();
      expect(mockOnSearch).not.toHaveBeenCalled();
    });

    it('should require departure date', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/departure date is required/i)).toBeInTheDocument();
      expect(mockOnSearch).not.toHaveBeenCalled();
    });

    it('should require at least one passenger', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      // Try to set adults to 0
      const adultsInput = screen.getByLabelText(/adults/i);
      await user.clear(adultsInput);
      await user.type(adultsInput, '0');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/at least one adult passenger is required/i)).toBeInTheDocument();
    });

    it('should validate that departure date is not in the past', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      const dateField = screen.getByTestId('date-picker');
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');
      
      // Set date to yesterday
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      await user.type(dateField, yesterday.toISOString().split('T')[0]);

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/departure date cannot be in the past/i)).toBeInTheDocument();
    });

    it('should validate that return date is after departure date', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      // Switch to round trip
      const roundTripRadio = screen.getByRole('radio', { name: /round trip/i });
      await user.click(roundTripRadio);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      const departureDateFields = screen.getAllByTestId('date-picker');
      const departureDate = departureDateFields[0];
      const returnDate = departureDateFields[1];
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const today = new Date();
      
      await user.type(departureDate, tomorrow.toISOString().split('T')[0]);
      await user.type(returnDate, today.toISOString().split('T')[0]);

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/return date must be after departure date/i)).toBeInTheDocument();
    });
  });

  describe('passenger selection', () => {
    it('should handle passenger count changes', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const adultsInput = screen.getByLabelText(/adults/i);
      const childrenInput = screen.getByLabelText(/children/i);
      const infantsInput = screen.getByLabelText(/infants/i);

      await user.clear(adultsInput);
      await user.type(adultsInput, '2');
      
      await user.clear(childrenInput);
      await user.type(childrenInput, '1');
      
      await user.clear(infantsInput);
      await user.type(infantsInput, '1');

      expect(adultsInput).toHaveValue(2);
      expect(childrenInput).toHaveValue(1);
      expect(infantsInput).toHaveValue(1);
    });

    it('should enforce passenger limits', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const adultsInput = screen.getByLabelText(/adults/i);
      
      // Try to enter more than maximum allowed
      await user.clear(adultsInput);
      await user.type(adultsInput, '10');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/maximum 9 passengers allowed/i)).toBeInTheDocument();
    });

    it('should enforce infant limit based on adults', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const adultsInput = screen.getByLabelText(/adults/i);
      const infantsInput = screen.getByLabelText(/infants/i);
      
      await user.clear(adultsInput);
      await user.type(adultsInput, '1');
      
      await user.clear(infantsInput);
      await user.type(infantsInput, '2');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/number of infants cannot exceed number of adults/i)).toBeInTheDocument();
    });
  });

  describe('airport search', () => {
    it('should show airport suggestions when typing', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      await user.type(fromField, 'JFK');

      await waitFor(() => {
        expect(screen.getByText(/john f. kennedy international airport/i)).toBeInTheDocument();
      });
    });

    it('should select airport from suggestions', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      await user.type(fromField, 'JFK');

      await waitFor(() => {
        const suggestion = screen.getByText(/john f. kennedy international airport/i);
        fireEvent.click(suggestion);
      });

      expect(fromField).toHaveValue('JFK - John F. Kennedy International Airport');
    });

    it('should handle invalid airport codes', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      await user.type(fromField, 'INVALID');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/please select a valid airport/i)).toBeInTheDocument();
    });

    it('should prevent selecting same origin and destination', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'JFK');

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(screen.getByText(/origin and destination cannot be the same/i)).toBeInTheDocument();
    });
  });

  describe('form submission', () => {
    it('should submit valid form data', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      const dateField = screen.getByTestId('date-picker');
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      await user.type(dateField, tomorrow.toISOString().split('T')[0]);

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(mockOnSearch).toHaveBeenCalledWith({
        from: 'JFK',
        to: 'LAX',
        departureDate: tomorrow.toISOString().split('T')[0],
        returnDate: undefined,
        passengers: { adults: 1, children: 0, infants: 0 },
        cabinClass: 'economy',
        tripType: 'one-way',
      });
    });

    it('should submit round trip data', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      // Switch to round trip
      const roundTripRadio = screen.getByRole('radio', { name: /round trip/i });
      await user.click(roundTripRadio);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      const dateFields = screen.getAllByTestId('date-picker');
      const departureDate = dateFields[0];
      const returnDate = dateFields[1];
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      
      await user.type(departureDate, tomorrow.toISOString().split('T')[0]);
      await user.type(returnDate, nextWeek.toISOString().split('T')[0]);

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      expect(mockOnSearch).toHaveBeenCalledWith({
        from: 'JFK',
        to: 'LAX',
        departureDate: tomorrow.toISOString().split('T')[0],
        returnDate: nextWeek.toISOString().split('T')[0],
        passengers: { adults: 1, children: 0, infants: 0 },
        cabinClass: 'economy',
        tripType: 'round-trip',
      });
    });
  });

  describe('loading state', () => {
    it('should show loading state on search button', () => {
      render(<FlightSearchForm {...defaultProps} loading={true} />);

      const searchButton = screen.getByRole('button', { name: /searching/i });
      expect(searchButton).toBeDisabled();
      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('should disable form fields while loading', () => {
      render(<FlightSearchForm {...defaultProps} loading={true} />);

      expect(screen.getByLabelText(/from/i)).toBeDisabled();
      expect(screen.getByLabelText(/to/i)).toBeDisabled();
      expect(screen.getByTestId('date-picker')).toBeDisabled();
    });
  });

  describe('form reset', () => {
    it('should reset form to default values', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      // Fill in some values
      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');

      const resetButton = screen.getByRole('button', { name: /reset/i });
      await user.click(resetButton);

      expect(fromField).toHaveValue('');
      expect(toField).toHaveValue('');
      expect(mockOnReset).toHaveBeenCalled();
    });
  });

  describe('accessibility', () => {
    it('should have proper labels and ARIA attributes', () => {
      render(<FlightSearchForm {...defaultProps} />);

      expect(screen.getByRole('form', { name: /flight search/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/from/i)).toHaveAttribute('aria-required', 'true');
      expect(screen.getByLabelText(/to/i)).toHaveAttribute('aria-required', 'true');
      expect(screen.getByLabelText(/departure date/i)).toHaveAttribute('aria-required', 'true');
    });

    it('should announce validation errors to screen readers', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const searchButton = screen.getByRole('button', { name: /search flights/i });
      await user.click(searchButton);

      const errorMessage = screen.getByText(/origin is required/i);
      expect(errorMessage).toHaveAttribute('role', 'alert');
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      
      // Tab navigation should work
      fromField.focus();
      await user.tab();
      expect(toField).toHaveFocus();
    });
  });

  describe('responsive design', () => {
    it('should adapt layout for mobile screens', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });

      render(<FlightSearchForm {...defaultProps} />);

      const form = screen.getByRole('form');
      expect(form).toHaveClass('flex-col'); // Mobile layout
    });

    it('should show condensed passenger selector on small screens', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 320,
      });

      render(<FlightSearchForm {...defaultProps} />);

      // Passenger selector might be collapsed or shown as dropdown
      expect(screen.getByText(/passengers/i)).toBeInTheDocument();
    });
  });

  describe('user experience', () => {
    it('should swap origin and destination', async () => {
      const user = userEvent.setup();
      render(<FlightSearchForm {...defaultProps} />);

      const fromField = screen.getByLabelText(/from/i);
      const toField = screen.getByLabelText(/to/i);
      
      await user.type(fromField, 'JFK');
      await user.type(toField, 'LAX');

      const swapButton = screen.getByRole('button', { name: /swap airports/i });
      await user.click(swapButton);

      expect(fromField).toHaveValue('LAX');
      expect(toField).toHaveValue('JFK');
    });

    it('should remember form values on page refresh', () => {
      // Mock localStorage
      const mockGetItem = jest.fn().mockReturnValue(JSON.stringify({
        from: 'JFK',
        to: 'LAX',
        tripType: 'round-trip',
      }));
      
      Object.defineProperty(window, 'localStorage', {
        value: { getItem: mockGetItem, setItem: jest.fn() },
        writable: true,
      });

      render(<FlightSearchForm {...defaultProps} />);

      expect(screen.getByLabelText(/from/i)).toHaveValue('JFK');
      expect(screen.getByLabelText(/to/i)).toHaveValue('LAX');
      expect(screen.getByRole('radio', { name: /round trip/i })).toBeChecked();
    });

    it('should show helpful placeholder text', () => {
      render(<FlightSearchForm {...defaultProps} />);

      expect(screen.getByPlaceholderText(/e.g., JFK, New York/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/e.g., LAX, Los Angeles/i)).toBeInTheDocument();
    });
  });
});