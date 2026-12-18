import * as React from 'react';
import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-[52px] w-full min-w-0 rounded-2xl border border-white/8 bg-card px-4 text-base font-semibold text-foreground outline-none transition-[border-color,background-color,box-shadow] placeholder:font-medium placeholder:text-zinc-500 focus-visible:border-white/35 focus-visible:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
