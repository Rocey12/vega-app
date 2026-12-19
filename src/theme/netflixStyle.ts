import {isLightHex} from './seeds';

/**
 * CineBox presentation tokens for the home/feed surfaces.
 *
 * This is a visual layer only: it does not read or write any setting,
 * theme-store value, or default. Components apply these tokens only in
 * dark mode, so a user who picked a light theme keeps it untouched, and
 * ambient-backdrop backgrounds keep their own colours.
 *
 * Palette matches the CineBox interface: deep navy background, raised
 * navy surfaces, pink-red accent with orange/cyan highlights.
 */
export const CINEBOX_STYLE = {
  background: '#0B0E1A',
  surface: '#161B30',
  surfaceRaised: '#1E2542',
  accent: '#FF2D55',
  accentPressed: '#D81F42',
  accentSoft: 'rgba(255, 45, 85, 0.18)',
  accent2: '#FF8A00',
  cyan: '#00D1FF',
  text: '#FFFFFF',
  textSecondary: '#E8EAF6',
  textMuted: '#9AA3C0',
  track: 'rgba(255, 255, 255, 0.3)',
  tabBarBackground: 'rgba(11, 14, 26, 0.94)',
  posterRadius: 12,
  buttonRadius: 12,
} as const;

/** Backwards-compatible alias for existing imports. */
export const NETFLIX_STYLE = CINEBOX_STYLE;

/** True when the active theme background is dark enough for the look above. */
export const isNetflixDark = (background: string): boolean =>
  !isLightHex(background);
