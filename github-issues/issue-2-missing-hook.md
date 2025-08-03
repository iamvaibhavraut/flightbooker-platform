# Missing module @/hooks/usePriceAlerts causing test failures

## 🐛 Bug Report

**Priority:** High  
**Labels:** `bug`, `missing-dependency`, `frontend`, `hooks`

### Description
The module `@/hooks/usePriceAlerts` is being imported but doesn't exist, causing module resolution failures in tests and potentially in the application.

### Error Message
```
Cannot find module '@/hooks/usePriceAlerts' from 'src/components/search/price-alerts.tsx'

      1 | import React from 'react';
    > 2 | import { usePriceAlerts } from '@/hooks/usePriceAlerts';
        |                               ^
      3 | import { FlightSearchParams } from '@/types/flight';
```

### Files Affected
- `src/components/search/price-alerts.tsx`
- Any other files importing this hook

### Expected Behavior
The usePriceAlerts hook should be available and functional for managing flight price alerts.

### Actual Behavior
Module not found error during test execution and potentially during runtime.

### Steps to Reproduce
1. Run `npm run test`
2. Observe module resolution error for usePriceAlerts hook

### Fix Required
Create the missing `usePriceAlerts` hook with the following functionality:
- Track price alerts for flights
- Manage alert subscriptions
- Handle price change notifications

### Acceptance Criteria
- [ ] Create `src/hooks/usePriceAlerts.ts` file
- [ ] Implement hook with proper TypeScript types
- [ ] Add unit tests for the hook
- [ ] Ensure all imports resolve correctly
- [ ] Integration with price alert components works

### Suggested Implementation
```typescript
// src/hooks/usePriceAlerts.ts
export interface PriceAlert {
  id: string;
  flightId: string;
  targetPrice: number;
  isActive: boolean;
}

export function usePriceAlerts() {
  // Hook implementation here
  return {
    alerts: [],
    addAlert: () => {},
    removeAlert: () => {},
    updateAlert: () => {}
  };
}
```

🤖 Generated with [Claude Code](https://claude.ai/code)