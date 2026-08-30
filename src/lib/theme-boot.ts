/** localStorage key for appearance preference. */
export const APPEARANCE_KEY = "aether-appearance";

export type Appearance = "light" | "dark" | "system";

/** Inline boot script — runs before paint to avoid a light flash on dark. */
export const THEME_BOOTSTRAP = `(function(){try{var k=${JSON.stringify(
  APPEARANCE_KEY
)};var s=localStorage.getItem(k);var m=s==="light"||s==="dark"||s==="system"?s:"system";var dark=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var t=dark?"dark":"light";document.documentElement.setAttribute("data-theme",t);document.documentElement.style.colorScheme=t;}catch(e){}})();`;

export function resolveTheme(
  appearance: Appearance,
  prefersDark: boolean
): "light" | "dark" {
  if (appearance === "dark") return "dark";
  if (appearance === "light") return "light";
  return prefersDark ? "dark" : "light";
}
