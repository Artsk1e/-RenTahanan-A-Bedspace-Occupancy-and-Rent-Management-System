import React from 'react';

interface BrandMarkProps {
  size?: number;
  variant?: 'gold' | 'charcoal';
}

/**
 * Custom geometric house + bedspace line icon for RenTahanan.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 76, variant = 'gold' }) => {
  const stroke = variant === 'gold' ? '#D4A543' : '#1C1917';
  const fillAccent = variant === 'gold' ? '#FBD981' : '#EBDDB8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 88 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Chimney */}
      <path
        d="M24 27V19H31V22"
        stroke={stroke}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* House Roof & Walls */}
      <path
        d="M12 40L44 14L76 40"
        stroke={stroke}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 34V72H67V34"
        stroke={stroke}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bed / Couch silhouette inside house */}
      <rect
        x="30"
        y="46"
        width="28"
        height="18"
        rx="4"
        fill={fillAccent}
        fillOpacity="0.45"
        stroke={stroke}
        strokeWidth="3.5"
      />
      {/* Pillow / Headboard detail */}
      <path
        d="M27 54V69M61 54V69M27 64H61"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Base floor line */}
      <path
        d="M16 72H72"
        stroke={stroke}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
};

export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
