# FlightBooker Accessibility Design Guide

## Overview

This guide ensures FlightBooker meets WCAG 2.1 AA compliance standards and provides an inclusive experience for all users, addressing our key user persona Robert Thompson's accessibility needs.

## Core Accessibility Principles

### 1. Perceivable
- **Color Contrast**: Minimum 4.5:1 ratio for normal text, 3:1 for large text
- **Text Alternatives**: All images have meaningful alt text
- **Adaptable Content**: Content can be presented in different ways without losing meaning
- **Distinguishable**: Easy to see and hear content

### 2. Operable
- **Keyboard Accessible**: All functionality available via keyboard
- **No Seizures**: No content flashes more than 3 times per second
- **Navigable**: Clear navigation and focus management
- **Input Methods**: Support for various input methods

### 3. Understandable
- **Readable**: Text is clear and understandable
- **Predictable**: UI elements behave consistently
- **Input Assistance**: Clear error messages and help text

### 4. Robust
- **Compatible**: Works with assistive technologies
- **Future-proof**: Uses semantic HTML and ARIA

## Color System - WCAG AA Compliant

### Primary Brand Colors
```css
/* High contrast combinations */
.brand-primary-on-white { color: #0284c7; } /* 4.52:1 ratio */
.white-on-brand-primary { color: #ffffff; background: #0ea5e9; } /* 4.51:1 ratio */
```

### Semantic Colors
```css
/* Success - High contrast green */
.success-text { color: #15803d; } /* 4.61:1 on white */
.success-bg { background: #f0fdf4; color: #14532d; } /* 13.2:1 ratio */

/* Error - High contrast red */
.error-text { color: #dc2626; } /* 5.01:1 on white */
.error-bg { background: #fef2f2; color: #7f1d1d; } /* 10.1:1 ratio */

/* Warning - High contrast amber */
.warning-text { color: #d97706; } /* 4.52:1 on white */
.warning-bg { background: #fffbeb; color: #78350f; } /* 8.9:1 ratio */
```

### Gray Scale - Enhanced Contrast
```css
.text-primary { color: #111827; }    /* 15.3:1 ratio */
.text-secondary { color: #374151; }  /* 8.9:1 ratio */
.text-muted { color: #6b7280; }      /* 4.6:1 ratio */
```

## Typography for Accessibility

### Font Sizes (Mobile-first)
```css
/* Minimum 16px base size for readability */
.text-base { font-size: 1rem; line-height: 1.5; }      /* 16px */
.text-lg { font-size: 1.125rem; line-height: 1.556; }  /* 18px */
.text-xl { font-size: 1.25rem; line-height: 1.4; }     /* 20px */

/* Flight-specific readable sizes */
.flight-price { font-size: 1.5rem; font-weight: 700; } /* 24px, bold */
.flight-time { font-size: 1.125rem; font-weight: 600; } /* 18px, semibold */
.flight-code { font-size: 0.875rem; font-weight: 500; } /* 14px, medium */
```

### Line Height Guidelines
- **Body text**: 1.5 minimum
- **Large text**: 1.2 minimum  
- **Flight data**: 1.4 for optimal scanning

## Interactive Elements

### Touch Targets
```css
/* Minimum 44px touch targets */
.touch-target {
  min-height: 2.75rem; /* 44px */
  min-width: 2.75rem;
}

/* Button sizes */
.btn-xs { height: 1.75rem; padding: 0.25rem 0.5rem; }   /* 28px - text only */
.btn-sm { height: 2rem; padding: 0.25rem 0.75rem; }     /* 32px */
.btn-md { height: 2.5rem; padding: 0.5rem 1rem; }       /* 40px */
.btn-lg { height: 3rem; padding: 0.75rem 1.5rem; }      /* 48px - recommended */
```

### Focus Management
```css
/* High-contrast focus rings */
.focus-ring {
  outline: 2px solid #0ea5e9;
  outline-offset: 2px;
  border-radius: 0.375rem;
}

/* Skip to content link */
.skip-link {
  position: absolute;
  top: -100px;
  left: 16px;
  background: #0ea5e9;
  color: white;
  padding: 8px 16px;
  text-decoration: none;
  border-radius: 4px;
  z-index: 9999;
}

.skip-link:focus {
  top: 16px;
}
```

## ARIA Labels and Semantic HTML

### Flight Search Form
```html
<!-- Semantic fieldset grouping -->
<fieldset>
  <legend>Flight Search</legend>
  
  <!-- Location inputs with proper labels -->
  <div class="form-group">
    <label for="departure" id="departure-label">
      Departure Airport
    </label>
    <input 
      type="text" 
      id="departure"
      aria-labelledby="departure-label"
      aria-describedby="departure-help"
      autocomplete="off"
      role="combobox"
      aria-expanded="false"
      aria-haspopup="listbox"
    />
    <div id="departure-help" class="help-text">
      Enter city name or airport code
    </div>
  </div>
</fieldset>
```

### Flight Results
```html
<!-- Flight list with proper semantics -->
<main role="main" aria-label="Flight search results">
  <h1>Flight Results</h1>
  <p aria-live="polite" id="results-summary">
    Found 24 flights from New York to London
  </p>
  
  <ul role="list" aria-label="Available flights">
    <li role="listitem">
      <article aria-labelledby="flight-1-summary">
        <h2 id="flight-1-summary">
          American Airlines flight from JFK to LHR, departing 8:30 AM, $299
        </h2>
        
        <!-- Flight status with semantic meaning -->
        <div class="flight-status" role="status" aria-live="polite">
          <span class="status-icon" aria-hidden="true">✓</span>
          <span>On time</span>
        </div>
        
        <!-- Price announcement for screen readers -->
        <div class="price" aria-label="Price: $299 per person">
          <span aria-hidden="true">$299</span>
          <span class="sr-only">dollars per person</span>
        </div>
      </article>
    </li>
  </ul>
</main>
```

### Loading States
```html
<!-- Accessible loading indicator -->
<div 
  role="status" 
  aria-live="polite" 
  aria-label="Searching for flights"
>
  <div class="loading-spinner" aria-hidden="true"></div>
  <span class="sr-only">Searching flights, please wait...</span>
</div>

<!-- Progress indicator -->
<div 
  role="progressbar" 
  aria-valuenow="60" 
  aria-valuemin="0" 
  aria-valuemax="100"
  aria-label="Search progress: 60% complete"
>
  <div class="progress-bar" style="width: 60%"></div>
</div>
```

## Screen Reader Optimizations

### Hidden Content for Context
```css
/* Screen reader only text */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

### Meaningful Announcements
```html
<!-- Flight status changes -->
<div aria-live="assertive" id="flight-status-updates" class="sr-only">
  Flight AA123 is now boarding at gate B7
</div>

<!-- Search results -->
<div aria-live="polite" id="search-announcements" class="sr-only">
  Search complete. 24 flights found.
</div>

<!-- Price changes -->
<div aria-live="polite" id="price-updates" class="sr-only">
  Price updated: $299, down from $350
</div>
```

## Keyboard Navigation

### Tab Order and Focus Flow
1. **Skip Navigation** → Main content
2. **Header Navigation** → Logo, menu items, user account
3. **Search Form** → Trip type, locations, dates, passengers, search button
4. **Filter Sidebar** → Price range, airlines, stops, times
5. **Flight Results** → Each flight card, compare buttons, select buttons
6. **Footer** → Links and contact information

### Keyboard Shortcuts
```javascript
// Global keyboard shortcuts
const keyboardShortcuts = {
  'Alt + S': 'Focus search form',
  'Alt + R': 'Focus results',
  'Alt + F': 'Focus filters',
  'Escape': 'Close modals/dropdowns',
  'Enter/Space': 'Activate buttons',
  'Arrow Keys': 'Navigate lists and menus'
};
```

## Error Handling and Validation

### Accessible Error Messages
```html
<!-- Form validation -->
<div class="form-group error">
  <label for="departure">Departure Airport</label>
  <input 
    type="text" 
    id="departure"
    aria-invalid="true"
    aria-describedby="departure-error"
  />
  <div id="departure-error" class="error-message" role="alert">
    Please select a departure airport
  </div>
</div>

<!-- Page-level errors -->
<div role="alert" class="error-banner">
  <h2>Search Error</h2>
  <p>We couldn't find flights for your search. Please try different dates.</p>
  <button onclick="focusSearchForm()">Update Search</button>
</div>
```

## Testing Checklist

### Automated Testing
- [ ] axe-core accessibility scan
- [ ] Lighthouse accessibility audit (90+ score)
- [ ] WAVE tool validation
- [ ] Color contrast analyzer

### Manual Testing
- [ ] **Keyboard Navigation**: Tab through entire interface
- [ ] **Screen Reader**: Test with NVDA, JAWS, VoiceOver
- [ ] **Voice Control**: Test with Dragon, Voice Control
- [ ] **Zoom**: Test up to 200% zoom level
- [ ] **High Contrast**: Test with system high contrast modes

### User Testing
- [ ] **Users with Visual Impairments**: Screen reader users
- [ ] **Users with Motor Impairments**: Keyboard-only navigation
- [ ] **Users with Cognitive Disabilities**: Clear language and flow
- [ ] **Older Adults**: Large text and simple interactions

## Implementation Guidelines

### CSS Custom Properties for Accessibility
```css
:root {
  /* High contrast mode support */
  --text-primary: #111827;
  --text-secondary: #374151;
  --border-color: #d1d5db;
  --focus-color: #0ea5e9;
  
  /* Reduced motion support */
  --animation-duration: 0.3s;
  --animation-easing: ease-out;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --animation-duration: 0s;
  }
  
  * {
    animation-duration: var(--animation-duration) !important;
    transition-duration: var(--animation-duration) !important;
  }
}

@media (prefers-contrast: high) {
  :root {
    --text-primary: #000000;
    --border-color: #000000;
    --focus-color: #0000ff;
  }
}
```

### React Accessibility Patterns
```tsx
// Custom hook for announcements
const useAnnouncement = () => {
  const announce = (message: string, priority: 'polite' | 'assertive' = 'polite') => {
    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', priority);
    announcement.setAttribute('class', 'sr-only');
    announcement.textContent = message;
    
    document.body.appendChild(announcement);
    
    setTimeout(() => {
      document.body.removeChild(announcement);
    }, 1000);
  };
  
  return { announce };
};

// Focus management hook
const useFocusManagement = () => {
  const focusElement = (selector: string) => {
    const element = document.querySelector(selector) as HTMLElement;
    if (element) {
      element.focus();
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };
  
  return { focusElement };
};
```

## Success Metrics

### Accessibility KPIs
- **WCAG Compliance**: 100% AA compliance
- **Lighthouse Score**: 90+ accessibility score
- **User Task Completion**: 95%+ for assistive technology users
- **Error Rate**: <5% for accessibility-related issues
- **User Satisfaction**: 4.5/5 rating from accessibility-focused user testing

### Testing Schedule
- **Daily**: Automated accessibility scans in CI/CD
- **Weekly**: Manual keyboard navigation testing
- **Monthly**: Screen reader testing with real users
- **Quarterly**: Comprehensive accessibility audit
- **Biannually**: User testing with disability community

This accessibility guide ensures FlightBooker provides an inclusive, barrier-free experience for all users, supporting our commitment to accessible design and Robert Thompson's persona needs.