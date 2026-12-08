"use client";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  variant?: "document" | "monogram";
}

const SIZE_MAP = {
  sm: 26,
  md: 34,
  lg: 52,
} as const;

/**
 * Custom geometric BriefReady brand mark.
 * Uses CSS tokens so it adapts cleanly across Editorial, Minimal, and Dark themes.
 */
export function BrandLogo({
  size = "md",
  showWordmark = true,
  variant = "document",
}: BrandLogoProps) {
  const px = SIZE_MAP[size];

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {variant === "monogram" ? (
        <svg
          width={px}
          height={px}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect
            x="1"
            y="1"
            width="34"
            height="34"
            rx="8"
            fill="var(--color-brand-tint)"
            stroke="var(--color-border-strong)"
            strokeWidth="1.5"
          />
          <text
            x="6.5"
            y="24"
            fill="var(--color-brand)"
            fontSize="16"
            fontWeight="800"
            fontFamily="var(--font-sans)"
          >
            B
          </text>
          <text
            x="18.5"
            y="24"
            fill="var(--color-ink)"
            fontSize="16"
            fontWeight="800"
            fontFamily="var(--font-sans)"
          >
            R
          </text>
        </svg>
      ) : (
        <svg
          width={px}
          height={px}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Subtle back sheet offset */}
          <rect
            x="7"
            y="7"
            width="22"
            height="27"
            rx="4"
            fill="var(--color-brand)"
            fillOpacity="0.18"
          />
          {/* Main document sheet */}
          <path
            d="M11 6.5H23.5L30.5 13.5V31.5C30.5 32.6046 29.6046 33.5 28.5 33.5H11C9.89543 33.5 9 32.6046 9 31.5V8.5C9 7.39543 9.89543 6.5 11 6.5Z"
            fill="var(--color-surface)"
            stroke="var(--color-ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Folded corner */}
          <path
            d="M23.5 6.5V13.5H30.5"
            stroke="var(--color-ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Text lines */}
          <line
            x1="14"
            y1="17"
            x2="25"
            y2="17"
            stroke="var(--color-brand)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="14"
            y1="22"
            x2="22"
            y2="22"
            stroke="var(--color-brand)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Verified check badge */}
          <circle
            cx="29"
            cy="28"
            r="7.5"
            fill="var(--color-brand)"
            stroke="var(--color-surface)"
            strokeWidth="2"
          />
          <path
            d="M25.8 28.1L27.9 30.2L32.4 25.7"
            stroke="var(--color-brand-contrast)"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {showWordmark && (
        <span
          className={`font-bold tracking-tight text-ink ${
            size === "lg" ? "text-[24px]" : size === "sm" ? "text-[16px]" : "text-[18px]"
          }`}
        >
          BriefReady
        </span>
      )}
    </span>
  );
}