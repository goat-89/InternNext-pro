// InternNext brand mark: a plum tile with rising "growth" bars and an upward
// "next" arrow. Self-contained SVG (matches /public/favicon.svg) so it scales
// cleanly anywhere in the UI.
export default function BrandLogo({
  className = 'h-10 w-10',
  title = 'InternNext',
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label={title}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="inx-logo-tile"
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#7c3aed" />
          <stop offset="0.55" stopColor="#6d28d9" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
      </defs>

      <rect
        width="48"
        height="48"
        rx="13"
        fill="url(#inx-logo-tile)"
      />

      <rect
        x="12"
        y="27"
        width="6"
        height="10"
        rx="3"
        fill="#ffffff"
        fillOpacity="0.82"
      />
      <rect
        x="21"
        y="21"
        width="6"
        height="16"
        rx="3"
        fill="#ffffff"
      />
      <rect
        x="30"
        y="15"
        width="6"
        height="22"
        rx="3"
        fill="#fbbf24"
      />

      <path
        d="M29.5 15.5 L33 11 L36.5 15.5"
        stroke="#fbbf24"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
