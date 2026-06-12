// Revuo storefront widget entry point.
//
// Usage in a Shopify theme (Liquid):
//   <div id="revuo-reviews"
//        data-product-id="{{ product.id }}"
//        data-product-title="{{ product.title | escape }}"
//        data-product-handle="{{ product.handle }}"></div>
//   <script>window.RevuoConfig={
//        apiBase:"https://<ref>.supabase.co/functions/v1/public-api",
//        shopToken:"<public_token>", accent:"#111827"};</script>
//   <script src="https://<cdn>/revuo-widget.js" defer></script>
//
// Also auto-renders a compact star badge anywhere you place:
//   <span class="revuo-badge" data-product-id="{{ product.id }}"></span>

import { Api, type WidgetConfig } from "./api.ts";
import { css } from "./styles.ts";
import { el, summaryHtml, reviewCard, stars, lightbox } from "./ui.ts";
import { openModal } from "./modal.ts";
import { injectProductSchema } from "./seo.ts";
import { mountCarousel, mountPhotoWall, mountHappy, mountStoreBadge } from "./extra.ts";
import { mountQA } from "./qa.ts";

declare global {
  interface Window {
    RevuoConfig?: Partial<WidgetConfig>;
    Revuo?: { mount: (sel: string, cfg?: Partial<WidgetConfig>) => void };
  }
}

function injectCss() {
  if (document.getElementById("rv-css")) return;
  const style = document.createElement("style");
  style.id = "rv-css";
  style.textContent = css;
  document.head.appendChild(style);
}

function baseConfig(extra: Partial<WidgetConfig>): WidgetConfig {
  const g = window.RevuoConfig ?? {};
  return {
    apiBase: g.apiBase ?? "",
    shopToken: g.shopToken ?? "",
    accent: g.accent ?? "#111827",
    ...extra,
  } as WidgetConfig;
}

// Full reviews block ---------------------------------------------------------
async function mountFull(host: HTMLElement) {
  const cfg = baseConfig({
    productId: host.dataset.productId,
    productTitle: host.dataset.productTitle,
    productHandle: host.dataset.productHandle,
  });
  const api = new Api(cfg);
  const root = el(`<div class="rv-root" style="--rv-accent:${cfg.accent}"></div>`);
  host.appendChild(root);

  let page = 1;
  let sort = "recent";
  let ratingFilter = 0;

  const requestToken = new URLSearchParams(location.search).get("token");

  async function render(reset = true) {
    const data = await api.list({ page, sort, rating: ratingFilter || undefined });
    if (reset && cfg.productId) injectProductSchema(cfg.productTitle ?? "", data.summary, data.reviews);
    if (reset) {
      root.innerHTML =
        summaryHtml(data.summary) +
        `<div class="rv-toolbar">
          <div>${data.total} review${data.total === 1 ? "" : "s"}</div>
          <select class="rv-select" data-role="sort">
            <option value="recent">Most recent</option>
            <option value="helpful">Most helpful</option>
            <option value="highest">Highest rating</option>
            <option value="lowest">Lowest rating</option>
            <option value="photos">With photos</option>
          </select>
        </div><div class="rv-grid"></div>`;
    }
    const grid = root.querySelector(".rv-grid")!;
    if (reset) grid.innerHTML = "";
    if (!data.reviews.length && reset) {
      grid.innerHTML = `<div class="rv-empty">No reviews yet. Be the first!</div>`;
    }
    data.reviews.forEach((r) => grid.appendChild(el(reviewCard(r))));

    if (data.page * data.per_page < data.total) {
      const more = el(`<button class="rv-more">Load more reviews</button>`);
      more.addEventListener("click", async () => {
        page++;
        more.remove();
        await render(false);
      });
      root.appendChild(more);
    }
  }

  // Event delegation
  root.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-action="write"]')) {
      openModal(api, cfg, requestToken, () => {
        page = 1;
        render();
      });
    }
    const bar = t.closest(".rv-bar-row") as HTMLElement;
    if (bar) {
      const n = Number(bar.dataset.rating);
      ratingFilter = ratingFilter === n ? 0 : n;
      page = 1;
      render();
    }
    const help = t.closest('[data-action="helpful"]');
    if (help) {
      const id = (t.closest(".rv-card") as HTMLElement).dataset.id!;
      await api.helpful(id);
      help.textContent = "👍 Thanks!";
    }
    const media = t.closest(".rv-media img, .rv-media video") as HTMLMediaElement;
    if (media) {
      lightbox({
        type: media.tagName === "VIDEO" ? "video" : "image",
        url: (media as any).src,
      });
    }
  });
  root.addEventListener("change", (e) => {
    const sel = (e.target as HTMLElement).closest('[data-role="sort"]') as HTMLSelectElement;
    if (sel) {
      sort = sel.value;
      page = 1;
      render();
    }
  });

  await render();

  // If arriving from a review-request link/QR, open the form automatically.
  if (requestToken) {
    setTimeout(() => openModal(api, cfg, requestToken, () => render()), 400);
  }
}

// Compact star badge ---------------------------------------------------------
async function mountBadge(host: HTMLElement) {
  const cfg = baseConfig({ productId: host.dataset.productId });
  const api = new Api(cfg);
  const s = await api.summary().catch(() => null);
  if (!s) return;
  const badge = el(
    `<span class="rv-badge" style="--rv-accent:${cfg.accent}">${stars(s.average)}
       <span class="rv-count">${s.total} review${s.total === 1 ? "" : "s"}</span></span>`,
  );
  badge.addEventListener("click", () => {
    document.getElementById("revuo-reviews")?.scrollIntoView({ behavior: "smooth" });
  });
  host.appendChild(badge);
}

function boot() {
  injectCss();
  document.querySelectorAll<HTMLElement>("#revuo-reviews, [data-revuo-reviews]").forEach(mountFull);
  document.querySelectorAll<HTMLElement>(".revuo-badge").forEach(mountBadge);
  document.querySelectorAll<HTMLElement>(".revuo-store-badge").forEach(mountStoreBadge);
  document.querySelectorAll<HTMLElement>(".revuo-carousel").forEach(mountCarousel);
  document.querySelectorAll<HTMLElement>(".revuo-photo-wall").forEach(mountPhotoWall);
  document.querySelectorAll<HTMLElement>(".revuo-happy").forEach(mountHappy);
  document.querySelectorAll<HTMLElement>("#revuo-qa, [data-revuo-qa]").forEach(mountQA);
}

window.Revuo = {
  mount(sel, cfg) {
    if (cfg) window.RevuoConfig = { ...window.RevuoConfig, ...cfg };
    injectCss();
    document.querySelectorAll<HTMLElement>(sel).forEach(mountFull);
  },
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
