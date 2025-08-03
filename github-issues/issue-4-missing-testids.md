# Missing data-testid attributes in BookingWizard component

## 🐛 Bug Report

**Priority:** Medium  
**Labels:** `bug`, `testing`, `accessibility`, `frontend`

### Description
BookingWizard component tests are failing because required `data-testid` attributes are missing from DOM elements.

### Error Message
```
TestingLibraryElementError: Unable to find an element by: [data-testid="booking-wizard"]

Expected to find element: [data-testid="booking-wizard"], but never found it.
Expected to find element: [data-testid="step-indicator"], but never found it.
```

### Files Affected
- `src/components/booking/booking-wizard.tsx`
- Related test files

### Expected Behavior
BookingWizard component should have proper test IDs for testing and accessibility.

### Actual Behavior
Test IDs are missing, causing test failures and making components harder to test.

### Steps to Reproduce
1. Run tests for BookingWizard component
2. Observe test failures due to missing data-testid attributes

### Missing Test IDs
Based on test failures, the following test IDs need to be added:
- `data-testid="booking-wizard"` (main component wrapper)
- `data-testid="step-indicator"` (progress indicator)
- `data-testid="passenger-form-{index}"` (passenger forms)
- `data-testid="contact-form"` (contact information form)
- `data-testid="continue-to-seats"` (navigation button)

### Fix Required
Add missing `data-testid` attributes to BookingWizard component elements for proper testing support.

### Acceptance Criteria
- [ ] Add all missing data-testid attributes to BookingWizard
- [ ] Ensure test IDs follow consistent naming convention
- [ ] All existing tests pass with new test IDs
- [ ] Component remains accessible and functional

### Benefits
- Improved test reliability
- Better accessibility for automated testing
- Easier component debugging
- Consistent testing patterns across the application

🤖 Generated with [Claude Code](https://claude.ai/code)