// The house, shuttered storefront and rising sun from the shop's printed menu.
export function Brand({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill="#c65b35" />
      <circle cx="44" cy="20" r="7" fill="#ffad69" />
      <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M11 33 36 15 54 33M15 35 36 20 50 34V49H15ZM30 49V32H49M30 32V25M34 49V37H42V49M46 37V42M12 49H53"/>
        <path d="M20 35V43M24 32V43M34 28H42" strokeWidth="2.7" />
      </g>
    </svg>
  );
}
