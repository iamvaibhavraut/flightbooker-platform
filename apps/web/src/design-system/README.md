# FlightBooker Design System

## 🎨 Overview

The FlightBooker Design System is a comprehensive, accessible, and conversion-optimized component library built specifically for flight booking platforms. It addresses key UX research insights including the 81% abandonment rate issue and provides a mobile-first, trust-building experience.

## 🎯 Design Principles

### 1. **Trust-First Design**
- Clear visual hierarchy for transparent pricing
- Security indicators and guarantees
- Professional aesthetics that build confidence
- Explicit no-hidden-fees messaging

### 2. **Mobile-First Approach**
- 68% of traffic is mobile, optimized for conversion
- Thumb-reach optimization for one-handed use
- Touch-friendly 44px minimum targets
- Progressive enhancement for larger screens

### 3. **Accessibility Built-In**
- WCAG 2.1 AA compliance
- 4.5:1 minimum contrast ratios
- Full keyboard navigation support
- Screen reader optimized

### 4. **Conversion Optimization**
- Reduced cognitive load through progressive disclosure
- Clear call-to-action hierarchy
- Trust signals throughout the journey
- Fast loading with skeleton states

## 🚀 Quick Start

### Installation

```bash
# Install required dependencies
npm install @radix-ui/react-slot class-variance-authority clsx tailwind-merge lucide-react

# Install Tailwind CSS (if not already installed)
npm install -D tailwindcss autoprefixer postcss
```

### Setup

1. **Import the Tailwind configuration:**
```js
// tailwind.config.js
module.exports = {
  // ... your existing config
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    // Add design system paths
  ],
  // Import the FlightBooker theme extension
  theme: {
    extend: {
      // See tailwind.config.js for full configuration
    }
  }
}
```

2. **Import design tokens:**
```tsx
import { designTokens } from '@/design-system/tokens';
```

3. **Use components:**
```tsx
import { Button } from '@/components/ui/button';
import { FlightCard } from '@/components/ui/flight-card';
import { FlightSearchForm } from '@/components/ui/flight-search-form';
```

## 📦 Component Library

### Core Components

#### Button
Trust-building button component with conversion-optimized variants.

```tsx
<Button variant="default" size="lg">Book Flight</Button>
<Button variant="premium" leftIcon={<Plane />}>Upgrade</Button>
<Button loading loadingText="Booking...">Processing</Button>
```

**Variants:** `default`, `outline`, `ghost`, `success`, `warning`, `destructive`, `premium`
**Sizes:** `xs`, `sm`, `default`, `lg`, `xl`

#### FlightCard
Comprehensive flight display with trust indicators and clear pricing.

```tsx
<FlightCard 
  flight={flightData}
  onSelect={(id) => handleSelect(id)}
  onCompare={(id) => handleCompare(id)}
  isSelected={false}
/>
```

**Features:**
- Flight status indicators
- Trust badges (refundable, changeable)
- Airline ratings and amenities
- Carbon emission data
- Mobile-optimized layout

#### FlightSearchForm
Mobile-first search form with progressive disclosure.

```tsx
<FlightSearchForm 
  onSearch={(params) => handleSearch(params)}
  popularDestinations={destinations}
  loading={isSearching}
/>
```

**Features:**
- Trip type selection (round-trip, one-way, multi-city)
- Smart location swap functionality
- Passenger and class selection
- Popular destinations quick-select
- Trust indicators below form

#### Badge
Status indicators and categorical labels.

```tsx
<Badge variant="success">On Time</Badge>
<Badge variant="business">Business Class</Badge>
<Badge variant="warning">Limited Seats</Badge>
```

**Variants:** Flight status, travel classes, general purpose

### Loading States

#### FlightSearchLoading
Multi-stage search progress with trust messaging.

```tsx
<FlightSearchLoading 
  stage="searching" 
  flightsFound={24}
/>
```

#### Skeleton Components
Content placeholders for better perceived performance.

```tsx
<SearchResultsLoading count={5} />
<FlightCardSkeleton />
```

### Layout Components

#### Homepage
Complete homepage layout with conversion optimization.

```tsx
<Homepage 
  onSearch={handleSearch}
  popularDestinations={destinations}
/>
```

## 🎨 Design Tokens

### Color System

#### Brand Colors
```css
/* Primary brand - professional blue */
--brand-50: #f0f9ff;
--brand-500: #0ea5e9;  /* Primary CTA color */
--brand-600: #0284c7;  /* Hover state */
```

#### Semantic Colors
```css
/* Success - trust building green */
--success-500: #22c55e;  /* On-time status */

/* Warning - clear amber */
--warning-500: #f59e0b;  /* Delayed status */

/* Error - high contrast red */
--error-500: #ef4444;    /* Cancelled status */
```

#### Flight-Specific Colors
```css
--flight-on-time: #22c55e;
--flight-delayed: #f59e0b;
--flight-cancelled: #ef4444;
--flight-boarding: #3b82f6;

--class-economy: #6b7280;
--class-premium-economy: #8b5cf6;
--class-business: #f59e0b;
--class-first: #eab308;
```

### Typography

#### Font Scale (Mobile-First)
```css
/* Flight-specific sizes */
--flight-price: 1.5rem;   /* 24px - bold pricing */
--flight-time: 1.125rem;  /* 18px - departure/arrival */
--flight-code: 0.875rem;  /* 14px - flight numbers */

/* General hierarchy */
--text-5xl: 3rem;         /* Hero headlines */
--text-3xl: 1.875rem;     /* Section headers */
--text-xl: 1.25rem;       /* Card titles */
--text-base: 1rem;        /* Body text (minimum 16px) */
```

### Spacing System

Based on 4px grid for consistent spacing:

```css
--space-1: 0.25rem;  /* 4px */
--space-4: 1rem;     /* 16px - default padding */
--space-6: 1.5rem;   /* 24px - section spacing */
--space-8: 2rem;     /* 32px - large spacing */
--space-16: 4rem;    /* 64px - section padding */
```

### Breakpoints

Mobile-first responsive design:

```css
--screen-xs: 475px;   /* Large phones */
--screen-sm: 640px;   /* Tablets */
--screen-md: 768px;   /* Small laptops */
--screen-lg: 1024px;  /* Desktops */
--screen-xl: 1280px;  /* Large desktops */
```

## ♿ Accessibility

### WCAG 2.1 AA Compliance

#### Color Contrast
- **Normal text:** Minimum 4.5:1 ratio
- **Large text:** Minimum 3:1 ratio
- **UI elements:** Minimum 3:1 ratio

#### Interactive Elements
- **Minimum touch targets:** 44px × 44px
- **Focus indicators:** 2px high-contrast outline
- **Keyboard navigation:** Full functionality via keyboard

#### Screen Reader Support
- Semantic HTML structure
- ARIA labels and descriptions
- Live regions for dynamic content
- Skip navigation links

### Testing Checklist

- [ ] **Automated:** axe-core, Lighthouse accessibility audit
- [ ] **Manual:** Keyboard navigation, screen reader testing
- [ ] **Real users:** Testing with disability community

## 📱 Mobile Optimization

### Touch-Friendly Design
- 44px minimum touch targets
- Thumb-reach optimization
- Swipe gesture support
- One-handed operation consideration

### Performance
- Lazy loading for heavy components
- Skeleton states for perceived performance
- Optimized images with WebP format
- Bundle size optimization

### Progressive Enhancement
- Mobile-first CSS
- Touch and hover state differentiation
- Responsive typography scaling
- Adaptive layouts

## 🔧 Development Guidelines

### Component Structure
```
src/components/ui/
├── button.tsx           # Core button component
├── badge.tsx           # Status indicators
├── flight-card.tsx     # Flight display component
├── flight-search-form.tsx # Search interface
└── loading-states.tsx  # Loading indicators
```

### Naming Conventions
- **Components:** PascalCase (`FlightCard`)
- **Props:** camelCase (`onSelect`, `isLoading`)
- **CSS Classes:** kebab-case with BEM methodology
- **Files:** kebab-case (`flight-card.tsx`)

### TypeScript Integration
```tsx
// Strong typing for flight data
interface FlightOption {
  id: string;
  segments: FlightSegment[];
  price: {
    amount: number;
    currency: string;
  };
  // ... more properties
}

// Component props with variants
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'success' | 'premium';
  size?: 'xs' | 'sm' | 'default' | 'lg' | 'xl';
  loading?: boolean;
}
```

## 📊 Performance Metrics

### Core Web Vitals Targets
- **LCP (Largest Contentful Paint):** < 2.5s
- **FID (First Input Delay):** < 100ms
- **CLS (Cumulative Layout Shift):** < 0.1

### Accessibility Metrics
- **Lighthouse Accessibility Score:** 90+
- **WCAG Compliance:** 100% AA level
- **Keyboard Navigation:** 100% functionality

### Conversion Metrics
- **Target Abandonment Rate:** < 50% (vs current 81%)
- **Mobile Conversion:** 25% improvement
- **Task Completion:** 95%+ for assistive technology users

## 🚦 Implementation Phases

### Phase 1: Foundation (Week 1-2)
- [ ] Design tokens setup
- [ ] Core components (Button, Badge)
- [ ] Accessibility baseline
- [ ] Basic responsive layouts

### Phase 2: Core Features (Week 3-4)
- [ ] FlightCard component
- [ ] FlightSearchForm component
- [ ] Loading states system
- [ ] Mobile optimization

### Phase 3: Advanced Features (Week 5-6)
- [ ] Complete homepage layout
- [ ] Trust element integration
- [ ] Advanced animations
- [ ] Performance optimization

## 🧪 Testing Strategy

### Unit Testing
```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { FlightCard } from './flight-card';

test('displays flight information correctly', () => {
  const flight = mockFlightData;
  render(<FlightCard flight={flight} onSelect={jest.fn()} />);
  
  expect(screen.getByText('American Airlines')).toBeInTheDocument();
  expect(screen.getByText('$299')).toBeInTheDocument();
});
```

### Accessibility Testing
```tsx
import { axe, toHaveNoViolations } from 'jest-axe';

test('should not have accessibility violations', async () => {
  const { container } = render(<FlightSearchForm />);
  const results = await axe(container);
  expect(results).toHaveNoViolations();
});
```

### Visual Regression Testing
- Chromatic for component screenshots
- Percy for full-page comparisons
- Mobile and desktop viewports

## 📚 Resources

### Documentation
- [Component Guide](./component-guide.md) - Detailed component usage
- [Accessibility Guide](./accessibility-guide.md) - WCAG compliance details
- [Design Tokens](./tokens.ts) - Complete token definitions

### Design Files
- Figma Design System Kit
- Component Storybook
- Icon Library (Lucide React)

### Development Tools
- **Storybook:** Component development and documentation
- **Chromatic:** Visual testing and review
- **axe-core:** Accessibility testing

## 🤝 Contributing

### Design System Updates
1. **New Components:** Follow established patterns and accessibility guidelines
2. **Token Changes:** Update design tokens first, then component usage
3. **Breaking Changes:** Document migration path and version bump

### Code Standards
- **TypeScript:** All components must be fully typed
- **Testing:** Minimum 80% test coverage
- **Accessibility:** All components must pass axe-core tests
- **Documentation:** Include usage examples and props documentation

## 📈 Success Metrics

### User Experience
- **Abandonment Rate:** Reduce from 81% to <50%
- **Mobile Conversion:** 25% improvement over baseline
- **Task Completion Time:** 30% reduction
- **User Satisfaction:** 4.5/5 rating

### Technical Performance
- **Bundle Size:** <100KB gzipped for core components
- **Runtime Performance:** 60fps animations
- **Accessibility Score:** 95+ Lighthouse score
- **Code Coverage:** 85%+ test coverage

### Business Impact
- **Conversion Rate:** 15% improvement
- **Customer Support:** 20% reduction in UI-related tickets
- **Development Speed:** 40% faster feature development
- **Brand Trust:** Measurable improvement in user confidence

---

## 📄 License

This design system is proprietary to FlightBooker and is intended for internal use only. All components, tokens, and documentation are covered under the FlightBooker Software License Agreement.

---

**FlightBooker Design System v1.0**  
Built with ❤️ for accessible, trustworthy flight booking experiences.

For questions or contributions, contact the Design Systems team.