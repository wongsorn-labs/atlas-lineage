export type Hair = 'short' | 'long' | 'bun' | 'bob' | 'balding' | 'curly';

export interface FaceLook {
  hair: Hair;
  hairColor: string;
  skin: string;
  shirt: string;
  backdrop: string;
  glasses?: boolean;
}

/** Hair drawn behind the head. */
const BACK: Partial<Record<Hair, string>> = {
  long: 'M10 20C10 8 30 8 30 20L31.5 36H8.5Z',
  bob: 'M9.5 20C9.5 7.5 30.5 7.5 30.5 20V26.5C30.5 28 28 28 27 27H13C12 28 9.5 28 9.5 26.5Z',
  bun: 'M20 9.5m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0',
  curly: 'M9 19a4 4 0 0 1 2-6a4.5 4.5 0 0 1 5-4.5a5 5 0 0 1 8 0a4.5 4.5 0 0 1 5 4.5a4 4 0 0 1 2 6a3 3 0 0 1-2 4H11a3 3 0 0 1-2-4Z',
};

/** Hairline drawn over the forehead. */
const FRONT: Record<Hair, string> = {
  short: 'M11.5 19C10.5 9 29.5 9 28.5 19C27.5 15.5 25 14.5 22 14.5C18 14.5 13 14 11.5 19Z',
  long: 'M11.5 20C11 10 29 10 28.5 20C26 18 22.5 16 20.5 13C18.5 16.5 14.5 18 11.5 20Z',
  bob: 'M11.5 18.5C11 9.5 29 9.5 28.5 18.5C24 17 16 17 11.5 18.5Z',
  bun: 'M11.5 19C11 10 29 10 28.5 19C26 16 23 14.5 20 14.5C17 14.5 14 16 11.5 19Z',
  balding: 'M11.3 21C10.3 18 10.8 15.5 12.3 14.5C12.3 16.5 12.3 18.5 11.3 21ZM28.7 21C29.7 18 29.2 15.5 27.7 14.5C27.7 16.5 27.7 18.5 28.7 21Z',
  curly: 'M11.5 18.5C12 11 28 11 28.5 18.5C26.5 16.5 25 17.5 23.5 15.5C21.5 17.5 19 17 17.5 15.5C15.5 17.5 13.5 16.5 11.5 18.5Z',
};

/** A small drawn portrait for the sample people on the landing page. */
export function Face({ look, className }: { look: FaceLook; className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={{ borderRadius: '50%' }} aria-hidden="true">
      <rect width="40" height="40" fill={look.backdrop} />
      {BACK[look.hair] && <path d={BACK[look.hair]} fill={look.hairColor} />}
      <path d="M6 42C6 33 12 30 20 30C28 30 34 33 34 42Z" fill={look.shirt} />
      <path d="M16.5 25H23.5V30.5C23.5 33.5 16.5 33.5 16.5 30.5Z" fill={look.skin} />
      <path d="M16.5 27.5C18.5 29.5 21.5 29.5 23.5 27.5V29.5C21.5 31 18.5 31 16.5 29.5Z" fill="#000" opacity="0.12" />
      <ellipse cx="20" cy="20.5" rx="8.3" ry="9" fill={look.skin} />
      <path d={FRONT[look.hair]} fill={look.hairColor} />
      <circle cx="16.7" cy="21" r="1" fill="#2b211a" />
      <circle cx="23.3" cy="21" r="1" fill="#2b211a" />
      <path d="M17.3 25C18.6 26.5 21.4 26.5 22.7 25" fill="none" stroke="#2b211a" strokeWidth="1" strokeLinecap="round" />
      {look.glasses && (
        <g fill="none" stroke="#2b211a" strokeWidth="0.8">
          <circle cx="16.5" cy="21" r="2.7" />
          <circle cx="23.5" cy="21" r="2.7" />
          <path d="M19.2 21H20.8" />
        </g>
      )}
    </svg>
  );
}
