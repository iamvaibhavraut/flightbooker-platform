'use client';

import React, { useState } from 'react';
import { 
  SlidersHorizontal, 
  X, 
  Check,
  Clock,
  Plane,
  Wifi,
  Coffee,
  Tv,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';

interface SearchFiltersProps {
  filters: {
    priceRange: [number, number];
    airlines: string[];
    stops: string[];
    departureTime: string[];
    duration: [number, number];
    amenities: string[];
  };
  onFilterChange: (filters: any) => void;
  availableAirlines: Array<{ code: string; name: string; count: number }>;
  priceRange: [number, number];
  className?: string;
}

const stopOptions = [
  { value: 'nonstop', label: 'Nonstop', count: 0 },
  { value: '1-stop', label: '1 Stop', count: 1 },
  { value: '2-stops', label: '2+ Stops', count: 2 },
];

const timeRanges = [
  { value: 'early-morning', label: 'Early Morning', time: '5:00 AM - 8:59 AM' },
  { value: 'morning', label: 'Morning', time: '9:00 AM - 11:59 AM' },
  { value: 'afternoon', label: 'Afternoon', time: '12:00 PM - 5:59 PM' },
  { value: 'evening', label: 'Evening', time: '6:00 PM - 11:59 PM' },
  { value: 'late-night', label: 'Late Night', time: '12:00 AM - 4:59 AM' },
];

const amenityOptions = [
  { value: 'WiFi', label: 'WiFi', icon: Wifi },
  { value: 'Entertainment', label: 'Entertainment', icon: Tv },
  { value: 'Meals', label: 'Meals', icon: Coffee },
];

export const SearchFilters: React.FC<SearchFiltersProps> = ({
  filters,
  onFilterChange,
  availableAirlines,
  priceRange,
  className,
}) => {
  const [expandedSections, setExpandedSections] = useState({
    price: true,
    stops: true,
    airlines: false,
    time: false,
    duration: false,
    amenities: false,
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const updateFilter = (key: string, value: any) => {
    onFilterChange({ [key]: value });
  };

  const toggleArrayFilter = (key: string, value: string) => {
    const currentValues = filters[key as keyof typeof filters] as string[];
    const newValues = currentValues.includes(value)
      ? currentValues.filter(v => v !== value)
      : [...currentValues, value];
    updateFilter(key, newValues);
  };

  const clearAllFilters = () => {
    onFilterChange({
      priceRange: priceRange,
      airlines: [],
      stops: [],
      departureTime: [],
      duration: [0, 1440],
      amenities: [],
    });
  };

  const activeFiltersCount = 
    filters.airlines.length +
    filters.stops.length +
    filters.departureTime.length +
    filters.amenities.length +
    (filters.priceRange[0] !== priceRange[0] || filters.priceRange[1] !== priceRange[1] ? 1 : 0) +
    (filters.duration[0] !== 0 || filters.duration[1] !== 1440 ? 1 : 0);

  const FilterSection = ({ 
    title, 
    section, 
    children 
  }: { 
    title: string; 
    section: keyof typeof expandedSections; 
    children: React.ReactNode; 
  }) => (
    <div className="border-b border-neutral-200 last:border-b-0">
      <button
        onClick={() => toggleSection(section)}
        className="w-full flex items-center justify-between py-4 text-left hover:bg-neutral-50 transition-colors"
      >
        <h3 className="font-medium text-neutral-900">{title}</h3>
        {expandedSections[section] ? (
          <ChevronUp className="w-4 h-4 text-neutral-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-neutral-500" />
        )}
      </button>
      {expandedSections[section] && (
        <div className="pb-4 px-1">
          {children}
        </div>
      )}
    </div>
  );

  return (
    <div className={cn('bg-white rounded-xl shadow-soft', className)}>
      {/* Header */}
      <div className="p-4 border-b border-neutral-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <SlidersHorizontal className="w-5 h-5 text-neutral-600" />
            <h2 className="font-semibold text-neutral-900">Filters</h2>
            {activeFiltersCount > 0 && (
              <Badge variant="secondary" className="bg-brand-100 text-brand-700">
                {activeFiltersCount}
              </Badge>
            )}
          </div>
          {activeFiltersCount > 0 && (
            <Button
              onClick={clearAllFilters}
              variant="ghost"
              size="sm"
              className="text-brand-600 hover:text-brand-700"
            >
              Clear all
            </Button>
          )}
        </div>
      </div>

      {/* Filter Sections */}
      <div className="p-4 space-y-0">
        {/* Price Range */}
        <FilterSection title="Price Range" section="price">
          <div className="space-y-4">
            <div className="px-2">
              <input
                type="range"
                min={priceRange[0]}
                max={priceRange[1]}
                value={filters.priceRange[1]}
                onChange={(e) => updateFilter('priceRange', [filters.priceRange[0], parseInt(e.target.value)])}
                className="w-full h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer slider"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-600">
                ${filters.priceRange[0]}
              </span>
              <span className="font-medium text-neutral-900">
                Up to ${filters.priceRange[1]}
              </span>
            </div>
          </div>
        </FilterSection>

        {/* Stops */}
        <FilterSection title="Stops" section="stops">
          <div className="space-y-2">
            {stopOptions.map((option) => (
              <label
                key={option.value}
                className="flex items-center justify-between py-2 cursor-pointer hover:bg-neutral-50 rounded-md px-2 transition-colors"
              >
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={filters.stops.includes(option.value)}
                    onChange={() => toggleArrayFilter('stops', option.value)}
                    className="w-4 h-4 text-brand-600 rounded border-neutral-300 focus:ring-brand-500"
                  />
                  <span className="text-sm text-neutral-700">
                    {option.label}
                  </span>
                </div>
              </label>
            ))}
          </div>
        </FilterSection>

        {/* Airlines */}
        <FilterSection title="Airlines" section="airlines">
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {availableAirlines.map((airline) => (
              <label
                key={airline.code}
                className="flex items-center justify-between py-2 cursor-pointer hover:bg-neutral-50 rounded-md px-2 transition-colors"
              >
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={filters.airlines.includes(airline.code)}
                    onChange={() => toggleArrayFilter('airlines', airline.code)}
                    className="w-4 h-4 text-brand-600 rounded border-neutral-300 focus:ring-brand-500"
                  />
                  <span className="text-sm text-neutral-700">
                    {airline.name}
                  </span>
                </div>
                <span className="text-xs text-neutral-500">
                  ({airline.count})
                </span>
              </label>
            ))}
          </div>
        </FilterSection>

        {/* Departure Time */}
        <FilterSection title="Departure Time" section="time">
          <div className="space-y-2">
            {timeRanges.map((range) => (
              <label
                key={range.value}
                className="flex items-center space-x-3 py-2 cursor-pointer hover:bg-neutral-50 rounded-md px-2 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={filters.departureTime.includes(range.value)}
                  onChange={() => toggleArrayFilter('departureTime', range.value)}
                  className="w-4 h-4 text-brand-600 rounded border-neutral-300 focus:ring-brand-500"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-neutral-700">
                    {range.label}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {range.time}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </FilterSection>

        {/* Flight Duration */}
        <FilterSection title="Flight Duration" section="duration">
          <div className="space-y-4">
            <div className="px-2">
              <input
                type="range"
                min={0}
                max={1440}
                step={30}
                value={filters.duration[1]}
                onChange={(e) => updateFilter('duration', [0, parseInt(e.target.value)])}
                className="w-full h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer slider"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-600">Any duration</span>
              <span className="font-medium text-neutral-900">
                Up to {Math.floor(filters.duration[1] / 60)}h {filters.duration[1] % 60}m
              </span>
            </div>
          </div>
        </FilterSection>

        {/* Amenities */}
        <FilterSection title="Amenities" section="amenities">
          <div className="space-y-2">
            {amenityOptions.map((amenity) => {
              const IconComponent = amenity.icon;
              return (
                <label
                  key={amenity.value}
                  className="flex items-center space-x-3 py-2 cursor-pointer hover:bg-neutral-50 rounded-md px-2 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={filters.amenities.includes(amenity.value)}
                    onChange={() => toggleArrayFilter('amenities', amenity.value)}
                    className="w-4 h-4 text-brand-600 rounded border-neutral-300 focus:ring-brand-500"
                  />
                  <IconComponent className="w-4 h-4 text-neutral-500" />
                  <span className="text-sm text-neutral-700">
                    {amenity.label}
                  </span>
                </label>
              );
            })}
          </div>
        </FilterSection>
      </div>
    </div>
  );
};