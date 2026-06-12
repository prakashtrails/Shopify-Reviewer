// Product Questions & Answers widget. Mount on:  #revuo-qa
import { Api, type WidgetConfig, type QA } from "./api.ts";
import { el, esc, timeAgo } from "./ui.ts";

function cfgFrom(host: HTMLElement): WidgetConfig {
  const g = window.RevuoConfig ?? {};
  return {
    apiBase: g.apiBase ?? "",
    shopToken: g.shopToken ?? "",
    accent: g.accent ?? "#111827",
    productId: host.dataset.productId,
    productTitle: host.dataset.productTitle,
  } as WidgetConfig;
}

export async function mountQA(host: HTMLElement) {
  const cfg = cfgFrom(host);
  const api = new Api(cfg);
  const root = el(`<div class="rv-root rv-qa" style="--rv-accent:${cfg.accent}"></div>`);
  host.appendChild(root);

  async function render() {
    const { items } = await api.listQA();
    root.innerHTML = `<div class="rv-qa-head">
        <h3>Questions & Answers</h3>
        <button class="rv-write-btn" data-action="ask">Ask a question</button>
      </div><div class="rv-qa-list"></div>`;
    const list = root.querySelector(".rv-qa-list")!;
    if (!items.length) {
      list.innerHTML = `<div class="rv-empty">No questions yet. Be the first to ask!</div>`;
    }
    items.forEach((q: QA) => list.appendChild(qaItem(q)));
  }

  function qaItem(q: QA): HTMLElement {
    return el(`<div class="rv-qa-item">
      <div class="rv-qa-q"><span class="rv-qa-mark">Q</span>
        <div><div class="rv-qa-text">${esc(q.question)}</div>
          <div class="rv-date">${esc(q.asker_name ?? "Customer")} · ${timeAgo(q.created_at)}</div></div></div>
      ${q.answer ? `<div class="rv-qa-a"><span class="rv-qa-mark rv-qa-mark-a">A</span>
        <div class="rv-qa-text">${esc(q.answer)}</div></div>` : ""}
    </div>`);
  }

  root.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest('[data-action="ask"]')) openAsk(api, cfg, render);
  });

  await render();
}

function openAsk(api: Api, cfg: WidgetConfig, onDone: () => void) {
  const modal = el(`<div class="rv-modal-bg"><div class="rv-modal">
    <h3>Ask a question</h3>
    <div class="rv-sub">${esc(cfg.productTitle ?? "")}</div>
    <div class="rv-field"><label>Your question</label>
      <textarea class="rv-textarea" id="rv-q"></textarea></div>
    <div class="rv-field"><label>Name</label><input class="rv-input" id="rv-qn"/></div>
    <div class="rv-field"><label>Email (optional)</label><input class="rv-input" id="rv-qe" type="email"/></div>
    <div class="rv-err" hidden></div>
    <div class="rv-actions">
      <button class="rv-cancel">Cancel</button>
      <button class="rv-submit">Submit</button>
    </div></div></div>`);
  const q = (s: string) => modal.querySelector(s) as HTMLElement;
  const err = q(".rv-err");

  q(".rv-cancel").addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
  q(".rv-submit").addEventListener("click", async () => {
    const question = (q("#rv-q") as HTMLTextAreaElement).value.trim();
    const name = (q("#rv-qn") as HTMLInputElement).value.trim();
    if (!question || !name) {
      err.textContent = "Please enter your question and name.";
      err.removeAttribute("hidden");
      return;
    }
    const res = await api.submitQuestion({
      product_id: cfg.productId,
      product_title: cfg.productTitle,
      question,
      asker_name: name,
      asker_email: (q("#rv-qe") as HTMLInputElement).value.trim(),
    });
    if (res?.error) {
      err.textContent = res.error;
      err.removeAttribute("hidden");
      return;
    }
    q(".rv-modal").innerHTML = `<div class="rv-success"><div style="font-size:36px">✅</div>
      <h3>Thanks!</h3><p class="rv-sub">Your question was submitted and will appear once answered.</p>
      <div class="rv-actions"><button class="rv-submit" id="rv-c">Done</button></div></div>`;
    q("#rv-c").addEventListener("click", () => { modal.remove(); onDone(); });
  });
  document.body.appendChild(modal);
}
