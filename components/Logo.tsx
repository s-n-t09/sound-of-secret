import React from 'react';

export const Logo: React.FC<{ className?: string }> = ({ className }) => (
  <svg 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg" 
    className={className}
  >
    {/* Shield Background */}
    <path 
      d="M50 5 L85 20 V50 C85 75 50 95 50 95 C50 95 15 75 15 50 V20 L50 5 Z" 
      className="stroke-secret-500 stroke-[3] fill-secret-900/50"
    />
    
    {/* Keyhole / Soundwave Hybrid */}
    <circle cx="50" cy="40" r="10" className="stroke-secret-200 stroke-[3]" />
    <path 
      d="M50 50 V70" 
      className="stroke-secret-200 stroke-[3] stroke-linecap-round"
    />
    
    {/* Digital Sound Waves extending from center */}
    <path 
      d="M25 50 Q 35 30, 40 50 T 50 50 T 60 50 T 75 50" 
      className="stroke-secret-400 stroke-[2] opacity-60" 
      strokeDasharray="4 2"
    />
    <path 
      d="M30 40 Q 40 20, 50 40 T 70 40" 
      className="stroke-secret-300 stroke-[2] opacity-40" 
    />
  </svg>
);