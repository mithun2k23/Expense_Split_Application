// Design tokens shared by the style objects.
export const BRAND = "#4f46e5";
export const GRADIENT = "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)";
export const GRADIENT_SOFT = "linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)";
export const SHADOW_CARD = "0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 20px rgba(15, 23, 42, 0.06)";
export const SHADOW_CARD_HOVER = "0 2px 4px rgba(79, 70, 229, 0.08), 0 12px 28px rgba(79, 70, 229, 0.16)";
export const SHADOW_BRAND = "0 6px 16px rgba(79, 70, 229, 0.35)";
export const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
export const TRANSITION = { transitionProperty: "color,background-color,border-color,box-shadow,transform,opacity", transitionTimingFunction: EASE, transitionDuration: "0.18s" };
// Responsive breakpoints used by the layout.
export const BP = { sm: "@media (min-width: 40rem)", lg: "@media (min-width: 64rem)", xl: "@media (min-width: 80rem)" };
