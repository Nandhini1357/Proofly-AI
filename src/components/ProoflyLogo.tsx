export function ProoflyLogo({
  size = 'md',
  showWordmark = true,
  inverted = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  inverted?: boolean;
}) {
  const iconBox =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        className={`${iconBox} shrink-0`}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={inverted ? '#0D9488' : '#0B172A'}
          className={inverted ? '' : 'dark:fill-teal-600'}
        />
        <path
          d="M18 7.5L26.5 11V17.4C26.5 22.8 22.9 27.1 18 28.8C13.1 27.1 9.5 22.8 9.5 17.4V11L18 7.5Z"
          stroke={inverted ? '#FFFFFF' : '#2DD4BF'}
          className={inverted ? '' : 'dark:stroke-white'}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M14.2 18.2L16.8 20.8L22.2 15.2"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight ${textSize} ${
            inverted ? 'text-white' : 'text-[#0B172A] dark:text-white'
          }`}
        >
          Proofly
        </span>
      )}
    </span>
  );
}
