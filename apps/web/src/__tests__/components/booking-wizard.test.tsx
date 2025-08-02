import React from 'react';
import { render, screen, fireEvent } from '../utils/test-utils';
import { BookingWizard } from '@/components/booking/booking-wizard';
import { BookingStep } from '@/app/booking/page';

describe('BookingWizard', () => {
  const mockOnStepClick = jest.fn();
  
  const defaultProps = {
    currentStep: 'flight' as BookingStep,
    onStepClick: mockOnStepClick,
    completedSteps: [] as BookingStep[],
  };

  beforeEach(() => {
    mockOnStepClick.mockClear();
  });

  describe('rendering', () => {
    it('should render all booking steps', () => {
      render(<BookingWizard {...defaultProps} />);

      expect(screen.getByText('Flight Details')).toBeInTheDocument();
      expect(screen.getByText('Passenger Info')).toBeInTheDocument();
      expect(screen.getByText('Seat Selection')).toBeInTheDocument();
      expect(screen.getByText('Payment')).toBeInTheDocument();
      expect(screen.getByText('Confirmation')).toBeInTheDocument();
    });

    it('should render step descriptions', () => {
      render(<BookingWizard {...defaultProps} />);

      expect(screen.getByText('Review your selected flight')).toBeInTheDocument();
      expect(screen.getByText('Enter traveler details')).toBeInTheDocument();
      expect(screen.getByText('Choose your seats')).toBeInTheDocument();
      expect(screen.getByText('Complete your booking')).toBeInTheDocument();
      expect(screen.getByText('Booking complete')).toBeInTheDocument();
    });

    it('should render progress bar', () => {
      render(<BookingWizard {...defaultProps} />);

      expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();
      expect(screen.getByText('20% complete')).toBeInTheDocument();
    });

    it('should show correct progress for different steps', () => {
      render(<BookingWizard {...defaultProps} currentStep="payment" />);

      expect(screen.getByText('Step 4 of 5')).toBeInTheDocument();
      expect(screen.getByText('80% complete')).toBeInTheDocument();
    });
  });

  describe('step states', () => {
    it('should mark current step as active', () => {
      render(<BookingWizard {...defaultProps} currentStep="passengers" />);

      const passengersStep = screen.getByRole('button', { name: /passenger info/i });
      expect(passengersStep).toHaveAttribute('aria-current', 'step');
    });

    it('should mark completed steps with check icons', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="seats"
          completedSteps={['flight', 'passengers']}
        />
      );

      // Check icons should be present for completed steps
      const checkIcons = screen.getAllByTestId('check-icon');
      expect(checkIcons).toHaveLength(2);
    });

    it('should show step icons for non-completed steps', () => {
      render(<BookingWizard {...defaultProps} />);

      // All steps should show their respective icons (not check marks)
      expect(screen.getByTestId('plane-icon')).toBeInTheDocument();
      expect(screen.getByTestId('users-icon')).toBeInTheDocument();
      expect(screen.getByTestId('car-icon')).toBeInTheDocument();
      expect(screen.getByTestId('credit-card-icon')).toBeInTheDocument();
      expect(screen.getByTestId('check-circle-icon')).toBeInTheDocument();
    });

    it('should apply correct CSS classes for step states', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="passengers"
          completedSteps={['flight']}
        />
      );

      const flightStep = screen.getByRole('button', { name: /flight details/i });
      const passengersStep = screen.getByRole('button', { name: /passenger info/i });
      const seatsStep = screen.getByRole('button', { name: /seat selection/i });

      // Completed step should have completed styling
      expect(flightStep.querySelector('.bg-brand-500')).toBeInTheDocument();
      
      // Active step should have active styling
      expect(passengersStep.querySelector('.border-brand-500')).toBeInTheDocument();
      
      // Future step should have disabled styling
      expect(seatsStep.querySelector('.border-neutral-300')).toBeInTheDocument();
    });
  });

  describe('step navigation', () => {
    it('should allow clicking on current step', () => {
      render(<BookingWizard {...defaultProps} currentStep="passengers" />);

      const passengersStep = screen.getByRole('button', { name: /passenger info/i });
      fireEvent.click(passengersStep);

      expect(mockOnStepClick).toHaveBeenCalledWith('passengers');
    });

    it('should allow clicking on completed steps', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="seats"
          completedSteps={['flight', 'passengers']}
        />
      );

      const flightStep = screen.getByRole('button', { name: /flight details/i });
      fireEvent.click(flightStep);

      expect(mockOnStepClick).toHaveBeenCalledWith('flight');
    });

    it('should not allow clicking on future steps that are not accessible', () => {
      render(<BookingWizard {...defaultProps} currentStep="flight" />);

      const paymentStep = screen.getByRole('button', { name: /payment/i });
      fireEvent.click(paymentStep);

      expect(mockOnStepClick).not.toHaveBeenCalled();
      expect(paymentStep).toHaveClass('cursor-not-allowed');
    });

    it('should allow clicking on next step if current step is completed', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="flight"
          completedSteps={['flight']}
        />
      );

      const passengersStep = screen.getByRole('button', { name: /passenger info/i });
      fireEvent.click(passengersStep);

      expect(mockOnStepClick).toHaveBeenCalledWith('passengers');
    });

    it('should handle hover effects on clickable steps', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="passengers"
          completedSteps={['flight']}
        />
      );

      const flightStep = screen.getByRole('button', { name: /flight details/i });
      
      expect(flightStep).toHaveClass('hover:scale-105', 'cursor-pointer');
    });
  });

  describe('progress visualization', () => {
    it('should show correct progress bar width', () => {
      const { rerender } = render(<BookingWizard {...defaultProps} currentStep="flight" />);
      
      let progressBar = screen.getByRole('progressbar', { hidden: true });
      expect(progressBar).toHaveStyle('width: 20%');

      rerender(<BookingWizard {...defaultProps} currentStep="confirmation" />);
      progressBar = screen.getByRole('progressbar', { hidden: true });
      expect(progressBar).toHaveStyle('width: 100%');
    });

    it('should show connection lines between steps', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="seats"
          completedSteps={['flight', 'passengers']}
        />
      );

      // Connection lines should be colored appropriately based on completion
      const connectionLines = screen.getAllByTestId('connection-line');
      
      // First two lines should be completed (colored)
      expect(connectionLines[0]).toHaveClass('bg-brand-500');
      expect(connectionLines[1]).toHaveClass('bg-brand-500');
      
      // Remaining lines should be neutral
      expect(connectionLines[2]).toHaveClass('bg-neutral-200');
      expect(connectionLines[3]).toHaveClass('bg-neutral-200');
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<BookingWizard {...defaultProps} />);

      expect(screen.getByRole('navigation', { name: 'Booking progress' })).toBeInTheDocument();
    });

    it('should set aria-current="step" for current step', () => {
      render(<BookingWizard {...defaultProps} currentStep="passengers" />);

      const passengersStep = screen.getByRole('button', { name: /passenger info/i });
      expect(passengersStep).toHaveAttribute('aria-current', 'step');

      const flightStep = screen.getByRole('button', { name: /flight details/i });
      expect(flightStep).not.toHaveAttribute('aria-current');
    });

    it('should disable non-clickable steps', () => {
      render(<BookingWizard {...defaultProps} currentStep="flight" />);

      const paymentStep = screen.getByRole('button', { name: /payment/i });
      expect(paymentStep).toBeDisabled();
    });

    it('should support keyboard navigation', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="passengers"
          completedSteps={['flight']}
        />
      );

      const flightStep = screen.getByRole('button', { name: /flight details/i });
      
      // Should be focusable
      flightStep.focus();
      expect(document.activeElement).toBe(flightStep);

      // Should respond to Enter key
      fireEvent.keyDown(flightStep, { key: 'Enter', code: 'Enter' });
      expect(mockOnStepClick).toHaveBeenCalledWith('flight');
    });
  });

  describe('responsive behavior', () => {
    it('should handle small screen layouts', () => {
      // Mock window innerWidth for mobile
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });

      render(<BookingWizard {...defaultProps} />);

      // Step labels should still be visible but potentially with different styling
      expect(screen.getByText('Flight Details')).toBeInTheDocument();
      expect(screen.getByText('Passenger Info')).toBeInTheDocument();
    });

    it('should maintain step functionality on different screen sizes', () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 768,
      });

      render(
        <BookingWizard
          {...defaultProps}
          currentStep="passengers"
          completedSteps={['flight']}
        />
      );

      const flightStep = screen.getByRole('button', { name: /flight details/i });
      fireEvent.click(flightStep);

      expect(mockOnStepClick).toHaveBeenCalledWith('flight');
    });
  });

  describe('step transitions', () => {
    it('should handle step transitions smoothly', () => {
      const { rerender } = render(<BookingWizard {...defaultProps} currentStep="flight" />);

      // Progress from flight to passengers
      rerender(
        <BookingWizard
          {...defaultProps}
          currentStep="passengers"
          completedSteps={['flight']}
        />
      );

      expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
      expect(screen.getByText('40% complete')).toBeInTheDocument();

      // Check that flight step is now marked as completed
      const flightStepButton = screen.getByRole('button', { name: /flight details/i });
      expect(flightStepButton.querySelector('.bg-brand-500')).toBeInTheDocument();
    });

    it('should handle going backwards in steps', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="flight"
          completedSteps={['flight', 'passengers', 'seats']}
        />
      );

      // Should be able to go back to any completed step
      const seatsStep = screen.getByRole('button', { name: /seat selection/i });
      fireEvent.click(seatsStep);

      expect(mockOnStepClick).toHaveBeenCalledWith('seats');
    });
  });

  describe('edge cases', () => {
    it('should handle empty completed steps array', () => {
      render(<BookingWizard {...defaultProps} completedSteps={[]} />);

      // Only current step should be clickable
      const flightStep = screen.getByRole('button', { name: /flight details/i });
      const passengersStep = screen.getByRole('button', { name: /passenger info/i });

      expect(flightStep).not.toBeDisabled();
      expect(passengersStep).toBeDisabled();
    });

    it('should handle all steps completed', () => {
      render(
        <BookingWizard
          {...defaultProps}
          currentStep="confirmation"
          completedSteps={['flight', 'passengers', 'seats', 'payment', 'confirmation']}
        />
      );

      // All steps should be clickable
      expect(screen.getByRole('button', { name: /flight details/i })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /passenger info/i })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /seat selection/i })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /payment/i })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /confirmation/i })).not.toBeDisabled();

      expect(screen.getByText('100% complete')).toBeInTheDocument();
    });

    it('should handle invalid current step gracefully', () => {
      // This shouldn't happen in real usage but test defensive coding
      render(<BookingWizard {...defaultProps} currentStep={'invalid' as BookingStep} />);

      // Should still render without crashing
      expect(screen.getByText('Flight Details')).toBeInTheDocument();
    });
  });
});