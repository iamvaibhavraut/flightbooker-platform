'use client';

import React from 'react';
import { 
  Check, 
  Plane, 
  Users, 
  Car, 
  CreditCard, 
  CheckCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BookingStep } from '@/app/booking/page';

interface BookingWizardProps {
  currentStep: BookingStep;
  onStepClick: (step: BookingStep) => void;
  completedSteps: BookingStep[];
}

interface StepConfig {
  key: BookingStep;
  title: string;
  description: string;
  icon: React.ElementType;
}

const steps: StepConfig[] = [
  {
    key: 'flight',
    title: 'Flight Details',
    description: 'Review your selected flight',
    icon: Plane,
  },
  {
    key: 'passengers',
    title: 'Passenger Info',
    description: 'Enter traveler details',
    icon: Users,
  },
  {
    key: 'seats',
    title: 'Seat Selection',
    description: 'Choose your seats',
    icon: Car,
  },
  {
    key: 'payment',
    title: 'Payment',
    description: 'Complete your booking',
    icon: CreditCard,
  },
  {
    key: 'confirmation',
    title: 'Confirmation',
    description: 'Booking complete',
    icon: CheckCircle,
  },
];

export const BookingWizard: React.FC<BookingWizardProps> = ({
  currentStep,
  onStepClick,
  completedSteps,
}) => {
  const currentStepIndex = steps.findIndex(step => step.key === currentStep);

  const isStepCompleted = (step: BookingStep) => {
    return completedSteps.includes(step);
  };

  const isStepActive = (step: BookingStep) => {
    return currentStep === step;
  };

  const isStepClickable = (stepIndex: number) => {
    // Allow clicking on current step, completed steps, and the next step if current is completed
    return stepIndex <= currentStepIndex || completedSteps.includes(steps[stepIndex - 1]?.key);
  };

  return (
    <div className="py-6">
      <nav aria-label="Booking progress">
        <ol className="flex items-center justify-between">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isCompleted = isStepCompleted(step.key);
            const isActive = isStepActive(step.key);
            const isClickable = isStepClickable(index);
            const isLast = index === steps.length - 1;

            return (
              <li key={step.key} className="relative flex-1">
                {/* Connection Line */}
                {!isLast && (
                  <div
                    className={cn(
                      'absolute top-4 left-1/2 w-full h-0.5 -translate-y-1/2 transition-colors',
                      index < currentStepIndex || isCompleted
                        ? 'bg-brand-500'
                        : 'bg-neutral-200'
                    )}
                    style={{ left: '50%', right: '-50%' }}
                  />
                )}

                {/* Step Button */}
                <button
                  onClick={() => isClickable && onStepClick(step.key)}
                  disabled={!isClickable}
                  className={cn(
                    'relative flex flex-col items-center group transition-all duration-200',
                    isClickable && 'hover:scale-105 cursor-pointer',
                    !isClickable && 'cursor-not-allowed'
                  )}
                  aria-current={isActive ? 'step' : undefined}
                >
                  {/* Step Circle */}
                  <div
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-200 z-10 bg-white',
                      isCompleted && 'bg-brand-500 border-brand-500 text-white',
                      isActive && !isCompleted && 'border-brand-500 text-brand-600 bg-brand-50',
                      !isActive && !isCompleted && 'border-neutral-300 text-neutral-400'
                    )}
                  >
                    {isCompleted ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>

                  {/* Step Label */}
                  <div className="mt-2 text-center max-w-24">
                    <p
                      className={cn(
                        'text-sm font-medium transition-colors',
                        isActive ? 'text-brand-600' : 'text-neutral-900'
                      )}
                    >
                      {step.title}
                    </p>
                    <p
                      className={cn(
                        'text-xs mt-1 transition-colors',
                        isActive ? 'text-brand-500' : 'text-neutral-500'
                      )}
                    >
                      {step.description}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Progress Bar */}
      <div className="mt-6">
        <div className="bg-neutral-200 rounded-full h-2 overflow-hidden">
          <div
            className="bg-gradient-to-r from-brand-500 to-brand-600 h-full transition-all duration-300 ease-out"
            style={{
              width: `${((currentStepIndex + 1) / steps.length) * 100}%`,
            }}
          />
        </div>
        <div className="flex justify-between mt-2 text-xs text-neutral-500">
          <span>Step {currentStepIndex + 1} of {steps.length}</span>
          <span>{Math.round(((currentStepIndex + 1) / steps.length) * 100)}% complete</span>
        </div>
      </div>
    </div>
  );
};