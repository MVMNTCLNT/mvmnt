/* Jarvis – startscherm, boekingen en klanten (fase 1) */
const CFG = window.MVMNT_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const PREVIEW = new URLSearchParams(location.search).has("voorbeeld");
const TZ = "Europe/Brussels";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LOC = { home: "Aan huis", zweetclub: "Zweetclub", venice: "Venice Beach" };
const DAYS = ["", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];

/* Eigen iconen: dunne lijnen, ronde uiteinden */
const I = {
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M5.5 12h3l1.5-2.5 2 5 1.5-2.5h5"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/><path d="M16 4.5v3M14.5 6h3"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="4" y="5.5" width="16" height="14" rx="4"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/><circle cx="12" cy="14.5" r="1.3" fill="currentColor"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M15.5 14.2c2.3.1 4 1.7 4.8 4.3"/></svg>',
  run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="14.5" cy="4.8" r="1.8"/><path d="M8 20l3-5 3 2 1-5.5M6.5 11l3.5-3 4 1 2 3 2.5 1"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="5"/><path d="M8.5 12.2l2.4 2.3 4.6-5"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5h4"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V19h11V9.5"/><circle cx="12" cy="14" r="1.6"/></svg>',
  orb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="8" ry="3.2" transform="rotate(-25 12 12)"/><circle cx="12" cy="4" r="1" fill="currentColor"/><circle cx="18" cy="16" r="1" fill="currentColor"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke-width="2.6"/></svg>',
  slots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="4"/><path d="M8 10h3M13 10h3M8 14h3M13 14h3"/></svg>'
};

const S = { view: (location.hash || "#vandaag").slice(1), me: null, data: null, login: { step: "mail", email: "" }, busy: false, chat: [] };

function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }
const fmt = (d, o) => new Intl.DateTimeFormat("nl-BE", Object.assign({ timeZone: TZ }, o)).format(new Date(d));
const hm = d => fmt(d, { hour: "2-digit", minute: "2-digit" });
const dayKey = d => fmt(d, { year: "numeric", month: "2-digit", day: "2-digit" });
function greet() { const h = +fmt(new Date(), { hour: "numeric", hour12: false }); return h < 12 ? "Goedemorgen" : h < 18 ? "Goedemiddag" : "Goedenavond"; }
function brusselsISO(date, time) { // datum + uur in Brussel -> ISO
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

/* ---------- schermen ---------- */
function render() {
  const app = $("#app");
  if (!PREVIEW && !S.me) { app.innerHTML = loginView(); return; }
  if (!S.data) { app.innerHTML = '<div class="login glass"><img src="icon.svg" alt=""><h1>Jarvis</h1><p>Even laden…</p></div>'; return; }
  const v = { vandaag: today, boekingen: bookingsView, klanten: clientsView, meer: moreView }[S.view] || today;
  app.innerHTML = topBar() + `<div class="wrap">${PREVIEW ? '<div class="banner">Voorbeeldweergave met verzonnen gegevens. Log in voor je echte dag.</div>' : ""}${v()}</div>` + dock();
  if (S.view === "vandaag") mountOrb();
}
function topBar() {
  const now = new Date();
  const titles = { vandaag: `${greet()}, Thomas`, boekingen: "Boekingen", klanten: "Klanten", meer: "Instellingen" };
  return `<header class="top"><div class="wrap"><div style="flex:1;min-width:0"><h1>${esc(titles[S.view] || titles.vandaag)}</h1>
    <div class="sub">${esc(fmt(now, { weekday: "long", day: "numeric", month: "long" }))}</div></div>
    <span class="pill"><b id="clock">${hm(now)}</b></span></div></header>`;
}
function dock() {
  const t = (k, ic, l) => `<a href="#${k}" class="${S.view === k ? "on" : ""}">${I[ic]}<span>${l}</span></a>`;
  return `<nav class="dock glass" aria-label="Navigatie">${t("vandaag", "orb", "Vandaag")}${t("boekingen", "cal", "Boekingen")}${t("klanten", "people", "Klanten")}${t("meer", "dots", "Meer")}</nav>`;
}
function card(ic, title, body, cls = "", more = "") {
  return `<section class="card glass ${cls}"><h2><span class="ico">${I[ic]}</span>${esc(title)}${more ? `<span class="more">${more}</span>` : ""}</h2>${body}</section>`;
}
function ring(p) {
  const r = 38, c = 2 * Math.PI * r, col = p >= 67 ? "var(--ok)" : p >= 34 ? "var(--warn)" : "var(--bad)";
  return `<svg class="ring" viewBox="0 0 92 92"><circle cx="46" cy="46" r="${r}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="7"/>
    <circle cx="46" cy="46" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * p / 100} ${c}" transform="rotate(-90 46 46)"/>
    <text x="46" y="52" text-anchor="middle" fill="currentColor" font-size="20" font-weight="600">${p}%</text></svg>`;
}
function todayItems() {
  const k = dayKey(new Date());
  const b = S.data.bookings.filter(x => dayKey(x.starts_at) === k && x.status === "booked").map(x => ({ t: x.starts_at, e: x.ends_at, title: clientOf(x.client_id).name, loc: x.location }));
  const y = S.data.busy.filter(x => dayKey(x.starts_at) === k).map(x => ({ t: x.starts_at, e: x.ends_at, title: x.title, loc: x.source === "clubplanner" ? "" : "", src: x.source }));
  return b.concat(y).sort((a, c) => new Date(a.t) - new Date(c.t));
}
function itemRow(x, next) {
  return `<div class="item ${next ? "next" : ""}"><span class="time">${hm(x.t)}</span><span class="what"><b>${esc(x.title)}</b><span>${hm(x.t)}–${hm(x.e)}${x.src ? " · " + esc(x.src) : ""}</span></span>${x.loc ? `<span class="tag ${x.loc}">${LOC[x.loc]}</span>` : ""}</div>`;
}
function today() {
  const items = todayItems(), now = Date.now();
  const nextIdx = items.findIndex(x => new Date(x.e) > now);
  const h = S.data.health;
  const voice = `<section class="card glass voice span2 tall"><canvas id="orb" aria-label="Jarvis"></canvas>
    <p class="say dim" id="say">Tik op de bol of de microfoon en vraag iets aan Jarvis.</p>
    <form class="ask" id="ask"><input id="q" placeholder="Typ een vraag…" autocomplete="off" aria-label="Vraag aan Jarvis"><button type="button" class="mic" id="mic" aria-label="Praten">${I.mic}</button></form></section>`;
  const herstel = h ? `<div class="row">${ring(h.recovery)}<div><div style="font-size:20px;font-weight:500">${h.recovery >= 67 ? "Goed hersteld" : h.recovery >= 34 ? "Matig hersteld" : "Laag herstel"}</div><div class="note">Slaap ${esc(h.sleep)} · bron: Whoop</div></div></div>
      <div class="stats"><div class="stat"><span>HRV</span><b>${h.hrv} ms</b></div><div class="stat"><span>Rusthartslag</span><b>${h.rhr}</b></div><div class="stat"><span>Strain</span><b>${h.strain}</b></div></div>`
    : `<p class="empty">Whoop wordt in de volgende stap gekoppeld. Dan zie je hier elke ochtend je herstel, HRV en rusthartslag.</p>`;
  const slaap = h ? `<div class="big">${esc(h.sleep)}</div><div class="stats"><div class="stat"><span>Bedtijd vanavond</span><b>22:20</b></div><div class="stat"><span>Wekker</span><b>05:20</b></div></div>`
    : `<p class="empty">Je slaap komt van Whoop. Jarvis rekent vanaf fase 2 ook je bedtijd uit op basis van je eerste afspraak.</p>`;
  const dag = items.length ? `<div class="list">${items.map((x, i) => itemRow(x, i === nextIdx)).join("")}</div>` : `<p class="empty">Niets gepland vandaag. Afspraken uit Clubplanner en Google verschijnen hier zodra je agenda gekoppeld is.</p>`;
  const notes = S.data.notes.length ? `<div class="list">${S.data.notes.map(n => `<div class="item wrap-txt"><span class="dot"></span><span class="what"><b>${esc(n.message)}</b><span>${esc(fmt(n.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span></span></div>`).join("")}</div>
      ${PREVIEW ? "" : '<div class="actions"><button class="btn small" data-a="readall">Gelezen</button></div>'}` : `<p class="empty">Geen nieuwe meldingen. Verplaatst een klant een sessie, dan zie je het hier.</p>`;
  const train = `<p class="empty">${new Date().getDay() === 1 ? "Maandag is je loopdag." : "Je trainingsschema en het loopschema voor de halve marathon komen in fase 2."}</p>`;
  const links = `<div class="links"><a class="link" href="../">${I.link}<span>MVMNT-coach</span></a><a class="link" href="../">${I.people}<span>Klanten-app</span></a></div>`;
  return `<div class="grid">${voice}${card("heart", "Herstel", herstel)}${card("moon", "Slaap", slaap)}
    ${card("cal", "Vandaag", dag, "span2", items.length ? `${items.length} afspraken` : "")}${card("bell", "Meldingen", notes)}
    ${card("run", "Training", train)}${card("link", "Snel naar", links)}</div>`;
}
function bookingsView() {
  const by = {};
  for (const b of S.data.bookings.filter(b => b.status === "booked")) (by[dayKey(b.starts_at)] ||= []).push(b);
  const days = Object.keys(by).sort((a, b) => a.split("/").reverse().join() < b.split("/").reverse().join() ? -1 : 1);
  const list = days.length ? days.map(k => `<div class="day-h">${esc(fmt(by[k][0].starts_at, { weekday: "long", day: "numeric", month: "long" }))}</div><div class="list">${by[k].map(b => `<div class="item"><span class="time">${hm(b.starts_at)}</span><span class="what"><b>${esc(clientOf(b.client_id).name)}</b><span>${hm(b.starts_at)}–${hm(b.ends_at)}</span></span><span class="tag ${b.location}">${LOC[b.location]}</span>${PREVIEW ? "" : `<button class="btn small" data-a="cancel" data-v="${b.id}" aria-label="Annuleren">✕</button>`}</div>`).join("")}</div>`).join("")
    : `<p class="empty">Nog geen boekingen in de komende drie weken.</p>`;
  const opts = S.data.clients.filter(c => c.active !== false).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const add = opts ? `<form class="form" data-form="booking"><label>Klant<select name="client">${opts}</select></label>
      <div class="two"><label>Datum<input type="date" name="date" required></label><label>Uur<input type="time" name="time" step="900" required></label></div>
      <label><span><input type="checkbox" name="weekly" style="width:auto"> Wekelijks herhalen (8 weken)</span></label>
      <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Inplannen</button></div></form>` : `<p class="empty">Voeg eerst een klant toe bij Klanten.</p>`;
  const av = S.data.avail.map(a => `<div class="item"><span class="what"><b>${esc(DAYS[a.weekday])} ${esc(String(a.start_time).slice(0, 5))}–${esc(String(a.end_time).slice(0, 5))}</b><span>${LOC[a.location]}</span></span>${PREVIEW ? "" : `<button class="btn small" data-a="delavail" data-v="${a.id}" aria-label="Verwijderen">✕</button>`}</div>`).join("");
  const avForm = `<form class="form" data-form="avail" style="margin-top:12px"><div class="two"><label>Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
      <label>Dag<select name="weekday">${DAYS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join("")}</select></label></div>
      <div class="two"><label>Van<input type="time" name="start" value="09:00" step="900"></label><label>Tot<input type="time" name="end" value="12:00" step="900"></label></div>
      <div class="actions"><button class="btn" ${PREVIEW ? "disabled" : ""}>Blok toevoegen</button></div></form>`;
  return `<div class="grid">${card("cal", "Komende drie weken", list, "span2 tall")}${card("slots", "Nieuwe afspraak", add)}${card("slots", "Open slots per week", `<div class="list">${av || '<p class="empty">Nog geen open blokken.</p>'}</div>${avForm}<p class="note">Klanten kunnen alleen naar deze blokken verplaatsen, tot ${S.data.settings.min_notice_hours || 24} uur op voorhand. Rond huisbezoeken houdt Jarvis 30 minuten reistijd vrij.</p>`)}</div>`;
}
function portalUrl(c) { return new URL(`boek.html?t=${c.link_token}`, location.href).href; }
function clientsView() {
  const rows = S.data.clients.map(c => {
    const cr = c.billing === "card12" ? `<span class="tag">${S.data.credits[c.id] ?? 0} beurten</span>` : c.billing === "monthly" ? '<span class="tag">per maand</span>' : "";
    return `<div class="item"><span class="what"><b>${esc(c.name)}</b><span>${LOC[c.location]}${c.address ? " · " + esc(c.address) : ""}</span></span>${cr}
      ${PREVIEW ? "" : `<button class="btn small" data-a="copylink" data-v="${c.id}">Link</button>${c.billing === "card12" ? `<button class="btn small" data-a="pack" data-v="${c.id}">+12</button>` : ""}`}</div>`;
  }).join("");
  const form = `<form class="form" data-form="client"><label>Naam<input name="name" required></label>
    <div class="two"><label>Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label>Betaling<select name="billing"><option value="card12">Kaart van 12</option><option value="monthly">Per maand</option><option value="none">Via de gym</option></select></label></div>
    <label>Adres (voor huisbezoeken)<input name="address"></label><label>E-mail<input type="email" name="email"></label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Klant toevoegen</button></div></form>`;
  return `<div class="grid">${card("people", "Je klanten", `<div class="list">${rows || '<p class="empty">Nog geen klanten.</p>'}</div><p class="note">Met “Link” kopieer je de persoonlijke boekingspagina van een klant. Die toont alleen zijn eigen afspraken, beurten en vrije slots.</p>`, "span2")}${card("people", "Nieuwe klant", form)}</div>`;
}
function moreView() {
  return `<div class="grid">${card("dots", "Koppelingen", `<div class="list">
    <div class="item wrap-txt"><span class="what"><b>Stem en brein</b><span>Claude en ElevenLabs via Supabase</span></span><span class="tag">${S.voiceOk === true ? "actief" : "sleutels nodig"}</span></div>
    <div class="item wrap-txt"><span class="what"><b>Google Agenda en Clubplanner</b><span>Volgende stap</span></span><span class="tag">gepland</span></div>
    <div class="item wrap-txt"><span class="what"><b>Whoop en Garmin</b><span>Volgende stap</span></span><span class="tag">gepland</span></div></div>`, "span2")}
    ${card("link", "Info", `<p class="note"><a href="privacy.html">Privacybeleid</a></p>${PREVIEW ? "" : '<div class="actions"><button class="btn" data-a="logout">Afmelden</button></div>'}`)}
    ${PREVIEW ? "" : card("dots", "Wachtwoord", `<form class="form" data-form="setpw"><input type="text" autocomplete="username" value="${esc(S.me?.email || "")}" hidden><label>Nieuw wachtwoord<input type="password" name="pw" autocomplete="new-password" minlength="10" required></label><div class="actions"><button class="btn">Instellen</button></div></form><p class="note">Handig voor de Jarvis-app op je beginscherm: daar log je zo zonder mail in.</p>`)}</div>`;
}
function loginView() {
  const mail = `<form class="form" data-form="mail"><input type="email" id="l-mail" placeholder="Je e-mailadres" required autocomplete="email"><button class="btn primary" ${S.busy ? "disabled" : ""}>Stuur me een code</button></form>`;
  const code = `<p style="margin:0 0 14px">Open de nieuwste link uit je mail <b>op dit toestel, in Safari</b>, dan ben je meteen ingelogd. Kreeg je een code, vul die hieronder in.</p><form class="form" data-form="code"><input id="l-code" inputmode="numeric" placeholder="Code uit je mail" required autocomplete="one-time-code"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const pw = `<form class="form" data-form="pw"><input type="email" id="p-mail" placeholder="Je e-mailadres" required autocomplete="username"><input type="password" id="p-pw" placeholder="Wachtwoord" required autocomplete="current-password"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const body = S.login.step === "pw" ? pw : S.login.step === "mail" ? mail : code;
  const sw = S.login.step === "pw" ? '<a href="#" data-a="lmail">Inloggen met een link per mail</a>' : '<a href="#" data-a="lpw">Inloggen met wachtwoord</a>';
  return `<div class="login glass"><img src="icon.svg" alt=""><h1>Jarvis</h1><p>Je persoonlijke assistent: herstel, agenda, klanten en boekingen op één plek.</p>
    ${body}<p class="note" style="margin-top:14px">${sw}</p><p class="note" style="margin-top:18px"><a href="?voorbeeld">Bekijk een voorbeeld</a> · <a href="privacy.html">Privacybeleid</a></p></div>`;
}

/* ---------- de stem ---------- */
let orb, audioCtx, rec;
function mountOrb() {
  const c = $("#orb"); if (!c) return;
  orb = new JarvisOrb(c);
  c.addEventListener("click", listen); $("#mic").addEventListener("click", listen);
  $("#ask").addEventListener("submit", e => { e.preventDefault(); const q = $("#q").value.trim(); if (q) { $("#q").value = ""; ask(q); } });
}
function say(t, dim) { const el = $("#say"); if (el) { el.textContent = t; el.classList.toggle("dim", !!dim); } }
function listen() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { say("Spraak wordt in deze browser niet ondersteund. Typ je vraag hieronder.", true); $("#q").focus(); return; }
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
window.addEventListener("hashchange", () => { S.view = location.hash.slice(1) || "vandaag"; render(); scrollTo(0, 0); });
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
  if (!p || p.role !== "coach") { $("#app").innerHTML = '<div class="login glass"><img src="icon.svg" alt=""><h1>Geen toegang</h1><p>Jarvis is enkel voor Thomas. Klanten gebruiken hun persoonlijke link.</p><button class="btn" data-a="logout">Afmelden</button></div>'; return; }
  S.me = p; render(); await load(); render();
}
boot();
