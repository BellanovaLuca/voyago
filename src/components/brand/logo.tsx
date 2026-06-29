import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={cn('size-7', className)}
      aria-hidden
    >
      {/* tracciato dell'itinerario */}
      <path
        d="M8 23c4 0 4-6 8-6s4 6 8 6"
        stroke="hsl(var(--accent))"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="0.2 5"
      />
      {/* pin / bussola */}
      <path
        d="M16 4c-4.2 0-7.5 3.2-7.5 7.3 0 5 6.2 10 7.1 10.7.24.18.56.18.8 0 .9-.7 7.1-5.7 7.1-10.7C23.5 7.2 20.2 4 16 4Z"
        fill="hsl(var(--primary))"
      />
      <circle cx="16" cy="11.2" r="2.8" fill="hsl(var(--primary-foreground))" />
    </svg>
  );
}

export function Logo({
  className,
  withWordmark = true,
}: {
  className?: string;
  withWordmark?: boolean;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      {withWordmark && (
        <span className="font-display text-xl font-semibold tracking-tight">
          Voyago
        </span>
      )}
    </span>
  );
}
