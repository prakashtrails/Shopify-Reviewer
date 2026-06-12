// Additional storefront widget formats, all reusing api.ts + ui.ts:
//   .revuo-carousel      horizontal scroll of recent/featured reviews
//   .revuo-photo-wall    grid of review media -> lightbox
//   .revuo-happy         floating "recent happy customer" pop-in (5★)
//   .revuo-store-badge   store-wide aggregate stars
import { Api, type WidgetConfig, type Review } from "./api.ts";
import { el, stars, esc, timeAgo, lightbox } from "./ui.ts";

function cfgFrom(host: HTMLElement, extra: Partial<WidgetConfig> = {}): WidgetConfig {
  const g = window.RevuoConfig ?? {};
  return {
    apiBase: g.apiBase ?? "",
    shopToken: g.shopToken ?? "",
    accent: g.accent ?? "#111827",
    productId: host.dataset.productId,
    productTitle: host.dataset.productTitle,
    ...extra,
  } as WidgetConfig;
}

// --- Carousel ---------------------------------------------------------------
export async function mountCarousel(host: HTMLElement) {
  const cfg = cfgFrom(host);
  const api = new Api(cfg);
  const data = await api.list({ sort: "helpful" });
  if (!data.reviews?.length) return;
  const root = el(`<div class="rv-root" style="--rv-accent:${cfg.accent}"><div class="rv-carousel"></div></div>`);
  const track = root.querySelector(".rv-carousel")!;
  data.reviews.forEach((r) => track.appendChild(carouselCard(r)));
  host.appendChild(root);
}

function carouselCard(r: Review): HTMLElement {
  const media = r.media?.[0];
  const card = el(`<div class="rv-carousel-card">
    ${media ? (media.type === "video"
      ? `<video src="${media.url}" muted class="rv-carousel-media"></video>`
      : `<img src="${media.url}" class="rv-carousel-media"/>`) : ""}
    <div class="rv-carousel-body">
      ${stars(r.rating)}
      ${r.title ? `<div class="rv-title">${esc(r.title)}</div>` : ""}
      <div class="rv-body">${esc((r.body ?? "").slice(0, 160))}</div>
      <div class="rv-author">${esc(r.author_name)}${r.is_verified ? ' <span class="rv-verified">✓</span>' : ""}</div>
    </div></div>`);
  if (media) card.querySelector(".rv-carousel-media")!.addEventListener("click", () => lightbox(media));
  return card;
}

// --- Photo wall -------------------------------------------------------------
export async function mountPhotoWall(host: HTMLElement) {
  const cfg = cfgFrom(host);
  const api = new Api(cfg);
  const data = await api.list({ sort: "photos" });
  const withMedia = (data.reviews ?? []).filter((r) => r.media?.length);
  if (!withMedia.length) return;
  const root = el(`<div class="rv-root" style="--rv-accent:${cfg.accent}"><div class="rv-wall"></div></div>`);
  const wall = root.querySelector(".rv-wall")!;
  withMedia.forEach((r) => {
    r.media.forEach((m) => {
      const cell = el(`<div class="rv-wall-cell">${
        m.type === "video" ? `<video src="${m.url}" muted></video>` : `<img src="${m.url}" loading="lazy"/>`
      }<div class="rv-wall-overlay">${stars(r.rating, 12)}</div></div>`);
      cell.addEventListener("click", () => lightbox(m));
      wall.appendChild(cell);
    });
  });
  host.appendChild(root);
}

// --- Floating happy-customer pop-in -----------------------------------------
export async function mountHappy(host: HTMLElement) {
  const cfg = cfgFrom(host);
  const api = new Api(cfg);
  const data = await api.list({ sort: "recent", rating: 5 });
  const items = (data.reviews ?? []).filter((r) => r.rating === 5);
  if (!items.length) return;

  let idx = 0;
  const pop = el(`<div class="rv-happy" style="--rv-accent:${cfg.accent}"></div>`);
  document.body.appendChild(pop);

  const show = () => {
    const r = items[idx % items.length];
    idx++;
    pop.innerHTML = `<button class="rv-happy-x">×</button>
      <div class="rv-happy-stars">${stars(r.rating, 13)}</div>
      <div class="rv-happy-body">${esc((r.body || r.title || "Loved it!").slice(0, 90))}</div>
      <div class="rv-happy-author">${esc(r.author_name)} · ${esc(r.product_title ?? "")} · ${timeAgo(r.created_at)}</div>`;
    pop.classList.add("rv-happy-in");
    pop.querySelector(".rv-happy-x")!.addEventListener("click", () => {
      pop.classList.remove("rv-happy-in");
      clearInterval(timer);
    });
    setTimeout(() => pop.classList.remove("rv-happy-in"), 6000);
  };
  setTimeout(show, 2500);
  const timer = setInterval(show, 12000);
}

// --- Store-wide badge -------------------------------------------------------
export async function mountStoreBadge(host: HTMLElement) {
  const cfg = cfgFrom(host, { productId: undefined });
  const api = new Api({ ...cfg, productId: undefined });
  const s = await api.summary().catch(() => null);
  if (!s || !s.total) return;
  host.appendChild(
    el(`<span class="rv-badge" style="--rv-accent:${cfg.accent}">${stars(s.average)}
      <span class="rv-count">${s.average.toFixed(1)} · ${s.total} reviews</span></span>`),
  );
}
