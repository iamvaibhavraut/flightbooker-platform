import { Shield, Clock, CreditCard, Headphones, Wifi, Gift } from 'lucide-react';

const features = [
  {
    icon: Shield,
    title: 'Secure Booking',
    description: 'Your payments and personal data are protected with industry-leading security.',
  },
  {
    icon: Clock,
    title: '24/7 Support',
    description: 'Get help whenever you need it with our round-the-clock customer support.',
  },
  {
    icon: CreditCard,
    title: 'Best Price Guarantee',
    description: 'Find a lower price elsewhere? We\'ll match it and give you an extra 5% off.',
  },
  {
    icon: Headphones,
    title: 'Expert Assistance',
    description: 'Our travel experts are here to help you plan the perfect trip.',
  },
  {
    icon: Wifi,
    title: 'Real-time Updates',
    description: 'Stay informed with live flight status, gate changes, and delay notifications.',
  },
  {
    icon: Gift,
    title: 'Loyalty Rewards',
    description: 'Earn points on every booking and unlock exclusive benefits and discounts.',
  },
];

export function Features() {
  return (
    <section className="py-16 bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Why Choose FlightBooker?
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            We're committed to making your travel experience seamless, secure, and rewarding
            from booking to landing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div
                key={index}
                className="group bg-white p-8 rounded-2xl shadow-sm hover:shadow-lg transition-shadow duration-300"
              >
                <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-xl mb-6 group-hover:bg-blue-200 transition-colors">
                  <Icon className="h-6 w-6 text-blue-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">
                  {feature.title}
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}