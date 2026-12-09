import React from 'react';

export interface NexusLogoProps {
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Official NEXUS modern Smoky-Gray Liquid Glass squircle icon.
 * Uses the unified public/nexus-icon.svg vector asset so UI, browser favicon,
 * and Windows desktop executable icons remain 100% visually identical.
 */
export const NexusLogo: React.FC<NexusLogoProps> = React.memo(
  ({ size = 28, className = '', alt = 'NEXUS' }) => (
    <img
      src="/nexus-icon.svg"
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className={`inline-block shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    />
  )
);

NexusLogo.displayName = 'NexusLogo';
