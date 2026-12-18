import {isLightHex} from './seeds';

/**
 * Netflix-inspired presentation tokens for the home/feed surfaces.
 *
 * This is a visual layer only: it does not read or write any setting,
 * theme-store value, or default. Components apply these tokens only in
 * dark mode, so a user who picked a light theme keeps it untouched, and
 * ambient-backdrop backgrounds keep their own colours.
 */
export const NETFLIX_STYLE = {
  background: '#141414',
  surface: '#1F1F1F',
  surfaceRaised: '#2A2A2A',
  accent: '#E50914',
  accentPressed: '#B00610',
  accentSoft: 'rgba(229, 9, 20, 0.18)',
  text: '#FFFFFF',
  textSecondary: '#E5E5E5',
  textMuted: '#B3B3B3',
  track: 'rgba(255, 255, 255, 0.3)',
  tabBarBackground: 'rgba(20, 20, 20, 0.94)',
  posterRadius: 6,
  buttonRadius: 4,
} as const;

/** True when the active theme background is dark enough for the look above. */
export const isNetflixDark = (background: string): boolean =>
  !isLightHex(background);
