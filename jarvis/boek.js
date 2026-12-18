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
function dial(left) {
  const r = 44, len = 2 * Math.PI * r, f = Math.max(0, Math.min(1, left / 12)), low = left <= 2;
  let t = ""; for (let n = 0; n < 12; n++) { const a = n / 12 * 2 * Math.PI - Math.PI / 2; t += `<line x1="${50 + 47 * Math.cos(a)}" y1="${50 + 47 * Math.sin(a)}" x2="${50 + 50 * Math.cos(a)}" y2="${50 + 50 * Math.sin(a)}" stroke="rgba(241,231,216,.3)" stroke-width=".8"/>`; }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dfb4"/><stop offset="1" stop-color="#9a6c30"/></linearGradient></defs><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(241,231,216,.1)" stroke-width="2"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${low ? "var(--signal)" : "url(#bz)"}" stroke-width="2.4" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${len * f} ${len}"/>${t}</svg>`;
}
function render() {
  const app = $("#app");
  if (!P) { app.innerHTML = '<section class="panel"><h1>Deze link werkt niet</h1><p class="note" style="margin-top:10px">Vraag Thomas om een nieuwe link.</p></section>'; return; }
  const list = P.bookings.length ? `<div class="timeline">${P.bookings.map(b => `<div class="tl"><time>${hm(b.starts_at)}</time><div><b class="cap">${esc(fmt(b.starts_at, { weekday: "long", day: "numeric", month: "long" }))}</b><small>${LOC[P.location]}</small></div>
      ${b.can_move ? `<button class="btn small" data-move="${b.id}">Verplaatsen</button>` : '<span class="badge">Vast</span>'}</div>`).join("")}</div>`
    : '<p class="empty-line">Je hebt nu geen sessies gepland.</p>';
  const late = P.bookings.some(b => !b.can_move) ? `<p class="note" style="margin-top:12px">${esc(P.late_message)}</p>` : "";
  let picker = "";
  if (moving) {
    const by = {};
    for (const f of P.free) (by[fmt(f.starts_at, { weekday: "long", day: "numeric", month: "long" })] ||= []).push(f);
    picker = `<section class="panel" id="pick"><h2>Kies een nieuw moment</h2>${Object.keys(by).length ? Object.entries(by).map(([d, fs]) => `<div class="daygroup"><h3 class="cap">${esc(d)}</h3><div class="slots-grid">${fs.map(f => `<button class="pick" data-pick="${f.starts_at}" aria-pressed="${pick === f.starts_at}">${hm(f.starts_at)}</button>`).join("")}</div></div>`).join("") : '<p class="empty-line">Er zijn nu geen vrije momenten. Stuur Thomas een bericht.</p>'}
      <div class="actions" style="margin-top:18px"><button class="btn primary" data-confirm ${pick ? "" : "disabled"}>Verplaatsen bevestigen</button><button class="btn" data-close>Annuleren</button></div></section>`;
  }
  const credit = P.credits_left != null ? `<span class="mini" style="width:96px;height:96px">${dial(P.credits_left)}<b>${P.credits_left}</b></span>` : "";
  app.innerHTML = `<section class="panel hero-p" style="display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:0"><div class="hi"><small>Je sessies met Thomas</small><h1>Hoi ${esc(P.name)}</h1>${P.credits_left != null ? `<p class="note" style="margin-top:8px">${P.credits_left} ${P.credits_left === 1 ? "beurt" : "beurten"} over op je kaart</p>` : ""}</div>${credit}</section>
    ${PREVIEW ? '<p class="banner">Voorbeeld van wat een klant ziet</p>' : ""}
    <section class="panel"><h2>Je sessies</h2>${list}${late}<p class="note" style="margin-top:14px">Verplaatsen kan zelf tot ${P.min_notice_hours} uur vooraf. Thomas krijgt dan automatisch een melding.</p></section>
    ${picker}<p class="note" style="text-align:center"><a href="privacy.html">Privacybeleid</a></p>`;
}
document.addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.move) { moving = t.dataset.move; pick = null; render(); $("#pick")?.scrollIntoView({ behavior: "smooth" }); }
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
