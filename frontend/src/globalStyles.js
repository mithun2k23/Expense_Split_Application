import { injectGlobal } from "./css";

// Page-wide rules (reset + body theme + animations), written as JS objects.
const RESET_BORDERS = { boxSizing: "border-box", border: "0 solid", margin: "0", padding: "0" };
const FONT_INHERIT = { font: "inherit", letterSpacing: "inherit", color: "inherit", opacity: "1", backgroundColor: "transparent", borderRadius: "0" };

export function injectGlobalStyles() {
  injectGlobal({
    "*, *::before, *::after": RESET_BORDERS,
    "html": {
      WebkitTextSizeAdjust: "100%",
      tabSize: "4",
      lineHeight: "1.5",
      fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
      WebkitTapHighlightColor: "transparent",
    },
    "body": {
      backgroundColor: "#f8fafc",
      backgroundImage: "radial-gradient(900px 420px at 15% -10%, rgba(99, 102, 241, 0.14), transparent 70%), radial-gradient(700px 380px at 95% 0%, rgba(168, 85, 247, 0.10), transparent 70%)",
      backgroundRepeat: "no-repeat",
      color: "#0f172b",
      WebkitFontSmoothing: "antialiased",
      MozOsxFontSmoothing: "grayscale",
      overflowX: "hidden",
      overflowWrap: "break-word",
      ".dark &": {
        backgroundColor: "#020618",
        backgroundImage: "radial-gradient(900px 420px at 15% -10%, rgba(99, 102, 241, 0.22), transparent 70%), radial-gradient(700px 380px at 95% 0%, rgba(168, 85, 247, 0.14), transparent 70%)",
        color: "#f1f5f9",
      },
    },
    "button, a, select, summary, [role=tab]": { cursor: "pointer" },
    "button:disabled": { cursor: "not-allowed" },
    "::selection": { backgroundColor: "rgba(99, 102, 241, 0.25)" },
    "h1, h2, h3, h4, h5, h6": { fontSize: "inherit", fontWeight: "inherit" },
    "a": { color: "inherit", textDecoration: "inherit" },
    "b, strong": { fontWeight: "bolder" },
    "table": { textIndent: "0", borderColor: "inherit", borderCollapse: "collapse" },
    "ol, ul, menu": { listStyle: "none" },
    "img, svg, video, canvas, audio, iframe, embed, object": { verticalAlign: "middle", display: "block" },
    "img, video": { maxWidth: "100%", height: "auto" },
    "button, input, select, optgroup, textarea": FONT_INHERIT,
    "textarea": { resize: "vertical" },
    "::placeholder": { opacity: "1", color: "currentColor" },
    "button, input[type=button], input[type=reset], input[type=submit]": { appearance: "button" },
    "[hidden]:not([hidden=until-found])": { display: "none" },
    ":focus-visible": { outline: "3px solid #6366f1", outlineOffset: "2px", borderRadius: "8px" },
    "@keyframes spin": { to: { transform: "rotate(360deg)" } },
    "@keyframes fadeUp": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
    "@keyframes pop": { from: { opacity: "0", transform: "scale(0.96)" }, to: { opacity: "1", transform: "none" } },
    "@keyframes pulse": { "50%": { opacity: "0.5" } },
  });
}
