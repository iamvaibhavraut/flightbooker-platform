'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { FlightSearchParams } from '@/shared';
import { Search, Calendar, Users, Plane } from 'lucide-react';

const searchSchema = z.object({
  origin: z.string().min(3, 'Origin is required'),
  destination: z.string().min(3, 'Destination is required'),
  departureDate: z.string().min(1, 'Departure date is required'),
  returnDate: z.string().optional(),
  passengers: z.object({
    adults: z.number().min(1, 'At least 1 adult required').max(9),
    children: z.number().min(0).max(9),
    infants: z.number().min(0).max(9),
  }),
  class: z.enum(['economy', 'premium_economy', 'business', 'first']),
  tripType: z.enum(['round-trip', 'one-way', 'multi-city']),
});

type SearchFormData = z.infer<typeof searchSchema>;

export function SearchForm() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SearchFormData>({
    resolver: zodResolver(searchSchema),
    defaultValues: {
      passengers: {
        adults: 1,
        children: 0,
        infants: 0,
      },
      class: 'economy',
      tripType: 'round-trip',
    },
  });

  const tripType = watch('tripType');
  const passengers = watch('passengers');

  const onSubmit = async (data: SearchFormData) => {
    setIsLoading(true);
    try {
      const searchParams = new URLSearchParams({
        origin: data.origin,
        destination: data.destination,
        departureDate: data.departureDate,
        ...(data.returnDate && { returnDate: data.returnDate }),
        adults: data.passengers.adults.toString(),
        children: data.passengers.children.toString(),
        infants: data.passengers.infants.toString(),
        class: data.class,
        tripType: data.tripType,
      });

      router.push(`/search?${searchParams.toString()}`);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const totalPassengers = passengers.adults + passengers.children + passengers.infants;

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Trip Type Selector */}
        <div className="flex space-x-1 p-1 bg-gray-100 rounded-lg">
          {[
            { value: 'round-trip', label: 'Round Trip' },
            { value: 'one-way', label: 'One Way' },
            { value: 'multi-city', label: 'Multi-City' },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setValue('tripType', option.value as any)}
              className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                tripType === option.value
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        {/* Flight Search Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Origin */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              From
            </label>
            <div className="relative">
              <Plane className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                {...register('origin')}
                type="text"
                placeholder="Origin city or airport"
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            {errors.origin && (
              <p className="text-sm text-red-600">{errors.origin.message}</p>
            )}
          </div>

          {/* Destination */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              To
            </label>
            <div className="relative">
              <Plane className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 rotate-90" />
              <input
                {...register('destination')}
                type="text"
                placeholder="Destination city or airport"
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            {errors.destination && (
              <p className="text-sm text-red-600">{errors.destination.message}</p>
            )}
          </div>

          {/* Departure Date */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Departure
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                {...register('departureDate')}
                type="date"
                min={format(new Date(), 'yyyy-MM-dd')}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            {errors.departureDate && (
              <p className="text-sm text-red-600">{errors.departureDate.message}</p>
            )}
          </div>

          {/* Return Date */}
          {tripType === 'round-trip' && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Return
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  {...register('returnDate')}
                  type="date"
                  min={format(new Date(), 'yyyy-MM-dd')}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              {errors.returnDate && (
                <p className="text-sm text-red-600">{errors.returnDate.message}</p>
              )}
            </div>
          )}
        </div>

        {/* Passengers and Class */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Passengers */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Passengers
            </label>
            <div className="relative">
              <Users className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <div className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg bg-white">
                <div className="text-sm text-gray-900 font-medium">
                  {totalPassengers} {totalPassengers === 1 ? 'Passenger' : 'Passengers'}
                </div>
                <div className="text-xs text-gray-500">
                  {passengers.adults} Adults, {passengers.children} Children, {passengers.infants} Infants
                </div>
              </div>
            </div>
          </div>

          {/* Class */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Class
            </label>
            <select
              {...register('class')}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="economy">Economy</option>
              <option value="premium_economy">Premium Economy</option>
              <option value="business">Business</option>
              <option value="first">First Class</option>
            </select>
          </div>
        </div>

        {/* Search Button */}
        <div className="flex justify-center">
          <Button
            type="submit"
            disabled={isLoading}
            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold rounded-lg shadow-lg transform transition-all duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            {isLoading ? (
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>Searching...</span>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Search className="h-5 w-5" />
                <span>Search Flights</span>
              </div>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}