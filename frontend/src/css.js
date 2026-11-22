// Tiny CSS-in-JS engine: style objects in, generated class names out. No .css files anywhere.
//
// Object keys:
//   camelCase property        -> a declaration            { fontSize: "1rem" }
//   "&:hover" / "&:disabled"  -> nested selector (& = this element); "&:hover" only applies on hover-capable devices
//   ".dark &"                 -> dark mode (the app puts class "dark" on <html>)
//   "@media (...)"            -> media query
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Deep-merge style objects; later ones win. Falsy entries are skipped. */
export function merge(...objs) {
  const out = {};
  for (const o of objs) {
    if (!isObj(o)) continue;
    for (const [k, v] of Object.entries(o)) out[k] = isObj(v) ? merge(isObj(out[k]) ? out[k] : {}, v) : v;
  }
  return out;
}

const kebab = (p) => (p.startsWith("--") ? p : p.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()));
const decls = (o) => Object.entries(o).filter(([, v]) => !isObj(v)).map(([k, v]) => `${kebab(k)}:${v}`).join(";");

function rules(sel, obj) {
  let out = [];
  const own = decls(obj);
  if (own) out.push(`${sel}{${own}}`);
  for (const [k, v] of Object.entries(obj)) {
    if (!isObj(v)) continue;
    if (k.startsWith("@")) out.push(`${k}{${rules(sel, v).join("")}}`);
    else if (k === "&:hover") out.push(`@media (hover:hover){${rules(sel + ":hover", v).join("")}}`);
    else out.push(...rules(k.replace(/&/g, sel), v));
  }
  return out;
}

let styleEl;
function mount(cssText) {
  if (typeof document === "undefined") return;
  if (!styleEl) { styleEl = document.createElement("style"); styleEl.setAttribute("data-app-styles", ""); document.head.appendChild(styleEl); }
  styleEl.appendChild(document.createTextNode(cssText + "\n"));
}

const cache = new Map();
let counter = 0;

/** css({...}, cond && {...}) -> "c12". Pass several objects to merge them (later wins). */
export function css(...objs) {
  const obj = merge(...objs);
  const key = JSON.stringify(obj);
  let cls = cache.get(key);
  if (!cls) {
    cls = "c" + (counter++).toString(36);
    cache.set(key, cls);
    mount(rules("." + cls, obj).join("\n"));
  }
  return cls;
}

/** Global rules: { "body": {...}, "@keyframes spin": { from: {...}, to: {...} } } */
export function injectGlobal(sheet) {
  const out = [];
  for (const [sel, obj] of Object.entries(sheet)) {
    if (sel.startsWith("@keyframes")) out.push(`${sel}{${Object.entries(obj).map(([k, v]) => `${k}{${decls(v)}}`).join("")}}`);
    else out.push(...rules(sel, obj));
  }
  mount(out.join("\n"));
}
