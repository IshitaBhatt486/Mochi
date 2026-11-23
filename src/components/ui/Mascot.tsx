export type MascotMood = 'happy' | 'sleepy' | 'wow' | 'wink';

/**
 * "Mochi", the library's mascot: a soft blob with a sprout. Pure SVG so it themes through CSS variables
 * (--mascot-body, --mascot-ink, --mascot-cheek) and needs no network or image assets.
 */
export function Mascot({ size = 40, mood = 'happy', className = '' }: { size?: number; mood?: MascotMood; className?: string }) {
  const eyes = mood === 'sleepy'
    ? <><path d="M20.5 33.5q3.5 3 7 0" /><path d="M36.5 33.5q3.5 3 7 0" /></>
    : mood === 'wink'
      ? <><ellipse cx="24" cy="33" rx="3" ry="3.6" fill="var(--mascot-ink)" stroke="none" /><circle cx="25.1" cy="31.6" r="1.1" fill="#fff" stroke="none" /><path d="M36.5 33.5q3.5-3 7 0" /></>
      : <><ellipse cx="24" cy="33" rx="3" ry="3.6" fill="var(--mascot-ink)" stroke="none" /><ellipse cx="40" cy="33" rx="3" ry="3.6" fill="var(--mascot-ink)" stroke="none" /><circle cx="25.1" cy="31.6" r="1.1" fill="#fff" stroke="none" /><circle cx="41.1" cy="31.6" r="1.1" fill="#fff" stroke="none" /></>;
  const mouth = mood === 'wow'
    ? <ellipse cx="32" cy="40.5" rx="2.2" ry="2.6" fill="var(--mascot-ink)" stroke="none" />
    : <path d="M28.6 39.2q1.7 2.2 3.4 0q1.7 2.2 3.4 0" />;
  return (
    <svg className={`mascot ${className}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"
      fill="none" stroke="var(--mascot-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path className="mascot-sprout" d="M32 13c0-4 1-6.5 4.5-8.5M32 11c-2.5-3-5.5-3.5-8-2.5 1.5 3 4.5 4 8 2.5z" fill="var(--mascot-leaf)" />
      <path className="mascot-body" d="M32 12c15 0 26 9.5 26 25.5C58 51 47 58 32 58S6 51 6 37.5C6 21.5 17 12 32 12z" fill="var(--mascot-body)" />
      <ellipse cx="18.5" cy="40" rx="4.2" ry="2.6" fill="var(--mascot-cheek)" stroke="none" />
      <ellipse cx="45.5" cy="40" rx="4.2" ry="2.6" fill="var(--mascot-cheek)" stroke="none" />
      {eyes}
      {mouth}
    </svg>
  );
}
