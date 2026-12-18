import * as React from 'react';
import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold outline-none transition-[transform,background-color,color,opacity,box-shadow] duration-200 ease-[cubic-bezier(.2,.8,.2,1)] active:scale-[0.96] disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-[3px] focus-visible:ring-ring/60 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: 'bg-primary font-extrabold text-primary-foreground hover:bg-primary/90',
        secondary: 'border border-input bg-secondary text-secondary-foreground hover:bg-accent',
        outline: 'border border-input bg-transparent hover:bg-white/5',
        ghost: 'text-muted-foreground hover:bg-white/5 hover:text-foreground',
        destructive: 'bg-destructive font-extrabold text-[#2a0808] hover:bg-destructive/90',
        link: 'h-auto px-0 text-muted-foreground underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-[52px] px-6 text-[15px]',
        sm: 'h-11 px-[18px] text-sm',
        lg: 'h-14 px-7 text-base',
        icon: 'size-11 bg-card text-foreground hover:bg-secondary',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
