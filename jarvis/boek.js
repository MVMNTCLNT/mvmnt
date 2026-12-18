/* Klantenpagina: eigen sessies bekijken en verplaatsen via de persoonlijke link */
const CFG = window.MVMNT_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: false } });
const TZ = "Europe/Brussels";
const token = new URLSearchParams(location.search).get("t") || "";
const PREVIEW = token === "voorbeeld";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (d, o) => new Intl.DateTimeFormat("nl-BE", Object.assign({ timeZone: TZ }, o)).format(new Date(d));
const hm = d => fmt(d, { hour: "2-digit", minute: "2-digit" });
const LOC = { home: "bij jou thuis", zweetclub: "in Zweetclub", venice: "in Venice Beach" };
let P = null, moving = null, pick = null;

function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); }
function sample() {
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); x.setHours(10, 30, 0, 0); return x.toISOString(); };
  return { name: "Mieke", location: "home", min_notice_hours: 24, credits_left: 4, late_message: "Minder dan 24 uur op voorhand? Stuur Thomas een bericht. Een nieuw moment kan hij niet garanderen.",
    bookings: [{ id: "b1", starts_at: d(3), ends_at: d(3), can_move: true }, { id: "b2", starts_at: d(10), ends_at: d(10), can_move: true }],
    free: [4, 5, 6, 11, 12].flatMap(n => [d(n), new Date(new Date(d(n)).getTime() + 36e5).toISOString()]).map(s => ({ starts_at: s, ends_at: s })) };
}
async function load() {
  if (PREVIEW) { P = sample(); return; }
  const { data, error } = await sb.rpc("j_portal", { token });
  P = error ? null : data;
}
function render() {
  const app = $("#app");
  if (!P) { app.innerHTML = '<div class="login glass"><img src="icon.svg" alt=""><h1>Link niet geldig</h1><p>Deze link werkt niet (meer). Vraag Thomas om een nieuwe.</p></div>'; return; }
  const list = P.bookings.length ? P.bookings.map(b => `<div class="item"><span class="what"><b class="cap">${esc(fmt(b.starts_at, { weekday: "long", day: "numeric", month: "long" }))}</b><span>${hm(b.starts_at)} · ${LOC[P.location]}</span></span>
      ${b.can_move ? `<button class="btn small" data-move="${b.id}">Verplaatsen</button>` : '<span class="tag">vast</span>'}</div>`).join("")
    : '<p class="empty">Je hebt momenteel geen geplande sessies.</p>';
  const late = P.bookings.some(b => !b.can_move) ? `<p class="note" style="margin-top:10px">${esc(P.late_message)}</p>` : "";
  let picker = "";
  if (moving) {
    const by = {};
    for (const f of P.free) (by[fmt(f.starts_at, { weekday: "long", day: "numeric", month: "long" })] ||= []).push(f);
    picker = `<section class="card glass" style="margin-top:14px"><h2>Kies een nieuw moment</h2>${Object.keys(by).length ? Object.entries(by).map(([d, fs]) => `<div class="day-h">${esc(d)}</div><div class="slots">${fs.map(f => `<button class="slot ${pick === f.starts_at ? "sel" : ""}" data-pick="${f.starts_at}">${hm(f.starts_at)}</button>`).join("")}</div>`).join("") : '<p class="empty">Er zijn op dit moment geen vrije momenten. Stuur Thomas een bericht.</p>'}
      <div class="actions" style="margin-top:16px"><button class="btn primary" data-confirm ${pick ? "" : "disabled"}>Bevestigen</button><button class="btn" data-close>Annuleren</button></div></section>`;
  }
  app.innerHTML = `<header class="top"><h1 style="display:flex;align-items:center;gap:12px"><img src="icon.svg" width="40" height="40" alt="" style="border-radius:12px">Hoi ${esc(P.name)}</h1></header>
    ${PREVIEW ? '<div class="banner" style="margin-bottom:14px">Voorbeeld van wat een klant ziet.</div>' : ""}
    <section class="card glass"><h2>Je sessies</h2><div class="list">${list}</div>${late}
      <p class="note" style="margin-top:12px">Verplaatsen kan zelf tot ${P.min_notice_hours} uur op voorhand. Thomas krijgt automatisch een melding.</p></section>
    ${P.credits_left != null ? `<section class="card glass" style="margin-top:14px"><h2>Je beurtenkaart</h2><div class="big">${P.credits_left}<small>beurten over</small></div></section>` : ""}
    ${picker}<p class="note" style="margin-top:22px;text-align:center"><a href="privacy.html">Privacybeleid</a></p>`;
}
document.addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.move) { moving = t.dataset.move; pick = null; render(); scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); }
  else if (t.dataset.pick) { pick = t.dataset.pick; render(); }
  else if ("close" in t.dataset) { moving = pick = null; render(); }
  else if ("confirm" in t.dataset && pick) {
    if (PREVIEW) { toast("In het voorbeeld wordt niets verplaatst."); return; }
    t.disabled = true;
    const { data, error } = await sb.rpc("j_move", { token, booking: moving, new_start: pick });
    if (error || !data?.ok) { toast(data?.error === "late" ? data.message : data?.error === "taken" ? "Dat moment is net ingenomen. Kies een ander." : "Verplaatsen lukte niet."); await load(); moving = null; pick = null; render(); return; }
    toast("Verplaatst. Thomas is op de hoogte."); moving = pick = null; await load(); render();
  }
});
load().then(render);
