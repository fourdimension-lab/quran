import React, { useId } from 'react';

interface QuranlyLogoProps {
  className?: string;
}

export function QuranlyLogo({ className = 'w-9 h-9' }: QuranlyLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ql-bg-${uid}`;
  const glowId = `ql-glow-${uid}`;
  const goldId = `ql-gold-${uid}`;
  const goldSoftId = `ql-gold-soft-${uid}`;
  const pageLId = `ql-page-l-${uid}`;
  const pageRId = `ql-page-r-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="20" y1="12" x2="236" y2="244" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E4A37" />
          <stop offset="55%" stopColor="#0A3A2B" />
          <stop offset="100%" stopColor="#052118" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="38%" r="48%">
          <stop offset="0%" stopColor="#1A654D" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0A3A2B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={goldId} x1="58" y1="18" x2="198" y2="238" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E8CD91" />
          <stop offset="48%" stopColor="#CCA761" />
          <stop offset="100%" stopColor="#9E7A38" />
        </linearGradient>
        <linearGradient id={goldSoftId} x1="58" y1="120" x2="198" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DFC181" />
          <stop offset="50%" stopColor="#C8A25A" />
          <stop offset="100%" stopColor="#A8823E" />
        </linearGradient>
        <linearGradient id={pageLId} x1="60" y1="126" x2="125" y2="188" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDF8EC" />
          <stop offset="78%" stopColor="#F6EED9" />
          <stop offset="100%" stopColor="#E9DEC1" />
        </linearGradient>
        <linearGradient id={pageRId} x1="196" y1="126" x2="131" y2="188" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDF8EC" />
          <stop offset="78%" stopColor="#F6EED9" />
          <stop offset="100%" stopColor="#E9DEC1" />
        </linearGradient>
      </defs>

      <rect width="256" height="256" rx="56" fill={`url(#${bgId})`} />
      <rect width="256" height="256" rx="56" fill={`url(#${glowId})`} />
      <rect x="2" y="2" width="252" height="252" rx="54" stroke="#C9A86A" strokeOpacity="0.18" strokeWidth="2" />

      {/* Outer Pointed Islamic Arch Frame */}
      <path
        d="M128 24 C104 49 69 78 69 116 L69 214 Q69 221 76 221 L180 221 Q187 221 187 214 L187 116 C187 78 152 49 128 24 Z"
        stroke={`url(#${goldId})`}
        strokeWidth="8.5"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Four-Point Compass Star inside Arch */}
      <path
        d="M128 57 L133.5 75.5 L152 81 L133.5 86.5 L128 105 L122.5 86.5 L104 81 L122.5 75.5 Z"
        fill={`url(#${goldId})`}
      />
      <circle cx="128" cy="81" r="3.4" fill="#0B3D2E" />

      {/* Open Mushaf Gold Cover */}
      <path
        d="M49 118 Q92 106 128 127 Q164 106 207 118 L207 200 Q164 186 128 208 Q92 186 49 200 Z"
        fill={`url(#${goldSoftId})`}
      />

      {/* Cream Open Pages */}
      <path d="M59 127 Q94 117 125 134 L125 196 Q94 178 59 189 Z" fill={`url(#${pageLId})`} />
      <path d="M197 127 Q162 117 131 134 L131 196 Q162 178 197 189 Z" fill={`url(#${pageRId})`} />

      {/* Center Spine Accent */}
      <line x1="128" y1="127" x2="128" y2="206" stroke="#B68F47" strokeWidth="3.2" strokeLinecap="round" />

      {/* Subtle Curved Quran Lines (Left Page) */}
      <path d="M71 143 Q93 137 113 144" stroke="#456A5C" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M71 158 Q93 152 113 159" stroke="#456A5C" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M71 173 Q93 167 113 174" stroke="#456A5C" strokeWidth="5" strokeLinecap="round" fill="none" />

      {/* Subtle Curved Quran Lines (Right Page) */}
      <path d="M143 144 Q163 137 185 143" stroke="#456A5C" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M143 159 Q163 152 185 158" stroke="#456A5C" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M143 174 Q163 167 185 173" stroke="#456A5C" strokeWidth="5" strokeLinecap="round" fill="none" />

      {/* Crossed Wooden Rehal Stand */}
      <line x1="171" y1="199" x2="85" y2="229" stroke="#8C6A2E" strokeWidth="11.5" strokeLinecap="round" />
      <line x1="171" y1="199" x2="85" y2="229" stroke={`url(#${goldId})`} strokeWidth="9" strokeLinecap="round" />
      <line x1="112" y1="208.5" x2="144" y2="219.5" stroke="#06251B" strokeOpacity="0.28" strokeWidth="13" strokeLinecap="round" />
      <line x1="85" y1="199" x2="171" y2="229" stroke="#8C6A2E" strokeWidth="11.5" strokeLinecap="round" />
      <line x1="85" y1="199" x2="171" y2="229" stroke={`url(#${goldId})`} strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}
