# FlightBooker Component Library Documentation

## Overview

This comprehensive component library provides all the building blocks needed to create consistent, accessible, and conversion-optimized flight booking experiences. Each component is designed with our user personas in mind and addresses specific UX research insights.

## Design Principles

### 1. Trust-First Design
- Clear visual hierarchy
- Transparent pricing displays
- Security indicators
- Professional aesthetics

### 2. Mobile-First Approach
- Touch-friendly interfaces (44px minimum)
- Responsive breakpoints
- Thumb-reach optimization
- Progressive enhancement

### 3. Accessibility Built-In
- WCAG 2.1 AA compliance
- High contrast support
- Screen reader optimization
- Keyboard navigation

### 4. Conversion Optimization
- Reduced cognitive load
- Clear call-to-action buttons
- Progress indicators
- Trust signals

---

## Core Components

### Button Component

**Purpose**: Primary interaction element optimized for conversions and accessibility.

**Variants**:
- `default` - Primary brand CTA (flight booking)
- `outline` - Secondary actions
- `ghost` - Minimal impact actions
- `success` - Confirmation states
- `warning` - Caution actions
- `destructive` - Delete/cancel actions
- `premium` - Premium feature promotion

**Usage**:
```tsx
import { Button } from '@/components/ui/button';

// Primary booking CTA
<Button size="lg" className="w-full">
  Book Flight - $299
</Button>

// Secondary action
<Button variant="outline" size="md">
  Compare Prices
</Button>

// Loading state
<Button loading loadingText="Booking flight...">
  Processing
</Button>

// With icons
<Button leftIcon={<Plane />} rightIcon={<ArrowRight />}>
  Select Flight
</Button>
```

**Accessibility Features**:
- Minimum 44px touch target
- High contrast focus rings
- ARIA attributes
- Loading state announcements

---

### FlightCard Component

**Purpose**: Display flight information in scannable, comparable format addressing the 81% abandonment rate issue.

**Key Features**:
- **Clear Visual Hierarchy**: Price, time, airline prominence
- **Trust Indicators**: On-time status, refundable, baggage included
- **Comparison Support**: Easy selection and comparison
- **Mobile Optimized**: Thumb-friendly interactions

**Usage**:
```tsx
import { FlightCard } from '@/components/ui/flight-card';

const flightData = {
  id: 'AA123',
  segments: [{
    airline: { name: 'American Airlines', code: 'AA' },
    flightNumber: 'AA123',
    departure: { 
      airport: { code: 'JFK', city: 'New York' },
      time: new Date('2024-12-01T08:30:00')
    },
    arrival: {
      airport: { code: 'LHR', city: 'London' },
      time: new Date('2024-12-01T20:15:00')
    },
    status: 'on-time'
  }],
  price: { amount: 299, currency: 'USD' },
  class: 'economy',
  isRefundable: true
};

<FlightCard 
  flight={flightData}
  onSelect={(id) => handleSelectFlight(id)}
  onCompare={(id) => handleCompare(id)}
/>
```

**Trust-Building Elements**:
- Flight status indicators
- Airline ratings
- Refund/change policies
- Baggage information
- Carbon emission data

---

### FlightSearchForm Component

**Purpose**: Conversion-optimized search form addressing mobile-first UX insights.

**Key Features**:
- **Progressive Disclosure**: Reduces cognitive load
- **Smart Defaults**: Economy class, round-trip
- **Popular Destinations**: Quick selection options
- **Trust Indicators**: No fees, price guarantee
- **Accessibility**: Full keyboard navigation

**Usage**:
```tsx
import { FlightSearchForm } from '@/components/ui/flight-search-form';

const popularDestinations = [
  { code: 'LAX', name: 'Los Angeles', city: 'Los Angeles', country: 'USA' },
  { code: 'LHR', name: 'Heathrow', city: 'London', country: 'UK' }
];

<FlightSearchForm 
  onSearch={(params) => handleSearch(params)}
  popularDestinations={popularDestinations}
  loading={isSearching}
/>
```

**Conversion Optimizations**:
- Large, accessible search button
- Clear validation messages
- Trust indicators below form
- Swap locations button for ease

---

### Badge Component

**Purpose**: Status indicators and categorical labels for quick information scanning.

**Variants**:
- `default` - General purpose
- `success` - Positive status (on-time)
- `warning` - Caution (delayed)
- `error` - Negative status (cancelled)
- `outline` - Subtle indicators
- Flight-specific: `economy`, `business`, `first`, `on-time`, `delayed`

**Usage**:
```tsx
import { Badge } from '@/components/ui/badge';

// Flight status
<Badge variant="success">On Time</Badge>
<Badge variant="warning">Delayed 15 min</Badge>
<Badge variant="error">Cancelled</Badge>

// Class indicators
<Badge variant="business">Business Class</Badge>
<Badge variant="economy">Economy</Badge>

// Custom styling
<Badge className="bg-gradient-to-r from-gold-400 to-gold-600">
  First Class
</Badge>
```

---

### Loading States

**Purpose**: Maintain user trust during search and booking processes with transparent progress indication.

**Components**:
- `LoadingSpinner` - Basic spinner with brand styling
- `FlightSearchLoading` - Multi-stage search progress
- `FlightCardSkeleton` - Content placeholder
- `SearchResultsLoading` - Multiple skeletons
- `PageLoading` - Full page loading state

**Usage**:
```tsx
import { 
  FlightSearchLoading, 
  SearchResultsLoading,
  FlightCardSkeleton 
} from '@/components/ui/loading-states';

// Search progress with stages
<FlightSearchLoading 
  stage="searching" 
  flightsFound={24}
/>

// Results loading
<SearchResultsLoading count={5} />

// Individual card skeleton
<FlightCardSkeleton />
```

**Trust-Building Features**:
- Progress indicators
- Stage descriptions
- Security messaging
- Estimated completion times

---

## Layout Components

### Homepage Component

**Purpose**: Conversion-optimized landing page addressing the 81% abandonment rate with trust signals.

**Key Sections**:
1. **Hero with Search** - Immediate value proposition
2. **Trust Indicators** - Security, support, guarantees
3. **Featured Deals** - Social proof and urgency
4. **Testimonials** - User persona validation
5. **CTA Section** - App download and contact

**Usage**:
```tsx
import { Homepage } from '@/components/layouts/homepage';

<Homepage 
  onSearch={handleFlightSearch}
  popularDestinations={destinations}
/>
```

**Conversion Elements**:
- Above-fold search form
- Trust badges (24/7 support, price guarantee)
- Customer testimonials
- Limited-time offers
- Clear value propositions

---

## Design Tokens Integration

### Color Usage Guidelines

```tsx
// Brand colors for CTAs and trust
className="bg-brand-500 hover:bg-brand-600"
className="text-brand-600"

// Semantic colors for status
className="text-success-600" // On-time flights
className="text-warning-600" // Delayed flights  
className="text-error-600"   // Cancelled flights

// Neutral colors for hierarchy
className="text-neutral-900" // Primary text
className="text-neutral-600" // Secondary text
className="text-neutral-400" // Muted text
```

### Typography Scale

```tsx
// Flight-specific text sizes
className="text-flight-price"    // 24px, bold pricing
className="text-flight-time"     // 18px, semibold times
className="text-flight-code"     // 14px, medium codes

// General hierarchy
className="text-5xl font-bold"   // Hero headlines
className="text-3xl font-bold"   // Section headers  
className="text-xl font-semibold" // Card titles
className="text-base"            // Body text
className="text-sm text-neutral-600" // Help text
```

### Spacing System

```tsx
// Component spacing (4px base unit)
className="p-4"     // 16px padding
className="mb-6"    // 24px margin bottom
className="space-y-4" // 16px vertical spacing

// Layout spacing  
className="py-16"   // Section padding
className="max-w-7xl mx-auto px-4" // Container
```

---

## Responsive Design Patterns

### Breakpoint Usage

```tsx
// Mobile-first responsive classes
className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
className="text-base lg:text-lg"
className="p-4 lg:p-6"
className="space-y-4 md:space-y-0 md:space-x-4"
```

### Mobile Optimization

```tsx
// Touch-friendly buttons
className="h-12 px-6" // 48px minimum height

// Thumb-reach considerations
className="fixed bottom-4 right-4" // FAB positioning
className="sticky bottom-0" // Bottom action bars

// Readable text sizes
className="text-base" // Never smaller than 16px
```

---

## Animation and Micro-interactions

### Entry Animations

```tsx
// Fade in animations
className="animate-fade-in"
className="animate-fade-in-up"
className="animate-slide-up"

// Staggered animations for lists
{items.map((item, index) => (
  <div 
    key={item.id}
    className="animate-fade-in-up"
    style={{ animationDelay: `${index * 100}ms` }}
  >
    {item.content}
  </div>
))}
```

### Interactive States

```tsx
// Button hover effects
className="hover:scale-[1.02] hover:shadow-lg active:scale-[0.98]"

// Card interactions
className="group hover:shadow-medium transition-all duration-200"
className="group-hover:translate-y-1"

// Loading states
className="animate-pulse"
className="animate-spin"
```

### Reduced Motion Support

```css
@media (prefers-reduced-motion: reduce) {
  .animate-fade-in,
  .animate-slide-up,
  .animate-bounce {
    animation: none !important;
  }
  
  .transition-all {
    transition: none !important;
  }
}
```

---

## Form Components and Validation

### Input Patterns

```tsx
// Standard text input
<div className="space-y-2">
  <label className="block text-sm font-medium text-neutral-700">
    Departure Airport
  </label>
  <input 
    type="text"
    className="w-full px-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent"
    placeholder="Enter city or airport code"
  />
  <p className="text-sm text-neutral-500">
    e.g., New York or JFK
  </p>
</div>

// Error state
<div className="space-y-2">
  <input 
    className="w-full px-4 py-3 border border-error-300 rounded-lg focus:ring-2 focus:ring-error-500"
    aria-invalid="true"
    aria-describedby="error-message"
  />
  <p id="error-message" className="text-sm text-error-600" role="alert">
    Please select a departure airport
  </p>
</div>
```

### Date and Time Inputs

```tsx
// Date picker styling
<input 
  type="date"
  className="w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-brand-500"
  min={new Date().toISOString().split('T')[0]}
/>

// Time display formatting
<time className="text-2xl font-bold text-neutral-900">
  {formatFlightTime(departureTime)}
</time>
```

---

## Error Handling and Validation

### Error Message Patterns

```tsx
// Field-level errors
<div role="group" aria-labelledby="field-label">
  <label id="field-label">Passenger Name</label>
  <input aria-describedby="field-error" />
  <div id="field-error" role="alert" className="text-error-600">
    Name must match passport exactly
  </div>
</div>

// Page-level errors
<div role="alert" className="bg-error-50 border border-error-200 rounded-lg p-4">
  <h3 className="font-semibold text-error-800">Booking Error</h3>
  <p className="text-error-700">
    This flight is no longer available. Please select another option.
  </p>
  <Button variant="outline" className="mt-3">
    Return to Search
  </Button>
</div>
```

### Success States

```tsx
// Confirmation messages
<div role="status" className="bg-success-50 border border-success-200 rounded-lg p-4">
  <div className="flex items-center">
    <CheckCircle className="w-5 h-5 text-success-600 mr-3" />
    <div>
      <h3 className="font-semibold text-success-800">Booking Confirmed!</h3>
      <p className="text-success-700">
        Your flight AA123 has been successfully booked.
      </p>
    </div>
  </div>
</div>
```

---

## Performance Optimization

### Lazy Loading Components

```tsx
// Lazy load heavy components
const FlightMap = lazy(() => import('./FlightMap'));
const SeatSelector = lazy(() => import('./SeatSelector'));

// Usage with Suspense
<Suspense fallback={<FlightCardSkeleton />}>
  <FlightResults flights={flights} />
</Suspense>
```

### Image Optimization

```tsx
// Optimized flight images
<img 
  src={`/images/airlines/${airline.code.toLowerCase()}.webp`}
  alt={airline.name}
  className="w-8 h-8 rounded"
  loading="lazy"
  width={32}
  height={32}
/>
```

---

## Testing Guidelines

### Component Testing

```tsx
// Example test structure
import { render, screen, fireEvent } from '@testing-library/react';
import { FlightCard } from './flight-card';

test('displays flight information correctly', () => {
  const flight = mockFlightData;
  render(<FlightCard flight={flight} onSelect={jest.fn()} />);
  
  expect(screen.getByText('American Airlines')).toBeInTheDocument();
  expect(screen.getByText('$299')).toBeInTheDocument();
  expect(screen.getByText('On Time')).toBeInTheDocument();
});

test('calls onSelect when button clicked', () => {
  const handleSelect = jest.fn();
  render(<FlightCard flight={mockFlightData} onSelect={handleSelect} />);
  
  fireEvent.click(screen.getByText('Select Flight'));
  expect(handleSelect).toHaveBeenCalledWith(mockFlightData.id);
});
```

### Accessibility Testing

```tsx
// Accessibility test patterns
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

test('should not have accessibility violations', async () => {
  const { container } = render(<FlightSearchForm />);
  const results = await axe(container);
  expect(results).toHaveNoViolations();
});
```

---

## Implementation Checklist

### For Each Component
- [ ] **Accessibility**: WCAG 2.1 AA compliance
- [ ] **Responsive**: Mobile-first design
- [ ] **Performance**: Optimized bundle size
- [ ] **Testing**: Unit and accessibility tests
- [ ] **Documentation**: Usage examples and props
- [ ] **Error Handling**: Graceful failure states
- [ ] **Loading States**: Progress indicators
- [ ] **Keyboard Navigation**: Full keyboard support

### For Each Page
- [ ] **SEO**: Proper meta tags and structure
- [ ] **Performance**: Lighthouse score 90+
- [ ] **Accessibility**: Screen reader testing
- [ ] **Mobile**: Touch-friendly interactions
- [ ] **Trust Signals**: Security and guarantee badges
- [ ] **Conversion**: Clear CTAs and value props

This component library ensures consistent, accessible, and conversion-optimized flight booking experiences across all FlightBooker interfaces.