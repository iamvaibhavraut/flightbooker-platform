import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  // Base styles - optimized for accessibility and trust
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 relative overflow-hidden',
  {
    variants: {
      variant: {
        // Primary - Main CTA for bookings
        default: 'bg-brand-500 text-white shadow-md hover:bg-brand-600 hover:shadow-lg active:bg-brand-700 hover:scale-[1.02] active:scale-[0.98]',
        
        // Destructive - For cancellations, deletions
        destructive: 'bg-error-500 text-white shadow-md hover:bg-error-600 hover:shadow-lg active:bg-error-700',
        
        // Outline - Secondary actions
        outline: 'border border-neutral-300 bg-white text-neutral-700 shadow-sm hover:bg-neutral-50 hover:text-neutral-900 hover:border-neutral-400',
        
        // Secondary - Less prominent actions
        secondary: 'bg-neutral-100 text-neutral-900 shadow-sm hover:bg-neutral-200 hover:shadow-md',
        
        // Ghost - Minimal impact actions
        ghost: 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900',
        
        // Link - Text-only actions
        link: 'text-brand-600 underline-offset-4 hover:underline hover:text-brand-700',
        
        // Success - Confirmation actions
        success: 'bg-success-500 text-white shadow-md hover:bg-success-600 hover:shadow-lg active:bg-success-700',
        
        // Warning - Caution actions
        warning: 'bg-warning-500 text-white shadow-md hover:bg-warning-600 hover:shadow-lg active:bg-warning-700',
        
        // Premium - For premium features
        premium: 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-md hover:from-brand-600 hover:to-brand-700 hover:shadow-lg',
      },
      size: {
        xs: 'h-7 px-2 text-xs',
        sm: 'h-8 px-3 text-sm',
        default: 'h-10 px-4 py-2',
        lg: 'h-12 px-6 text-base',
        xl: 'h-14 px-8 text-lg',
      },
      rounded: {
        default: 'rounded-lg',
        sm: 'rounded-md',
        lg: 'rounded-xl',
        xl: 'rounded-2xl',
        full: 'rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      rounded: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      rounded,
      asChild = false,
      loading = false,
      loadingText,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';
    const isDisabled = disabled || loading;

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, rounded, className }))}
        ref={ref}
        disabled={isDisabled}
        aria-disabled={isDisabled}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {loadingText || 'Loading...'}
          </>
        ) : (
          <>
            {leftIcon && <span className="mr-2">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="ml-2">{rightIcon}</span>}
          </>
        )}
      </Comp>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };