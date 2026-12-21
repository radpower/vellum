import * as React from "react";

interface VellumLogoProps {
  showWordmark?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function VellumLogo({
  showWordmark = true,
  size = "sm",
  className = "",
}: VellumLogoProps) {
  const boxSize = size === "md" ? "size-9 rounded-xl" : "size-7 rounded-lg";
  const svgSize = size === "md" ? "size-5" : "size-4";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className={`relative inline-flex shrink-0 items-center justify-center border border-border-subtle bg-elevated shadow-[inset_0_1px_0_rgba(250,250,250,0.08)] ${boxSize}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={svgSize}
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4.5 5.5L11.2 19.2C11.5 19.8 12.5 19.8 12.8 19.2L19.5 5.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-fg-primary"
          />
          <path
            d="M8.5 5.5L12 12.8L15.5 5.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-fg-muted"
          />
        </svg>
      </span>
      {showWordmark ? (
        <span
          className={`font-semibold tracking-tight text-fg-primary ${
            size === "md" ? "text-base" : "text-sm"
          }`}
        >
          Vellum
        </span>
      ) : null}
    </span>
  );
}
