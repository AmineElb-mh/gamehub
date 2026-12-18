import * as React from 'react';
import { Toggle as TogglePrimitive } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const toggleVariants = cva(
  "inline-flex cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap font-bold outline-none transition-[background-color,color,border-color,transform] duration-200 ease-[cubic-bezier(.2,.8,.2,1)] active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** One option of a segmented control. */
        segment: 'h-11 rounded-[14px] text-sm text-muted-foreground hover:text-foreground data-[state=on]:bg-accent data-[state=on]:text-foreground',
        /** A rounded chip, filled white when chosen. */
        chip: 'h-10 rounded-full border border-input px-3.5 text-sm text-zinc-300 hover:bg-white/5 data-[state=on]:border-white data-[state=on]:bg-white data-[state=on]:text-background',
      },
    },
    defaultVariants: { variant: 'segment' },
  },
);

function Toggle({ className, variant, ...props }: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive.Root data-slot="toggle" className={cn(toggleVariants({ variant, className }))} {...props} />;
}

export { Toggle, toggleVariants };
