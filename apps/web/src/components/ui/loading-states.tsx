import * as React from 'react';
import { Plane, Search, Clock, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  className,
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12',
  };

  return (
    <div className={cn('animate-spin', sizeClasses[size], className)}>
      <Plane className="w-full h-full text-brand-500" />
    </div>
  );
};

interface FlightSearchLoadingProps {
  stage?: 'searching' | 'found' | 'complete';
  flightsFound?: number;
  className?: string;
}

export const FlightSearchLoading: React.FC<FlightSearchLoadingProps> = ({
  stage = 'searching',
  flightsFound = 0,
  className,
}) => {
  const [currentStage, setCurrentStage] = React.useState(stage);
  const [foundCount, setFoundCount] = React.useState(0);

  React.useEffect(() => {
    if (stage === 'searching') {
      setCurrentStage('searching');
      setFoundCount(0);
    } else if (stage === 'found') {
      setCurrentStage('found');
      // Animate the count up
      const timer = setInterval(() => {
        setFoundCount(prev => {
          if (prev >= flightsFound) {
            clearInterval(timer);
            return flightsFound;
          }
          return prev + Math.ceil((flightsFound - prev) / 10);
        });
      }, 100);
      return () => clearInterval(timer);
    } else {
      setCurrentStage('complete');
    }
  }, [stage, flightsFound]);

  const stages = [
    {
      key: 'searching',
      icon: Search,
      title: 'Searching flights...',
      description: 'We\'re scanning hundreds of airlines for the best deals',
      active: currentStage === 'searching',
      completed: ['found', 'complete'].includes(currentStage),
    },
    {
      key: 'found',
      icon: Plane,
      title: `Found ${foundCount} flights`,
      description: 'Comparing prices and schedules for you',
      active: currentStage === 'found',
      completed: currentStage === 'complete',
    },
    {
      key: 'complete',
      icon: CheckCircle,
      title: 'Search complete!',
      description: 'Here are your best flight options',
      active: currentStage === 'complete',
      completed: false,
    },
  ];

  return (
    <div className={cn('max-w-md mx-auto p-8', className)}>
      <div className="space-y-6">
        {stages.map((stageItem, index) => {
          const IconComponent = stageItem.icon;
          return (
            <div
              key={stageItem.key}
              className={cn(
                'flex items-start space-x-4 transition-all duration-500',
                stageItem.active ? 'opacity-100' : 'opacity-60'
              )}
            >
              {/* Icon */}
              <div
                className={cn(
                  'flex items-center justify-center w-12 h-12 rounded-full transition-all duration-500',
                  stageItem.completed
                    ? 'bg-success-100 text-success-600'
                    : stageItem.active
                    ? 'bg-brand-100 text-brand-600'
                    : 'bg-neutral-100 text-neutral-400'
                )}
              >
                {stageItem.active && stageItem.key === 'searching' ? (
                  <Search className="w-6 h-6 animate-pulse" />
                ) : stageItem.active && stageItem.key === 'found' ? (
                  <Plane className="w-6 h-6 animate-bounce" />
                ) : (
                  <IconComponent className="w-6 h-6" />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <h3
                  className={cn(
                    'text-lg font-semibold transition-colors duration-300',
                    stageItem.active
                      ? 'text-neutral-900'
                      : 'text-neutral-600'
                  )}
                >
                  {stageItem.title}
                </h3>
                <p
                  className={cn(
                    'text-sm transition-colors duration-300',
                    stageItem.active
                      ? 'text-neutral-600'
                      : 'text-neutral-400'
                  )}
                >
                  {stageItem.description}
                </p>

                {/* Progress bar for active stage */}
                {stageItem.active && stageItem.key !== 'complete' && (
                  <div className="mt-2 w-full bg-neutral-200 rounded-full h-1.5">
                    <div
                      className={cn(
                        'h-1.5 rounded-full transition-all duration-1000',
                        stageItem.key === 'searching'
                          ? 'bg-brand-500 animate-pulse w-1/3'
                          : 'bg-success-500 w-full'
                      )}
                    />
                  </div>
                )}
              </div>

              {/* Connector Line */}
              {index < stages.length - 1 && (
                <div className="absolute left-6 mt-12 w-px h-8 bg-neutral-200" />
              )}
            </div>
          );
        })}
      </div>

      {/* Trust messaging during loading */}
      <div className="mt-8 p-4 bg-brand-50 rounded-lg border border-brand-100">
        <div className="flex items-start space-x-3">
          <div className="w-2 h-2 bg-brand-500 rounded-full mt-2 animate-pulse" />
          <div>
            <p className="text-sm font-medium text-brand-800">
              Secure Search in Progress
            </p>
            <p className="text-xs text-brand-600 mt-1">
              Your search is encrypted and private. We never store your search history.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className }) => {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-neutral-200',
        className
      )}
    />
  );
};

// Flight Card Skeleton for loading states
export const FlightCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-xl border shadow-soft p-6 animate-fade-in">
      <div className="flex items-start justify-between">
        {/* Left side - Flight info skeleton */}
        <div className="flex-1 space-y-4">
          {/* Airline info */}
          <div className="flex items-center space-x-4">
            <Skeleton className="w-8 h-8 rounded" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>

          {/* Flight route */}
          <div className="flex items-center space-x-4">
            <div className="text-center space-y-2">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-3 w-20" />
            </div>

            <div className="flex-1 flex flex-col items-center space-y-2">
              <div className="flex items-center w-full">
                <div className="flex-1 h-px bg-neutral-200"></div>
                <Skeleton className="w-6 h-6 rounded-full mx-2" />
                <div className="flex-1 h-px bg-neutral-200"></div>
              </div>
              <Skeleton className="h-3 w-16" />
            </div>

            <div className="text-center space-y-2">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>

          {/* Amenities */}
          <div className="flex items-center space-x-4">
            <Skeleton className="h-6 w-20 rounded-full" />
            <div className="flex space-x-2">
              <Skeleton className="w-4 h-4" />
              <Skeleton className="w-4 h-4" />
              <Skeleton className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Right side - Price and action */}
        <div className="ml-6 text-right space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-12 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
};

// Search Results Loading
interface SearchResultsLoadingProps {
  count?: number;
  className?: string;
}

export const SearchResultsLoading: React.FC<SearchResultsLoadingProps> = ({
  count = 5,
  className,
}) => {
  return (
    <div className={cn('space-y-4', className)}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="animate-fade-in-up"
          style={{ animationDelay: `${index * 100}ms` }}
        >
          <FlightCardSkeleton />
        </div>
      ))}
    </div>
  );
};

// Button Loading State
interface ButtonLoadingProps {
  children: React.ReactNode;
  loading?: boolean;
  loadingText?: string;
  className?: string;
}

export const ButtonLoading: React.FC<ButtonLoadingProps> = ({
  children,
  loading = false,
  loadingText = 'Loading...',
  className,
}) => {
  return (
    <div className={cn('relative', className)}>
      {loading && (
        <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center rounded-lg">
          <div className="flex items-center space-x-2">
            <LoadingSpinner size="sm" />
            <span className="text-sm text-neutral-600">{loadingText}</span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
};

// Page Loading
export const PageLoading: React.FC = () => {
  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
      <div className="text-center">
        <div className="mb-8">
          <LoadingSpinner size="xl" className="mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-neutral-900 mb-2">
            Loading FlightBooker
          </h2>
          <p className="text-neutral-600">
            Preparing your flight booking experience...
          </p>
        </div>

        {/* Loading progress bars */}
        <div className="space-y-3 max-w-xs mx-auto">
          <div className="flex items-center space-x-3">
            <div className="w-full bg-neutral-200 rounded-full h-2">
              <div className="bg-brand-500 h-2 rounded-full animate-pulse" style={{ width: '75%' }} />
            </div>
            <span className="text-xs text-neutral-500 whitespace-nowrap">75%</span>
          </div>
        </div>

        {/* Trust indicator */}
        <div className="mt-8 p-4 bg-white rounded-lg shadow-sm max-w-sm mx-auto">
          <div className="flex items-center justify-center space-x-2 text-sm text-neutral-600">
            <div className="w-2 h-2 bg-success-500 rounded-full" />
            <span>Secure connection verified</span>
          </div>
        </div>
      </div>
    </div>
  );
};