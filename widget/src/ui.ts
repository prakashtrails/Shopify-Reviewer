// DOM rendering helpers — small, dependency-free.
import type { Review, ReviewSummary } from "./api.ts";

export function el(html: string): HTMLElement {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstChild as HTMLElement;
}

const STAR_FULL =
  '<svg viewBox="0 0 20 20" fill="#f5b50a"><path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 15l-5.2 2.6 1-5.8L1.5 7.7l5.9-.9z"/></svg>';
const STAR_EMPTY =
  '<svg viewBox="0 0 20 20" fill="#d7dbe0"><path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 15l-5.2 2.6 1-5.8L1.5 7.7l5.9-.9z"/></svg>';

export function stars(rating: number, size?: number): string {
  const s = size ? ` style="width:${size}px;height:${size}px"` : "";
  let out = '<span class="rv-stars">';
  for (let i = 1; i <= 5; i++) {
    out += `<span class="rv-star"${s}>${i <= Math.round(rating) ? STAR_FULL : STAR_EMPTY}</span>`;
  }
  return out + "</span>";
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400_000);
  if (d > 30) return new Date(iso).toLocaleDateString();
  if (d >= 1) return `${d} day${d > 1 ? "s" : ""} ago`;
  const h = Math.floor(diff / 3600_000);
  if (h >= 1) return `${h} hour${h > 1 ? "s" : ""} ago`;
  return "just now";
}

export function summaryHtml(s: ReviewSummary): string {
  const bars = [5, 4, 3, 2, 1]
    .map((n) => {
      const c = s.distribution?.[n] ?? 0;
      const pct = s.total ? (c / s.total) * 100 : 0;
      return `<div class="rv-bar-row" data-rating="${n}">
        ${n} ★<div class="rv-bar"><div class="rv-bar-fill" style="width:${pct}%"></div></div>
        <span>${c}</span></div>`;
    })
    .join("");
  return `<div class="rv-summary">
    <div class="rv-avg-wrap">
      <div class="rv-avg">${s.average ? s.average.toFixed(1) : "0.0"}</div>
      ${stars(s.average)}
      <div class="rv-avg-sub">${s.total} review${s.total === 1 ? "" : "s"}</div>
    </div>
    <div class="rv-bars">${bars}</div>
    <button class="rv-write-btn" data-action="write">Write a review</button>
  </div>`;
}

export function reviewCard(r: Review): string {
  const media = r.media?.length
    ? `<div class="rv-media">${r.media
        .map((m, i) =>
          m.type === "video"
            ? `<video src="${m.url}" data-i="${i}" muted></video>`
            : `<img src="${m.url}" data-i="${i}" loading="lazy"/>`,
        )
        .join("")}</div>`
    : "";
  const answers = r.custom_answers?.length
    ? `<div class="rv-answers">${r.custom_answers
        .map((a) => `<div><b>${esc(a.question)}:</b> ${esc(a.answer)}</div>`)
        .join("")}</div>`
    : "";
  const reply = r.reply?.body
    ? `<div class="rv-reply"><b>Store response</b>${esc(r.reply.body)}</div>`
    : "";
  return `<div class="rv-card" data-id="${r.id}">
    <div class="rv-card-head">
      <div class="rv-author">${esc(r.author_name)}
        ${r.is_verified ? '<span class="rv-verified">✓ Verified</span>' : ""}
        ${r.featured ? '<span class="rv-pin">Pinned</span>' : ""}
      </div>
      <span class="rv-date">${timeAgo(r.created_at)}</span>
    </div>
    ${stars(r.rating)}
    ${r.title ? `<div class="rv-title">${esc(r.title)}</div>` : ""}
    ${r.body ? `<div class="rv-body">${esc(r.body)}</div>` : ""}
    ${media}${answers}${reply}
    <button class="rv-helpful" data-action="helpful">👍 Helpful (${r.helpful_count})</button>
  </div>`;
}

export function esc(s = ""): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!),
  );
}

export function lightbox(m: { type: string; url: string }) {
  const box = el(
    `<div class="rv-lightbox">${
      m.type === "video"
        ? `<video src="${m.url}" controls autoplay></video>`
        : `<img src="${m.url}"/>`
    }</div>`,
  );
  box.addEventListener("click", () => box.remove());
  document.body.appendChild(box);
}
