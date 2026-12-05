import React from 'react';

interface ArasLogoProps {
  size?: number;
  className?: string;
}

/**
 * Minimal natural leaf / river-wave "A" emblem for Aras AI
 */
export const ArasLogo: React.FC<ArasLogoProps> = ({ size = 28, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Aras AI Logo"
    >
      {/* Outer organic leaf/A silhouette */}
      <path
        d="M16 4C11.5 11.2 7.2 18.6 6.2 25.5C6.0 26.8 7.3 27.6 8.4 26.9C10.8 25.4 13.4 24.4 16 24.4C18.6 24.4 21.2 25.4 23.6 26.9C24.7 27.6 26.0 26.8 25.8 25.5C24.8 18.6 20.5 11.2 16 4Z"
        stroke="#007A4D"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* River wave crossbar forming the "A" */}
      <path
        d="M9.6 20.4C12.1 18.2 14.3 21.4 16.5 19.6C18.5 17.9 20.5 18.8 22.4 20.4"
        stroke="#007A4D"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Subtle leaf midrib vein */}
      <path
        d="M16 9.5V16.5"
        stroke="#007A4D"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};
