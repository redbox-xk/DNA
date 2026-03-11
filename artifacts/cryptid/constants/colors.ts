export const DNA = {
  A: "#22C55E",   // Adenine — green
  T: "#EF4444",   // Thymine — red
  G: "#3B82F6",   // Guanine — blue
  C: "#F59E0B",   // Cytosine — gold
};

export const COLORS = {
  bg: "#FFFFFF",
  bgCard: "#F8FAFC",
  bgElevated: "#F1F5F9",
  border: "#E2E8F0",
  borderLight: "#F1F5F9",

  primary: "#3B82F6",
  primaryLight: "#EFF6FF",
  primaryDark: "#1D4ED8",

  success: "#22C55E",
  error: "#EF4444",
  warning: "#F59E0B",

  text: "#0F172A",
  textSecondary: "#64748B",
  textDim: "#94A3B8",

  online: "#22C55E",
  offline: "#94A3B8",

  dna: DNA,
};

export default {
  light: {
    text: COLORS.text,
    background: COLORS.bg,
    tint: COLORS.primary,
    tabIconDefault: COLORS.textDim,
    tabIconSelected: COLORS.primary,
  },
};
