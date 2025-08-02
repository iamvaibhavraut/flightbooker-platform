'use client';

import * as React from 'react';

export default function HomePage() {
  const [searchData, setSearchData] = React.useState({
    from: '',
    to: '',
    departDate: '',
    returnDate: '',
    passengers: 1
  });

  const handleSearch = async () => {
    console.log('Search clicked:', searchData);
    
    if (!searchData.from || !searchData.to || !searchData.departDate) {
      alert('Please fill in departure city, destination city, and departure date');
      return;
    }

    try {
      // Call the API to search for flights
      const response = await fetch('http://localhost:3001/api/flights/search');
      const result = await response.json();
      console.log('Flight search results:', result);
      
      // For now, just show an alert with the results
      if (result.success) {
        alert(`Found ${result.data.flights.length} flights! Check console for details.`);
      } else {
        alert('No flights found. Please try different criteria.');
      }
    } catch (error) {
      console.error('Search error:', error);
      alert('Error searching for flights. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <h1 className="text-2xl font-bold text-indigo-600">✈️ FlightBooker</h1>
            <nav className="space-x-6">
              <button onClick={() => alert('Flight search coming soon!')} className="text-gray-700 hover:text-indigo-600">Flights</button>
              <button onClick={() => alert('My Trips feature coming soon!')} className="text-gray-700 hover:text-indigo-600">My Trips</button>
              <button onClick={() => alert('Sign In feature coming soon!')} className="text-gray-700 hover:text-indigo-600">Sign In</button>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Find Your Perfect Flight
          </h2>
          <p className="text-lg text-gray-600">
            Search and book flights to destinations worldwide with the best prices
          </p>
        </div>

        {/* Search Form */}
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">From</label>
              <input
                type="text"
                placeholder="Departure city"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={searchData.from}
                onChange={(e) => setSearchData({...searchData, from: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">To</label>
              <input
                type="text"
                placeholder="Destination city"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={searchData.to}
                onChange={(e) => setSearchData({...searchData, to: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Departure</label>
              <input
                type="date"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={searchData.departDate}
                onChange={(e) => setSearchData({...searchData, departDate: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Return</label>
              <input
                type="date"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={searchData.returnDate}
                onChange={(e) => setSearchData({...searchData, returnDate: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Passengers</label>
              <select
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={searchData.passengers}
                onChange={(e) => setSearchData({...searchData, passengers: parseInt(e.target.value)})}
              >
                <option value={1}>1 Adult</option>
                <option value={2}>2 Adults</option>
                <option value={3}>3 Adults</option>
                <option value={4}>4 Adults</option>
              </select>
            </div>
          </div>
          
          <div className="mt-6 text-center">
            <button
              onClick={handleSearch}
              className="bg-indigo-600 text-white px-8 py-3 rounded-md text-lg font-semibold hover:bg-indigo-700 transition-colors"
            >
              Search Flights
            </button>
          </div>
        </div>

        {/* Popular Destinations */}
        <div className="mt-16">
          <h3 className="text-2xl font-bold text-gray-900 mb-8 text-center">Popular Destinations</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[
              { city: 'New York', price: '$299', image: '🏙️' },
              { city: 'London', price: '$599', image: '🇬🇧' },
              { city: 'Paris', price: '$649', image: '🇫🇷' },
              { city: 'Tokyo', price: '$899', image: '🇯🇵' },
              { city: 'Dubai', price: '$799', image: '🇦🇪' },
              { city: 'Sydney', price: '$1099', image: '🇦🇺' },
              { city: 'Los Angeles', price: '$349', image: '🌴' },
              { city: 'San Francisco', price: '$399', image: '🌉' }
            ].map((destination, index) => (
              <div 
                key={index} 
                className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => {
                  setSearchData({...searchData, to: destination.city});
                  alert(`Selected ${destination.city} as destination! Fill in departure city and date to search.`);
                }}
              >
                <div className="h-32 bg-gradient-to-br from-blue-100 to-indigo-200 flex items-center justify-center text-4xl">
                  {destination.image}
                </div>
                <div className="p-4">
                  <h4 className="font-semibold text-gray-900">{destination.city}</h4>
                  <p className="text-indigo-600 font-bold">from {destination.price}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Features */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="text-4xl mb-4">💰</div>
            <h4 className="text-lg font-semibold text-gray-900 mb-2">Best Prices</h4>
            <p className="text-gray-600">Compare prices from hundreds of airlines to find the best deals</p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">⚡</div>
            <h4 className="text-lg font-semibold text-gray-900 mb-2">Fast Booking</h4>
            <p className="text-gray-600">Quick and easy booking process with instant confirmation</p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">🛡️</div>
            <h4 className="text-lg font-semibold text-gray-900 mb-2">Secure & Safe</h4>
            <p className="text-gray-600">Your personal information and payments are always protected</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center">
            <h3 className="text-xl font-bold mb-4">FlightBooker</h3>
            <p className="text-gray-400">Your trusted partner for flight booking worldwide</p>
            <div className="mt-8 space-x-6">
              <button onClick={() => alert('About page coming soon!')} className="text-gray-400 hover:text-white">About</button>
              <button onClick={() => alert('Contact page coming soon!')} className="text-gray-400 hover:text-white">Contact</button>
              <button onClick={() => alert('Privacy policy coming soon!')} className="text-gray-400 hover:text-white">Privacy</button>
              <button onClick={() => alert('Terms of service coming soon!')} className="text-gray-400 hover:text-white">Terms</button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}