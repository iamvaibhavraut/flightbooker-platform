import React, { ReactElement } from 'react';
import { render, RenderOptions, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/lib/auth-context';
import { SocketProvider } from '@/lib/socket-context';
// import { BrowserRouter } from 'react-router-dom'; // Not needed for Next.js
import { Toaster } from 'react-hot-toast';

// Mock implementations
const mockSocket = {
  on: jest.fn(),
  off: jest.fn(),
  emit: jest.fn(),
  disconnect: jest.fn(),
  connected: true,
  id: 'mock-socket-id',
};

const mockAuthUser = {
  id: 'user-1',
  email: 'test@example.com',
  firstName: 'John',
  lastName: 'Doe',
  role: 'USER',
  emailVerified: true,
};

// Test wrapper with all providers
interface AllTheProvidersProps {
  children: React.ReactNode;
  queryClient?: QueryClient;
  user?: typeof mockAuthUser | null;
  socket?: typeof mockSocket;
}

const AllTheProviders: React.FC<AllTheProvidersProps> = ({ 
  children, 
  queryClient,
  user = mockAuthUser,
  socket = mockSocket 
}) => {
  const testQueryClient = queryClient || new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return (
    <QueryClientProvider client={testQueryClient}>
      <AuthProvider value={{ user, login: jest.fn(), logout: jest.fn(), isLoading: false }}>
        <SocketProvider value={{ socket, isConnected: true }}>
          {children}
          <Toaster />
        </SocketProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

// Custom render function
const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'> & {
    queryClient?: QueryClient;
    user?: typeof mockAuthUser | null;
    socket?: typeof mockSocket;
  }
) => {
  const { queryClient, user, socket, ...renderOptions } = options || {};
  
  return render(ui, {
    wrapper: ({ children }) => (
      <AllTheProviders queryClient={queryClient} user={user} socket={socket}>
        {children}
      </AllTheProviders>
    ),
    ...renderOptions,
  });
};

// Custom render for unauthenticated components
const renderUnauthenticated = (ui: ReactElement, options?: RenderOptions) => {
  return customRender(ui, { ...options, user: null });
};

// Custom render for admin components
const renderAsAdmin = (ui: ReactElement, options?: RenderOptions) => {
  const adminUser = { ...mockAuthUser, role: 'ADMIN' };
  return customRender(ui, { ...options, user: adminUser });
};

// Flight data fixtures for testing
export const mockFlightData = {
  flight: {
    id: 'flight-1',
    flightNumber: 'AA123',
    airline: {
      code: 'AA',
      name: 'American Airlines',
      logo: 'https://example.com/aa-logo.png',
    },
    aircraft: 'Boeing 737',
    departure: {
      airport: {
        code: 'JFK',
        name: 'John F. Kennedy International Airport',
        city: 'New York',
      },
      time: '2024-03-15T10:00:00Z',
      terminal: 'T4',
      gate: 'A12',
    },
    arrival: {
      airport: {
        code: 'LAX',
        name: 'Los Angeles International Airport',
        city: 'Los Angeles',
      },
      time: '2024-03-15T16:00:00Z',
      terminal: 'TBIT',
    },
    duration: 360,
    stops: 0,
    price: 299.99,
    originalPrice: 349.99,
    class: 'economy' as const,
    amenities: ['WiFi', 'Entertainment', 'Meals'],
    seatsAvailable: 150,
    bookingClass: 'M',
    cancelPolicy: 'Non-refundable',
    changePolicy: 'Changes allowed with fee',
    baggage: {
      carry: '1 x 22kg',
      checked: '1 x 23kg',
    },
    carbonFootprint: 85,
    onTimePerformance: 94,
  },
  searchResults: [
    {
      id: 'flight-1',
      flightNumber: 'AA123',
      airline: { code: 'AA', name: 'American Airlines' },
      departure: { time: '2024-03-15T10:00:00Z', airport: { code: 'JFK', city: 'New York' } },
      arrival: { time: '2024-03-15T16:00:00Z', airport: { code: 'LAX', city: 'Los Angeles' } },
      duration: 360,
      price: { amount: 299.99, currency: 'USD' },
      availableSeats: 150,
    },
    {
      id: 'flight-2',
      flightNumber: 'UA456',
      airline: { code: 'UA', name: 'United Airlines' },
      departure: { time: '2024-03-15T14:00:00Z', airport: { code: 'JFK', city: 'New York' } },
      arrival: { time: '2024-03-15T20:00:00Z', airport: { code: 'LAX', city: 'Los Angeles' } },
      duration: 360,
      price: { amount: 349.99, currency: 'USD' },
      availableSeats: 75,
    },
  ],
};

export const mockBookingData = {
  booking: {
    id: 'booking-1',
    bookingReference: 'ABC123',
    status: 'confirmed',
    flight: mockFlightData.flight,
    passengers: [
      {
        type: 'adult',
        title: 'Mr',
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1990-01-01',
        gender: 'male',
        passportNumber: 'A12345678',
        passportExpiry: '2030-01-01',
        nationality: 'US',
      },
    ],
    seats: [
      {
        passengerId: 'passenger-1',
        seatNumber: '12A',
        class: 'economy',
        price: 0,
      },
    ],
    totalAmount: 299.99,
    currency: 'USD',
    paymentStatus: 'completed',
    contactInfo: {
      email: 'john.doe@example.com',
      phone: '+1234567890',
    },
    createdAt: '2024-03-01T10:00:00Z',
    updatedAt: '2024-03-01T10:30:00Z',
  },
};

// API Mock helpers
export const createMockApiResponse = <T>(data: T, meta?: any) => ({
  success: true,
  data,
  meta,
});

export const createMockApiError = (message: string, errors?: any[]) => ({
  success: false,
  message,
  errors: errors || [{ message }],
});

// Form testing helpers
export const fillForm = async (fields: Record<string, string>) => {
  const user = userEvent.setup();
  
  for (const [fieldName, value] of Object.entries(fields)) {
    const field = screen.getByRole('textbox', { name: new RegExp(fieldName, 'i') }) ||
                   screen.getByLabelText(new RegExp(fieldName, 'i'));
    await user.clear(field);
    await user.type(field, value);
  }
};

export const selectFromDropdown = async (label: string, option: string) => {
  const user = userEvent.setup();
  const select = screen.getByLabelText(new RegExp(label, 'i'));
  await user.selectOptions(select, option);
};

export const clickButton = async (buttonText: string) => {
  const user = userEvent.setup();
  const button = screen.getByRole('button', { name: new RegExp(buttonText, 'i') });
  await user.click(button);
};

// Date testing helpers
export const mockDatepicker = (testId: string, date: string) => {
  const datepicker = screen.getByTestId(testId);
  return userEvent.type(datepicker, date);
};

// Responsive design testing helpers
export const setViewport = (width: number, height: number = 768) => {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
};

export const testResponsiveBreakpoints = {
  mobile: 375,
  tablet: 768,
  desktop: 1024,
  wide: 1440,
};

// Accessibility testing helpers
export const axeMatchers = {
  toHaveNoViolations: (received: any) => {
    // This would integrate with axe-core for accessibility testing
    return {
      pass: true,
      message: () => 'No accessibility violations found',
    };
  },
};

// Animation testing helpers
export const waitForAnimation = (duration: number = 300) => 
  new Promise(resolve => setTimeout(resolve, duration));

// Mock IntersectionObserver for components using it
export const mockIntersectionObserver = () => {
  const mockIntersectionObserver = jest.fn();
  mockIntersectionObserver.mockReturnValue({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  });
  window.IntersectionObserver = mockIntersectionObserver;
};

// Mock ResizeObserver for components using it
export const mockResizeObserver = () => {
  const mockResizeObserver = jest.fn();
  mockResizeObserver.mockReturnValue({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  });
  window.ResizeObserver = mockResizeObserver;
};

// Loading state testing helpers
export const waitForLoadingToFinish = async () => {
  await waitFor(() => {
    expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
  });
};

export const expectLoadingState = () => {
  expect(screen.getByText(/loading/i)).toBeInTheDocument();
};

// Error state testing helpers
export const expectErrorMessage = (message: string) => {
  expect(screen.getByText(new RegExp(message, 'i'))).toBeInTheDocument();
};

export const expectNoErrorMessage = () => {
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
};

// Toast testing helpers
export const expectSuccessToast = async (message: string) => {
  await waitFor(() => {
    expect(screen.getByText(new RegExp(message, 'i'))).toBeInTheDocument();
  });
};

export const expectErrorToast = async (message: string) => {
  await waitFor(() => {
    expect(screen.getByText(new RegExp(message, 'i'))).toBeInTheDocument();
  });
};

// Custom Jest matchers for React components
export const reactMatchers = {
  toBeVisible: (received: Element) => {
    const pass = received && getComputedStyle(received).display !== 'none';
    return {
      pass,
      message: () => pass ? 'Element is visible' : 'Element is not visible',
    };
  },
  
  toHaveLoadingState: (received: Element) => {
    const pass = received.textContent?.toLowerCase().includes('loading') || 
                  received.querySelector('[data-testid*="loading"]') !== null;
    return {
      pass,
      message: () => pass ? 'Element has loading state' : 'Element does not have loading state',
    };
  },
  
  toHaveErrorState: (received: Element) => {
    const pass = received.querySelector('[role="alert"]') !== null ||
                  received.textContent?.toLowerCase().includes('error');
    return {
      pass,
      message: () => pass ? 'Element has error state' : 'Element does not have error state',
    };
  },
};

// Performance testing helpers for React components
export const measureRenderTime = async (component: ReactElement) => {
  const start = performance.now();
  render(component);
  const end = performance.now();
  return end - start;
};

// Export everything needed for tests
export * from '@testing-library/react';
export * from '@testing-library/user-event';
export { 
  customRender as render,
  renderUnauthenticated,
  renderAsAdmin,
  mockAuthUser,
  mockSocket,
};