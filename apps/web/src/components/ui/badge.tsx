import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-brand-500 text-white shadow hover:bg-brand-600',
        secondary: 'border-transparent bg-neutral-100 text-neutral-900 hover:bg-neutral-200',
        destructive: 'border-transparent bg-error-500 text-white shadow hover:bg-error-600',
        outline: 'border-neutral-200 text-neutral-900 hover:bg-neutral-100',
        success: 'border-transparent bg-success-500 text-white shadow hover:bg-success-600',
        warning: 'border-transparent bg-warning-500 text-white shadow hover:bg-warning-600',
        // Flight status badges
        'on-time': 'border-transparent bg-success-100 text-success-800',
        delayed: 'border-transparent bg-warning-100 text-warning-800',
        cancelled: 'border-transparent bg-error-100 text-error-800',
        boarding: 'border-transparent bg-brand-100 text-brand-800',
        // Class badges
        economy: 'border-transparent bg-neutral-100 text-neutral-700',
        'premium-economy': 'border-transparent bg-purple-100 text-purple-700',
        business: 'border-transparent bg-warning-100 text-warning-700',
        first: 'border-transparent bg-yellow-100 text-yellow-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };