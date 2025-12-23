/** Colours of the page and of the town behind the glass for every hour. */
export const HOURS = {
  dawn: {
    isLight: true,
    page: { ground: '#f5e9ef', sheet: '#fff8fa', line: '#92758c', ink: '#2d1a38', dim: '#604b69', accent: '#a3255f', 'on-accent': '#ffffff' },
    glass: { top: '#8fb4e6', low: '#ffc9bd', house: '#8b7da8', lamp: '#fff0b0', haze: '#f7dfe4' },
  },
  day: {
    isLight: true,
    page: { ground: '#e4f1f9', sheet: '#f8fcff', line: '#5f8099', ink: '#0b2438', dim: '#3a566b', accent: '#b8281c', 'on-accent': '#ffffff' },
    glass: { top: '#5aa6e0', low: '#d3ecf8', house: '#6b93b3', lamp: '#eaf6ff', haze: '#dceef8' },
  },
  dusk: {
    isLight: false,
    page: { ground: '#25133c', sheet: '#351d52', line: '#9a78b4', ink: '#fff3ee', dim: '#dcc3da', accent: '#ff9d6b', 'on-accent': '#2a0f14' },
    glass: { top: '#33205f', low: '#e8806f', house: '#28143f', lamp: '#ffd27a', haze: '#8b5480' },
  },
  night: {
    isLight: false,
    page: { ground: '#0d1733', sheet: '#17244a', line: '#6f82b5', ink: '#f3f6ff', dim: '#b9c5e4', accent: '#ffcf6b', 'on-accent': '#1b1404' },
    glass: { top: '#0a1230', low: '#35568f', house: '#0b1430', lamp: '#ffc964', haze: '#3a5283' },
  },
};

/** First visit: the light or dark theme of the system and the clock of the visitor. */
export function hourFor(clock, isDark) {
  if (isDark) return clock >= 16 && clock < 21 ? 'dusk' : 'night';
  return clock >= 4 && clock < 10 ? 'dawn' : 'day';
}
