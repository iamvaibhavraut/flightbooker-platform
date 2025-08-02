import * as React from 'react';
import { 
  Shield, 
  Clock, 
  Heart, 
  Users, 
  Star, 
  Plane,
  TrendingUp,
  MapPin,
  Calendar,
  Phone,
  Mail,
  AlertCircle
} from 'lucide-react';
import { Button } from '../ui/button';
import { FlightSearchForm, type FlightSearchParams, type Airport } from '../ui/flight-search-form';
import { cn } from '@/lib/utils';

interface HomepageProps {
  onSearch: (params: FlightSearchParams) => void;
  popularDestinations?: Airport[];
  dealAlerts?: Array<{
    id: string;
    route: string;
    price: string;
    savings: string;
    validUntil: string;
  }>;
  isConnected?: boolean;
  className?: string;
}

const trustIndicators = [
  {
    icon: Shield,
    title: 'Secure Booking',
    description: 'Your data is protected with bank-level security',
  },
  {
    icon: Clock,
    title: '24/7 Support',
    description: 'Round-the-clock customer service',
  },
  {
    icon: Heart,
    title: 'Best Price Guarantee',
    description: 'Find a better price? We\'ll match it',
  },
  {
    icon: Users,
    title: 'Trusted by Millions',
    description: 'Over 2M+ satisfied customers worldwide',
  },
];

const featuredDeals = [
  {
    destination: 'Paris, France',
    price: 'From $299',
    image: '/images/paris.jpg',
    savings: 'Save 40%',
  },
  {
    destination: 'Tokyo, Japan',
    price: 'From $599',
    image: '/images/tokyo.jpg',
    savings: 'Save 35%',
  },
  {
    destination: 'London, UK',
    price: 'From $349',
    image: '/images/london.jpg',
    savings: 'Save 45%',
  },
];

const testimonials = [
  {
    name: 'Sarah Chen',
    role: 'Business Traveler',
    avatar: '/avatars/sarah.jpg',
    rating: 5,
    content: 'FlightBooker makes business travel effortless. Quick booking, reliable service, and excellent mobile experience.',
  },
  {
    name: 'Marcus Rodriguez',
    role: 'Family Planner',
    avatar: '/avatars/marcus.jpg',
    rating: 5,
    content: 'Booking family vacations has never been easier. Clear pricing, no hidden fees, and great customer support.',
  },
  {
    name: 'Zoe Kim',
    role: 'Solo Explorer',
    avatar: '/avatars/zoe.jpg',
    rating: 5,
    content: 'Perfect for spontaneous trips! Love the mobile app and how easy it is to find great deals.',
  },
];

export const Homepage: React.FC<HomepageProps> = ({
  onSearch,
  popularDestinations = [],
  dealAlerts = [],
  isConnected = false,
  className,
}) => {
  return (
    <div className={cn('min-h-screen bg-gradient-to-br from-brand-50 via-white to-neutral-50', className)}>
      {/* Hero Section */}
      <section className=\"relative overflow-hidden\">\n        {/* Background Pattern */}\n        <div className=\"absolute inset-0 bg-gradient-to-br from-brand-500/5 via-transparent to-brand-600/10\" />\n        <div className=\"absolute inset-0 bg-[url('/patterns/grid.svg')] opacity-5\" />\n        \n        <div className=\"relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16\">\n          <div className=\"text-center mb-12\">\n            {/* Hero Badge */}\n            <div className=\"inline-flex items-center px-4 py-2 rounded-full bg-success-100 text-success-800 text-sm font-medium mb-6\">\n              <TrendingUp className=\"w-4 h-4 mr-2\" />\n              Trusted by 2M+ travelers worldwide\n            </div>\n            \n            {/* Hero Title */}\n            <h1 className=\"text-4xl sm:text-5xl lg:text-6xl font-bold text-neutral-900 mb-6 leading-tight\">\n              Find Your Perfect\n              <span className=\"bg-gradient-to-r from-brand-500 to-brand-600 bg-clip-text text-transparent block\">\n                Flight Experience\n              </span>\n            </h1>\n            \n            {/* Hero Subtitle */}\n            <p className=\"text-xl text-neutral-600 mb-8 max-w-2xl mx-auto leading-relaxed\">\n              Book premium flights with confidence. Best prices, no hidden fees, \n              and 24/7 support for your peace of mind.\n            </p>\n          </div>\n\n          {/* Search Form */}\n          <div className=\"max-w-4xl mx-auto\">\n            <FlightSearchForm\n              onSearch={onSearch}\n              popularDestinations={popularDestinations}\n              className=\"animate-fade-in-up\"\n            />\n          </div>\n        </div>\n      </section>\n\n      {/* Trust Indicators */}\n      <section className=\"py-16 bg-white\">\n        <div className=\"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8\">\n          <div className=\"text-center mb-12\">\n            <h2 className=\"text-3xl font-bold text-neutral-900 mb-4\">\n              Why Choose FlightBooker?\n            </h2>\n            <p className=\"text-lg text-neutral-600 max-w-2xl mx-auto\">\n              We're committed to making your travel booking experience seamless, \n              secure, and stress-free.\n            </p>\n          </div>\n          \n          <div className=\"grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8\">\n            {trustIndicators.map((indicator, index) => {\n              const IconComponent = indicator.icon;\n              return (\n                <div \n                  key={indicator.title}\n                  className={cn(\n                    'text-center group animate-fade-in-up',\n                    `animation-delay-${index * 100}`\n                  )}\n                >\n                  <div className=\"inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100 text-brand-600 mb-4 group-hover:bg-brand-500 group-hover:text-white transition-all duration-300\">\n                    <IconComponent className=\"w-8 h-8\" />\n                  </div>\n                  <h3 className=\"text-xl font-semibold text-neutral-900 mb-2\">\n                    {indicator.title}\n                  </h3>\n                  <p className=\"text-neutral-600 leading-relaxed\">\n                    {indicator.description}\n                  </p>\n                </div>\n              );\n            })}\n          </div>\n        </div>\n      </section>\n\n      {/* Featured Deals */}\n      <section className=\"py-16 bg-neutral-50\">\n        <div className=\"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8\">\n          <div className=\"text-center mb-12\">\n            <h2 className=\"text-3xl font-bold text-neutral-900 mb-4\">\n              Today's Best Deals\n            </h2>\n            <p className=\"text-lg text-neutral-600 max-w-2xl mx-auto\">\n              Limited-time offers on popular destinations. Book now and save big \n              on your next adventure.\n            </p>\n          </div>\n          \n          <div className=\"grid grid-cols-1 md:grid-cols-3 gap-8\">\n            {featuredDeals.map((deal, index) => (\n              <div \n                key={deal.destination}\n                className={cn(\n                  'group relative overflow-hidden rounded-2xl bg-white shadow-soft hover:shadow-medium transition-all duration-300 animate-fade-in-up',\n                  `animation-delay-${index * 200}`\n                )}\n              >\n                {/* Deal Image */}\n                <div className=\"aspect-video relative overflow-hidden\">\n                  <div className=\"absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10\" />\n                  <img \n                    src={deal.image}\n                    alt={deal.destination}\n                    className=\"w-full h-full object-cover group-hover:scale-105 transition-transform duration-500\"\n                    onError={(e) => {\n                      e.currentTarget.src = `https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop&crop=center`;\n                    }}\n                  />\n                  \n                  {/* Savings Badge */}\n                  <div className=\"absolute top-4 right-4 z-20\">\n                    <div className=\"bg-error-500 text-white px-3 py-1 rounded-full text-sm font-semibold\">\n                      {deal.savings}\n                    </div>\n                  </div>\n                </div>\n                \n                {/* Deal Content */}\n                <div className=\"p-6\">\n                  <div className=\"flex items-center justify-between mb-4\">\n                    <div>\n                      <h3 className=\"text-xl font-semibold text-neutral-900 mb-1\">\n                        {deal.destination}\n                      </h3>\n                      <p className=\"text-neutral-600 flex items-center\">\n                        <MapPin className=\"w-4 h-4 mr-1\" />\n                        Round trip\n                      </p>\n                    </div>\n                    <div className=\"text-right\">\n                      <p className=\"text-2xl font-bold text-brand-600\">\n                        {deal.price}\n                      </p>\n                      <p className=\"text-sm text-neutral-500\">per person</p>\n                    </div>\n                  </div>\n                  \n                  <Button className=\"w-full\" variant=\"outline\">\n                    View Deal\n                  </Button>\n                </div>\n              </div>\n            ))}\n          </div>\n        </div>\n      </section>\n\n      {/* Social Proof / Testimonials */}\n      <section className=\"py-16 bg-white\">\n        <div className=\"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8\">\n          <div className=\"text-center mb-12\">\n            <h2 className=\"text-3xl font-bold text-neutral-900 mb-4\">\n              Loved by Travelers\n            </h2>\n            <p className=\"text-lg text-neutral-600 max-w-2xl mx-auto\">\n              Don't just take our word for it. See what our customers have to say \n              about their FlightBooker experience.\n            </p>\n          </div>\n          \n          <div className=\"grid grid-cols-1 md:grid-cols-3 gap-8\">\n            {testimonials.map((testimonial, index) => (\n              <div \n                key={testimonial.name}\n                className={cn(\n                  'bg-neutral-50 rounded-2xl p-6 animate-fade-in-up',\n                  `animation-delay-${index * 150}`\n                )}\n              >\n                {/* Rating */}\n                <div className=\"flex items-center mb-4\">\n                  {[...Array(testimonial.rating)].map((_, i) => (\n                    <Star key={i} className=\"w-5 h-5 text-yellow-400 fill-current\" />\n                  ))}\n                </div>\n                \n                {/* Content */}\n                <p className=\"text-neutral-700 mb-6 leading-relaxed\">\n                  \"{testimonial.content}\"\n                </p>\n                \n                {/* Author */}\n                <div className=\"flex items-center\">\n                  <img \n                    src={testimonial.avatar}\n                    alt={testimonial.name}\n                    className=\"w-12 h-12 rounded-full mr-4\"\n                    onError={(e) => {\n                      e.currentTarget.src = `https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop&crop=face`;\n                    }}\n                  />\n                  <div>\n                    <h4 className=\"font-semibold text-neutral-900\">\n                      {testimonial.name}\n                    </h4>\n                    <p className=\"text-sm text-neutral-600\">\n                      {testimonial.role}\n                    </p>\n                  </div>\n                </div>\n              </div>\n            ))}\n          </div>\n        </div>\n      </section>\n\n      {/* CTA Section */}\n      <section className=\"py-16 bg-gradient-to-r from-brand-500 to-brand-600\">\n        <div className=\"max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center\">\n          <div className=\"animate-fade-in-up\">\n            <h2 className=\"text-3xl sm:text-4xl font-bold text-white mb-4\">\n              Ready to Book Your Next Adventure?\n            </h2>\n            <p className=\"text-xl text-brand-100 mb-8 max-w-2xl mx-auto\">\n              Join millions of satisfied travelers who trust FlightBooker for their \n              journey. Start planning your trip today.\n            </p>\n            \n            <div className=\"flex flex-col sm:flex-row gap-4 justify-center\">\n              <Button size=\"lg\" variant=\"secondary\" className=\"text-brand-600\">\n                Download Mobile App\n              </Button>\n              <Button size=\"lg\" variant=\"outline\" className=\"border-white text-white hover:bg-white hover:text-brand-600\">\n                Contact Sales\n              </Button>\n            </div>\n          </div>\n        </div>\n      </section>\n\n      {/* Footer */}\n      <footer className=\"bg-neutral-900 text-white py-12\">\n        <div className=\"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8\">\n          <div className=\"grid grid-cols-1 md:grid-cols-4 gap-8\">\n            {/* Company Info */}\n            <div>\n              <div className=\"flex items-center mb-4\">\n                <Plane className=\"w-8 h-8 text-brand-400 mr-3\" />\n                <span className=\"text-2xl font-bold\">FlightBooker</span>\n              </div>\n              <p className=\"text-neutral-400 mb-4\">\n                Your trusted partner for premium flight bookings worldwide.\n              </p>\n              <div className=\"flex space-x-4\">\n                <a href=\"#\" className=\"text-neutral-400 hover:text-white transition-colors\">\n                  <Phone className=\"w-5 h-5\" />\n                </a>\n                <a href=\"#\" className=\"text-neutral-400 hover:text-white transition-colors\">\n                  <Mail className=\"w-5 h-5\" />\n                </a>\n              </div>\n            </div>\n            \n            {/* Quick Links */}\n            <div>\n              <h3 className=\"font-semibold mb-4\">Quick Links</h3>\n              <ul className=\"space-y-2 text-neutral-400\">\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Search Flights</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Manage Booking</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Check-in</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Flight Status</a></li>\n              </ul>\n            </div>\n            \n            {/* Support */}\n            <div>\n              <h3 className=\"font-semibold mb-4\">Support</h3>\n              <ul className=\"space-y-2 text-neutral-400\">\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Help Center</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Contact Us</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Travel Guide</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Refund Policy</a></li>\n              </ul>\n            </div>\n            \n            {/* Company */}\n            <div>\n              <h3 className=\"font-semibold mb-4\">Company</h3>\n              <ul className=\"space-y-2 text-neutral-400\">\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">About Us</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Careers</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Press</a></li>\n                <li><a href=\"#\" className=\"hover:text-white transition-colors\">Privacy Policy</a></li>\n              </ul>\n            </div>\n          </div>\n          \n          {/* Copyright */}\n          <div className=\"border-t border-neutral-800 mt-8 pt-8 text-center text-neutral-400\">\n            <p>&copy; 2024 FlightBooker. All rights reserved. | Designed for trust and accessibility.</p>\n          </div>\n        </div>\n      </footer>\n    </div>\n  );\n};