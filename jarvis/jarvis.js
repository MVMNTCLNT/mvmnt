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
  app.innerHTML = header() + `<main>${PREVIEW ? '<p class="banner">Voorbeeld met verzonnen gegevens. Log in voor je echte dag.</p>' : ""}${v()}</main>${drawer()}`;
  movePill(); mountOrb(); glow();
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
  document.querySelectorAll(".stat,.tool,.card,.tile,.feature").forEach(el => el.addEventListener("pointermove", e => {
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
function today() {
  const k = S.day || dayKey(new Date()), items = todayItems(k), now = Date.now();
  const todayList = todayItems();
  const next = todayList.find(x => new Date(x.e) > now) || null;
  const upIdx = k === dayKey(new Date()) ? items.findIndex(x => new Date(x.e) > now) : -1;
  const h = S.data.health;
  const nextCard = next ? `<div class="next"><small>Volgende · ${hm(next.t)}</small><strong>${esc(next.title)}</strong><span class="note">${next.loc ? LOC[next.loc] : esc(next.src || "")}${next.client?.address ? " · " + esc(next.client.address) : ""}</span></div>`
    : `<div class="next"><small>Vandaag</small><strong>Geen afspraken meer</strong><span class="note">Tijd voor je eigen training of rust.</span></div>`;
  const hero = `<section class="cover home jarvis"><canvas id="orb" aria-label="Jarvis"></canvas>
    <div class="hi"><small>${esc(fmt(new Date(), { weekday: "long", day: "numeric", month: "long" }))}</small><h1>${greet()}, Thomas</h1></div>
    <div class="bottom">${nextCard}<p class="say dim" id="say">Tik op de bol en vraag iets aan Jarvis.</p>
      <form class="ask" id="ask"><input type="text" id="q" placeholder="Typ een vraag…" autocomplete="off" aria-label="Vraag aan Jarvis"><button type="button" class="mic" id="mic" aria-label="Praten">${I.mic}</button></form></div></section>`;
  const quick = `<div class="quick"><button data-a="talk"><span>${I.mic}</span>Praat</button><button data-a="go" data-v="boekingen"><span>${I.cal}</span>Afspraak</button><button data-a="go" data-v="klanten"><span>${I.people}</span>Klanten</button><button data-a="go" data-v="meer"><span>${I.more}</span>Meer</button></div>`;
  const plan = `<section><div class="sec"><h2>Agenda</h2><small>${items.length ? items.length + " gepland" : ""}</small></div><div class="plan">${week7()}
    ${items.length ? items.map((x, i) => slotRow(x, i === upIdx)).join("") : '<p class="note">Niets gepland op deze dag. Clubplanner en Google verschijnen hier zodra je agenda gekoppeld is.</p>'}</div></section>`;
  const rec = h ? `<div class="stat"><small>Herstel · Whoop</small><div class="row2"><div class="ring" style="--p:${h.recovery}%"><b>${h.recovery}%</b></div><span class="note">${h.recovery >= 67 ? "Goed hersteld" : h.recovery >= 34 ? "Matig" : "Laag, rustig aan"}</span></div><small>HRV ${h.hrv} ms · rust ${h.rhr}</small></div>`
    : `<div class="stat off"><small>Herstel</small><div class="v">Whoop koppelen we in de volgende stap</div></div>`;
  const sleep = h ? `<div class="stat"><small>Slaap</small><div class="v">${esc(h.sleep)}</div><small>Vanavond naar bed om 22:20</small></div>`
    : `<div class="stat off"><small>Slaap</small><div class="v">Via Whoop, met je bedtijd vanaf fase 2</div></div>`;
  const low = S.data.clients.filter(c => c.billing === "card12" && (S.data.credits[c.id] ?? 0) <= 2);
  const cred = `<button class="stat" data-a="go" data-v="klanten"><small>Beurtenkaarten</small><div class="v">${low.length}<span>bijna op</span></div><small>${low.length ? esc(low.map(c => c.name).join(", ")) : "Alles in orde"}</small></button>`;
  const notes = S.data.notes.length ? `<div class="list">${S.data.notes.map(n => `<div class="row"><span class="dot"></span><div class="main"><span class="t">${esc(n.message)}</span><span class="s">${esc(fmt(n.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span></div></div>`).join("")}</div>${PREVIEW ? "" : '<div class="actions"><button class="btn small" data-a="readall">Alles gelezen</button></div>'}`
    : '<p class="note">Geen nieuwe meldingen.</p>';
  const tools = `<div class="tools"><a class="tool" href="../"><b>MVMNT</b><small>Je workouts, oefeningen en klanten</small><div class="foot"><span class="go">${I.arrow}</span>${I.run}</div></a>
    <a class="tool" href="#klanten"><b>Klantlinks</b><small>Persoonlijke boekingspagina per klant</small><div class="foot"><span class="go">${I.arrow}</span>${I.link}</div></a></div>`;
  return `${hero}${quick}<div class="cols"><div>${plan}<section><div class="sec"><h2>Meldingen</h2></div>${notes}</section></div>
    <div><section><div class="sec"><h2>Je lichaam</h2></div><div class="kpis">${rec}${sleep}</div></section><section><div class="sec"><h2>Klanten</h2></div><div class="kpis">${cred}</div></section><section><div class="sec"><h2>Snel naar</h2></div>${tools}</section></div></div>`;
}
function bookingsView() {
  const by = {};
  for (const b of S.data.bookings.filter(b => b.status === "booked")) (by[dayKey(b.starts_at)] ||= []).push(b);
  const keys = Object.keys(by).sort((a, b) => new Date(by[a][0].starts_at) - new Date(by[b][0].starts_at));
  const days = keys.length ? keys.map(k => `<div class="day ${k === dayKey(new Date()) ? "today" : ""}"><div class="day-name cap">${esc(fmt(by[k][0].starts_at, { weekday: "long" }))}<br><b>${esc(fmt(by[k][0].starts_at, { day: "numeric", month: "short" }))}</b></div><div class="day-events">${by[k].map(b => `<div class="ev"><time>${hm(b.starts_at)}</time><div class="main"><strong>${esc(clientOf(b.client_id).name)}</strong><span class="s loc-${b.location}">${LOC[b.location]}</span></div>${PREVIEW ? "" : `<button class="btn small" data-a="cancel" data-v="${b.id}">Annuleer</button>`}</div>`).join("")}</div></div>`).join("")
    : '<p class="note">Nog geen boekingen in de komende drie weken.</p>';
  const opts = S.data.clients.filter(c => c.active !== false).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const add = opts ? `<form class="form" data-form="booking"><label class="field">Klant<select name="client">${opts}</select></label>
    <div class="two"><label class="field">Datum<input type="date" name="date" required></label><label class="field">Uur<input type="time" name="time" step="900" required></label></div>
    <label class="field" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="weekly"> Wekelijks, 8 weken</label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Inplannen</button></div></form>` : '<p class="note">Voeg eerst een klant toe.</p>';
  const av = S.data.avail.map(a => `<div class="row"><div class="main"><span class="t cap">${esc(DAYS[a.weekday])} ${esc(String(a.start_time).slice(0, 5))}–${esc(String(a.end_time).slice(0, 5))}</span><span class="s loc-${a.location}">${LOC[a.location]}</span></div>${PREVIEW ? "" : `<button class="btn small danger" data-a="delavail" data-v="${a.id}">Wis</button>`}</div>`).join("");
  const avForm = `<form class="form" data-form="avail"><div class="two"><label class="field">Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label class="field">Dag<select name="weekday">${DAYS.slice(1).map((d, i) => `<option value="${i + 1}">${d}</option>`).join("")}</select></label></div>
    <div class="two"><label class="field">Van<input type="time" name="start" value="09:00" step="900"></label><label class="field">Tot<input type="time" name="end" value="12:00" step="900"></label></div>
    <div class="actions"><button class="btn" ${PREVIEW ? "disabled" : ""}>Blok toevoegen</button></div></form>`;
  return `<div class="head"><h1>Boekingen</h1></div><div class="cols"><div><section><div class="sec"><h2>Komende drie weken</h2></div>${days}</section></div>
    <div><section><div class="sec"><h2>Nieuwe afspraak</h2></div><div class="plan" style="padding:16px">${add}</div></section>
    <section><div class="sec"><h2>Open blokken</h2><small>waar klanten naar kunnen verplaatsen</small></div><div class="list">${av || '<p class="empty">Nog geen blokken.</p>'}</div><div class="plan" style="padding:16px">${avForm}</div>
    <p class="note">Verplaatsen kan tot ${S.data.settings.min_notice_hours || 24} uur op voorhand. Rond huisbezoeken houdt Jarvis 30 minuten reistijd vrij.</p></section></div></div>`;
}
function portalUrl(c) { return new URL(`boek.html?t=${c.link_token}`, location.href).href; }
function clientsView() {
  const cards = S.data.clients.map(c => `<button class="card client" data-a="open" data-v="${c.id}"><span class="mono">${esc((c.name || "?").trim().charAt(0).toUpperCase())}</span><span class="label"><b>${esc(c.name)}</b><small>${LOC[c.location]}${c.billing === "card12" ? " · " + (S.data.credits[c.id] ?? 0) + " beurten" : c.billing === "monthly" ? " · per maand" : ""}</small></span></button>`).join("");
  const form = `<form class="form" data-form="client"><label class="field">Naam<input type="text" name="name" required></label>
    <div class="two"><label class="field">Locatie<select name="location"><option value="home">Aan huis</option><option value="zweetclub">Zweetclub</option><option value="venice">Venice Beach</option></select></label>
    <label class="field">Betaling<select name="billing"><option value="card12">Kaart van 12</option><option value="monthly">Per maand</option><option value="none">Via de gym</option></select></label></div>
    <label class="field">Adres voor huisbezoeken<input type="text" name="address"></label><label class="field">E-mail<input type="email" name="email"></label>
    <div class="actions"><button class="btn primary" ${PREVIEW ? "disabled" : ""}>Klant toevoegen</button></div></form>`;
  return `<div class="head"><h1>Klanten</h1></div><section><div class="sec"><h2>Je klanten</h2><small>${S.data.clients.length}</small></div>
    <div class="strip">${cards}<button class="card client add" data-a="newclient">${I.plus}</button></div></section>
    <section id="newclient"><div class="sec"><h2>Nieuwe klant</h2></div><div class="plan" style="padding:16px">${form}</div></section>`;
}
function drawer() {
  if (!S.open) return "";
  const c = clientOf(S.open);
  const up = S.data.bookings.filter(b => b.client_id === c.id && b.status === "booked" && new Date(b.starts_at) > Date.now());
  return `<div class="scrim" data-a="close"></div><aside class="drawer" aria-label="${esc(c.name)}"><div class="drawer-top"><span></span><button class="round" data-a="close" aria-label="Sluiten">${I.x}</button></div>
    <div class="drawer-body"><section class="hero"><h1>${esc(c.name)}</h1><p>${LOC[c.location]}${c.address ? " · " + esc(c.address) : ""}</p></section>
    ${c.billing === "card12" ? `<dl><div><dt>Beurten over</dt><dd style="font-size:28px">${S.data.credits[c.id] ?? 0}</dd></div></dl>` : ""}
    <section><div class="sec"><h2>Komende sessies</h2></div><div class="list">${up.length ? up.map(b => `<div class="row"><div class="main"><span class="t cap">${esc(fmt(b.starts_at, { weekday: "long", day: "numeric", month: "long" }))}</span><span class="s">${hm(b.starts_at)}</span></div></div>`).join("") : '<p class="empty">Geen geplande sessies.</p>'}</div></section>
    ${PREVIEW ? "" : `<section><div class="sec"><h2>Persoonlijke link</h2></div><p class="copy">${esc(portalUrl(c))}</p><div class="actions"><button class="btn primary" data-a="copylink" data-v="${c.id}">Kopieer link</button>${c.billing === "card12" ? `<button class="btn" data-a="pack" data-v="${c.id}">Nieuwe kaart van 12</button>` : ""}</div></section>`}</div></aside>`;
}
function moreView() {
  const st = (t, s, b) => `<div class="row"><div class="main"><span class="t">${t}</span><span class="s">${s}</span></div><span class="badge">${b}</span></div>`;
  return `<div class="head"><h1>Meer</h1></div><div class="cols"><div><section><div class="sec"><h2>Koppelingen</h2></div><div class="list">
    ${st("Stem en brein", "Claude en ElevenLabs via Supabase", S.voiceOk === true ? "actief" : "sleutels nodig")}${st("Google Agenda en Clubplanner", "Volgende stap", "gepland")}${st("Whoop en Garmin", "Volgende stap", "gepland")}</div></section></div>
    <div>${PREVIEW ? "" : `<section><div class="sec"><h2>Wachtwoord</h2></div><div class="plan" style="padding:16px"><form class="form" data-form="setpw"><input type="text" autocomplete="username" value="${esc(S.me?.email || "")}" hidden><label class="field">Nieuw wachtwoord<input type="password" name="pw" autocomplete="new-password" minlength="10" required></label><div class="actions"><button class="btn primary">Instellen</button></div></form><p class="note" style="padding:8px 0 0">Daarmee log je in de app op je beginscherm in zonder mail.</p></div></section>`}
    <section><div class="actions"><a class="btn" href="privacy.html">Privacybeleid</a>${PREVIEW ? "" : '<button class="btn danger" data-a="logout">Afmelden</button>'}</div></section></div></div>`;
}
function loginView() {
  const mail = `<form class="form" data-form="mail"><input type="email" id="l-mail" placeholder="thomas@zweet.club" required autocomplete="email"><button class="btn primary" ${S.busy ? "disabled" : ""}>Stuur me een link</button></form>`;
  const code = `<p class="note">Open de nieuwste link uit je mail <b>op dit toestel, in Safari</b>. Kreeg je een code, vul die hier in.</p><form class="form" data-form="code"><input type="text" id="l-code" inputmode="numeric" placeholder="Code" autocomplete="one-time-code"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const pw = `<form class="form" data-form="pw"><input type="email" id="p-mail" placeholder="thomas@zweet.club" required autocomplete="username"><input type="password" id="p-pw" placeholder="Wachtwoord" required autocomplete="current-password"><button class="btn primary" ${S.busy ? "disabled" : ""}>Inloggen</button></form>`;
  const body = S.login.step === "pw" ? pw : S.login.step === "mail" ? mail : code;
  const sw = S.login.step === "pw" ? '<a href="#" data-a="lmail">Inloggen met een link per mail</a>' : '<a href="#" data-a="lpw">Inloggen met wachtwoord</a>';
  return `<main class="login"><section class="cover home jarvis" style="min-height:360px"><canvas id="orb" aria-label="Jarvis"></canvas><div class="hi"><small>Je persoonlijke assistent</small><h1>Jarvis</h1></div><span></span></section>
    <div class="lform">${body}<p class="note">${sw} · <a href="?voorbeeld">Voorbeeld</a> · <a href="privacy.html">Privacy</a></p></div></main>`;
}
/* ---------- de stem ---------- */
let orb, audioCtx, rec;
function mountOrb() {
  const c = $("#orb"); if (!c) return;
  const wide = innerWidth > 900;
  c.dataset.x = wide ? 0.72 : 0.5; c.dataset.y = wide ? 0.42 : (c.closest(".login") ? 0.6 : 0.36); c.dataset.r = wide ? 0.34 : (c.closest(".login") ? 0.26 : 0.21);
  orb = new JarvisOrb(c);
  c.addEventListener("click", listen); $("#mic")?.addEventListener("click", listen);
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
