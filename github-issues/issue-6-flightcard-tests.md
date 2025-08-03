# FlightCard component test failures - missing currency and duration display

## 🐛 Bug Report

**Priority:** Medium  
**Labels:** `bug`, `testing`, `frontend`, `ui-components`

### Description
FlightCard component tests are failing due to missing currency display and performance metrics in the rendered output.

### Error Message
```
TestingLibraryElementError: Unable to find an element with the text: $299

Unable to find an element with the text: $299

Ignored nodes: comments, <script />, <style />
<div>
  <!-- component HTML output -->
</div>

TestingLibraryElementError: Unable to find an element with the text: 2h 30m
```

### Files Affected
- `src/components/search/flight-card.tsx`
- Related test files for FlightCard component

### Expected Behavior
FlightCard should display:
- Price in currency format (e.g., "$299")
- Flight duration in readable format (e.g., "2h 30m")
- All test assertions should pass

### Actual Behavior
Test assertions fail because expected text content is not found in rendered component.

### Possible Causes
1. Price formatting logic not working correctly
2. Duration calculation/display logic missing
3. Test data not matching component expectations
4. Component props not being passed correctly in tests

### Steps to Reproduce
1. Run FlightCard component tests
2. Observe test failures for currency and duration display
3. Check component output in test environment

### Investigation Required
- [ ] Check if price prop is being passed correctly to component
- [ ] Verify currency formatting logic is implemented
- [ ] Confirm duration calculation is working
- [ ] Review test data structure and expectations

### Fix Required
Either:
1. Update FlightCard component to properly display currency values and flight duration
2. Update test expectations to match actual rendered output
3. Fix the test data to match component requirements

### Acceptance Criteria
- [ ] FlightCard displays price in correct currency format
- [ ] Flight duration shows in human-readable format
- [ ] All FlightCard tests pass successfully
- [ ] Component maintains visual consistency
- [ ] Price and duration formatting works across different locales

### Additional Context
This issue affects the core flight search functionality and user experience, as users need to see accurate pricing and duration information when selecting flights.

🤖 Generated with [Claude Code](https://claude.ai/code)