import React from 'react';

interface QuranlyLogoProps {
  className?: string;
}

export function QuranlyLogo({ className = 'w-9 h-9' }: QuranlyLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ql-bg" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0d4433" />
          <stop offset="100%" stopColor="#052118" />
        </linearGradient>
        <linearGradient id="ql-gold" x1="64" y1="24" x2="192" y2="232" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#dfbf7f" />
          <stop offset="55%" stopColor="#c9a86a" />
          <stop offset="100%" stopColor="#a6813e" />
        </linearGradient>
      </defs>

      <rect width="256" height="256" rx="52" fill="url(#ql-bg)" />

      {/* Outer Islamic Arch Frame */}
      <path
        d="M128 24 C104 49 70 77 68 118 L68 208 Q68 214 74 214 L182 214 Q188 214 188 208 L188 118 C186 77 152 49 128 24 Z"
        stroke="url(#ql-gold)"
        strokeWidth="8.5"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Four-point Star inside Arch */}
      <path
        d="M128 60 L133.5 76 L150 81.5 L133.5 87 L128 103 L122.5 87 L106 81.5 L122.5 76 Z"
        fill="url(#ql-gold)"
      />
      <circle cx="128" cy="81.5" r="3.2" fill="#093426" />

      {/* Open Quran Gold Cover */}
      <path
        d="M52 117 Q94 104 128 124 Q162 104 204 117 L204 195 Q162 183 128 204 Q94 183 52 195 Z"
        fill="url(#ql-gold)"
      />

      {/* Warm Paper Pages */}
      <path d="M61 125 Q96 114 125 131 L125 194 Q96 177 61 187 Z" fill="#faf4e4" />
      <path d="M195 125 Q160 114 131 131 L131 194 Q160 177 195 187 Z" fill="#faf4e4" />

      {/* Text Lines Left Page */}
      <path d="M72 141 Q95 135 114 142" stroke="#47665a" strokeWidth="5.2" strokeLinecap="round" fill="none" />
      <path d="M72 156 Q95 150 114 157" stroke="#47665a" strokeWidth="5.2" strokeLinecap="round" fill="none" />
      <path d="M72 171 Q95 165 114 172" stroke="#47665a" strokeWidth="5.2" strokeLinecap="round" fill="none" />

      {/* Text Lines Right Page */}
      <path d="M142 142 Q161 135 184 141" stroke="#47665a" strokeWidth="5.2" strokeLinecap="round" fill="none" />
      <path d="M142 157 Q161 150 184 156" stroke="#47665a" strokeWidth="5.2" strokeLinecap="round" fill="none" />
      <path d="M142 172 Q161 165 184 171" stroke="#47665a" strokeWidth="5.2" strokeLinecap="round" fill="none" />

      {/* Center Spine Accent */}
      <line x1="128" y1="124" x2="128" y2="200" stroke="#b9934c" strokeWidth="3.2" />

      {/* Crossed Wooden Rehal Stand */}
      <line x1="87" y1="196" x2="169" y2="225" stroke="url(#ql-gold)" strokeWidth="10.5" strokeLinecap="round" />
      <line x1="169" y1="196" x2="87" y2="225" stroke="url(#ql-gold)" strokeWidth="10.5" strokeLinecap="round" />
    </svg>
  );
}
