/**
 * FlightBooker Design System Tokens
 * 
 * This file contains all design tokens for consistent UI development.
 * Based on UX research insights for trust, accessibility, and conversion optimization.
 */

// Color System - WCAG 2.1 AA Compliant
export const colors = {
  // Brand Colors - Professional & Trustworthy
  brand: {
    50: '#f0f9ff',
    100: '#e0f2fe',
    200: '#bae6fd',
    300: '#7dd3fc',
    400: '#38bdf8',
    500: '#0ea5e9', // Primary
    600: '#0284c7',
    700: '#0369a1',
    800: '#075985',
    900: '#0c4a6e',
    950: '#082f49',
  },
  
  // Semantic Colors
  success: {
    light: '#22c55e',
    DEFAULT: '#16a34a',
    dark: '#15803d',
    bg: '#f0fdf4',
    text: '#14532d',
  },
  
  warning: {
    light: '#fbbf24',
    DEFAULT: '#f59e0b',
    dark: '#d97706',
    bg: '#fffbeb',
    text: '#78350f',
  },
  
  error: {
    light: '#f87171',
    DEFAULT: '#ef4444',
    dark: '#dc2626',
    bg: '#fef2f2',
    text: '#7f1d1d',
  },
  
  // Flight Status Colors
  flight: {
    onTime: '#22c55e',
    delayed: '#f59e0b',
    cancelled: '#ef4444',
    boarding: '#3b82f6',
  },
  
  // Airline Class Colors
  class: {
    economy: '#6b7280',
    premiumEconomy: '#8b5cf6',
    business: '#f59e0b',
    first: '#eab308',
  },
} as const;

// Typography Scale - Mobile First
export const typography = {
  // Font families
  fontFamily: {
    sans: ['Inter', 'system-ui', 'sans-serif'],
    display: ['Inter', 'system-ui', 'sans-serif'],
    mono: ['JetBrains Mono', 'Menlo', 'Monaco', 'monospace'],
  },
  
  // Font sizes with line heights
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],
    sm: ['0.875rem', { lineHeight: '1.25rem' }],
    base: ['1rem', { lineHeight: '1.5rem' }],
    lg: ['1.125rem', { lineHeight: '1.75rem' }],
    xl: ['1.25rem', { lineHeight: '1.75rem' }],
    '2xl': ['1.5rem', { lineHeight: '2rem' }],
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
    '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
    '5xl': ['3rem', { lineHeight: '1.1' }],
    '6xl': ['3.75rem', { lineHeight: '1' }],
  },
  
  // Flight-specific typography
  flightText: {
    price: ['1.5rem', { lineHeight: '2rem', fontWeight: '700' }],
    time: ['1.125rem', { lineHeight: '1.5rem', fontWeight: '600' }],
    code: ['0.875rem', { lineHeight: '1.25rem', fontWeight: '500' }],
    duration: ['1rem', { lineHeight: '1.5rem', fontWeight: '500' }],
  },
  
  // Font weights
  fontWeight: {
    thin: '100',
    extralight: '200',
    light: '300',
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
    black: '900',
  },
} as const;

// Spacing System - 4px base unit
export const spacing = {
  0: '0px',
  0.5: '0.125rem', // 2px
  1: '0.25rem',    // 4px
  1.5: '0.375rem', // 6px
  2: '0.5rem',     // 8px
  2.5: '0.625rem', // 10px
  3: '0.75rem',    // 12px
  3.5: '0.875rem', // 14px
  4: '1rem',       // 16px
  5: '1.25rem',    // 20px
  6: '1.5rem',     // 24px
  7: '1.75rem',    // 28px
  8: '2rem',       // 32px
  9: '2.25rem',    // 36px
  10: '2.5rem',    // 40px
  11: '2.75rem',   // 44px
  12: '3rem',      // 48px
  14: '3.5rem',    // 56px
  16: '4rem',      // 64px
  20: '5rem',      // 80px
  24: '6rem',      // 96px
  32: '8rem',      // 128px
  40: '10rem',     // 160px
  48: '12rem',     // 192px
  56: '14rem',     // 224px
  64: '16rem',     // 256px
} as const;

// Border Radius
export const borderRadius = {
  none: '0px',
  sm: '0.125rem',   // 2px
  DEFAULT: '0.25rem', // 4px
  md: '0.375rem',   // 6px
  lg: '0.5rem',     // 8px
  xl: '0.75rem',    // 12px
  '2xl': '1rem',    // 16px
  '3xl': '1.5rem',  // 24px
  '4xl': '2rem',    // 32px
  full: '9999px',
} as const;

// Box Shadows
export const boxShadow = {
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  DEFAULT: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  // Custom shadows for FlightBooker
  soft: '0 2px 15px -3px rgba(0, 0, 0, 0.07), 0 10px 20px -2px rgba(0, 0, 0, 0.04)',
  medium: '0 4px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 30px -5px rgba(0, 0, 0, 0.04)',
  strong: '0 10px 40px -10px rgba(0, 0, 0, 0.1), 0 20px 25px -5px rgba(0, 0, 0, 0.04)',
  glow: '0 0 20px rgba(14, 165, 233, 0.15)',
} as const;

// Breakpoints
export const screens = {
  xs: '475px',
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

// Animation Durations
export const animation = {
  duration: {
    75: '75ms',
    100: '100ms',
    150: '150ms',
    200: '200ms',
    300: '300ms',
    500: '500ms',
    700: '700ms',
    1000: '1000ms',
  },
  
  easing: {
    linear: 'linear',
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    'in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const;

// Z-Index Scale
export const zIndex = {
  auto: 'auto',
  0: '0',
  10: '10',
  20: '20',
  30: '30',
  40: '40',
  50: '50',
  // Component specific z-indexes
  dropdown: '1000',
  sticky: '1020',
  fixed: '1030',
  modalBackdrop: '1040',
  modal: '1050',
  popover: '1060',
  tooltip: '1070',
  toast: '1080',
} as const;

// Component Size Variants
export const componentSizes = {
  xs: {
    height: '1.5rem',   // 24px
    padding: '0.25rem 0.5rem',
    fontSize: '0.75rem',
  },
  sm: {
    height: '2rem',     // 32px
    padding: '0.25rem 0.75rem',
    fontSize: '0.875rem',
  },
  md: {
    height: '2.5rem',   // 40px
    padding: '0.5rem 1rem',
    fontSize: '1rem',
  },
  lg: {
    height: '3rem',     // 48px
    padding: '0.75rem 1.5rem',
    fontSize: '1.125rem',
  },
  xl: {
    height: '3.5rem',   // 56px
    padding: '1rem 2rem',
    fontSize: '1.25rem',
  },
} as const;

// Accessibility Settings
export const accessibility = {
  // Minimum touch target size (44px recommended)
  minTouchTarget: '2.75rem', // 44px
  
  // Focus ring settings
  focusRing: {
    width: '2px',
    color: colors.brand[500],
    offset: '2px',
  },
  
  // High contrast ratios for WCAG AA compliance
  contrast: {
    normal: '4.5:1',
    large: '3:1',
    enhanced: '7:1',
  },
} as const;

// Export all tokens as a single object
export const designTokens = {
  colors,
  typography,
  spacing,
  borderRadius,
  boxShadow,
  screens,
  animation,
  zIndex,
  componentSizes,
  accessibility,
} as const;

export type DesignTokens = typeof designTokens;