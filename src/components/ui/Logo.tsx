import { useState } from 'react';
import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTextFallback?: boolean;
}

const REMOTE_LOGO = 'https://www.legendaryone.in/logo.png';

export function Logo({ className, size = 'md', showTextFallback = true }: LogoProps) {
  const [src, setSrc] = useState<string>('/logo.png');
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-12 w-12' : 'h-8 w-8';

  if (failed && showTextFallback) {
    return (
      <div
        className={cn(
          sizeClass,
          'flex items-center justify-center rounded border border-sage-border bg-sage-soft font-mono text-xs font-semibold text-sage-text',
          className
        )}
        aria-label="Legendary One"
      >
        L1
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Legendary One logo"
      className={cn(sizeClass, 'rounded object-contain shrink-0 bg-white/95 p-0.5', className)}
      onError={() => {
        if (src === '/logo.png') {
          setSrc(REMOTE_LOGO);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}
