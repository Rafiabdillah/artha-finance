import React from 'react';

interface ArthaLogoProps {
  size?: number;
  className?: string;
}

export function ArthaLogo({ size = 34, className = '' }: ArthaLogoProps) {
  const gradId = React.useId();
  const shineId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="48%" stopColor="#059669" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id={shineId} x1="20" y1="2" x2="20" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* iOS Squircle App Icon Base */}
      <rect x="1" y="1" width="38" height="38" rx="10.5" fill={`url(#${gradId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        stroke="white"
        strokeOpacity="0.24"
        strokeWidth="1"
      />
      <path
        d="M3 11.5C3 6.80558 6.80558 3 11.5 3H28.5C33.1944 3 37 6.80558 37 11.5V16.5C30.5 19.8 11 19.8 3 16.5V11.5Z"
        fill={`url(#${shineId})`}
      />

      {/* Geometric 'A' Peak & Rising Ledger Bar Monogram */}
      <path
        d="M11.5 29.5L18.4 11.2C18.95 9.75 21.05 9.75 21.6 11.2L28.5 29.5"
        stroke="#FFFFFF"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.3 23.6L19.4 20.8L25.7 23.6"
        stroke="#ECFDF5"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle Rising Spark Dot */}
      <circle cx="28.8" cy="11.4" r="2.2" fill="#A7F3D0" />
    </svg>
  );
}
