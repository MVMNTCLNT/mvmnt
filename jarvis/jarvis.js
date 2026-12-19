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
  check: ic('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  clock: ic('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'),
  bolt: ic('<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>'),
  left: ic('<path d="M15 6l-6 6 6 6"/>'),
  right: ic('<path d="M9 6l6 6-6 6"/>'),
  card: ic('<rect x="3.5" y="6" width="17" height="12" rx="3"/><path d="M3.5 10h17"/>')
};
const S = { view: (location.hash || "#vandaag").slice(1), me: null, data: null, login: { step: "mail", email: "" }, busy: false, chat: [], day: null, cal: { mode: innerWidth >= 700 ? "week" : "lijst", anchor: new Date(), f: "all" }, cview: "bord" };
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
  const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 42);
  const to = new Date(); to.setHours(0, 0, 0, 0); to.setDate(to.getDate() + 70);
  const [c, b, a, n, x, p, st, hl] = await Promise.all([
    sb.from("j_clients").select("*").order("name"),
    sb.from("j_bookings").select("*").gte("starts_at", from.toISOString()).lt("starts_at", to.toISOString()).neq("status", "cancelled").order("starts_at"),
    sb.from("j_availability").select("*").order("on_date", { nullsFirst: true }).order("weekday").order("start_time"),
    sb.from("j_notifications").select("*").eq("read", false).order("created_at", { ascending: false }).limit(10),
    sb.from("j_busy").select("*").gte("starts_at", from.toISOString()).lt("starts_at", to.toISOString()).eq("ignored", false).order("starts_at"),
    sb.from("j_credit_packs").select("*"),
    sb.from("j_settings").select("*").eq("id", 1).maybeSingle(),
    sb.from("j_health").select("*").order("day", { ascending: false }).limit(14)
  ]);
  const err = [c, b, a, n, x, p].find(r => r.error);
  if (err) { toast("Gegevens laden lukte niet."); console.error(err.error); }
  const used = await sb.from("j_bookings").select("client_id").or(`status.in.(done,noshow),and(status.eq.booked,ends_at.lt.${new Date().toISOString()})`);
  const credits = {};
  for (const cl of c.data || []) if (cl.billing === "card12") {
    const bought = (p.data || []).filter(k => k.client_id === cl.id && k.paid).reduce((a, k) => a + k.size, 0);
    credits[cl.id] = bought - (used.data || []).filter(u => u.client_id === cl.id).length;
  }
  S.data = { clients: c.data || [], bookings: b.data || [], avail: a.data || [], notes: n.data || [], busy: x.data || [], packs: p.data || [], settings: st.data || {}, credits, health: healthOf(hl.data || []), healthDays: hl.data || [] };
}
function trend() {
  const days = (S.data.healthDays || []).filter(x => x.recovery != null).slice(0, 7).reverse(); if (days.length < 2) return "";
  return `<div class="trend" aria-label="Herstel van de laatste ${days.length} dagen">${days.map(x => `<div><i class="${x.recovery >= 67 ? "g" : x.recovery >= 34 ? "y" : "r"}" style="height:${Math.max(8, x.recovery)}%"></i><small>${esc(fmt(x.day + "T12:00:00", { weekday: "short" }).replace(".", "").slice(0, 2))}</small></div>`).join("")}</div>`;
}
function healthOf(days) {
  const d = days.find(x => x.recovery != null) || days[0]; if (!d) return null;
  const sl = days.find(x => x.sleep_min != null);
  return { recovery: d.recovery, hrv: d.hrv, rhr: d.rhr, strain: (days.find(x => x.strain != null) || {}).strain ?? "–", sleep: sl ? `${Math.floor(sl.sleep_min / 60)}u ${String(sl.sleep_min % 60).padStart(2, "0")}m` : "–", day: d.day };
}
function sample() {
  const t = new Date(), at = (dd, h, m) => { const d = new Date(t); d.setDate(d.getDate() + dd); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const clients = [
    { id: "c1", name: "Mieke", location: "home", billing: "card12", link_token: "voorbeeld" },
    { id: "c2", name: "Florian en Caroline", location: "zweetclub", billing: "none" },
    { id: "c3", name: "Bernard", location: "home", billing: "monthly" },
    { id: "c4", name: "David", location: "venice", billing: "none" },
    { id: "c5", name: "Katja", location: "home", billing: "card12" },
    { id: "c6", name: "Marijn", location: "zweetclub", billing: "card12" },
    { id: "c7", name: "Dider", location: "home", billing: "monthly" },
    { id: "c8", name: "Kimberly", location: "venice", billing: "card12" }];
  const plan = [[0, "c2", 8, 0], [0, "c1", 10, 30], [0, "c4", 17, 0], [0, "c3", 18, 45], [1, "c6", 7, 0], [1, "c8", 12, 0], [2, "c5", 9, 0], [2, "c7", 14, 30], [2, "c2", 18, 0], [3, "c1", 10, 30], [3, "c4", 17, 0],
    [4, "c6", 7, 0], [4, "c3", 15, 0], [5, "c8", 9, 30], [-1, "c5", 9, 0], [-1, "c6", 18, 0], [-2, "c3", 11, 0], [-3, "c2", 8, 0], [6, "c7", 10, 0], [7, "c1", 10, 30], [8, "c5", 9, 0], [9, "c2", 8, 0], [10, "c4", 17, 0], [12, "c6", 7, 0], [14, "c1", 10, 30], [-5, "c8", 12, 0], [-7, "c1", 10, 30]];
  const bookings = plan.map(([d, c, h, m], i) => { const cl = clients.find(x => x.id === c); return { id: "b" + i, client_id: c, location: cl.location, starts_at: at(d, h, m), ends_at: at(d, h + 1, m), status: d < 0 ? "done" : "booked" }; });
  return { preview: true, clients, credits: { c1: 4, c5: 2, c6: 9, c8: 1 }, bookings,
    busy: [{ id: "x1", title: "Functional – groepsles", starts_at: at(0, 19, 30), ends_at: at(0, 20, 30), source: "google", location: "zweetclub" }, { id: "x2", title: "Groepsles Animal Flow", starts_at: at(3, 19, 0), ends_at: at(3, 20, 0), source: "google", location: "venice" }, { id: "x3", title: "Flow in the park", starts_at: at(2, 10, 0), ends_at: at(2, 11, 30), source: "google" }, { id: "x4", title: "Kerstdag", starts_at: at(6, 0, 0), ends_at: at(7, 0, 0), source: "jarvis" }],
    avail: [{ id: "a1", location: "home", weekday: 2, start_time: "14:00", end_time: "19:00" }, { id: "a2", location: "home", weekday: 3, start_time: "09:30", end_time: "12:30" }, { id: "a3", location: "home", weekday: 4, start_time: "09:00", end_time: "12:00" }, { id: "a4", location: "zweetclub", weekday: 5, start_time: "07:00", end_time: "10:00" }, { id: "a5", location: "home", on_date: at(4, 12, 0).slice(0, 10), start_time: "13:00", end_time: "16:00" }],
    notes: [{ id: "n1", message: "Mieke verplaatste 22/12 10:30 naar 23/12 10:30", created_at: t.toISOString() }],
    packs: [], settings: { min_notice_hours: 24 },
    health: { recovery: 74, hrv: 68, rhr: 52, sleep: "7u 12m", strain: 11.4 }, healthDays: [74, 58, 81, 33, 66, 49, 70].map((r, i) => ({ day: new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), recovery: r })) };
}
/* ---------- kerncijfers bovenaan ---------- */
function pageHead(t1, t2, k) {
  return `<header class="phead"><h1>${esc(t1)}<br>${esc(t2)}</h1><div class="kpis">${k.map(x => `<div class="kpi"><span class="kpi-i">${x.i}</span><div><b>${x.v}${x.tag ? `<em class="${x.warn ? "warn" : ""}">${esc(x.tag)}</em>` : ""}</b><small>${esc(x.l)}</small></div></div>`).join("")}</div></header>`;
}
const weekStart = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
function weekCount(d = new Date()) { const w0 = weekStart(d); w0.setHours(0, 0, 0, 0); const w1 = addDays(w0, 7), inW = x => { const t = new Date(x.starts_at); return t >= w0 && t < w1; };
  return S.data.bookings.filter(b => b.status !== "cancelled" && inW(b)).length + S.data.busy.filter(x => x.location && !x.ignored && inW(x)).length; }
const lowCards = () => S.data.clients.filter(c => c.billing === "card12" && (S.data.credits[c.id] ?? 0) <= 2);
const clientOf = id => S.data.clients.find(c => c.id === id) || { name: "Onbekend" };
/* ---------- JARVIS OS · licht HUD ---------- */
const LOGO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 5h18l-9 15z" stroke="var(--blue)"/><path d="M7.5 7.5h9L12 15z" fill="var(--blue-soft)"/></svg>`;
function render() {
  const app = $("#app");
  if (!PREVIEW && !S.me) { app.innerHTML = topbar(false) + loginView(); mountOrb(); return; }
  if (!S.data) { app.innerHTML = topbar(false) + `<main class="login"><p class="note">Even laden…</p></main>`; return; }
  const v = { vandaag: today, boekingen: bookingsView, klanten: clientsView, meer: moreView }[S.view] || today;
  app.innerHTML = topbar(true) + `<div class="layout"><aside class="rail">${nav()}${sysPanel()}</aside><main>${PREVIEW ? '<p class="banner">VOORBEELD · verzonnen gegevens</p>' : ""}${v()}</main></div>${drawer()}`;
  mountOrb(); mountVoice(); loadWeather();
}
function topbar(full) {
  return `<header class="topbar"><div class="topbar-in"><div class="os">JARVIS OS<small>v1.0 · ${esc(S.me?.email || (PREVIEW ? "voorbeeld" : "Thomas"))}</small></div>
    <a class="logo" href="#vandaag">${LOGO}JARVIS</a>
    <div class="when"><span class="mono" id="clock">${hm(new Date())}</span><small class="cap">${esc(fmt(new Date(), { weekday: "long", day: "numeric", month: "long" }))}</small></div></div></header>`;
}
function nav() {
  const t = (k, icon, l) => `<a href="#${k}" ${S.view === k ? 'aria-current="page"' : ""}>${icon}<span>${l}</span></a>`;
  return `<nav class="tabs" aria-label="Onderdelen">${t("vandaag", I.orb, "Dashboard")}${t("boekingen", I.cal, "Boekingen")}${t("klanten", I.people, "Klanten")}${t("meer", I.more, "Instellingen")}</nav>`;
}
function sysPanel() {
  const h = S.data?.health, r = h?.recovery;
  const word = r == null ? "WACHT OP WHOOP" : r >= 67 ? "OPTIMAAL" : r >= 34 ? "GEMATIGD" : "HERSTEL NODIG";
  return `<section class="panel sys"><div class="ph"><h2>Systeemstatus</h2></div><div class="big ${r == null ? "" : r >= 67 ? "" : r >= 34 ? "mid" : "low"}" style="${r == null ? "font-size:15px;color:var(--muted)" : ""}">${word}</div>
    <div class="gauge" style="margin:12px auto 0">${ring(r ?? 0, r != null && r < 34)}<div class="v"><b>${r ?? "–"}${r != null ? "%" : ""}</b><span>herstel</span></div></div></section>`;
}
let ringN = 0;
function ring(p, low) {
  const gid = "rg" + (++ringN), r = 52, len = 2 * Math.PI * r; let t = "";
  for (let n = 0; n < 60; n++) { const a = n / 60 * 2 * Math.PI - Math.PI / 2, big = n % 5 === 0; t += `<line x1="${66 + 60 * Math.cos(a)}" y1="${66 + 60 * Math.sin(a)}" x2="${66 + (big ? 64 : 62.5) * Math.cos(a)}" y2="${66 + (big ? 64 : 62.5) * Math.sin(a)}" stroke="rgba(18,41,58,${big ? .35 : .15})" stroke-width="1"/>`; }
  return `<svg viewBox="0 0 132 132" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3e9e9a"/><stop offset="1" stop-color="#ee7a2e"/></linearGradient></defs>${t}
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="rgba(18,41,58,.07)" stroke-width="7"/>
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="${low ? "var(--red)" : `url(#${gid})`}" stroke-width="7" stroke-linecap="round" transform="rotate(-90 66 66)" stroke-dasharray="${len * p / 100} ${len}"/>
    <circle cx="66" cy="66" r="42" fill="none" stroke="rgba(201,72,26,.18)" stroke-width="1" stroke-dasharray="2 4"/></svg>`;
}
function rings() {
  let t = "";
  for (let n = 0; n < 120; n++) { const a = n / 120 * 2 * Math.PI, big = n % 10 === 0; t += `<line x1="${50 + 47 * Math.cos(a)}" y1="${50 + 47 * Math.sin(a)}" x2="${50 + (big ? 50 : 48.6) * Math.cos(a)}" y2="${50 + (big ? 50 : 48.6) * Math.sin(a)}" stroke="rgba(201,72,26,${big ? .7 : .3})" stroke-width="${big ? .5 : .3}"/>`; }
  return `<svg class="rings" viewBox="0 0 100 100" aria-hidden="true"><g class="spin">${t}</g>
    <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(201,72,26,.35)" stroke-width=".35"/>
    <g class="spin2"><circle cx="50" cy="50" r="40.5" fill="none" stroke="rgba(62,158,154,.55)" stroke-width=".8" stroke-dasharray="14 6 3 6"/></g>
    <circle cx="50" cy="50" r="36" fill="none" stroke="rgba(201,72,26,.15)" stroke-width=".3"/>
    <path d="M50 3.5v3M50 93.5v3M3.5 50h3M93.5 50h3" stroke="var(--blue)" stroke-width=".7"/></svg>`;
}
function todayItems(k = dayKey(new Date())) {
  const b = S.data.bookings.filter(x => dayKey(x.starts_at) === k && x.status === "booked").map(x => ({ id: x.id, t: x.starts_at, e: x.ends_at, title: clientOf(x.client_id).name, loc: x.location, client: clientOf(x.client_id) }));
  const y = S.data.busy.filter(x => dayKey(x.starts_at) === k && !x.ignored).map(x => ({ t: x.starts_at, e: x.ends_at, title: x.title, src: x.location ? null : (x.source === "google" ? "privé" : x.source), loc: x.location || null, agenda: true }));
  return b.concat(y).sort((a, c) => new Date(a.t) - new Date(c.t));
}
function calendar() {
  const now = new Date(), y = +fmt(now, { year: "numeric" }), m = +fmt(now, { month: "numeric" }) - 1;
  const first = new Date(Date.UTC(y, m, 1, 12)), start = (first.getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0, 12)).getUTCDate();
  const sel = S.day || dayKey(now), todayK = dayKey(now);
  let cells = ["ma", "di", "wo", "do", "vr", "za", "zo"].map(d => `<span>${d}</span>`).join("");
  for (let i = 0; i < start; i++) cells += `<button class="out" disabled></button>`;
  for (let d = 1; d <= days; d++) { const k = dayKey(new Date(Date.UTC(y, m, d, 12))), has = todayItems(k).length;
    cells += `<button data-a="day" data-v="${k}" class="${k === todayK ? "today" : ""} ${has ? "has" : ""}" aria-pressed="${k === sel}">${d}</button>`; }
  return `<div class="cal">${cells}</div>`;
}
function weekChart() {
  const cols = []; let max = 1;
  for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() + i); const n = todayItems(dayKey(d)).length; max = Math.max(max, n); cols.push([fmt(d, { weekday: "short" }).replace(".", ""), n]); }
  const W = 300, H = 120, bw = 22, gap = (W - 7 * bw) / 6;
  const pts = cols.map(([, n], i) => [i * (bw + gap) + bw / 2, H - 18 - (n / max) * (H - 36)]);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Sessies per dag, komende zeven dagen">
    ${[0, 1, 2].map(g => `<line x1="0" x2="${W}" y1="${18 + g * (H - 36) / 2}" y2="${18 + g * (H - 36) / 2}" stroke="rgba(18,41,58,.07)"/>`).join("")}
    ${cols.map(([l, n], i) => `<rect x="${i * (bw + gap)}" y="${H - 18 - (n / max) * (H - 36)}" width="${bw}" height="${(n / max) * (H - 36)}" rx="3" fill="url(#bar)"/><text x="${i * (bw + gap) + bw / 2}" y="${H - 4}" text-anchor="middle">${l}</text>${n ? `<text x="${i * (bw + gap) + bw / 2}" y="${H - 22 - (n / max) * (H - 36)}" text-anchor="middle" style="fill:var(--ink)">${n}</text>` : ""}`).join("")}
    <polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="#b3261e" stroke-width="1.4" stroke-linejoin="round" opacity=".7"/>
    <defs><linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3e9e9a"/><stop offset="1" stop-color="rgba(201,72,26,.25)"/></linearGradient></defs></svg>`;
}
const WX = { 0: ["Helder", "sun"], 1: ["Vooral helder", "sun"], 2: ["Half bewolkt", "cloudsun"], 3: ["Bewolkt", "cloud"], 45: ["Mist", "cloud"], 48: ["Mist", "cloud"], 51: ["Motregen", "rain"], 53: ["Motregen", "rain"], 55: ["Motregen", "rain"], 61: ["Lichte regen", "rain"], 63: ["Regen", "rain"], 65: ["Zware regen", "rain"], 71: ["Sneeuw", "snow"], 73: ["Sneeuw", "snow"], 75: ["Sneeuw", "snow"], 80: ["Buien", "rain"], 81: ["Buien", "rain"], 82: ["Zware buien", "rain"], 95: ["Onweer", "rain"] };
const WXI = { sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/>', cloudsun: '<path d="M8 18h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 18z"/><path d="M8.5 4.5v1.5M4 9h1.5M5.3 5.8l1 1"/>', rain: '<path d="M7 15h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>', snow: '<path d="M7 15h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 15z"/><path d="M8 19h.01M12 20h.01M16 19h.01"/>' };
function weatherBody() {
  const w = S.wx;
  if (!w) return '<p class="empty-line">Weer laden…</p>';
  if (w.error) return '<p class="empty-line">Het weer kon niet geladen worden.</p>';
  const [txt, ico] = WX[w.code] || ["", "cloud"];
  return `<div class="weather"><svg class="wx-ico i" viewBox="0 0 24 24">${WXI[ico]}</svg><div><div class="t">${Math.round(w.temp)}<sup>°C</sup></div><div class="desc">${txt} · Gent</div></div></div>
    <div class="wx-days">${w.days.map(d => `<div><small>${esc(d.d)}</small>${Math.round(d.max)}° / ${Math.round(d.min)}°</div>`).join("")}</div>`;
}
async function loadWeather() {
  if (S.view !== "vandaag" || S.wxLoading || (S.wx && Date.now() - S.wx.at < 30 * 60000)) return;
  if (PREVIEW) { S.wx = { at: Date.now(), temp: 6, code: 2, days: ["za", "zo", "ma", "di", "wo"].map((d, i) => ({ d, max: 7 + i % 3, min: 2 + i % 2 })) }; const el = $("#wx"); if (el) el.innerHTML = weatherBody(); return; }
  S.wxLoading = true;
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=51.05&longitude=3.72&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FBrussels&forecast_days=6");
    const j = await r.json();
    S.wx = { at: Date.now(), temp: j.current.temperature_2m, code: j.current.weather_code, days: j.daily.time.slice(1, 6).map((t, i) => ({ d: fmt(t + "T12:00:00", { weekday: "short" }).replace(".", ""), max: j.daily.temperature_2m_max[i + 1], min: j.daily.temperature_2m_min[i + 1] })) };
  } catch { S.wx = { at: Date.now(), error: true }; }
  S.wxLoading = false; const el = $("#wx"); if (el) el.innerHTML = weatherBody();
}
function today() {
  const k = S.day || dayKey(new Date()), items = todayItems(k), now = Date.now(), isToday = k === dayKey(new Date());
  const left = items.filter(x => new Date(x.e) > now);
  const h = S.data.health, r = h?.recovery;
  const meter = (lbl, val, w, low) => `<div class="meter ${low ? "low" : ""}"><span>${lbl}</span><b>${val}</b><i style="--w:${Math.round(w * 100)}%"></i></div>`;
  const body = `<section class="panel"><div class="ph"><h2>Lichaam</h2><small>WHOOP</small></div>${h ? `<div class="body-p"><div class="gauge">${ring(r, r < 34)}<div class="v"><b>${r}%</b><span>herstel</span></div></div><div class="meters">
      ${meter("Slaap", esc(h.sleep), Math.min(1, parseInt(h.sleep) / 8), parseInt(h.sleep) < 6)}${meter("HRV", h.hrv + " ms", Math.min(1, h.hrv / 100))}${meter("Rusthartslag", h.rhr + " bpm", Math.min(1, (90 - h.rhr) / 50))}${meter("Strain", h.strain, h.strain / 21)}</div></div>`
    : '<p class="empty-line">Zodra Whoop gekoppeld is, zie je hier herstel, slaap, HRV en strain.</p>'}${trend()}</section>`;
  const core = `<section class="panel core"><div class="ph" style="width:100%"><h2>Jarvis-kern</h2><small id="state">${S.voiceOk === true ? "ONLINE" : PREVIEW ? "VOORBEELD" : "STAND-BY"}</small></div>
    <button class="reactor" id="dial" aria-label="Praat met Jarvis">${rings()}<canvas id="orb"></canvas></button>
    <p class="say dim" id="say">Tik op de kern of de microfoon en stel je vraag.</p>
    <div class="core-stats"><div><small>Brein</small><b>Claude</b></div><div><small>Stem</small><b>ElevenLabs</b></div><div><small>Vandaag</small><b>${left.length} open</b></div></div></section>`;
  const wx = `<section class="panel"><div class="ph"><h2>Weer</h2><small>GENT</small></div><div id="wx">${weatherBody()}</div></section>`;
  const tl = items.length ? `<div class="timeline">${items.map(x => { const past = new Date(x.e) < now, cur = isToday && !past && x === left[0];
      return `<div class="tl ${past ? "past" : ""} ${cur ? "now" : ""}"><time>${hm(x.t)}</time><div><b>${esc(x.title)}</b><small>tot ${hm(x.e)}</small></div><span class="where ${x.loc || "extern"}">${x.loc ? LOC[x.loc] : esc(x.src || "")}</span></div>`; }).join("")}</div>`
    : '<p class="empty-line">Niets gepland op deze dag.</p>';
  const agenda = `<section class="panel"><div class="ph"><h2>Agenda</h2><small class="cap">${esc(fmt(new Date(), { month: "long", year: "numeric" }).toUpperCase())}</small></div>${calendar()}</section>`;
  const dayP = `<section class="panel"><div class="ph"><h2>${isToday ? "Vandaag" : esc(fmt(k.split("/").reverse().join("-") + "T12:00:00", { weekday: "long", day: "numeric", month: "short" }))}</h2><small>${items.length} SESSIES</small></div>${tl}</section>`;
  const voice = `<section class="panel voice-p"><div class="ph" style="width:100%"><h2>Spraak</h2><small>NL-BE</small></div><div class="wavebars" id="bars">${Array.from({ length: 36 }, () => "<i></i>").join("")}</div>
    <button class="mic" id="mic" aria-label="Spreek je vraag in">${I.mic}</button><span class="note">Tik om te spreken</span>
    <form class="ask" id="ask"><input type="text" id="q" placeholder="Of typ je vraag" autocomplete="off" aria-label="Vraag aan Jarvis"><button class="go" aria-label="Verstuur">${I.arrow}</button></form></section>`;
  const week = `<section class="panel"><div class="ph"><h2>Komende week</h2><small>SESSIES PER DAG</small></div>${weekChart()}</section>`;
  const low = S.data.clients.filter(c => c.billing === "card12" && (S.data.credits[c.id] ?? 0) <= 2);
  const alerts = `<section class="panel"><div class="ph"><h2>Meldingen</h2><small>${S.data.notes.length + low.length}</small></div><div class="alerts">
    ${S.data.notes.map(n => `<p><span>${esc(n.message)}</span><time>${esc(fmt(n.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</time></p>`).join("")}
    ${low.map(c => `<p><span>Beurtenkaart van ${esc(c.name)} bijna op</span><span class="badge warn">${S.data.credits[c.id] ?? 0} over</span></p>`).join("")}
    ${!S.data.notes.length && !low.length ? '<p><span class="empty-line">Alles rustig. Verplaatst een klant een sessie, dan zie je dat hier.</span></p>' : ""}</div>
    ${S.data.notes.length && !PREVIEW ? '<div class="actions" style="margin-top:10px"><button class="btn small" data-a="readall">Gelezen</button></div>' : ""}</section>`;
  const st = (t, b, on) => `<p><span><b>${t}</b></span><span class="badge ${on ? "on" : ""}">${b}</span></p>`;
  const links = `<section class="panel"><div class="ph"><h2>Koppelingen</h2></div><div class="status">${st("Stem en brein", S.voiceOk === true ? "ACTIEF" : "SLEUTELS NODIG", S.voiceOk === true)}${st("Agenda en Clubplanner", S.data.settings?.google_connected_at ? "ACTIEF" : "KOPPELEN", !!S.data.settings?.google_connected_at)}${st("Whoop", S.data.settings?.whoop_connected_at ? "ACTIEF" : "KOPPELEN", !!S.data.settings?.whoop_connected_at)}${st("Garmin", "FASE 2")}</div></section>`;
  const kp = [{ i: I.cal, v: items.filter(x => x.loc).length, l: isToday ? "Afspraken vandaag" : "Afspraken die dag" }, { i: I.clock, v: weekCount(), l: "Sessies deze week" }, { i: I.card, v: low.length, l: "Kaarten bijna op", warn: low.length > 0, tag: low.length ? "actie" : "" }, { i: I.heart, v: r != null ? r + "%" : "–", l: "Herstel" }];
  return `${pageHead(greet() + ",", "Thomas", kp)}<div class="hud">${body}${core}${wx}${agenda}${dayP}${voice}${week}${alerts}${links}</div>`;
}
let barsRaf = 0;
function mountVoice() {
  const bars = [...document.querySelectorAll("#bars i")]; if (!bars.length) return;
  cancelAnimationFrame(barsRaf);
  const tick = t => {
    if (!bars[0].isConnected) return;
    const lvl = orb ? orb.level : 0, st = orb ? orb.state : "idle";
    bars.forEach((b, i) => { const base = st === "idle" ? 0.12 : 0.25; const v = base + lvl * 1.6 * Math.abs(Math.sin(t / 180 + i * .6)) + (st === "listening" ? .25 * Math.abs(Math.sin(t / 120 + i)) : 0) + .06 * Math.sin(t / 600 + i * .9);
      b.style.setProperty("--h", Math.max(4, Math.min(56, v * 56)) + "px"); });
    barsRaf = requestAnimationFrame(tick);
  };
  barsRaf = requestAnimationFrame(tick);
}
function movePill() {}
function miniDial(left, size = 12) {
  const r = 44, len = 2 * Math.PI * r, f = size ? Math.max(0, Math.min(1, left / size)) : 0, low = left <= 2;
  let t = ""; for (let n = 0; n < 12; n++) { const a = n / 12 * 2 * Math.PI - Math.PI / 2; t += `<line x1="${50 + 47 * Math.cos(a)}" y1="${50 + 47 * Math.sin(a)}" x2="${50 + 50 * Math.cos(a)}" y2="${50 + 50 * Math.sin(a)}" stroke="rgba(18,41,58,.25)" stroke-width=".8"/>`; }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(18,41,58,.08)" stroke-width="2"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${low ? "var(--signal)" : "url(#bz)"}" stroke-width="2.4" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${len * f} ${len}"/>${t}</svg>`;
}
const GOLD_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3e9e9a"/><stop offset="1" stop-color="#ee7a2e"/></linearGradient></defs></svg>`;
const LOCC = { home: "home", zweetclub: "zweetclub", venice: "venice" };
function calEvents(from, to) {
  const f = S.cal.f, ev = [];
  for (const b of S.data.bookings) { if (b.status === "cancelled") continue; const t = new Date(b.starts_at); if (t < from || t >= to) continue; if (f !== "all" && f !== b.location) continue;
    ev.push({ id: b.id, t: b.starts_at, e: b.ends_at, title: clientOf(b.client_id).name, loc: b.location, cls: b.location, done: b.status === "done" }); }
  for (const x of S.data.busy) { const t = new Date(x.starts_at); if (t < from || t >= to || x.ignored) continue; const loc = x.location || null;
    if (f !== "all" && !(f === "extern" ? !loc : f === loc)) continue;
    ev.push({ t: x.starts_at, e: x.ends_at, title: x.title, loc, cls: x.source === "jarvis" ? "extern blocked" : loc ? loc + " agenda" : "extern" }); }
  return ev.sort((a, c) => new Date(a.t) - new Date(c.t));
}
function weekView() {
  const w0 = weekStart(S.cal.anchor), lo = 7, hi = 21, H = 46, todayK = dayKey(new Date());
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(w0, i));
  const hrs = Array.from({ length: hi - lo }, (_, i) => `<span style="top:${i * H}px">${String(lo + i).padStart(2, "0")}:00</span>`).join("");
  const cols = days.map(d => { const k = dayKey(d), s0 = new Date(d); s0.setHours(0, 0, 0, 0); const ev = calEvents(s0, addDays(s0, 1));
    const now = new Date(), nowTop = (now.getHours() + now.getMinutes() / 60 - lo) * H;
    const iso = ((d.getDay() + 6) % 7) + 1, ymd = k.split("/").reverse().join("-");
    const blocks = S.data.avail.filter(a => (a.on_date ? a.on_date === ymd : a.weekday === iso) && (S.cal.f === "all" || S.cal.f === a.location)).map(a => { const [h1, m1] = String(a.start_time).split(":").map(Number), [h2, m2] = String(a.end_time).split(":").map(Number);
      return `<i class="open ${a.location}" style="top:${(h1 + m1 / 60 - lo) * H}px;height:${(h2 + m2 / 60 - h1 - m1 / 60) * H}px" title="Open voor klanten"></i>`; }).join("");
    return `<div class="wk-col ${k === todayK ? "today" : ""}">${blocks}${ev.map(x => { const st = new Date(x.t), en = new Date(x.e), top = (st.getHours() + st.getMinutes() / 60 - lo) * H, h = Math.max(22, (en - st) / 36e5 * H - 3);
      return `<div class="ev ${x.cls} ${x.done ? "done" : ""}" style="top:${Math.max(0, top)}px;height:${h}px"><b>${esc(x.title)}</b><small>${hm(x.t)}</small></div>`; }).join("")}${k === todayK && nowTop > 0 && nowTop < (hi - lo) * H ? `<i class="now" style="top:${nowTop}px"></i>` : ""}</div>`; }).join("");
  const heads = days.map(d => `<div class="wk-h ${dayKey(d) === todayK ? "today" : ""}"><small>${esc(fmt(d, { weekday: "short" }).replace(".", ""))}</small><b>${fmt(d, { day: "numeric" })}</b></div>`).join("");
  return `<div class="wk-scroll"><div class="wk"><div class="wk-heads"><span></span>${heads}</div><div class="wk-body" style="height:${(hi - lo) * H}px"><div class="wk-hrs">${hrs}</div>${cols}</div></div></div>`;
}
function monthView() {
  const a = S.cal.anchor, first = new Date(a.getFullYear(), a.getMonth(), 1, 12), start = weekStart(first), todayK = dayKey(new Date());
  let cells = ["ma", "di", "wo", "do", "vr", "za", "zo"].map(d => `<span class="mo-d">${d}</span>`).join("");
  for (let i = 0; i < 42; i++) { const d = addDays(start, i); const s0 = new Date(d); s0.setHours(0, 0, 0, 0); const ev = calEvents(s0, addDays(s0, 1)), out = d.getMonth() !== a.getMonth();
    if (i >= 35 && out && d > first) break;
    cells += `<button class="mo-c ${out ? "out" : ""} ${dayKey(d) === todayK ? "today" : ""}" data-a="calday" data-v="${d.toISOString()}"><b>${d.getDate()}</b>${ev.slice(0, 3).map(x => `<i class="chip ${x.cls}">${hm(x.t)} ${esc(x.title)}</i>`).join("")}${ev.length > 3 ? `<i class="chip more">+${ev.length - 3}</i>` : ""}</button>`; }
  return `<div class="mo">${cells}</div>`;
}
function listView() {
  const s0 = new Date(); s0.setHours(0, 0, 0, 0); const ev = calEvents(s0, addDays(s0, 21)), by = {};
  for (const x of ev) (by[dayKey(x.t)] ||= []).push(x);
  const keys = Object.keys(by);
  return keys.length ? keys.map(k => `<div class="daygroup"><h3 class="cap">${esc(fmt(by[k][0].t, { weekday: "long" }))}<span>${esc(fmt(by[k][0].t, { day: "numeric", month: "long" }))}</span></h3><div class="timeline">${by[k].map(x => `<div class="tl ${new Date(x.e) < Date.now() ? "past" : ""}"><time>${hm(x.t)}</time><div><b>${esc(x.title)}</b><small>tot ${hm(x.e)}</small></div>${x.id && !PREVIEW ? `<button class="xbtn" data-a="cancel" data-v="${x.id}" aria-label="Annuleer ${esc(x.title)}">${I.x}</button>` : `<span class="where ${x.loc || x.cls.split(" ")[0]}">${LOC[x.loc || x.cls] || "Privé"}</span>`}</div>`).join("")}</div></div>`).join("")
    : '<p class="empty-line">Niets gepland in de komende drie weken.</p>';
}
function bookingsView() {
  const m = S.cal.mode, a = S.cal.anchor;
  const title = m === "week" ? (() => { const w0 = weekStart(a), w6 = addDays(w0, 6); return `${fmt(w0, { day: "numeric" })}${w0.getMonth() !== w6.getMonth() ? " " + fmt(w0, { month: "short" }) : ""} – ${fmt(w6, { day: "numeric", month: "long", year: "numeric" })}`; })()
    : m === "maand" ? fmt(a, { month: "long", year: "numeric" }) : "Komende drie weken";
  const pill = (v, l) => `<button class="fpill ${v} ${S.cal.f === v ? "on" : ""}" data-a="calf" data-v="${v}">${v !== "all" ? "<i></i>" : ""}${l}</button>`;
  const seg = ["week", "maand", "lijst"].map(x => `<button class="${m === x ? "on" : ""}" data-a="calmode" data-v="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join("");
  const s0 = new Date(); s0.setHours(0, 0, 0, 0); const todayEv = S.data.bookings.filter(b => b.status !== "cancelled" && dayKey(b.starts_at) === dayKey(new Date()));
  const doneN = todayEv.filter(b => b.status === "done").length;
  const todo = todayEv.length ? todayEv.map(b => `<label class="todo ${b.status === "done" ? "is-done" : ""}"><input type="checkbox" data-a="done" data-v="${b.id}" ${b.status === "done" ? "checked" : ""} ${PREVIEW ? "disabled" : ""}><span><b>${esc(clientOf(b.client_id).name)}</b><small>${hm(b.starts_at)} · ${LOC[b.location]}</small></span><i class="dot ${b.location}"></i></label>`).join("") : '<p class="empty-line">Geen sessies vandaag.</p>';
  const opts = S.data.clients.filter(c => c.active !== false).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const add = opts ? `<form class="form" data-form="booking"><label class="field">Klant<select name="client">${opts}</select></label>
    <div class="two"><label class="field">Datum<input type="date" name="date" required></label><label class="field">Uur<input type="time" name="time" step="900" required></label></div>
    <label class="check"><input type="checkbox" name="weekly"> Elke week, 8 weken lang</label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Sessie inplannen</button></div></form>` : '<p class="empty-line">Voeg eerst een klant toe.</p>';
  const toMin = t => { const [h, mm] = String(t).split(":").map(Number); return h * 60 + mm; }, lo = 7 * 60, hi = 21 * 60;
  const weekly = S.data.avail.filter(x => !x.on_date), once = S.data.avail.filter(x => x.on_date && x.on_date >= new Date().toISOString().slice(0, 10));
  const cols = [1, 2, 3, 4, 5, 6, 7].map(d => `<div class="col">${weekly.filter(x => x.weekday === d).map(x => `<i class="blk ${x.location}" style="top:${(toMin(x.start_time) - lo) / (hi - lo) * 100}%;height:${(toMin(x.end_time) - toMin(x.start_time)) / (hi - lo) * 100}%"></i>`).join("")}<span>${DAYS[d].slice(0, 2)}</span></div>`).join("");
  const row = x => `<p><b class="cap">${x.on_date ? esc(fmt(x.on_date + "T12:00:00", { weekday: "short", day: "numeric", month: "short" })) : esc(DAYS[x.weekday])}</b> ${esc(String(x.start_time).slice(0, 5))} tot ${esc(String(x.end_time).slice(0, 5))}<span class="where ${x.location}">${LOC[x.location]}</span>${PREVIEW ? "" : `<button class="xbtn" data-a="delavail" data-v="${x.id}" aria-label="Verwijder blok">${I.x}</button>`}</p>`;
  const av = (weekly.length ? `<h3 class="bh">Elke week</h3>${weekly.map(row).join("")}` : "") + (once.length ? `<h3 class="bh">Eenmalig</h3>${once.map(row).join("")}` : "") || '<p class="empty-line">Nog geen blokken. Klanten kunnen dan niet zelf verplaatsen.</p>';
  const avForm = `<form class="form" data-form="avail" style="margin-top:16px"><div class="seg wide" role="radiogroup"><label><input type="radio" name="rep" value="week" checked><span>Elke week</span></label><label><input type="radio" name="rep" value="once"><span>Eén keer</span></label></div>
    <div class="two"><label class="field">Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label class="field rep-week">Dag<select name="weekday">${DAYS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join("")}</select></label><label class="field rep-once">Datum<input type="date" name="on_date"></label></div>
    <div class="two"><label class="field">Van<input type="time" name="start" value="09:00" step="900"></label><label class="field">Tot<input type="time" name="end" value="12:00" step="900"></label></div>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Blok toevoegen</button></div></form>`;
  const myBlocks = S.data.busy.filter(x => x.source === "jarvis" && new Date(x.ends_at) > Date.now());
  const blockList = myBlocks.length ? `<div class="blocks" style="margin-top:4px">${myBlocks.map(x => { const whole = hm(x.starts_at) === "00:00" && hm(x.ends_at) === "00:00", last = new Date(new Date(x.ends_at).getTime() - 1);
    const when = whole ? (dayKey(x.starts_at) === dayKey(last) ? "hele dag" : "t/m " + fmt(last, { weekday: "short", day: "numeric", month: "short" })) : hm(x.starts_at) + " tot " + (dayKey(x.starts_at) === dayKey(x.ends_at) ? hm(x.ends_at) : fmt(x.ends_at, { day: "numeric", month: "short" }) + " " + hm(x.ends_at));
    return `<p><b class="cap">${esc(fmt(x.starts_at, { weekday: "short", day: "numeric", month: "short" }))}</b> ${esc(when)}<span class="note" style="margin-left:auto">${esc(x.title)}</span>${PREVIEW ? "" : `<button class="xbtn" data-a="delblock" data-v="${x.id}" aria-label="Verwijder blokkering">${I.x}</button>`}</p>`; }).join("")}</div>` : "";
  const blockForm = `<form class="form" data-form="block"><div class="two"><label class="field">Van datum<input type="date" name="d1" required></label><label class="field">Tot en met<input type="date" name="d2"></label></div>
    <label class="check"><input type="checkbox" name="allday" checked> Hele dag</label>
    <div class="two"><label class="field">Van<input type="time" name="t1" value="09:00" step="900"></label><label class="field">Tot<input type="time" name="t2" value="12:00" step="900"></label></div>
    <label class="field">Reden, alleen voor jou<input type="text" name="title" placeholder="Bijvoorbeeld vakantie"></label>
    <div class="actions"><button class="btn" ${PREVIEW ? "disabled" : ""}>Tijd blokkeren</button></div></form>`;
  const openH = weekly.reduce((n, x) => n + (toMin(x.end_time) - toMin(x.start_time)) / 60, 0);
  const kp = [{ i: I.cal, v: todayEv.length + S.data.busy.filter(x => x.location && !x.ignored && dayKey(x.starts_at) === dayKey(new Date())).length, l: "Sessies vandaag" }, { i: I.clock, v: weekCount(a), l: m === "week" ? "Deze week in beeld" : "Sessies deze week" }, { i: I.bolt, v: Math.round(openH) + "u", l: "Open voor klanten per week" }];
  return `${pageHead("Planning", "en boekingen", kp)}
    <div class="filters">${pill("all", "Alles")}${pill("home", "Aan huis")}${pill("zweetclub", "Zweetclub")}${pill("venice", "Venice Beach")}${pill("extern", "Agenda")}</div>
    <div class="grid2 plan"><section class="panel planner"><div class="ptool"><h2 class="cap ptitle">${esc(title)}</h2><div class="pnav">${m !== "lijst" ? `<button class="round" data-a="calnav" data-v="-1" aria-label="Vorige">${I.left}</button><button class="btn small" data-a="calnav" data-v="0">Vandaag</button><button class="round" data-a="calnav" data-v="1" aria-label="Volgende">${I.right}</button>` : ""}<div class="seg">${seg}</div></div></div>
      ${m === "week" ? weekView() : m === "maand" ? monthView() : listView()}</section>
    <div class="side"><section class="panel"><div class="ph"><h2>Vandaag</h2><small>${doneN}/${todayEv.length} GEDAAN</small></div><p class="sub">Vink een sessie af als ze gegeven is. Dan telt ze mee voor de beurtenkaart.</p><div class="todos">${todo}</div></section>
      <section class="panel"><h2>Nieuwe sessie</h2>${add}</section>
      <section class="panel"><h2>Open blokken</h2><p class="sub">Alleen binnen deze blokken kunnen klanten zelf verplaatsen, tot ${S.data.settings.min_notice_hours || 24} uur vooraf. Uren met een sessie die je zelf inplant, zijn meteen bezet. Rond huisbezoeken blijft 30 minuten reistijd vrij.</p>
      <div class="weekbar" aria-label="Wekelijkse blokken per weekdag, van 7 tot 21 uur">${cols}</div><div class="blocks">${av}</div>${avForm}</section>
      <section class="panel"><h2>Tijd blokkeren</h2><p class="sub">Vakantie, privé of een workshop. Klanten kunnen in die tijd niets boeken of verplaatsen.</p>${blockList}${blockForm}</section></div></div>`;
}
function portalUrl(c) { return new URL(`boek.html?t=${c.link_token}`, location.href).href; }
function nextOf(id) { const b = S.data.bookings.find(x => x.client_id === id && x.status === "booked" && new Date(x.starts_at) > Date.now()); return b ? b.starts_at : null; }
function clientsView() {
  const cs = S.data.clients, low = lowCards();
  const cols = [
    { k: "low", t: "Kaart bijna op", c: "red", list: low },
    { k: "card", t: "Beurtenkaart", c: "teal", list: cs.filter(c => c.billing === "card12" && !low.includes(c)) },
    { k: "month", t: "Per maand", c: "orange", list: cs.filter(c => c.billing === "monthly") },
    { k: "gym", t: "Via de gym", c: "white", list: cs.filter(c => c.billing !== "card12" && c.billing !== "monthly") }];
  const card = c => { const n = nextOf(c.id), left = S.data.credits[c.id];
    return `<button class="kcard" data-a="open" data-v="${c.id}"><small>${n ? "Volgende " + esc(fmt(n, { weekday: "short", day: "numeric", month: "short" })) + " " + hm(n) : "Geen sessie gepland"}</small><b>${esc(c.name)}</b><span class="kmeta">${LOC[c.location]}${c.billing === "card12" ? `<em>${left ?? 0} over</em>` : ""}</span></button>`; };
  const board = `<div class="board">${cols.map(col => `<div class="kcol ${col.c}"><div class="khead"><i></i><b>${col.t}</b><span>${col.list.length}</span></div>${col.list.map(card).join("") || '<p class="empty-line">Niemand</p>'}</div>`).join("")}</div>`;
  const people = cs.map(c => { const left = S.data.credits[c.id] ?? 0;
    return `<button class="person" data-a="open" data-v="${c.id}"><span class="mini">${c.billing === "card12" ? miniDial(left) : miniDial(0)}<b>${c.billing === "card12" ? left : esc((c.name || "?").trim().charAt(0).toUpperCase())}</b></span><strong>${esc(c.name)}</strong><small>${LOC[c.location]}${c.billing === "card12" ? ", beurten over" : c.billing === "monthly" ? ", per maand" : ""}</small></button>`; }).join("");
  const form = `<form class="form" data-form="client"><label class="field">Naam<input type="text" name="name" required></label>
    <div class="two"><label class="field">Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label class="field">Betaling<select name="billing"><option value="card12">Kaart van 12</option><option value="monthly">Per maand</option><option value="none">Via de gym</option></select></label></div>
    <label class="field">Adres voor huisbezoeken<input type="text" name="address"></label><label class="field">E-mail<input type="email" name="email"></label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Klant toevoegen</button></div></form>`;
  const openCredits = cs.filter(c => c.billing === "card12").reduce((n, c) => n + Math.max(0, S.data.credits[c.id] ?? 0), 0);
  const kp = [{ i: I.people, v: cs.length, l: "Klanten" }, { i: I.card, v: openCredits, l: "Open beurten op kaarten" }, { i: I.bolt, v: low.length, l: "Kaarten bijna op", warn: low.length > 0, tag: low.length ? "actie" : "" }];
  const seg = ["bord", "lijst"].map(x => `<button class="${S.cview === x ? "on" : ""}" data-a="cview" data-v="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join("");
  return `${GOLD_DEFS}${pageHead("Klanten", "en beurten", kp)}
    <section class="panel"><div class="ptool"><h2>Overzicht</h2><div class="pnav"><button class="btn small primary" data-a="newclient">${I.plus}Nieuwe klant</button><div class="seg">${seg}</div></div></div>
      ${S.cview === "bord" ? board : `<div class="people">${people}</div>`}</section>
    <section class="panel" id="newclient" style="max-width:640px"><h2>Nieuwe klant</h2>${form}</section>`;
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
function whoopRow() {
  const g = S.data.settings || {}, on = !!g.whoop_connected_at;
  const sub = on ? (g.whoop_error ? (g.whoop_error === "expired" ? "De toegang is verlopen. Koppel opnieuw." : "Bijwerken lukte niet de laatste keer.") : `Gekoppeld${g.whoop_synced_at ? ", bijgewerkt om " + hm(g.whoop_synced_at) : ""}`) : "Herstel, slaap, HRV en strain op je dashboard. Jarvis leest alleen.";
  const btns = PREVIEW ? "" : on ? `<div class="actions" style="margin-top:8px"><button class="btn small" data-a="wsync">Nu bijwerken</button><button class="btn small danger" data-a="wdisconnect">Ontkoppelen</button></div>` : `<div class="actions" style="margin-top:8px"><button class="btn small primary" data-a="wconnect">Koppel Whoop</button></div>`;
  return `<p style="flex-wrap:wrap"><span><b>Whoop</b><small>${sub}</small>${btns}</span><span class="badge ${on && !g.whoop_error ? "on" : g.whoop_error ? "warn" : ""}">${on ? (g.whoop_error ? "Let op" : "Actief") : "Niet gekoppeld"}</span></p>`;
}
function googleRow() {
  const g = S.data.settings || {}, on = !!g.google_connected_at;
  const sub = on ? (g.google_error ? (g.google_error === "expired" ? "De toegang is verlopen. Koppel opnieuw." : "Bijwerken lukte niet de laatste keer.") : `${esc(g.google_email || "Gekoppeld")}${g.google_synced_at ? ", bijgewerkt om " + hm(g.google_synced_at) : ""}`) : "Je afspraken en Clubplanner-lessen in de planning. Jarvis leest alleen.";
  const btns = PREVIEW ? "" : on ? `<div class="actions" style="margin-top:8px"><button class="btn small" data-a="gsync">Nu bijwerken</button><button class="btn small danger" data-a="gdisconnect">Ontkoppelen</button></div>` : `<div class="actions" style="margin-top:8px"><button class="btn small primary" data-a="gconnect">Koppel Google Agenda</button></div>`;
  return `<p style="flex-wrap:wrap"><span><b>Google Agenda en Clubplanner</b><small>${sub}</small>${btns}</span><span class="badge ${on && !g.google_error ? "on" : g.google_error ? "warn" : ""}">${on ? (g.google_error ? "Let op" : "Actief") : "Niet gekoppeld"}</span></p>`;
}
function moreView() {
  const st = (t, s, b, on) => `<p><span><b>${t}</b><small>${s}</small></span><span class="badge ${on ? "on" : ""}">${b}</span></p>`;
  return `<div class="head"><h1>Instellingen</h1></div><div class="grid2"><section class="panel"><h2>Koppelingen</h2><div class="status">
    ${st("Stem en brein", "Claude en ElevenLabs via Supabase", S.voiceOk === true ? "Actief" : "Sleutels nodig", S.voiceOk === true)}${googleRow()}${whoopRow()}${st("Garmin", "Je loopjes, fase 2", "Gepland")}</div></section>
    <div class="side">${PREVIEW ? "" : `<section class="panel"><h2>Wachtwoord</h2><form class="form" data-form="setpw"><input type="text" autocomplete="username" value="${esc(S.me?.email || "")}" hidden><label class="field">Nieuw wachtwoord, minstens 10 tekens<input type="password" name="pw" autocomplete="new-password" minlength="10" required></label><div class="actions"><button class="btn primary">Wachtwoord instellen</button></div></form><p class="note" style="margin-top:12px">Daarmee log je in de app op je beginscherm in zonder mail.</p></section>`}
    <section class="panel"><div class="actions"><a class="btn" href="privacy.html">Privacybeleid</a><a class="btn" href="../">Open MVMNT</a>${PREVIEW ? "" : '<button class="btn danger" data-a="logout">Afmelden</button>'}</div></section></div></div>`;
}
function loginView() {
  const mail = `<form class="form" data-form="mail"><input type="email" id="l-mail" placeholder="thomas@zweet.club" required autocomplete="email"><button class="btn primary" ${S.busy ? "disabled" : ""}>Stuur me een link</button></form>`;
  const code = `<p class="note">Open de nieuwste link uit je mail <b>op dit toestel, in Safari</b>. Kreeg je een code, vul die hier in.</p><form class="form" data-form="code"><input type="text" id="l-code" inputmode="numeric" placeholder="Code" autocomplete="one-time-code"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const pw = `<form class="form" data-form="pw"><input type="email" id="p-mail" placeholder="thomas@zweet.club" value="${esc(S.login.email || "thomas@zweet.club")}" required autocomplete="username"><input type="password" id="p-pw" placeholder="Wachtwoord" required autocomplete="current-password"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const body = S.login.step === "pw" ? pw : S.login.step === "mail" ? mail : code;
  const sw = S.login.step === "pw" ? '<a href="#" data-a="lmail">Inloggen met een link per mail</a>' : '<a href="#" data-a="lpw">Inloggen met wachtwoord</a>';
  return `<main class="login"><section class="panel core"><div class="ph" style="width:100%"><h2>Toegang</h2><small>JARVIS OS</small></div><div class="reactor" style="width:min(70vw,260px)">${rings()}<canvas id="orb"></canvas></div>
    <div class="lform" style="width:100%;margin-top:10px">${body}<p class="note">${sw} · <a href="?voorbeeld">Voorbeeld</a> · <a href="privacy.html">Privacy</a></p></div></section></main>`;
}
/* ---------- de stem ---------- */
let orb, audioCtx, rec;
function mountOrb() {
  const c = $("#orb"); if (!c) return;
  c.dataset.x = 0.5; c.dataset.y = 0.5; c.dataset.r = 0.38; c.dataset.theme = "light";
  orb = new JarvisOrb(c);
  $("#dial")?.addEventListener("click", () => { unlockAudio(); listen(); }); $("#mic")?.addEventListener("click", () => { unlockAudio(); listen(); });
  $("#ask")?.addEventListener("submit", e => { e.preventDefault(); unlockAudio(); const q = $("#q").value.trim(); if (q) { $("#q").value = ""; ask(q); } });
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
  const line = k => todayItems(k).map(x => `${hm(x.t)}-${hm(x.e)} ${x.title}${x.loc ? " (" + LOC[x.loc] + ")" : ""}`).join("; ") || "niets";
  const tom = new Date(); tom.setDate(tom.getDate() + 1);
  const week = [2, 3, 4, 5, 6].map(i => { const d = new Date(); d.setDate(d.getDate() + i); return `${fmt(d, { weekday: "long", day: "numeric", month: "short" })}: ${line(dayKey(d))}`; }).join("\n");
  const hd = (S.data.healthDays || []).slice(0, 7).map(x => `${x.day}: herstel ${x.recovery ?? "?"}%, HRV ${x.hrv ?? "?"}, rust-HR ${x.rhr ?? "?"}, slaap ${x.sleep_min != null ? Math.floor(x.sleep_min / 60) + "u" + String(x.sleep_min % 60).padStart(2, "0") : "?"}, strain ${x.strain ?? "?"}`).join("\n");
  const low = lowCards().map(c => `${c.name} (${S.data.credits[c.id] ?? 0} over)`).join(", ");
  return `Nu: ${fmt(new Date(), { weekday: "long", day: "numeric", month: "long" })}, ${hm(new Date())}.
Vandaag: ${line(dayKey(new Date()))}
Morgen: ${line(dayKey(tom))}
Rest van de week:
${week}
Whoop (laatste dagen, nieuwste eerst):
${hd || "geen gegevens"}
Beurtenkaarten bijna op: ${low || "geen"}
Klanten: ${S.data.clients.map(c => c.name).join(", ") || "geen"}
Meldingen: ${S.data.notes.map(n => n.message).join("; ") || "geen"}`;
}
function unlockAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const b = audioCtx.createBuffer(1, 1, 22050), src = audioCtx.createBufferSource(); src.buffer = b; src.connect(audioCtx.destination); src.start(0);
  } catch { /* */ }
}
async function speak(text) {
  say(text);
  try {
    if (PREVIEW) throw 0;
    const { data: sess } = await sb.auth.getSession();
    const r = await fetch(`${CFG.url}/functions/v1/jarvis-tts`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session.access_token}`, apikey: CFG.key }, body: JSON.stringify({ text }) });
    if (!r.ok) { if (r.status === 503) toast("De stem heeft nog geen ElevenLabs-sleutel in Supabase."); else if (r.status === 502) toast("ElevenLabs weigerde. Kijk je sleutel en je tegoed na."); throw 0; }
    const buf = await r.arrayBuffer();
    if (audioCtx?.state === "suspended") await audioCtx.resume();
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
  calmode(m) { S.cal.mode = m; render(); },
  calf(f) { S.cal.f = f; render(); },
  calnav(d) { d = +d; if (!d) S.cal.anchor = new Date(); else { const x = new Date(S.cal.anchor); if (S.cal.mode === "maand") x.setMonth(x.getMonth() + d, 1); else x.setDate(x.getDate() + 7 * d); S.cal.anchor = x; } render(); },
  calday(v) { S.cal.anchor = new Date(v); S.cal.mode = innerWidth >= 700 ? "week" : "lijst"; render(); },
  cview(v) { S.cview = v; render(); },
  async done(id) { if (PREVIEW) return; const b = S.data.bookings.find(x => x.id === id); if (!b) return; const st = b.status === "done" ? "booked" : "done";
    const { error } = await sb.from("j_bookings").update({ status: st, updated_at: new Date().toISOString() }).eq("id", id); if (error) return toast("Bijwerken lukte niet."); await load(); render(); toast(st === "done" ? "Sessie afgevinkt" : "Sessie terug open"); },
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
  async wconnect() { const { data, error } = await sb.functions.invoke("jarvis-whoop", { body: { action: "start", ret: location.origin + location.pathname } });
    if (error || !data?.url) return toast("De Whoop-sleutels staan nog niet in Supabase."); location.href = data.url; },
  async wsync() { toast("Whoop bijwerken…"); const { data } = await sb.functions.invoke("jarvis-whoop", { body: { action: "sync" } }); await load(); render(); toast(data?.ok ? "Whoop bijgewerkt" : "Bijwerken lukte niet."); },
  async wdisconnect() { if (!confirm("Whoop ontkoppelen? Je cijfers verdwijnen uit Jarvis.")) return; await sb.functions.invoke("jarvis-whoop", { body: { action: "disconnect" } }); await load(); render(); toast("Whoop ontkoppeld"); },
  async gconnect() { const { data, error } = await sb.functions.invoke("jarvis-google", { body: { action: "start", ret: location.origin + location.pathname } });
    if (error || !data?.url) return toast(data?.error === "keys" || error?.context?.status === 503 ? "De Google-sleutels staan nog niet in Supabase." : "Koppelen lukte niet."); location.href = data.url; },
  async gsync() { toast("Agenda bijwerken…"); const { data } = await sb.functions.invoke("jarvis-google", { body: { action: "sync" } }); await load(); render(); toast(data?.ok ? `${data.events} afspraken bijgewerkt` : "Bijwerken lukte niet."); },
  async gdisconnect() { if (!confirm("Google Agenda ontkoppelen? De afspraken verdwijnen uit Jarvis.")) return; await sb.functions.invoke("jarvis-google", { body: { action: "disconnect" } }); await load(); render(); toast("Google Agenda ontkoppeld"); },
  async delblock(id) { const { error } = await sb.from("j_busy").delete().eq("id", id).eq("source", "jarvis"); if (error) return toast("Verwijderen lukte niet."); await load(); render(); toast("Blokkering verwijderd"); },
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
    const token = $("#l-code").value.replace(/\s/g, ""); S.busy = true; render();
    const { error } = await sb.auth.verifyOtp({ email: S.login.email, token, type: "email" });
    S.busy = false; if (error) { render(); toast("Die code klopt niet of is verlopen."); }
  } else if (k === "pw") {
    const email = $("#p-mail").value.trim(), password = $("#p-pw").value;
    if (!email || !password) return toast("Vul je e-mail en wachtwoord in.");
    S.login.email = email; S.busy = true; render();
    const { error } = await sb.auth.signInWithPassword({ email, password });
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
    if (v.rep === "once" && !v.on_date) return toast("Kies een datum.");
    const row = v.rep === "once" ? { location: v.location, on_date: v.on_date, weekday: null, start_time: v.start, end_time: v.end } : { location: v.location, weekday: +v.weekday, start_time: v.start, end_time: v.end };
    const { error } = await sb.from("j_availability").insert(row);
    if (error) return toast("Bewaren lukte niet."); await load(); render(); toast("Blok toegevoegd");
  } else if (k === "block") {
    const d2 = v.d2 || v.d1; if (d2 < v.d1) return toast("De einddatum ligt voor de begindatum.");
    const st = brusselsISO(v.d1, v.allday ? "00:00" : v.t1), en = v.allday ? brusselsISO(new Date(new Date(d2 + "T12:00:00Z").getTime() + 864e5).toISOString().slice(0, 10), "00:00") : brusselsISO(d2, v.t2);
    if (new Date(en) <= new Date(st)) return toast("Het einde moet na het begin liggen.");
    const { error } = await sb.from("j_busy").insert({ source: "jarvis", title: (v.title || "Geblokkeerd").trim(), starts_at: st, ends_at: en });
    if (error) return toast("Blokkeren lukte niet."); await load(); render(); toast("Tijd geblokkeerd");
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

setInterval(() => { const c = $("#clock"); if (c) c.textContent = hm(new Date()); }, 20000);

/* ---------- start ---------- */
const GMSG = { ok: "Google Agenda gekoppeld", cancel: "Koppelen geannuleerd", fail: "Koppelen lukte niet. Probeer opnieuw.", keys: "De Google-sleutels staan nog niet in Supabase.", state: "De koppeling duurde te lang. Probeer opnieuw.", scope: "Vink de toegang tot je agenda aan en probeer opnieuw." };
async function boot() {
  const gq = new URLSearchParams(location.search).get("google");
  if (gq) { history.replaceState(null, "", location.pathname + location.hash); setTimeout(() => toast(GMSG[gq] || "Klaar"), 1200); }
  const wq = new URLSearchParams(location.search).get("whoop");
  if (wq) { history.replaceState(null, "", location.pathname + location.hash); setTimeout(() => toast(wq === "ok" ? "Whoop gekoppeld" : (GMSG[wq] || "Klaar").replace("Google-sleutels", "Whoop-sleutels").replace("Google Agenda gekoppeld", "Whoop gekoppeld")), 1200); }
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
