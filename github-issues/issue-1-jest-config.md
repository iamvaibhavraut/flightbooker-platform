# Jest configuration error: moduleNameMapping should be moduleNameMapper

## 🐛 Bug Report

**Priority:** Medium  
**Labels:** `bug`, `testing`, `configuration`

### Description
Jest configuration contains an invalid property `moduleNameMapping` which should be `moduleNameMapper`. This causes configuration warnings during test execution.

### Error Message
```
● Validation Warning:

  Unknown option "moduleNameMapping" with value:
  {
    "^@/(.*)$": "<rootDir>/src/$1"
  }
  
  This option is deprecated and will be removed in a future version.
```

### Files Affected
- Jest configuration file (likely `jest.config.js` or `package.json`)

### Expected Behavior
Jest should use the correct `moduleNameMapper` property without warnings.

### Actual Behavior
Jest shows validation warnings for unknown configuration option.

### Steps to Reproduce
1. Run `npm run test`
2. Observe Jest configuration warnings in output

### Fix Required
Change `moduleNameMapping` to `moduleNameMapper` in Jest configuration.

### Acceptance Criteria
- [ ] Jest configuration uses correct `moduleNameMapper` property
- [ ] No configuration warnings appear during test execution
- [ ] All module path aliases continue to work correctly

🤖 Generated with [Claude Code](https://claude.ai/code)