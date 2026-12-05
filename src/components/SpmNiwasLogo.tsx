import React from 'react';

interface Props {
  className?: string;
}

export const SpmNiwasLogo: React.FC<Props> = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 140 165"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="SPM NIWAS Official Logo"
  >
    <path
      d="M68 8 C64 21 46 39 46 61 C46 71 51 79 58 84 C56 72 60 58 72 56 C80 55 86 60 87 66 C88 69 86 72 83 72 C83 68 79 66 75 67 C69 68 68 76 73 84 C79 94 84 106 76 117 C71 123 61 127 50 127 C80 129 105 110 105 79 C105 52 74 23 68 8 Z"
      fill="#2D9CDB"
      stroke="#1E293B"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M39 48 C34 61 37 76 48 87 C41 81 34 71 32 60 C28 72 31 86 42 97 C35 92 29 82 28 71 C24 83 28 98 40 109 C50 118 63 121 73 115 C78 112 78 103 70 95 C60 84 48 68 39 48 Z"
      fill="#1E7E3E"
      stroke="#1E293B"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <text
      x="70"
      y="153"
      textAnchor="middle"
      fill="#18181B"
      fontFamily="Inter, Arial, sans-serif"
      fontWeight="800"
      fontSize="18.5"
      letterSpacing="0.8"
    >
      SPM NIWAS
    </text>
  </svg>
);
