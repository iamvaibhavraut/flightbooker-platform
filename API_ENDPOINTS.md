# FlightBooker API Documentation

## Overview

This document outlines all the enhanced API endpoints for the FlightBooker platform, supporting enterprise-level flight booking operations with real-time features, advanced search, and comprehensive admin capabilities.

## Base URL
```
Production: https://api.flightbooker.com
Development: http://localhost:3001
```

## Authentication

All protected endpoints require authentication via JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

## API Endpoints

### 🔍 Flight Search & Discovery

#### Basic Flight Search
```http
GET /api/flights/search
```
**Query Parameters:**
- `origin` (required): IATA airport code
- `destination` (required): IATA airport code  
- `departureDate` (required): ISO 8601 date
- `returnDate` (optional): ISO 8601 date
- `adults` (optional): 1-9, default 1
- `children` (optional): 0-9, default 0
- `infants` (optional): 0-9, default 0
- `class` (optional): economy|premium_economy|business|first
- `page` (optional): pagination page
- `limit` (optional): results per page (1-100)
- `sortBy` (optional): price|duration|departure|arrival
- `sortOrder` (optional): asc|desc

#### Advanced Flight Search
```http
POST /api/flights/search/advanced
```
**Request Body:**
```json
{
  "origin": "JFK",
  "destination": "LAX",
  "departureDate": "2024-03-15",
  "passengers": { "adults": 2, "children": 1, "infants": 0 },
  "class": "economy",
  "departureTimeRange": {
    "start": "2024-03-15T06:00:00Z",
    "end": "2024-03-15T22:00:00Z"
  },
  "durationRange": { "min": 300, "max": 480 },
  "amenities": ["WiFi", "Entertainment"],
  "aircraftTypes": ["Boeing 737", "Airbus A320"],
  "maxPrice": 500
}
```

#### Live Search with Streaming
```http
POST /api/flights/search/live
```
Returns Server-Sent Events stream with real-time search results.

### ✈️ Flight Details & Management

#### Get Flight Details
```http
GET /api/flights/:flightId
```

#### Get Flight Seats (Real-time)
```http
GET /api/flights/:flightId/seats
```
Returns seat map with real-time availability and lock status.

#### Lock Seats
```http
POST /api/flights/:flightId/seats/lock
```
**Request Body:**
```json
{
  "seatIds": ["seat_123", "seat_124"],
  "ttlSeconds": 900
}
```

#### Release Seats
```http
POST /api/flights/:flightId/seats/release
```
**Request Body:**
```json
{
  "seatIds": ["seat_123", "seat_124"]
}
```

#### Get Flight Analytics
```http
GET /api/flights/:flightId/analytics?days=30
```

#### Get Flight Price History
```http
GET /api/flights/:flightId/price-history?days=30
```

### 📝 Booking Management

#### Create Booking
```http
POST /api/bookings
```
**Request Body:**
```json
{
  "flightId": "flight_123",
  "passengers": [
    {
      "type": "adult",
      "title": "Mr",
      "firstName": "John",
      "lastName": "Doe",
      "dateOfBirth": "1990-01-01",
      "gender": "male",
      "nationality": "US",
      "passportNumber": "123456789",
      "passportExpiry": "2030-01-01"
    }
  ],
  "seatSelections": [
    {
      "seatId": "seat_123",
      "seatNumber": "12A",
      "class": "economy",
      "price": 50
    }
  ],
  "contactInfo": {
    "email": "john@example.com",
    "phone": "+1234567890"
  }
}
```

#### Validate Booking
```http
POST /api/bookings/validate
```
Pre-validates booking data before actual creation.

#### Get User Bookings (Enhanced)
```http
GET /api/bookings
```
**Query Parameters:**
- `status`: filter by status
- `startDate`, `endDate`: date range filter
- `flightNumber`: filter by flight number
- `destination`: filter by destination
- `minAmount`, `maxAmount`: price range filter
- `page`, `limit`: pagination

#### Get Booking Analytics
```http
GET /api/bookings/stats?days=90
```
Returns comprehensive analytics including trends, spending patterns.

#### Real-time Booking Updates
```http
GET /api/bookings/updates/stream
```
Server-Sent Events stream for real-time booking status updates.

### 💳 Payment Processing

#### Create Payment Intent
```http
POST /api/payments/create-intent
```
**Request Body:**
```json
{
  "bookingId": "booking_123"
}
```

#### Confirm Payment
```http
POST /api/payments/confirm
```

#### Save Payment Method
```http
POST /api/payments/payment-methods
```

#### Process Refund
```http
POST /api/payments/refund
```

### 👤 User Management

#### Register User
```http
POST /api/auth/register
```

#### Login User
```http
POST /api/auth/login
```

#### Get User Profile
```http
GET /api/users/profile
```

#### Update User Profile
```http
PUT /api/users/profile
```

### 🔧 Admin Dashboard

#### Dashboard Overview
```http
GET /api/admin/dashboard
```

#### Real-time Dashboard Stream
```http
GET /api/admin/dashboard/stream
```
Server-Sent Events for real-time admin dashboard updates.

#### Performance Metrics
```http
GET /api/admin/analytics/performance?hours=24
```

#### Revenue Analytics
```http
GET /api/admin/analytics/revenue?days=30
```

#### Real-time Metrics
```http
GET /api/admin/metrics/realtime
```

#### System Health
```http
GET /api/admin/system/health
```

#### User Management
```http
GET /api/admin/users?page=1&limit=20&search=john
```

#### Booking Management
```http
GET /api/admin/bookings?page=1&limit=20&status=confirmed
```

#### Flight Management
```http
GET /api/admin/flights?page=1&limit=20&status=scheduled
```

#### Bulk Operations

##### Bulk Update Flight Prices
```http
POST /api/admin/flights/bulk/update-prices
```
**Request Body:**
```json
{
  "updates": [
    { "flightId": "flight_123", "price": 299.99 },
    { "flightId": "flight_124", "price": 399.99 }
  ]
}
```

##### Bulk Update Flight Statuses
```http
POST /api/admin/flights/bulk/update-statuses
```
**Request Body:**
```json
{
  "updates": [
    { "flightId": "flight_123", "status": "DELAYED", "gate": "A12" },
    { "flightId": "flight_124", "status": "BOARDING", "gate": "B5" }
  ]
}
```

#### Data Export
```http
GET /api/admin/export?type=bookings&format=csv&startDate=2024-01-01&endDate=2024-01-31
```
**Supported Types:** bookings, users, payments, analytics
**Supported Formats:** json, csv

### 📊 Real-time Features (WebSocket)

#### Connection Events
```javascript
// Join flight room for seat updates
socket.emit('join-flight', flightId);

// Join user room for booking updates  
socket.emit('join-user-room', userId);

// Join admin dashboard for real-time metrics
socket.emit('join-admin-dashboard');
```

#### Real-time Events
```javascript
// Flight price updates
socket.on('flight-price-update', (data) => {
  // { flightId, newPrice, priceChange, updatedAt }
});

// Seat availability updates
socket.on('seats-locked', (data) => {
  // { flightId, userId, seatIds, lockedAt }
});

// Booking status updates
socket.on('booking-status-update', (data) => {
  // { bookingId, status, message }
});

// Admin system updates
socket.on('system-status', (data) => {
  // { timestamp, activeConnections, serverUptime }
});
```

## Error Responses

All endpoints return consistent error responses:

```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

## Rate Limiting

- **General API**: 100 requests per 15 minutes per IP
- **Search endpoints**: 50 requests per 5 minutes per IP  
- **Payment endpoints**: 10 requests per minute per user
- **Admin endpoints**: 200 requests per 15 minutes per admin

## Performance Targets

- **Response Time**: < 500ms for 95% of requests
- **Throughput**: 10,000+ concurrent users
- **Availability**: 99.9% uptime
- **Search Performance**: < 200ms average search time
- **Real-time Updates**: < 100ms latency

## Caching Strategy

- **Flight Search**: 5-minute cache with background refresh
- **Flight Details**: 1-minute cache
- **Seat Maps**: Real-time with Redis locks
- **Static Data**: 1-hour cache (airports, airlines)

## Security Features

- JWT authentication with refresh tokens
- Rate limiting and DDoS protection  
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CORS configuration
- Encrypted data at rest and in transit

## Monitoring & Observability

- **Health Checks**: `/health` endpoint
- **Metrics**: Real-time performance monitoring
- **Logging**: Structured logging with correlation IDs
- **Alerting**: Automated alerts for system issues
- **Tracing**: Distributed tracing for request flows

This comprehensive API supports enterprise-level flight booking operations with real-time capabilities, advanced search features, and robust admin management tools.