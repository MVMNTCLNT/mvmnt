/* Jarvis – kop en basis */
const CFG = window.MVMNT_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const PREVIEW = new URLSearchParams(location.search).has("voorbeeld");
const TZ = "Europe/Brussels";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LOC = { home: "Aan huis", zweetclub: "Zweetclub", venice: "Venice Beach" };
const DAYS = ["", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
const ic = p => `<svg class="i" viewBox="0 0 24 24">${p}</svg>`;
const I = {
  orb: ic('<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="8" ry="3.2" transform="rotate(-25 12 12)"/><circle cx="12" cy="4" r=".6"/>'),
  cal: ic('<rect x="4" y="5.5" width="16" height="14" rx="4"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>'),
  people: ic('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.5 14.2c2.3.1 4 1.7 4.8 4.3"/>'),
  more: ic('<circle cx="12" cy="12" r="8"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>'),
  mic: ic('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>'),
  plus: ic('<path d="M12 5v14M5 12h14"/>'),
  arrow: ic('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  heart: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M6 12h3l1.5-2.5 2 5 1.5-2.5h4"/>'),
  run: ic('<circle cx="14.5" cy="4.8" r="1.8"/><path d="M8 20l3-5 3 2 1-5.5M6.5 11l3.5-3 4 1 2 3 2.5 1"/>'),
  x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: ic('<path d="M5 12.5l4.5 4.5L19 7"/>')
};
const S = { view: (location.hash || "#vandaag").slice(1), me: null, data: null, login: { step: "mail", email: "" }, busy: false, chat: [], day: null };
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }
const fmt = (d, o) => new Intl.DateTimeFormat("nl-BE", Object.assign({ timeZone: TZ }, o)).format(new Date(d));
const hm = d => fmt(d, { hour: "2-digit", minute: "2-digit" });
const dayKey = d => fmt(d, { year: "numeric", month: "2-digit", day: "2-digit" });
function greet() { const h = +fmt(new Date(), { hour: "numeric", hour12: false }); return h < 12 ? "Goedemorgen" : h < 18 ? "Goedemiddag" : "Goedenavond"; }
function brusselsISO(date, time) {
  const guess = new Date(`${date}T${time}:00Z`);
  const off = new Date(guess.toLocaleString("en-US", { timeZone: TZ })) - new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess - off).toISOString();
}
/* ---------- gegevens ---------- */
async function load() {
  if (PREVIEW) { S.data = sample(); return; }
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const to = new Date(from); to.setDate(to.getDate() + 22);
  const [c, b, a, n, x, p, st] = await Promise.all([
    sb.from("j_clients").select("*").order("name"),
    sb.from("j_bookings").select("*").gte("starts_at", from.toISOString()).lt("starts_at", to.toISOString()).neq("status", "cancelled").order("starts_at"),
    sb.from("j_availability").select("*").order("weekday").order("start_time"),
    sb.from("j_notifications").select("*").eq("read", false).order("created_at", { ascending: false }).limit(10),
    sb.from("j_busy").select("*").gte("starts_at", from.toISOString()).lt("starts_at", to.toISOString()).eq("ignored", false).order("starts_at"),
    sb.from("j_credit_packs").select("*"),
    sb.from("j_settings").select("*").eq("id", 1).maybeSingle()
  ]);
  const err = [c, b, a, n, x, p].find(r => r.error);
  if (err) { toast("Gegevens laden lukte niet."); console.error(err.error); }
  const used = await sb.from("j_bookings").select("client_id").or(`status.in.(done,noshow),and(status.eq.booked,ends_at.lt.${new Date().toISOString()})`);
  const credits = {};
  for (const cl of c.data || []) if (cl.billing === "card12") {
    const bought = (p.data || []).filter(k => k.client_id === cl.id && k.paid).reduce((a, k) => a + k.size, 0);
    credits[cl.id] = bought - (used.data || []).filter(u => u.client_id === cl.id).length;
  }
  S.data = { clients: c.data || [], bookings: b.data || [], avail: a.data || [], notes: n.data || [], busy: x.data || [], packs: p.data || [], settings: st.data || {}, credits, health: null };
}
function sample() {
  const t = new Date(), at = (h, m) => { const d = new Date(t); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const clients = [
    { id: "c1", name: "Mieke", location: "home", billing: "card12", link_token: "voorbeeld" },
    { id: "c2", name: "Florian en Caroline", location: "zweetclub", billing: "none" },
    { id: "c3", name: "Bernard", location: "home", billing: "monthly" },
    { id: "c4", name: "David", location: "venice", billing: "none" }];
  return { preview: true, clients, credits: { c1: 4 },
    bookings: [
      { id: "b1", client_id: "c2", location: "zweetclub", starts_at: at(8, 0), ends_at: at(9, 0), status: "booked" },
      { id: "b2", client_id: "c1", location: "home", starts_at: at(10, 30), ends_at: at(11, 30), status: "booked" },
      { id: "b3", client_id: "c4", location: "venice", starts_at: at(17, 0), ends_at: at(18, 0), status: "booked" },
      { id: "b4", client_id: "c3", location: "home", starts_at: at(18, 45), ends_at: at(19, 45), status: "booked" }],
    busy: [{ id: "x1", title: "Functional – groepsles", starts_at: at(19, 30), ends_at: at(20, 30), source: "clubplanner" }],
    avail: [{ id: "a1", location: "home", weekday: 2, start_time: "14:00", end_time: "19:00" }, { id: "a2", location: "home", weekday: 3, start_time: "09:30", end_time: "12:30" }, { id: "a3", location: "home", weekday: 4, start_time: "09:00", end_time: "12:00" }],
    notes: [{ id: "n1", message: "Mieke verplaatste 22/12 10:30 naar 23/12 10:30", created_at: t.toISOString() }],
    packs: [], settings: { min_notice_hours: 24 },
    health: { recovery: 74, hrv: 68, rhr: 52, sleep: "7u 12m", strain: 11.4 } };
}
const clientOf = id => S.data.clients.find(c => c.id === id) || { name: "Onbekend" };
/* ---------- schermen in MVMNT-stijl ---------- */
function render() {
  const app = $("#app");
  if (!PREVIEW && !S.me) { app.innerHTML = loginView(); mountOrb(); return; }
  if (!S.data) { app.innerHTML = `<main><p class="note">Even laden…</p></main>`; return; }
  const v = { vandaag: today, boekingen: bookingsView, klanten: clientsView, meer: moreView }[S.view] || today;
  app.innerHTML = header() + `<main>${PREVIEW ? '<p class="banner">Voorbeeld met verzonnen gegevens</p>' : ""}${v()}</main>${drawer()}`;
  movePill(); mountOrb(); mountSlide(); glow();
}
function header() {
  const t = (k, icon, l) => `<a href="#${k}" data-tab="${k}" ${S.view === k ? 'aria-current="page"' : ""}>${icon}<span>${l}</span></a>`;
  return `<header class="top"><div class="top-in"><a class="brand" href="#vandaag"><img src="icon.svg" alt="">JARVIS</a>
    <nav class="tabs" aria-label="Onderdelen"><span class="pill"></span>${t("vandaag", I.orb, "Vandaag")}${t("boekingen", I.cal, "Boekingen")}${t("klanten", I.people, "Klanten")}${t("meer", I.more, "Meer")}</nav>
    <span class="clock" id="clock">${hm(new Date())}</span></div></header>`;
}
function movePill() {
  const nav = $(".tabs"), pill = nav?.querySelector(".pill"), on = nav?.querySelector('[aria-current="page"]');
  if (!pill || !on) return;
  pill.style.width = on.offsetWidth + "px"; pill.style.height = on.offsetHeight + "px";
  pill.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
}
function glow() {
  document.querySelectorAll(".stat,.tool,.card,.tile,.feature,.glassc").forEach(el => el.addEventListener("pointermove", e => {
    const r = el.getBoundingClientRect(); el.style.setProperty("--mx", e.clientX - r.left + "px"); el.style.setProperty("--my", e.clientY - r.top + "px");
  }));
}
function todayItems(k = dayKey(new Date())) {
  const b = S.data.bookings.filter(x => dayKey(x.starts_at) === k && x.status === "booked").map(x => ({ id: x.id, t: x.starts_at, e: x.ends_at, title: clientOf(x.client_id).name, loc: x.location, client: clientOf(x.client_id) }));
  const y = S.data.busy.filter(x => dayKey(x.starts_at) === k).map(x => ({ t: x.starts_at, e: x.ends_at, title: x.title, src: x.source }));
  return b.concat(y).sort((a, c) => new Date(a.t) - new Date(c.t));
}
function week7() {
  const out = [], sel = S.day || dayKey(new Date());
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i); const k = dayKey(d), n = todayItems(k).length;
    out.push(`<button data-a="day" data-v="${k}" class="${i === 0 ? "now" : ""}" aria-pressed="${k === sel}"><small>${esc(fmt(d, { weekday: "short" }).replace(".", ""))}</small><b>${fmt(d, { day: "numeric" })}</b><span class="n">${n ? n + "×" : ""}</span></button>`);
  }
  return `<div class="week7">${out.join("")}</div>`;
}
function slotRow(x, up) {
  const where = x.loc ? `<span class="loc loc-${x.loc}">${LOC[x.loc]}</span>` : x.src ? `<span>${esc(x.src)}</span>` : "";
  const map = x.loc === "home" && x.client?.address ? `<a class="btn small" href="https://maps.apple.com/?daddr=${encodeURIComponent(x.client.address)}" target="_blank" rel="noopener">Route</a>` : "";
  return `<div class="slot ${up ? "up" : ""} ${new Date(x.e) < Date.now() ? "done" : ""}"><time>${hm(x.t)}</time><div class="main"><span class="t">${esc(x.title)}</span><span class="s">${hm(x.t)}–${hm(x.e)} · ${where}</span></div>${map}</div>`;
}
function bezel(frac, low) {
  const ticks = [];
  for (let n = 0; n < 72; n++) {
    const a = (n / 72) * Math.PI * 2 - Math.PI / 2, major = n % 6 === 0, r1 = major ? 44.2 : 45.4, r2 = 47.4;
    ticks.push(`<line x1="${50 + r1 * Math.cos(a)}" y1="${50 + r1 * Math.sin(a)}" x2="${50 + r2 * Math.cos(a)}" y2="${50 + r2 * Math.sin(a)}" stroke="rgba(241,231,216,${major ? .5 : .18})" stroke-width="${major ? .45 : .3}"/>`);
  }
  const f = Math.max(0, Math.min(1, frac || 0)), len = 2 * Math.PI * 49.4;
  return `<svg class="bezel" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dfb4"/><stop offset="1" stop-color="#9a6c30"/></linearGradient></defs>
    <circle cx="50" cy="50" r="49.4" fill="none" stroke="rgba(241,231,216,.08)" stroke-width=".5"/>
    ${f ? `<circle cx="50" cy="50" r="49.4" fill="none" stroke="${low ? "var(--signal)" : "url(#bz)"}" stroke-width=".9" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${len}" stroke-dashoffset="${len}"><animate attributeName="stroke-dashoffset" from="${len}" to="${len * (1 - f)}" dur="1.6s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1" keyTimes="0;1"/></circle>` : ""}
    ${ticks.join("")}<circle cx="50" cy="50" r="41" fill="none" stroke="rgba(241,231,216,.06)" stroke-width=".3"/></svg>`;
}
function wave(seed) {
  let d = "M0 30", y = 30;
  for (let x = 10; x <= 300; x += 10) { y = 30 + Math.sin(x / 23 + seed) * 12 + Math.sin(x / 9 + seed * 2) * 5; d += ` L${x} ${y.toFixed(1)}`; }
  return `<svg class="wave" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wv" x1="0" x2="1"><stop offset="0" stop-color="rgba(230,200,143,.15)"/><stop offset="1" stop-color="#e6c88f"/></linearGradient></defs><path d="${d}" fill="none" stroke="url(#wv)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function today() {
  const k = S.day || dayKey(new Date()), items = todayItems(k), now = Date.now();
  const left = items.filter(x => new Date(x.e) > now);
  const next = k === dayKey(new Date()) ? left[0] : items[0];
  const h = S.data.health;
  const rec = h ? h.recovery : null;
  const low = S.data.clients.filter(c => c.billing === "card12" && (S.data.credits[c.id] ?? 0) <= 2);
  const stat = (big, lbl, w, isLow, act) => `<button class="stat2 ${isLow ? "low" : ""}" ${act ? `data-a="go" data-v="${act}"` : ""}><b>${big}</b><span>${lbl}</span><i style="--w:${Math.round(w * 100)}%"></i></button>`;
  const stats = `<div class="stats">${stat(rec != null ? rec + "%" : "–", rec != null ? "herstel" : "herstel (Whoop volgt)", (rec || 0) / 100, rec != null && rec < 34)}
    ${stat(h ? esc(h.sleep.replace(" ", "")) : "–", "slaap", h ? Math.min(1, parseInt(h.sleep) / 8) : 0, h && parseInt(h.sleep) < 6)}
    ${stat(`${items.length - left.length}/${items.length}`, "sessies vandaag", items.length ? (items.length - left.length) / items.length : 0, false, "boekingen")}</div>`;
  const hero = `<section class="panel hero-p"><div class="hi"><small class="cap">${esc(fmt(new Date(), { weekday: "long", day: "numeric", month: "long" }))}</small><h1>${greet()},<br>Thomas</h1></div>
    <button class="dial" id="dial" aria-label="Praat met Jarvis">${bezel(rec != null ? rec / 100 : 0, rec != null && rec < 34)}<canvas id="orb"></canvas><span class="state" id="state">${rec != null ? "herstel " + rec + "%" : "tik om te praten"}</span></button>
    <p class="say dim" id="say">Tik op de wijzerplaat of schuif hieronder om te praten.</p>${stats}</section>`;
  const nextP = next ? `<section class="panel next-p"><h2>Volgende sessie</h2><span class="when">${hm(next.t)}</span><span class="who">${esc(next.title)}</span>
      <div class="meta"><span class="${next.loc ? "where " + next.loc : ""}">${next.loc ? LOC[next.loc] : esc(next.src || "")}${next.client?.address ? ", " + esc(next.client.address) : ""}</span>${next.loc === "home" && next.client?.address ? `<a class="btn small" href="https://maps.apple.com/?daddr=${encodeURIComponent(next.client.address)}" target="_blank" rel="noopener">Route</a>` : ""}</div></section>`
    : `<section class="panel next-p"><h2>Volgende sessie</h2><span class="when">Vrij</span><span class="note">Geen sessies meer vandaag.</span></section>`;
  const recP = `<section class="panel"><h2>Herstel deze week</h2>${h ? wave(rec / 17) + `<p class="note" style="margin-top:6px">HRV ${h.hrv} ms, rusthartslag ${h.rhr}. ${rec >= 67 ? "Ruimte voor een stevige sessie." : rec >= 34 ? "Houd het vandaag gematigd." : "Kies voor herstel."}</p>` : '<p class="empty-line">Zodra Whoop gekoppeld is, zie je hier je herstel van de voorbije zeven dagen.</p>'}</section>`;
  const talk = `<section class="panel talk-p"><div class="slide" id="slide"><span class="fill" id="fill"></span><span class="knob" id="knob" role="button" tabindex="0" aria-label="Schuif om te praten">${I.mic}</span><span class="hint">Schuif om te praten</span></div>
    <form class="ask" id="ask"><input type="text" id="q" placeholder="Of typ je vraag" autocomplete="off" aria-label="Vraag aan Jarvis"><button type="button" class="mic" id="mic" aria-label="Spreek je vraag in">${I.mic}</button></form></section>`;
  const tl = items.length ? `<div class="timeline">${items.map(x => { const past = new Date(x.e) < now, cur = !past && x === left[0] && k === dayKey(new Date());
      return `<div class="tl ${past ? "past" : ""} ${cur ? "now" : ""}"><time>${hm(x.t)}</time><div><b>${esc(x.title)}</b><small>${hm(x.t)} tot ${hm(x.e)}</small></div><span class="where ${x.loc || "extern"}">${x.loc ? LOC[x.loc] : esc(x.src || "")}</span></div>`; }).join("")}</div>`
    : '<p class="empty-line">Niets gepland. Zodra je agenda gekoppeld is, verschijnen ook je Clubplanner-afspraken hier.</p>';
  const agenda = `<section class="panel"><div class="tl-head"><h2>Vandaag</h2><small>${items.length} ${items.length === 1 ? "afspraak" : "afspraken"}</small></div>${tl}</section>`;
  const alerts = `<section class="panel"><h2>Meldingen</h2>${S.data.notes.length ? `<div class="alerts">${S.data.notes.map(n => `<p><span>${esc(n.message)}</span><time>${esc(fmt(n.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</time></p>`).join("")}</div>${PREVIEW ? "" : '<div class="actions" style="margin-top:10px"><button class="btn small" data-a="readall">Gelezen</button></div>'}` : '<p class="empty-line">Geen meldingen. Verplaatst een klant zijn sessie, dan zie je dat hier.</p>'}
    ${low.length ? `<p class="note" style="margin-top:14px">Beurtenkaart bijna op: ${esc(low.map(c => c.name).join(", "))}.</p>` : ""}</section>`;
  return `<div class="dash">${hero}<div class="side">${nextP}${recP}${talk}</div></div><div class="lower">${agenda}${alerts}</div>`;
}
function mountSlide() {
  const box = $("#slide"), k = $("#knob"), fill = $("#fill"); if (!box || !k) return;
  let drag = false, x0 = 0, dx = 0;
  const max = () => box.clientWidth - k.offsetWidth - 10;
  const set = v => { k.style.transform = `translateX(${v}px)`; fill.style.width = (v + k.offsetWidth + 5) + "px"; };
  k.addEventListener("pointerdown", e => { drag = true; x0 = e.clientX; k.classList.add("drag"); k.setPointerCapture(e.pointerId); });
  k.addEventListener("pointermove", e => { if (!drag) return; dx = Math.max(0, Math.min(max(), e.clientX - x0)); set(dx); });
  const end = () => { if (!drag) return; drag = false; k.classList.remove("drag"); const done = dx > max() * 0.85; set(done ? max() : 0); if (done) { listen(); setTimeout(() => set(0), 700); } fill.style.width = done ? "100%" : "0"; setTimeout(() => fill.style.width = "0", 700); dx = 0; };
  k.addEventListener("pointerup", end); k.addEventListener("pointercancel", end);
  k.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); listen(); } });
}
function miniDial(left, size = 12) {
  const r = 44, len = 2 * Math.PI * r, f = size ? Math.max(0, Math.min(1, left / size)) : 0, low = left <= 2;
  let t = ""; for (let n = 0; n < 12; n++) { const a = n / 12 * 2 * Math.PI - Math.PI / 2; t += `<line x1="${50 + 47 * Math.cos(a)}" y1="${50 + 47 * Math.sin(a)}" x2="${50 + 50 * Math.cos(a)}" y2="${50 + 50 * Math.sin(a)}" stroke="rgba(241,231,216,.3)" stroke-width=".8"/>`; }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(241,231,216,.1)" stroke-width="2"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${low ? "var(--signal)" : "url(#bz)"}" stroke-width="2.4" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${len * f} ${len}"/>${t}</svg>`;
}
const GOLD_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dfb4"/><stop offset="1" stop-color="#9a6c30"/></linearGradient></defs></svg>`;
function bookingsView() {
  const by = {};
  for (const b of S.data.bookings.filter(b => b.status === "booked")) (by[dayKey(b.starts_at)] ||= []).push(b);
  const keys = Object.keys(by).sort((a, b) => new Date(by[a][0].starts_at) - new Date(by[b][0].starts_at));
  const list = keys.length ? keys.map(k => `<div class="daygroup"><h3 class="cap">${esc(fmt(by[k][0].starts_at, { weekday: "long" }))}<span>${esc(fmt(by[k][0].starts_at, { day: "numeric", month: "long" }))}</span></h3><div class="timeline">${by[k].map(b => `<div class="tl ${new Date(b.ends_at) < Date.now() ? "past" : ""}"><time>${hm(b.starts_at)}</time><div><b>${esc(clientOf(b.client_id).name)}</b><small>${hm(b.starts_at)} tot ${hm(b.ends_at)}${b.recurring ? ", wekelijks" : ""}</small></div>${PREVIEW ? `<span class="where ${b.location}">${LOC[b.location]}</span>` : `<button class="xbtn" data-a="cancel" data-v="${b.id}" aria-label="Annuleer ${esc(clientOf(b.client_id).name)}">${I.x}</button>`}</div>`).join("")}</div></div>`).join("")
    : '<p class="empty-line">Nog geen sessies in de komende drie weken. Plan er een in met het formulier.</p>';
  const opts = S.data.clients.filter(c => c.active !== false).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const add = opts ? `<form class="form" data-form="booking"><label class="field">Klant<select name="client">${opts}</select></label>
    <div class="two"><label class="field">Datum<input type="date" name="date" required></label><label class="field">Uur<input type="time" name="time" step="900" required></label></div>
    <label class="check"><input type="checkbox" name="weekly"> Elke week, 8 weken lang</label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Sessie inplannen</button></div></form>` : '<p class="empty-line">Voeg eerst een klant toe.</p>';
  const toMin = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; }, lo = 7 * 60, hi = 21 * 60;
  const cols = [1, 2, 3, 4, 5, 6, 7].map(d => `<div class="col">${S.data.avail.filter(a => a.weekday === d).map(a => `<i class="blk ${a.location}" style="top:${(toMin(a.start_time) - lo) / (hi - lo) * 100}%;height:${(toMin(a.end_time) - toMin(a.start_time)) / (hi - lo) * 100}%"></i>`).join("")}<span>${DAYS[d].slice(0, 2)}</span></div>`).join("");
  const av = S.data.avail.map(a => `<p><b class="cap">${esc(DAYS[a.weekday])}</b> ${esc(String(a.start_time).slice(0, 5))} tot ${esc(String(a.end_time).slice(0, 5))}<span class="where ${a.location}">${LOC[a.location]}</span>${PREVIEW ? "" : `<button class="xbtn" data-a="delavail" data-v="${a.id}" aria-label="Verwijder blok">${I.x}</button>`}</p>`).join("");
  const avForm = `<form class="form" data-form="avail" style="margin-top:16px"><div class="two"><label class="field">Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label class="field">Dag<select name="weekday">${DAYS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join("")}</select></label></div>
    <div class="two"><label class="field">Van<input type="time" name="start" value="09:00" step="900"></label><label class="field">Tot<input type="time" name="end" value="12:00" step="900"></label></div>
    <div class="actions"><button class="btn" ${PREVIEW ? "disabled" : ""}>Blok toevoegen</button></div></form>`;
  return `<div class="head"><h1>Boekingen</h1><p>Komende drie weken</p></div><div class="grid2"><section class="panel">${list}</section>
    <div class="side"><section class="panel"><h2>Nieuwe sessie</h2>${add}</section>
    <section class="panel"><h2>Open blokken</h2><p class="sub">Hierheen kunnen klanten zelf verplaatsen, tot ${S.data.settings.min_notice_hours || 24} uur vooraf. Rond huisbezoeken blijft 30 minuten reistijd vrij.</p>
      <div class="weekbar" aria-label="Open blokken per weekdag, van 7 tot 21 uur">${cols}</div><div class="blocks">${av}</div>${avForm}</section></div></div>`;
}
function portalUrl(c) { return new URL(`boek.html?t=${c.link_token}`, location.href).href; }
function clientsView() {
  const people = S.data.clients.map(c => { const left = S.data.credits[c.id] ?? 0;
    return `<button class="person" data-a="open" data-v="${c.id}"><span class="mini">${c.billing === "card12" ? miniDial(left) : miniDial(0)}<b>${c.billing === "card12" ? left : esc((c.name || "?").trim().charAt(0).toUpperCase())}</b></span><strong>${esc(c.name)}</strong><small>${LOC[c.location]}${c.billing === "card12" ? ", beurten over" : c.billing === "monthly" ? ", per maand" : ""}</small></button>`; }).join("");
  const form = `<form class="form" data-form="client"><label class="field">Naam<input type="text" name="name" required></label>
    <div class="two"><label class="field">Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label class="field">Betaling<select name="billing"><option value="card12">Kaart van 12</option><option value="monthly">Per maand</option><option value="none">Via de gym</option></select></label></div>
    <label class="field">Adres voor huisbezoeken<input type="text" name="address"></label><label class="field">E-mail<input type="email" name="email"></label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Klant toevoegen</button></div></form>`;
  return `${GOLD_DEFS}<div class="head"><h1>Klanten</h1><p>${S.data.clients.length} ${S.data.clients.length === 1 ? "klant" : "klanten"}</p></div>
    <div class="grid2"><section class="panel"><div class="people">${people}<button class="person add" data-a="newclient">${I.plus}<small>Nieuwe klant</small></button></div></section>
    <section class="panel" id="newclient"><h2>Nieuwe klant</h2>${form}</section></div>`;
}
function drawer() {
  if (!S.open) return "";
  const c = clientOf(S.open), left = S.data.credits[c.id] ?? 0;
  const up = S.data.bookings.filter(b => b.client_id === c.id && b.status === "booked" && new Date(b.starts_at) > Date.now());
  return `<div class="scrim" data-a="close"></div><aside class="drawer" aria-label="${esc(c.name)}">${GOLD_DEFS}<div class="drawer-top"><button class="round" data-a="close" aria-label="Sluiten">${I.x}</button></div>
    <div class="drawer-body"><div class="who"><span class="mini">${miniDial(c.billing === "card12" ? left : 0)}<b>${c.billing === "card12" ? left : esc(c.name.charAt(0))}</b></span><div><h1>${esc(c.name)}</h1><p class="note">${LOC[c.location]}${c.address ? ", " + esc(c.address) : ""}</p></div></div>
    <div class="facts"><div><small>Betaling</small><b>${c.billing === "card12" ? "Kaart 12" : c.billing === "monthly" ? "Per maand" : "Via gym"}</b></div><div><small>Komende sessies</small><b>${up.length}</b></div></div>
    <section><h2 style="margin-bottom:6px">Komende sessies</h2>${up.length ? `<div class="timeline">${up.map(b => `<div class="tl"><time>${hm(b.starts_at)}</time><div><b class="cap">${esc(fmt(b.starts_at, { weekday: "long", day: "numeric", month: "long" }))}</b></div><span></span></div>`).join("")}</div>` : '<p class="empty-line">Geen geplande sessies.</p>'}</section>
    ${PREVIEW ? "" : `<section style="display:flex;flex-direction:column;gap:10px"><h2>Persoonlijke link</h2><p class="linkbox">${esc(portalUrl(c))}</p><div class="actions"><button class="btn primary" data-a="copylink" data-v="${c.id}">Kopieer link</button>${c.billing === "card12" ? `<button class="btn" data-a="pack" data-v="${c.id}">Kaart van 12 toevoegen</button>` : ""}</div></section>`}</div></aside>`;
}
function moreView() {
  const st = (t, s, b, on) => `<p><span><b>${t}</b><small>${s}</small></span><span class="badge ${on ? "on" : ""}">${b}</span></p>`;
  return `<div class="head"><h1>Instellingen</h1></div><div class="grid2"><section class="panel"><h2>Koppelingen</h2><div class="status">
    ${st("Stem en brein", "Claude en ElevenLabs via Supabase", S.voiceOk === true ? "Actief" : "Sleutels nodig", S.voiceOk === true)}${st("Google Agenda en Clubplanner", "Je afspraken in de tijdlijn", "Volgende stap")}${st("Whoop", "Herstel en slaap in de wijzerplaat", "Volgende stap")}${st("Garmin", "Je loopjes, fase 2", "Gepland")}</div></section>
    <div class="side">${PREVIEW ? "" : `<section class="panel"><h2>Wachtwoord</h2><form class="form" data-form="setpw"><input type="text" autocomplete="username" value="${esc(S.me?.email || "")}" hidden><label class="field">Nieuw wachtwoord, minstens 10 tekens<input type="password" name="pw" autocomplete="new-password" minlength="10" required></label><div class="actions"><button class="btn primary">Wachtwoord instellen</button></div></form><p class="note" style="margin-top:12px">Daarmee log je in de app op je beginscherm in zonder mail.</p></section>`}
    <section class="panel"><div class="actions"><a class="btn" href="privacy.html">Privacybeleid</a><a class="btn" href="../">Open MVMNT</a>${PREVIEW ? "" : '<button class="btn danger" data-a="logout">Afmelden</button>'}</div></section></div></div>`;
}
function loginView() {
  const mail = `<form class="form" data-form="mail"><input type="email" id="l-mail" placeholder="thomas@zweet.club" required autocomplete="email"><button class="btn primary" ${S.busy ? "disabled" : ""}>Stuur me een link</button></form>`;
  const code = `<p class="note">Open de nieuwste link uit je mail <b>op dit toestel, in Safari</b>. Kreeg je een code, vul die hier in.</p><form class="form" data-form="code"><input type="text" id="l-code" inputmode="numeric" placeholder="Code" autocomplete="one-time-code"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const pw = `<form class="form" data-form="pw"><input type="email" id="p-mail" placeholder="thomas@zweet.club" required autocomplete="username"><input type="password" id="p-pw" placeholder="Wachtwoord" required autocomplete="current-password"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const body = S.login.step === "pw" ? pw : S.login.step === "mail" ? mail : code;
  const sw = S.login.step === "pw" ? '<a href="#" data-a="lmail">Inloggen met een link per mail</a>' : '<a href="#" data-a="lpw">Inloggen met wachtwoord</a>';
  return `<main class="login"><section class="panel hero-p"><div class="hi"><small>Je persoonlijke assistent</small><h1>Jarvis</h1></div><div class="dial">${bezel(0)}<canvas id="orb"></canvas></div></section>
    <div class="lform">${body}<p class="note">${sw} · <a href="?voorbeeld">Voorbeeld</a> · <a href="privacy.html">Privacy</a></p></div></main>`;
}
/* ---------- de stem ---------- */
let orb, audioCtx, rec;
function mountOrb() {
  const c = $("#orb"); if (!c) return;
  c.dataset.x = 0.5; c.dataset.y = 0.5; c.dataset.r = 0.36;
  orb = new JarvisOrb(c);
  $("#dial")?.addEventListener("click", listen); $("#mic")?.addEventListener("click", listen);
  $("#ask")?.addEventListener("submit", e => { e.preventDefault(); const q = $("#q").value.trim(); if (q) { $("#q").value = ""; ask(q); } });
}
function say(t, dim) { const el = $("#say"); if (el) { el.textContent = t; el.classList.toggle("dim", !!dim); } }
function listen() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { say("Spraak wordt in deze browser niet ondersteund. Typ je vraag hieronder.", true); $("#q")?.focus(); return; }
  if (rec) { rec.stop(); return; }
  rec = new R(); rec.lang = "nl-BE"; rec.interimResults = true;
  orb.set("listening"); $("#mic").classList.add("on"); say("Ik luister…", true);
  let final = "";
  rec.onresult = e => { const r = [...e.results].map(x => x[0].transcript).join(" "); final = r; say(r); };
  rec.onerror = () => {};
  rec.onend = () => { $("#mic")?.classList.remove("on"); rec = null; if (final.trim()) ask(final.trim()); else { orb.set("idle"); say("Tik op de bol of de microfoon en vraag iets aan Jarvis.", true); } };
  rec.start();
}
async function ask(q) {
  say(q); orb.set("thinking");
  if (PREVIEW) { await speak("Dit is een voorbeeld. Log in, dan praat ik echt met je over je dag, Thomas."); return; }
  S.chat.push({ role: "user", content: q });
  const { data, error } = await sb.functions.invoke("jarvis-chat", { body: { messages: S.chat.slice(-12), context: contextText() } });
  if (error || !data?.reply) { orb.set("idle"); S.voiceOk = false; say("Mijn brein is nog niet gekoppeld. De sleutels voor Claude en ElevenLabs moeten nog in Supabase.", true); return; }
  S.voiceOk = true; S.chat.push({ role: "assistant", content: data.reply });
  await speak(data.reply);
}
function contextText() {
  const items = todayItems().map(x => `${hm(x.t)}-${hm(x.e)} ${x.title}${x.loc ? " (" + LOC[x.loc] + ")" : ""}`);
  return `Vandaag (${fmt(new Date(), { weekday: "long", day: "numeric", month: "long" })}), nu ${hm(new Date())}. Afspraken: ${items.join("; ") || "geen"}. Meldingen: ${S.data.notes.map(n => n.message).join("; ") || "geen"}.`;
}
async function speak(text) {
  say(text);
  try {
    if (PREVIEW) throw 0;
    const { data: sess } = await sb.auth.getSession();
    const r = await fetch(`${CFG.url}/functions/v1/jarvis-tts`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session.access_token}`, apikey: CFG.key }, body: JSON.stringify({ text }) });
    if (!r.ok) throw 0;
    const buf = await r.arrayBuffer();
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const audio = await audioCtx.decodeAudioData(buf);
    const src = audioCtx.createBufferSource(), an = audioCtx.createAnalyser(); an.fftSize = 1024;
    src.buffer = audio; src.connect(an); an.connect(audioCtx.destination);
    orb.listenTo(an); orb.set("speaking"); src.start();
    await new Promise(res => src.onended = res);
  } catch { orb.listenTo(null); orb.set("speaking"); await new Promise(r => setTimeout(r, Math.min(9000, 900 + text.length * 45))); }
  orb.set("idle");
}

/* ---------- acties ---------- */
const A = {
  day(k) { S.day = k; render(); },
  go(v) { location.hash = v; },
  talk() { if (S.view !== "vandaag") location.hash = "vandaag"; setTimeout(listen, 50); },
  open(id) { S.open = id; render(); },
  close() { S.open = null; render(); },
  newclient() { $("#newclient")?.scrollIntoView({ behavior: "smooth" }); $("#newclient input")?.focus(); },
  lpw() { S.login.step = "pw"; render(); },
  lmail() { S.login.step = "mail"; render(); },
  async logout() { await sb.auth.signOut(); location.hash = ""; location.reload(); },
  async readall() { await sb.from("j_notifications").update({ read: true }).eq("read", false); await load(); render(); },
  async cancel(id) { if (!confirm("Deze afspraak annuleren?")) return; const { error } = await sb.from("j_bookings").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", id); if (error) return toast("Annuleren lukte niet."); await load(); render(); toast("Afspraak geannuleerd"); },
  async delavail(id) { const { error } = await sb.from("j_availability").delete().eq("id", id); if (error) return toast("Verwijderen lukte niet."); await load(); render(); },
  async copylink(id) { const c = clientOf(id); const u = portalUrl(c); try { await navigator.clipboard.writeText(u); toast(`Link van ${c.name} gekopieerd`); } catch { prompt("Kopieer deze link:", u); } },
  async pack(id) { if (!confirm("Nieuwe kaart van 12 beurten toevoegen?")) return; const { error } = await sb.from("j_credit_packs").insert({ client_id: id, size: 12 }); if (error) return toast("Toevoegen lukte niet."); await load(); render(); toast("Kaart van 12 toegevoegd"); }
};
document.addEventListener("click", e => { const el = e.target.closest("[data-a]"); if (el && A[el.dataset.a]) { e.preventDefault(); A[el.dataset.a](el.dataset.v); } });
document.addEventListener("submit", async e => {
  const f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault();
  const k = f.dataset.form, v = Object.fromEntries(new FormData(f));
  if (k === "mail") {
    S.login.email = $("#l-mail").value.trim(); S.busy = true; render();
    const { error } = await sb.auth.signInWithOtp({ email: S.login.email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false } });
    S.busy = false; if (error) { render(); return toast("De code kon niet verstuurd worden."); }
    S.login.step = "code"; render();
  } else if (k === "code") {
    S.busy = true; render();
    const { error } = await sb.auth.verifyOtp({ email: S.login.email, token: $("#l-code").value.replace(/\s/g, ""), type: "email" });
    S.busy = false; if (error) { render(); toast("Die code klopt niet of is verlopen."); }
  } else if (k === "pw") {
    S.busy = true; render();
    const { error } = await sb.auth.signInWithPassword({ email: $("#p-mail").value.trim(), password: $("#p-pw").value });
    S.busy = false; if (error) { render(); toast("E-mail of wachtwoord klopt niet."); }
  } else if (k === "setpw") {
    if ((v.pw || "").length < 10) return toast("Kies minstens 10 tekens.");
    const { error } = await sb.auth.updateUser({ password: v.pw });
    if (error) return toast("Wachtwoord instellen lukte niet."); f.reset(); toast("Wachtwoord ingesteld");
  } else if (k === "client") {
    const { error } = await sb.from("j_clients").insert({ name: v.name.trim(), location: v.location, billing: v.billing, address: v.address || "", email: v.email || "" });
    if (error) return toast("Bewaren lukte niet."); await load(); render(); toast("Klant toegevoegd");
  } else if (k === "avail") {
    if (v.end <= v.start) return toast("Het einduur moet na het beginuur liggen.");
    const { error } = await sb.from("j_availability").insert({ location: v.location, weekday: +v.weekday, start_time: v.start, end_time: v.end });
    if (error) return toast("Bewaren lukte niet."); await load(); render(); toast("Blok toegevoegd");
  } else if (k === "booking") {
    const c = clientOf(v.client), mins = S.data.settings.session_minutes || 60, rows = [];
    const n = v.weekly ? 8 : 1;
    for (let i = 0; i < n; i++) {
      const d = new Date(`${v.date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7 * i);
      const st = brusselsISO(d.toISOString().slice(0, 10), v.time);
      rows.push({ client_id: c.id, location: c.location, starts_at: st, ends_at: new Date(new Date(st).getTime() + mins * 60000).toISOString(), recurring: n > 1 });
    }
    const { error } = await sb.from("j_bookings").insert(rows);
    if (error) return toast("Inplannen lukte niet."); await load(); render(); toast(n > 1 ? "8 afspraken ingepland" : "Afspraak ingepland");
  }
});
window.addEventListener("hashchange", () => { S.view = location.hash.slice(1) || "vandaag"; S.open = null; render(); scrollTo(0, 0); });
window.addEventListener("resize", () => movePill());
setInterval(() => { const c = $("#clock"); if (c) c.textContent = hm(new Date()); }, 20000);

/* ---------- start ---------- */
async function boot() {
  if (PREVIEW) { await load(); return render(); }
  const { data } = await sb.auth.getSession();
  await setUser(data.session);
  sb.auth.onAuthStateChange((_e, s) => { if ((s?.user?.id || null) !== (S.me?.id || null)) setUser(s); });
}
async function setUser(session) {
  if (!session) { S.me = null; S.data = null; return render(); }
  const { data: p } = await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
  if (!p || p.role !== "coach") { $("#app").innerHTML = '<main class="login"><h1>Geen toegang</h1><p class="note">Jarvis is enkel voor Thomas. Klanten gebruiken hun persoonlijke link.</p><div class="actions"><button class="btn" data-a="logout">Afmelden</button></div></main>'; return; }
  S.me = p; render(); await load(); render();
}
boot();
