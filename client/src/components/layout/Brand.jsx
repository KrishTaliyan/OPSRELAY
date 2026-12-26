/** Two arrows passing each other: responsibility going one way, acknowledgement coming back. */
export const BrandMark = ({ className = 'size-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={`shrink-0 ${className}`} aria-hidden>
    <path
      d="M4 12h15M14.500 7 19.500 12l-5 5"
      className="stroke-accent"
      strokeWidth="2.800"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M28 20H13m5-5-5.500 5 5.500 5"
      className="stroke-relay"
      strokeWidth="2.800"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
