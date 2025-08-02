import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Simple health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'FlightBooker API is running!',
    timestamp: new Date().toISOString()
  });
});

// Simple flights endpoint with mock data
app.get('/api/flights/search', (req, res) => {
  const mockFlights = [
    {
      id: '1',
      flightNumber: 'AA100',
      airline: 'American Airlines',
      departure: {
        airport: 'JFK',
        city: 'New York',
        time: '08:00',
        date: '2024-03-15'
      },
      arrival: {
        airport: 'LAX',
        city: 'Los Angeles', 
        time: '14:30',
        date: '2024-03-15'
      },
      duration: '6h 30m',
      price: 299.99,
      class: 'Economy'
    },
    {
      id: '2',
      flightNumber: 'UA205',
      airline: 'United Airlines',
      departure: {
        airport: 'JFK',
        city: 'New York',
        time: '10:15',
        date: '2024-03-15'
      },
      arrival: {
        airport: 'LAX',
        city: 'Los Angeles',
        time: '16:45',
        date: '2024-03-15'
      },
      duration: '6h 30m',
      price: 324.99,
      class: 'Economy'
    }
  ];

  res.json({
    success: true,
    data: {
      flights: mockFlights,
      total: mockFlights.length
    }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 FlightBooker API is running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
  console.log(`✈️ Flight search: http://localhost:${PORT}/api/flights/search`);
});