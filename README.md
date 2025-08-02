# FlightBooker - Premium Flight Booking Platform

A modern, full-stack flight booking application built with React, Next.js, Node.js, and PostgreSQL. Designed for scale, performance, and premium user experience.

## 🏗️ Architecture Overview

This is a monorepo containing multiple applications and shared packages:

```
flightbooker/
├── apps/
│   ├── web/          # Next.js frontend application
│   ├── api/          # Node.js/Express backend API
│   └── admin/        # Admin dashboard (future)
├── packages/
│   ├── ui/           # Shared UI components
│   ├── shared/       # Shared types and utilities
│   └── database/     # Prisma database schema
└── docs/             # Documentation
```

## 🚀 Tech Stack

### Frontend
- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: React Query (TanStack Query)
- **Forms**: React Hook Form + Zod validation
- **UI Components**: Custom component library
- **Real-time**: Socket.IO client
- **Testing**: Jest + React Testing Library + Cypress

### Backend
- **Framework**: Node.js + Express
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT with refresh tokens
- **Caching**: Redis
- **File Upload**: Multer + Sharp
- **Real-time**: Socket.IO
- **Testing**: Jest + Supertest
- **Documentation**: OpenAPI/Swagger

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Monitoring**: Winston logging
- **CI/CD**: GitHub Actions
- **Deployment**: Production-ready Docker containers

## 🛠️ Quick Start

### Prerequisites
- Node.js 18+ 
- npm 9+
- Docker & Docker Compose
- PostgreSQL (or use Docker)

### 1. Clone and Install

```bash
git clone <repository-url>
cd flightbooker
npm install
```

### 2. Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit environment variables
nano .env
```

Required environment variables:
```env
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/flightbooker"

# JWT
JWT_SECRET="your-super-secret-jwt-key-here"

# Stripe (for payments)
STRIPE_SECRET_KEY="sk_test_your_stripe_secret_key"
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_your_stripe_publishable_key"

# API URLs
NEXT_PUBLIC_API_URL="http://localhost:3001"
```

### 3. Database Setup

```bash
# Start PostgreSQL and Redis with Docker
npm run docker:up

# Run database migrations
npm run db:migrate

# Seed database with sample data
npm run db:seed
```

### 4. Start Development

```bash
# Start all applications in development mode
npm run dev

# Or start individual apps
npm run dev --workspace=apps/web    # Frontend on :3000
npm run dev --workspace=apps/api    # Backend on :3001
```

## 📁 Project Structure

### Apps

#### `/apps/web` - Frontend Application
```
src/
├── app/                 # Next.js App Router
├── components/          # React components
│   ├── ui/             # Basic UI components
│   ├── layout/         # Layout components
│   ├── search/         # Flight search components
│   ├── booking/        # Booking flow components
│   └── auth/           # Authentication components
├── lib/                # Utilities and configurations
│   ├── api/           # API client and endpoints
│   ├── auth-context.tsx
│   └── socket-context.tsx
├── hooks/              # Custom React hooks
├── store/              # State management
└── types/              # TypeScript type definitions
```

#### `/apps/api` - Backend API
```
src/
├── controllers/        # Route controllers
├── services/          # Business logic
├── models/            # Data models (if not using Prisma)
├── middleware/        # Express middleware
├── routes/            # API routes
├── utils/             # Utility functions
├── database/          # Database seeds and migrations
├── jobs/              # Background jobs
└── types/             # TypeScript type definitions
```

### Packages

#### `/packages/ui` - Shared UI Components
Reusable React components with consistent styling and behavior.

#### `/packages/shared` - Shared Types & Utils
TypeScript types, validation schemas, and utility functions shared across applications.

#### `/packages/database` - Database Schema
Prisma schema and database-related utilities.

## 🔧 Development Commands

### Global Commands (run from root)
```bash
npm run dev              # Start all apps in development
npm run build            # Build all applications
npm run test             # Run all tests
npm run lint             # Lint all code
npm run type-check       # TypeScript type checking
npm run clean            # Clean build artifacts

# Docker commands
npm run docker:up        # Start PostgreSQL and Redis
npm run docker:down      # Stop all containers

# Database commands
npm run db:migrate       # Run Prisma migrations
npm run db:seed          # Seed database with sample data
npm run db:studio        # Open Prisma Studio
```

### App-specific Commands
```bash
# Frontend (web)
npm run dev --workspace=apps/web
npm run build --workspace=apps/web
npm run test --workspace=apps/web
npm run test:e2e --workspace=apps/web

# Backend (api)
npm run dev --workspace=apps/api
npm run build --workspace=apps/api
npm run test --workspace=apps/api
```

## 🧪 Testing

### Frontend Testing
- **Unit Tests**: Jest + React Testing Library
- **E2E Tests**: Cypress
- **Component Tests**: Storybook (future)

```bash
npm run test --workspace=apps/web          # Unit tests
npm run test:e2e --workspace=apps/web      # E2E tests
npm run test:watch --workspace=apps/web    # Watch mode
```

### Backend Testing
- **Unit Tests**: Jest + Supertest
- **Integration Tests**: Test database
- **API Documentation**: Swagger/OpenAPI

```bash
npm run test --workspace=apps/api
npm run test:watch --workspace=apps/api
npm run test:coverage --workspace=apps/api
```

## 🚢 Deployment

### Docker Production Build

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Start production containers
docker-compose -f docker-compose.prod.yml up -d
```

### Environment-specific Configurations

#### Staging
- Automated deployment on `develop` branch
- Integration with staging database
- Feature flags enabled

#### Production
- Automated deployment on `main` branch
- Production database with backups
- Monitoring and alerting
- CDN for static assets

## 🔐 Security Features

- **Authentication**: JWT with refresh token rotation
- **Authorization**: Role-based access control (RBAC)
- **Input Validation**: Zod schemas + express-validator
- **Rate Limiting**: Express rate limit middleware
- **CORS**: Configured for frontend domains
- **Helmet**: Security headers
- **Password Security**: bcrypt hashing
- **SQL Injection**: Prisma ORM protection
- **XSS Protection**: Input sanitization

## 📊 Key Features

### Flight Search & Booking
- [x] Multi-city, round-trip, one-way searches
- [x] Date flexibility (± 3 days)
- [x] Passenger count and class selection
- [x] Real-time pricing display
- [ ] Seat selection interface
- [ ] Payment processing (Stripe integration)
- [ ] Booking confirmation system

### User Management
- [x] Registration/login flows
- [x] JWT authentication with refresh tokens
- [x] User profiles with preferences
- [ ] Booking history
- [ ] Saved payment methods
- [ ] Email verification

### Admin Dashboard
- [ ] Flight management interface
- [ ] Booking oversight
- [ ] User management
- [ ] Analytics dashboard
- [ ] Revenue reporting

### Premium Features
- [ ] Real-time flight updates
- [ ] Price drop alerts
- [ ] Loyalty program integration
- [ ] Multi-language support
- [ ] Mobile app (React Native)

## 🔄 API Documentation

The API follows RESTful conventions with the following endpoints:

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh access token
- `GET /api/auth/profile` - Get user profile

### Flights
- `GET /api/flights/search` - Search flights
- `GET /api/flights/:id` - Get flight details
- `GET /api/flights/:id/seats` - Get available seats

### Bookings
- `POST /api/bookings` - Create booking
- `GET /api/bookings` - Get user bookings
- `GET /api/bookings/:id` - Get booking details
- `PATCH /api/bookings/:id/cancel` - Cancel booking

### Payments
- `POST /api/payments/create-intent` - Create payment intent
- `POST /api/payments/confirm` - Confirm payment
- `POST /api/payments/stripe/webhook` - Stripe webhook

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Follow coding standards**: Run `npm run lint` and `npm run type-check`
4. **Write tests**: Ensure all tests pass with `npm run test`
5. **Commit changes**: Use conventional commit messages
6. **Push to branch**: `git push origin feature/amazing-feature`
7. **Open a Pull Request**

### Code Standards
- **TypeScript**: Strict mode enabled
- **ESLint**: Airbnb configuration
- **Prettier**: Consistent code formatting
- **Conventional Commits**: Semantic commit messages
- **Test Coverage**: Minimum 80% coverage required

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- **Documentation**: Check the `/docs` folder
- **Issues**: Create a GitHub issue
- **Discussions**: Use GitHub Discussions
- **Email**: support@flightbooker.com

## 🎯 Roadmap

### Phase 1 (Current)
- [x] Project scaffolding and architecture
- [x] Authentication system
- [x] Basic flight search UI
- [x] Database schema design
- [ ] Payment integration
- [ ] Booking flow completion

### Phase 2 (Next 2 weeks)
- [ ] Real-time flight data integration
- [ ] Advanced search filters
- [ ] Seat selection system
- [ ] Email notifications
- [ ] Admin dashboard

### Phase 3 (Future)
- [ ] Mobile application
- [ ] Loyalty program
- [ ] Multi-language support
- [ ] Advanced analytics
- [ ] Third-party integrations

---

**Built with ❤️ by the FlightBooker team**