export const css = `
.rv-root{--rv-accent:#111827;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2937;max-width:1100px;margin:0 auto}
.rv-stars{display:inline-flex;gap:2px;line-height:1}
.rv-star{width:18px;height:18px;display:inline-block}
.rv-star svg{width:100%;height:100%}
.rv-badge{display:inline-flex;align-items:center;gap:8px;cursor:pointer}
.rv-badge .rv-count{font-size:14px;color:#6b7280;text-decoration:underline}
.rv-summary{display:flex;flex-wrap:wrap;gap:32px;align-items:center;padding:24px 0;border-bottom:1px solid #eef0f3;margin-bottom:20px}
.rv-avg{font-size:44px;font-weight:700;line-height:1}
.rv-avg-wrap{text-align:center}
.rv-avg-sub{font-size:13px;color:#6b7280;margin-top:4px}
.rv-bars{flex:1;min-width:220px;max-width:320px}
.rv-bar-row{display:flex;align-items:center;gap:8px;font-size:12px;color:#6b7280;margin:3px 0;cursor:pointer}
.rv-bar{flex:1;height:7px;background:#eef0f3;border-radius:6px;overflow:hidden}
.rv-bar-fill{height:100%;background:var(--rv-accent)}
.rv-write-btn{background:var(--rv-accent);color:#fff;border:none;padding:12px 22px;border-radius:8px;font-weight:600;cursor:pointer;font-size:14px}
.rv-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.rv-select{padding:8px 10px;border:1px solid #e5e7eb;border-radius:8px;font-size:13px;background:#fff}
.rv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.rv-card{border:1px solid #eef0f3;border-radius:12px;padding:16px;background:#fff}
.rv-card-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.rv-author{font-weight:600;font-size:14px;display:flex;align-items:center;gap:6px}
.rv-verified{font-size:11px;color:#16a34a;display:inline-flex;align-items:center;gap:3px}
.rv-date{font-size:12px;color:#9ca3af}
.rv-title{font-weight:600;margin:6px 0 4px;font-size:14px}
.rv-body{font-size:14px;line-height:1.5;color:#374151}
.rv-media{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
.rv-media img,.rv-media video{width:64px;height:64px;object-fit:cover;border-radius:8px;cursor:pointer}
.rv-answers{margin-top:8px;font-size:13px;color:#4b5563}
.rv-answers b{color:#111827}
.rv-reply{margin-top:10px;padding:10px 12px;background:#f9fafb;border-radius:8px;font-size:13px}
.rv-reply b{display:block;margin-bottom:2px}
.rv-helpful{margin-top:10px;font-size:12px;color:#6b7280;background:none;border:1px solid #e5e7eb;border-radius:20px;padding:4px 12px;cursor:pointer}
.rv-pin{font-size:11px;color:#fff;background:var(--rv-accent);border-radius:5px;padding:1px 6px}
.rv-more{display:block;margin:24px auto 0;background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:10px 24px;cursor:pointer;font-weight:600}
.rv-empty{text-align:center;color:#9ca3af;padding:40px 0}
/* modal */
.rv-modal-bg{position:fixed;inset:0;background:rgba(17,24,39,.55);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px}
.rv-modal{background:#fff;border-radius:16px;max-width:480px;width:100%;max-height:92vh;overflow:auto;padding:24px}
.rv-modal h3{margin:0 0 4px;font-size:20px}
.rv-modal .rv-sub{color:#6b7280;font-size:13px;margin-bottom:16px}
.rv-field{margin-bottom:14px}
.rv-field label{display:block;font-size:13px;font-weight:600;margin-bottom:6px}
.rv-input,.rv-textarea{width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:10px;font-size:14px;box-sizing:border-box;font-family:inherit}
.rv-textarea{min-height:90px;resize:vertical}
.rv-rate-pick .rv-star{width:30px;height:30px;cursor:pointer}
.rv-drop{border:2px dashed #d1d5db;border-radius:10px;padding:18px;text-align:center;color:#6b7280;font-size:13px;cursor:pointer}
.rv-thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.rv-thumbs .t{position:relative}
.rv-thumbs img,.rv-thumbs video{width:56px;height:56px;object-fit:cover;border-radius:8px}
.rv-thumbs .x{position:absolute;top:-6px;right:-6px;background:#111827;color:#fff;border:none;border-radius:50%;width:18px;height:18px;cursor:pointer;font-size:11px;line-height:1}
.rv-actions{display:flex;gap:10px;margin-top:8px}
.rv-actions button{flex:1;padding:12px;border-radius:8px;font-weight:600;cursor:pointer;font-size:14px}
.rv-submit{background:var(--rv-accent);color:#fff;border:none}
.rv-cancel{background:#fff;border:1px solid #e5e7eb}
.rv-success{text-align:center;padding:20px 0}
.rv-success .rv-code{display:inline-block;margin-top:10px;font-weight:700;font-size:18px;border:2px dashed var(--rv-accent);border-radius:8px;padding:8px 16px}
.rv-incentive{background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-size:13px;border-radius:8px;padding:10px 12px;margin-bottom:14px}
.rv-lightbox{position:fixed;inset:0;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;z-index:100000}
.rv-lightbox img,.rv-lightbox video{max-width:90vw;max-height:90vh;border-radius:8px}
.rv-err{color:#dc2626;font-size:13px;margin-top:6px}
/* carousel */
.rv-carousel{display:flex;gap:14px;overflow-x:auto;padding:8px 2px 16px;scroll-snap-type:x mandatory}
.rv-carousel::-webkit-scrollbar{height:6px}
.rv-carousel::-webkit-scrollbar-thumb{background:#d1d5db;border-radius:6px}
.rv-carousel-card{flex:0 0 260px;scroll-snap-align:start;border:1px solid #eef0f3;border-radius:12px;overflow:hidden;background:#fff}
.rv-carousel-media{width:100%;height:160px;object-fit:cover;cursor:pointer;display:block}
.rv-carousel-body{padding:12px}
/* photo wall */
.rv-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.rv-wall-cell{position:relative;aspect-ratio:1;cursor:pointer;border-radius:10px;overflow:hidden}
.rv-wall-cell img,.rv-wall-cell video{width:100%;height:100%;object-fit:cover}
.rv-wall-overlay{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.5);border-radius:6px;padding:2px 4px}
/* happy pop-in */
.rv-happy{position:fixed;left:18px;bottom:18px;z-index:99998;background:#fff;border:1px solid #e5e7eb;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.15);padding:14px 16px;max-width:280px;opacity:0;transform:translateY(12px);pointer-events:none;transition:.35s}
.rv-happy.rv-happy-in{opacity:1;transform:translateY(0);pointer-events:auto}
.rv-happy-x{position:absolute;top:6px;right:8px;border:none;background:none;font-size:16px;color:#9ca3af;cursor:pointer}
.rv-happy-body{font-size:13px;color:#374151;margin:4px 0}
.rv-happy-author{font-size:11px;color:#9ca3af}
/* Q&A */
.rv-qa-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
.rv-qa-head h3{margin:0;font-size:18px}
.rv-qa-item{border-bottom:1px solid #eef0f3;padding:14px 0}
.rv-qa-q,.rv-qa-a{display:flex;gap:10px;align-items:flex-start}
.rv-qa-a{margin-top:8px}
.rv-qa-mark{flex:0 0 24px;height:24px;border-radius:6px;background:#eef0f3;color:#374151;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}
.rv-qa-mark-a{background:var(--rv-accent);color:#fff}
.rv-qa-text{font-size:14px;color:#1f2937;line-height:1.5}
`;
