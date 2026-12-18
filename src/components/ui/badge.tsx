import * as React from 'react';
import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex w-fit shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold [&>svg]:pointer-events-none', {
  variants: {
    variant: {
      default: 'h-[30px] bg-white/10 px-3 text-[13px] text-foreground',
      outline: 'h-6 border border-input px-2 text-[11px] text-zinc-300',
    },
  },
  defaultVariants: { variant: 'default' },
});

function Badge({ className, variant, asChild = false, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span';
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
