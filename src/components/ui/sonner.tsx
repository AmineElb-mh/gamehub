import { Toaster as Sonner, type ToasterProps } from 'sonner';

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      offset="calc(env(safe-area-inset-top) + 14px)"
      toastOptions={{
        classNames: {
          toast: '!rounded-[18px] !border-white/10 !bg-[rgba(42,42,51,0.95)] !backdrop-blur-xl !text-white !font-sans !font-bold !text-sm !shadow-2xl',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
