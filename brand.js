// Official ξmarni brand mark (Raflido Studios).
// Renders the exact official white Greek lowercase Xi (ξ) symbol extracted from the supplied brand artwork
// over the authoritative coral-orange-to-magenta gradient (#F86C4B → #F23963 → #EA0878).

export const BRAND_NAME = "ξmarni";
export const BRAND_STUDIO = "Raflido Studios";
export const BRAND_COLORS = Object.freeze({
  coral: "#F86C4B",
  coralMid: "#F44F56",
  pink: "#F23963",
  hotPink: "#EF226D",
  magenta: "#EA0878",
  white: "#FFFFFF",
  black: "#0A0A0A",
  surface: "#1C1C1E"
});

// Returns the official ξmarni square icon mark using the exact extracted white ξ image.
// Preserves original proportions and never distorts the symbol.
export function brandSVG(cls = "") {
  return `<span class="brand-svg xm-logo-mark${cls ? " " + cls : ""}" aria-hidden="true">
    <img src="assets/xmarni-xi-white.png" alt="" draggable="false" decoding="async">
  </span>`;
}

// Inline wordmark helper: official ξ glyph + styled "marni" text.
export function brandWordmarkHTML(extra = "") {
  return `<span class="xm-wordmark${extra ? " " + extra : ""}" aria-label="ξmarni">
    <span class="xm-wm-xi">ξ</span><span class="xm-wm-rest">marni</span>
  </span>`;
}

// Fills every [data-brand] element with the official ξmarni mark.
export function mountBrands(root = document) {
  root.querySelectorAll("[data-brand]").forEach(el => {
    if (el.dataset.brandDone) return;
    el.innerHTML = brandSVG();
    el.dataset.brandDone = "1";
  });
}
