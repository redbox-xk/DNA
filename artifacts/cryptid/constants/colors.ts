const NAVY = "#050D1E";
const NAVY_CARD = "#0A1628";
const NAVY_BORDER = "#1A2A42";
const CYAN = "#00D4FF";
const CYAN_DIM = "#00A8CC";
const GREEN = "#00FF88";
const GREEN_DIM = "#00CC6A";
const TEXT_PRIMARY = "#FFFFFF";
const TEXT_SECONDARY = "#8899AA";
const TEXT_DIM = "#445566";

export const COLORS = {
  bg: NAVY,
  bgCard: NAVY_CARD,
  bgElevated: "#0E1E35",
  border: NAVY_BORDER,
  borderDim: "#0F1E30",
  cyan: CYAN,
  cyanDim: CYAN_DIM,
  green: GREEN,
  greenDim: GREEN_DIM,
  red: "#FF4466",
  orange: "#FF8C42",
  text: TEXT_PRIMARY,
  textSecondary: TEXT_SECONDARY,
  textDim: TEXT_DIM,
  accent: CYAN,
  accentAlt: GREEN,
  bubble: {
    outgoing: "#003355",
    incoming: "#0A1628",
  },
  pin: {
    dot: CYAN,
    dotEmpty: NAVY_BORDER,
    key: NAVY_CARD,
    keyText: TEXT_PRIMARY,
  },
};

export default {
  light: {
    text: TEXT_PRIMARY,
    background: NAVY,
    tint: CYAN,
    tabIconDefault: TEXT_SECONDARY,
    tabIconSelected: CYAN,
  },
};
