// "Write a review" modal: star picker, title/body, photo+video upload,
// custom questions, optional discount incentive, success state with code.
import { Api, type WidgetConfig } from "./api.ts";
import { el, stars, esc } from "./ui.ts";

interface FormCfg {
  questions: { id: string; question: string; type: string; options: string[] }[];
  discount: null | {
    value_type: string;
    photo_amount: number;
    video_amount: number;
    text_amount: number;
  };
}

export async function openModal(
  api: Api,
  cfg: WidgetConfig,
  requestToken: string | null,
  onDone: () => void,
) {
  const form: FormCfg = await api.form().catch(() => ({ questions: [], discount: null }));
  let rating = 0;
  const media: { type: "image" | "video"; url: string }[] = [];

  const incentive = form.discount
    ? `<div class="rv-incentive">📸 Add a photo or video and get ${
        form.discount.value_type === "percentage"
          ? `${form.discount.photo_amount}% off`
          : `${form.discount.photo_amount} off`
      } your next order!</div>`
    : "";

  const questionFields = form.questions
    .map((q) => {
      if (q.type === "choice") {
        return `<div class="rv-field" data-q="${q.id}" data-label="${esc(q.question)}">
          <label>${esc(q.question)}</label>
          <select class="rv-select rv-q" style="width:100%">
            <option value="">Select…</option>
            ${q.options.map((o) => `<option>${esc(o)}</option>`).join("")}
          </select></div>`;
      }
      return `<div class="rv-field" data-q="${q.id}" data-label="${esc(q.question)}">
        <label>${esc(q.question)}</label>
        <input class="rv-input rv-q" type="text"/></div>`;
    })
    .join("");

  const modal = el(`<div class="rv-modal-bg"><div class="rv-modal">
    <h3>Write a review</h3>
    <div class="rv-sub">${esc(cfg.productTitle ?? "Share your experience")}</div>
    ${incentive}
    <div class="rv-field"><label>Your rating</label>
      <div class="rv-rate-pick">${stars(0)}</div></div>
    <div class="rv-field"><label>Title</label>
      <input class="rv-input" id="rv-t" placeholder="Sum it up"/></div>
    <div class="rv-field"><label>Your review</label>
      <textarea class="rv-textarea" id="rv-b" placeholder="What did you like or dislike?"></textarea></div>
    ${questionFields}
    <div class="rv-field"><label>Add photos / video</label>
      <div class="rv-drop">Click to upload images or video</div>
      <input type="file" accept="image/*,video/*" multiple hidden id="rv-file"/>
      <div class="rv-thumbs"></div></div>
    <div class="rv-field"><label>Name</label>
      <input class="rv-input" id="rv-n" placeholder="Your name"/></div>
    <div class="rv-field"><label>Email</label>
      <input class="rv-input" id="rv-e" type="email" placeholder="you@email.com"/></div>
    <div class="rv-err" hidden></div>
    <div class="rv-actions">
      <button class="rv-cancel">Cancel</button>
      <button class="rv-submit">Submit review</button>
    </div>
  </div></div>`);

  const q = (s: string) => modal.querySelector(s) as HTMLElement;
  const errBox = q(".rv-err");
  const showErr = (m: string) => {
    errBox.textContent = m;
    errBox.removeAttribute("hidden");
  };

  // star picker
  const picker = q(".rv-rate-pick");
  const paint = (n: number) =>
    (picker.innerHTML = stars(n).replace('class="rv-stars"', 'class="rv-stars"'));
  picker.querySelectorAll(".rv-star").forEach((s, i) => {
    s.addEventListener("click", () => {
      rating = i + 1;
      paint(rating);
    });
  });
  // re-bind after repaint
  picker.addEventListener("click", (e) => {
    const star = (e.target as HTMLElement).closest(".rv-star");
    if (!star) return;
    const idx = [...picker.querySelectorAll(".rv-star")].indexOf(star as Element);
    if (idx >= 0) {
      rating = idx + 1;
      paint(rating);
    }
  });

  // file upload
  const fileInput = q("#rv-file") as HTMLInputElement;
  const drop = q(".rv-drop");
  const thumbs = q(".rv-thumbs");
  drop.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    for (const file of Array.from(fileInput.files ?? [])) {
      if (media.length >= 8) break;
      drop.textContent = "Uploading…";
      try {
        const m = await api.uploadMedia(file);
        media.push(m);
        const t = el(`<div class="t">${
          m.type === "video"
            ? `<video src="${m.url}" muted></video>`
            : `<img src="${m.url}"/>`
        }<button class="x">×</button></div>`);
        t.querySelector(".x")!.addEventListener("click", () => {
          const i = media.indexOf(m);
          if (i >= 0) media.splice(i, 1);
          t.remove();
        });
        thumbs.appendChild(t);
      } catch {
        showErr("Upload failed, please try again.");
      }
    }
    drop.textContent = "Click to upload images or video";
    fileInput.value = "";
  });

  q(".rv-cancel").addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });

  q(".rv-submit").addEventListener("click", async () => {
    errBox.setAttribute("hidden", "");
    const name = (q("#rv-n") as HTMLInputElement).value.trim();
    const email = (q("#rv-e") as HTMLInputElement).value.trim();
    if (!rating) return showErr("Please select a star rating.");
    if (!name) return showErr("Please enter your name.");

    const custom_answers = [...modal.querySelectorAll("[data-q]")]
      .map((d) => {
        const val = (d.querySelector(".rv-q") as HTMLInputElement)?.value?.trim();
        return val
          ? { question_id: d.getAttribute("data-q"), question: d.getAttribute("data-label"), answer: val }
          : null;
      })
      .filter(Boolean);

    const btn = q(".rv-submit") as HTMLButtonElement;
    btn.disabled = true;
    btn.textContent = "Submitting…";
    const res = await api.submit({
      type: cfg.productId ? "product" : "store",
      product_id: cfg.productId,
      product_title: cfg.productTitle,
      product_handle: cfg.productHandle,
      rating,
      title: (q("#rv-t") as HTMLInputElement).value.trim(),
      body: (q("#rv-b") as HTMLTextAreaElement).value.trim(),
      author_name: name,
      author_email: email,
      media,
      custom_answers,
      request_token: requestToken,
    });

    if (res?.error) {
      btn.disabled = false;
      btn.textContent = "Submit review";
      return showErr(res.error);
    }

    const code = res?.discount?.code;
    q(".rv-modal").innerHTML = `<div class="rv-success">
      <div style="font-size:40px">🎉</div>
      <h3>Thank you!</h3>
      <p class="rv-sub">${
        res.status === "published"
          ? "Your review is now live."
          : "Your review was submitted and will appear after moderation."
      }</p>
      ${code ? `<div>Here's your reward code:<br><span class="rv-code">${esc(code)}</span></div>` : ""}
      <div class="rv-actions"><button class="rv-submit" id="rv-close">Done</button></div>
    </div>`;
    q("#rv-close")?.addEventListener("click", () => {
      modal.remove();
      onDone();
    });
  });

  document.body.appendChild(modal);
}
