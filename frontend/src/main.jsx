import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { injectGlobalStyles } from "./globalStyles";

const BASE = import.meta.env.BASE_URL;

// Page chrome that used to live in index.html is created from JavaScript.
function setupDocument() {
  document.title = "TripSplit";
  const add = (tag, attrs) => { const el = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); document.head.appendChild(el); };
  add("meta", { name: "theme-color", content: "#4f46e5" });
  add("meta", { name: "description", content: "Split trip expenses with friends. Open trip, add expense, done." });
  add("link", { rel: "manifest", href: BASE + "manifest.webmanifest" });
  add("link", { rel: "icon", type: "image/svg+xml", href: BASE + "icon.svg" });
  add("link", { rel: "apple-touch-icon", href: BASE + "icon-192.png" });
  try {
    const t = localStorage.getItem("tripsplit.theme");
    const dark = t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
  } catch (e) {}
}

setupDocument();
injectGlobalStyles();

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register(BASE + "sw.js").catch(() => {}));
}
