# 🚀 FlightBooker Platform - Startup Guide

## ✅ Current Status
**The app is currently running!**

- **Frontend**: http://localhost:3000 ✅ Running
- **Backend API**: http://localhost:3001 ✅ Running
- **API Health**: http://localhost:3001/health ✅ Working

## 📋 Manual Startup Steps

### Prerequisites
Make sure you have:
- Node.js 18+ installed
- npm 9+ installed
- All dependencies installed (`npm install`)

### Option 1: Quick Start (Recommended)
```bash
# Navigate to project root
cd /Users/vaibhavkumar/Documents/sub-agent-based

# Start both frontend and backend
npm run dev
```

**Note**: The main `npm run dev` command may have TypeScript errors in the API. If this happens, use Option 2.

### Option 2: Manual Start (If npm run dev fails)

#### Step 1: Start the Backend API
```bash
# Open Terminal 1
cd /Users/vaibhavkumar/Documents/sub-agent-based/apps/api

# Start the simple working API server
npx ts-node src/simple-server.ts

# You should see:
# 🚀 FlightBooker API is running on http://localhost:3001
# 📋 Health check: http://localhost:3001/health
# ✈️ Flight search: http://localhost:3001/api/flights/search
```

#### Step 2: Start the Frontend
```bash
# Open Terminal 2
cd /Users/vaibhavkumar/Documents/sub-agent-based/apps/web

# Start the Next.js frontend
npm run dev

# You should see:
# ▲ Next.js 14.2.31
# - Local:        http://localhost:3000
# ✓ Ready in 1346ms
```

### Option 3: Background Process Start
```bash
# Start API in background
cd /Users/vaibhavkumar/Documents/sub-agent-based/apps/api
npx ts-node src/simple-server.ts &

# Start frontend in background  
cd /Users/vaibhavkumar/Documents/sub-agent-based/apps/web
npm run dev &
```

## 🔍 Verification Steps

### 1. Check API Health
```bash
curl http://localhost:3001/health
# Expected: {"status":"ok","message":"FlightBooker API is running!","timestamp":"..."}
```

### 2. Test Flight Search API
```bash
curl http://localhost:3001/api/flights/search
# Expected: JSON response with flight data
```

### 3. Check Frontend
Open your browser and visit:
- http://localhost:3000 - Main application
- Should see the FlightBooker homepage with search form

## 🛠 Troubleshooting

### Port Already in Use
If you get "EADDRINUSE" errors:

```bash
# Kill existing processes
pkill -f "node\|nodemon\|next"

# Or kill specific ports
lsof -ti:3000,3001 | xargs kill -9

# Then restart the applications
```

### TypeScript Errors in API
The main API (`npm run dev`) has TypeScript compilation errors. That's why we use the `simple-server.ts` which works perfectly.

The errors are:
- Missing exported member 'authController'
- Missing exported 'validateRequest' 
- Missing exported 'authenticate'

These are tracked in the GitHub issues we created.

### Frontend Compilation Errors
If the frontend fails to start, check the GitHub issues for syntax errors in components.

## 📱 Application URLs

### Frontend (Next.js)
- **Homepage**: http://localhost:3000
- **Search Results**: http://localhost:3000/search
- **Booking Flow**: http://localhost:3000/booking

### Backend API (Express)
- **Health Check**: http://localhost:3001/health
- **Flight Search**: http://localhost:3001/api/flights/search
- **API Documentation**: http://localhost:3001/api/docs (if available)

## 🔧 Development Commands

### Global Commands (from project root)
```bash
npm run dev              # Start all apps (may have TS errors)
npm run build            # Build all applications
npm run test             # Run all tests
npm run lint             # Lint all code
```

### Frontend Commands (from apps/web)
```bash
npm run dev              # Start Next.js dev server
npm run build            # Build for production
npm run start            # Start production server
npm run test             # Run frontend tests
```

### Backend Commands (from apps/api)
```bash
npx ts-node src/simple-server.ts  # Start working API server
npm run dev              # Start main API (has TS errors)
npm run test             # Run API tests
```

## 📊 Current Issues
The following GitHub issues are open and affect startup:
- **Issue #3**: Syntax error in flight-search-form.tsx
- **Issue #2**: Missing usePriceAlerts hook
- **Issue #1**: Jest configuration error

These don't prevent the app from running but affect testing and some features.

## 🎯 Key Features Working
- ✅ Flight search form on homepage
- ✅ Mock flight data API
- ✅ Responsive design
- ✅ Navigation and UI components
- ✅ Search functionality with API integration

## 💡 Quick Test
1. Visit http://localhost:3000
2. Fill in the flight search form:
   - From: "JFK"
   - To: "LAX" 
   - Date: Any future date
3. Click "Search Flights"
4. Check browser console for API response

---
**Last Updated**: $(date)  
**Status**: ✅ Both applications running successfully  
**Next Steps**: Fix GitHub issues for full functionality

🤖 Generated with [Claude Code](https://claude.ai/code)