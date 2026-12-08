/*!
 * Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

export const FILM_TOKENS = {
  width: 1920,
  height: 1080,
  fps: 30,
  colors: {
    bg: '#FAF7F1',
    surface: '#FFFFFF',
    surface2: '#F0ECE3',
    line: '#DED8CC',
    ink: '#171A18',
    ink2: '#5C625E',
    primary: '#3E6B57',
    onPrimary: '#FFFFFF',
    darkBg: '#111412',
    darkSurface: '#191D1B',
    darkPrimary: '#8CC7AE',
  },
  type: {
    display: 68,
    chapter: 50,
    body: 30,
    bullet: 26,
    label: 14,
  },
  motion: {
    xs: 0.1,
    sm: 0.18,
    md: 0.3,
    lg: 0.5,
    easeIn: 'power3.out',
    easeOut: 'power2.in',
  },
} as const;

export type FilmTokens = typeof FILM_TOKENS;
