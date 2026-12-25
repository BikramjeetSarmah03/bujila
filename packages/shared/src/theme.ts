/**
 * Bujila Global Design System Tokens (Single Source of Truth)
 * Used by both React Admin Portal (CSS variables / Tailwind) and React Native Mobile App.
 */
export const THEME = {
  bg: "#FFFFFF",
  outerBg: "#F8F7FC",
  card: "#F3F0FF",
  text: "#1E1650",
  muted: "#5D5687",
  primary: "#6C3BF5",
  primaryEdge: "#4721B8",
  primaryText: "#FFFFFF",
  yellow: "#FFC800",
  yellowEdge: "#C79B00",
  coral: "#FF5D73",
  sky: "#3DD9FF",
  success: "#2FD46B",
  successEdge: "#1C9A48",
  track: "#DCD5FA",
  whiteboard: "#FFFFFF",
  danger: "#E11D48",
  dangerBg: "#FFE4E6",
} as const;

export const RADII = {
  card: 22,
  button: 20,
  pill: 999,
  input: 16,
} as const;
