(() => {
"use strict";
/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const nl = n => String(Math.round(n * 100) / 100).replace(".", ",");
const pad = n => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shortDay = v => new Date(String(v).slice(0, 10) + "T00:00:00").toLocaleDateString("nl-BE", { day: "numeric", month: "short" });
const setText = s => s.kg > 0 ? `${nl(s.kg)} kg${s.r > 0 ? " × " + nl(s.r) : ""}` : s.r > 0 ? `${nl(s.r)}×` : "";
const dose = i => i.s && i.r ? `${i.s} × ${i.r}` : i.s ? `${i.s} sets` : i.r ? i.r : "";
const WARM = /warm|mobil|activat|activeer|cool|opwarm|stretch/i;
const logSummary = l => (l.items || []).filter(i => (i.sets || []).length).map(i => `${i.n}: ${i.sets.map(setText).filter(Boolean).join(", ")}`).join(" · ");
const cnum = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return n > 0 ? n : 0; };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const ARROW = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const BACK = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';
let toastTimer;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 3400); }
const show = html => { $("#main").innerHTML = html; };

const CFG = window.MVMNT_CONFIG || {};
if (!CFG.url || !CFG.key || !window.supabase) { show(`<p class="banner">Deze app is nog niet ingesteld.</p>`); return; }
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const S = {
  session: null, me: null, ex: {}, urls: {},
  asg: [], logs: [], drafts: lsGet("mv-cdraft", {}), busy: false, loaded: false,
  clients: [], workouts: [], login: { step: "email", email: "" }, q: "", vq: "", vall: false, wq: "", confirm: "", uploading: {}
};
const isCoach = () => !!S.me && S.me.role === "coach";
const nameOf = p => (p && (p.name || p.email)) || "Klant";
const route = () => decodeURIComponent(location.hash.slice(1));

/* ---------- data ---------- */
async function all(q) { const { data, error } = await q; if (error) throw error; return data || []; }
async function load() {
  if (!S.session) { S.me = null; S.loaded = false; chrome(); render(); return; }
  try {
    const me = await all(sb.from("profiles").select("*").eq("id", S.session.user.id));
    S.me = me[0] || null;
    if (!S.me) { show(`<p class="banner">Je profiel werd niet gevonden. Meld je af en probeer opnieuw.</p>`); chrome(); return; }
    await refresh();
  } catch (e) {
    const why = String((e && (e.message || e.code)) || e || ""), noTable = /does not exist|relation|schema cache|PGRST20[05]|42P01/i.test(why);
    show(`<p class="banner">${noTable ? "De database is nog niet ingericht. Voer schema.sql uit in Supabase (SQL Editor) en herlaad dan deze pagina." : "Er ging iets mis bij het laden. Controleer je internet en herlaad de pagina."}</p><p class="note">Technische melding: ${esc(why)}</p>`);
  }
}
async function refresh() {
  const [ex, asg, logs] = await Promise.all([
    all(sb.from("exercises").select("id,name,video")),
    all(sb.from("assignments").select("*").order("assigned_at", { ascending: false })),
    all(sb.from("logs").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }).limit(1000))
  ]);
  S.ex = Object.fromEntries(ex.map(e => [e.id, e])); S.asg = asg; S.logs = logs;
  if (isCoach()) {
    const [cl, wo] = await Promise.all([
      all(sb.from("profiles").select("*").order("created_at", { ascending: false })),
      all(sb.from("workouts").select("*").order("title"))
    ]);
    S.clients = cl.filter(p => p.role !== "coach"); S.workouts = wo;
  }
  S.loaded = true; lastLoad = Date.now(); chrome(); render();
}
function chrome() {
  $("#logout").hidden = !S.session;
  const nav = $(".tabs"); nav.hidden = !isCoach();
  const r = route(), tab = r.startsWith("klant-") || !["workouts", "videos"].includes(r) ? "klanten" : r;
  nav.querySelectorAll("a").forEach(a => a.setAttribute("aria-current", a.dataset.tab === tab ? "page" : "false"));
}

/* video links are private: ask for them a few at a time, keep them an hour */
let urlBusy = false;
async function videoUrls(paths) {
  const need = [...new Set(paths)].filter(p => p && !(S.urls[p] && S.urls[p].exp > Date.now()));
  if (!need.length || urlBusy) return;
  urlBusy = true;
  try {
    const { data } = await sb.storage.from("videos").createSignedUrls(need, 3600);
    for (const x of data || []) if (x.signedUrl) S.urls[x.path] = { url: x.signedUrl, exp: Date.now() + 3500e3 };
  } catch (e) {}
  urlBusy = false; render();
}
const urlOf = path => path && S.urls[path] ? S.urls[path].url : "";

/* ---------- views ---------- */
function render() {
  chrome();
  if (!S.session) return show(loginView());
  if (!S.loaded) return show(`<p class="note">Even laden…</p>`);
  const r = route();
  if (!isCoach() && !S.me.name) return show(nameView());
  if (r.startsWith("w-")) return show(workoutView(r.slice(2)));
  if (!isCoach()) return show(homeView());
  if (r.startsWith("klant-")) return show(clientView(r.slice(6)));
  if (r === "workouts") return show(workoutsView());
  if (r === "videos") return show(videosView());
  show(clientsView());
}

function loginView() {
  const L = S.login;
  return `<div class="login">
    <div class="chead"><small>Jouw training, met video's van je coach</small><h1>MVMNT</h1></div>
    ${L.step === "email" ? `<form class="lform" data-form="mail">
      <label class="field">Je e-mailadres<input type="email" id="l-mail" autocomplete="email" inputmode="email" required value="${esc(L.email)}" placeholder="naam@voorbeeld.be"></label>
      <button class="btn primary" ${S.busy ? "disabled" : ""}>${S.busy ? "Bezig…" : "Stuur me een code"}</button>
      <p class="note">Je krijgt een mail met een code om in te loggen. Een wachtwoord heb je niet nodig.</p></form>`
    : `<form class="lform" data-form="code">
      <p>We stuurden een mail naar <strong>${esc(L.email)}</strong>. Vul de code uit die mail in, of tik op de link in de mail.</p>
      <label class="field">Code<input type="text" id="l-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required placeholder="123456"></label>
      <button class="btn primary" ${S.busy ? "disabled" : ""}>${S.busy ? "Bezig…" : "Inloggen"}</button>
      <button type="button" class="btn" data-a="login-back">Ander e-mailadres</button>
      <p class="note">Geen mail gekregen? Kijk in je spam of wacht een minuut en probeer opnieuw.</p></form>`}
  </div>`;
}
function nameView() {
  return `<div class="login"><div class="chead"><small>Welkom bij MVMNT</small><h1>Hoe mogen we je noemen?</h1></div>
    <form class="lform" data-form="name"><label class="field">Je voornaam<input type="text" id="n-name" autocomplete="given-name" required maxlength="40"></label>
    <button class="btn primary">Verder</button></form></div>`;
}

/* client */
function homeView() {
  const h = new Date().getHours(), first = String(S.me.name || "").split(/\s+/)[0];
  const hello = `<div class="chead"><small>${esc(new Date().toLocaleDateString("nl-BE", { weekday: "long", day: "numeric", month: "long" }))}</small><h1>${h < 12 ? "Goedemorgen" : h < 18 ? "Goedemiddag" : "Goedenavond"}${first ? ", " + esc(first) : ""}</h1></div>`;
  const lastOf = a => S.logs.find(l => l.workout_id === a.workout_id);
  const card = a => { const l = lastOf(a), n = a.data.blocks.reduce((t, b) => t + b.items.length, 0);
    return `<a class="cwo" href="#w-${encodeURIComponent(a.id)}"><small>${l ? "Laatst gedaan " + esc(shortDay(l.date)) : "Nieuw"}</small><strong>${esc(a.data.title)}</strong>
      <span class="foot"><span>${n} oefeningen${a.data.min ? " · " + esc(a.data.min) + " min" : ""}</span><span class="go">${ARROW}</span></span></a>`; };
  return hello + (S.asg.length ? `<section><div class="sec"><h2>Jouw workouts</h2><small>${S.asg.length}</small></div><div class="cwos">${S.asg.map(card).join("")}</div></section>`
    : `<div class="cwelcome"><strong>Welkom bij MVMNT</strong><p>Je coach zet hier binnenkort je eerste workout klaar, met video's van elke oefening.</p></div>`)
    + (S.logs.length ? `<section><div class="sec"><h2>Jouw trainingen</h2><small>${S.logs.length}</small></div><div class="list">${S.logs.slice(0, 10).map(l => `<div class="row"><span class="main"><span class="t">${esc(l.title || "Training")}</span><span class="s clip">${esc(logSummary(l) || "Voltooid")}</span></span><span class="end">${esc(shortDay(l.date))}</span></div>`).join("")}</div></section>` : "");
}
function lastFor(item, client) {
  for (const l of S.logs) {
    if (client && l.client !== client) continue;
    const i = (l.items || []).find(x => (x.ex ? x.ex === item.ex : x.n === item.n) && (x.sets || []).length);
    if (i) return i.sets;
  }
  return null;
}
function draftFor(a) {
  if (!S.drafts[a.id]) S.drafts[a.id] = { note: "", sets: {} };
  const d = S.drafts[a.id];
  a.data.blocks.forEach((b, bi) => b.items.forEach((it, ii) => {
    const k = bi + "|" + ii, n = parseInt(it.s, 10);
    if (!d.sets[k]) d.sets[k] = WARM.test(b.name) ? [] : Array.from({ length: Math.min(6, n > 0 ? n : 3) }, () => ({ kg: "", r: "" }));
  }));
  return d;
}
function workoutView(id) {
  const a = S.asg.find(x => x.id === id);
  if (!a) return `<p class="note">Deze workout staat niet meer in je lijst.</p><a class="btn" href="#">Terug</a>`;
  const w = a.data, preview = isCoach(), d = draftFor(a);
  const paths = w.blocks.flatMap(b => b.items.map(it => (S.ex[it.ex] || {}).video)).filter(Boolean);
  if (paths.some(p => !urlOf(p))) videoUrls(paths);
  const ex = (it, bi, ii) => {
    const sets = d.sets[bi + "|" + ii], last = sets.length ? lastFor(it, preview ? a.client : null) : null, k = bi + "-" + ii, src = urlOf((S.ex[it.ex] || {}).video);
    return `<div class="cex">
      ${src ? `<video src="${esc(src)}#t=0.1" controls playsinline muted loop preload="metadata" aria-label="Video: ${esc(it.n)}"></video>` : ""}
      <div class="cex-h"><strong>${esc(it.n)}</strong>${dose(it) ? `<span>${esc(dose(it))}</span>` : ""}</div>
      ${it.c ? `<p class="note">${esc(it.c)}</p>` : ""}
      ${last ? `<p class="clast">Vorige keer: ${esc(last.map(setText).filter(Boolean).join(", "))}</p>` : ""}
      ${sets.length && !preview ? `<div class="csets"><span></span><span>kg</span><span>herhalingen</span>${sets.map((s, j) => `<span>${j + 1}</span>
        <input type="text" inputmode="decimal" id="cs-${k}-${j}-kg" data-cs="${bi}|${ii}|${j}|kg" value="${esc(s.kg)}" placeholder="${last && last[j] && last[j].kg > 0 ? esc(nl(last[j].kg)) : "–"}" aria-label="Gewicht set ${j + 1}">
        <input type="text" inputmode="numeric" id="cs-${k}-${j}-r" data-cs="${bi}|${ii}|${j}|r" value="${esc(s.r)}" placeholder="${last && last[j] && last[j].r > 0 ? esc(nl(last[j].r)) : "–"}" aria-label="Herhalingen set ${j + 1}">`).join("")}</div>
        <button class="btn small" data-a="addset" data-v="${esc(a.id)}|${bi}|${ii}">+ set</button>` : ""}
    </div>`;
  };
  return `<div class="cbar"><a class="round" href="#${preview ? "klant-" + esc(a.client) : ""}" aria-label="Terug">${BACK}</a></div>
    ${preview ? `<p class="banner">Voorbeeld: zo ziet ${esc(nameOf(S.clients.find(c => c.id === a.client)))} deze workout.</p>` : ""}
    <div class="chead"><small>${w.blocks.reduce((t, b) => t + b.items.length, 0)} oefeningen${w.min ? " · " + esc(w.min) + " min" : ""}</small><h1>${esc(w.title)}</h1></div>
    ${w.note ? `<p class="cnote">${esc(w.note)}</p>` : ""}
    ${w.blocks.map((b, bi) => `<section class="cblock">${b.name ? `<h3 class="kind">${esc(b.name)}</h3>` : ""}${b.items.map((it, ii) => ex(it, bi, ii)).join("")}</section>`).join("")}
    ${preview ? "" : `<label class="field">Hoe voelde het? (optioneel)<textarea id="c-note" data-v="${esc(a.id)}" placeholder="bv. zwaar, knie voelde goed, te weinig tijd">${esc(d.note)}</textarea></label>
    <button class="btn primary cdone" data-a="save" data-v="${esc(a.id)}" ${S.busy ? "disabled" : ""}>${S.busy ? "Bezig…" : "Training bewaren"}</button>
    <p class="note">Vul in wat je gedaan hebt. Lege sets worden niet bewaard. Je coach ziet je training meteen.</p>`}`;
}

/* coach */
const asgOf = id => S.asg.filter(a => a.client === id);
const logsOf = id => S.logs.filter(l => l.client === id);
function clientsView() {
  const recent = S.logs.slice(0, 8), link = location.origin + location.pathname;
  return `<div class="chead"><small>Coach</small><h1>Je klanten</h1></div>
    ${recent.length ? `<section><div class="sec"><h2>Laatste trainingen</h2></div><div class="list">${recent.map(l => { const c = S.clients.find(x => x.id === l.client);
      return `<a class="row" href="#klant-${esc(l.client)}"><span class="main"><span class="t">${esc(nameOf(c))}: ${esc(l.title || "Training")}</span><span class="s clip">${esc(logSummary(l) || "Voltooid")}${l.note ? " · “" + esc(l.note) + "”" : ""}</span></span><span class="end">${esc(shortDay(l.date))}</span></a>`; }).join("")}</div></section>` : ""}
    <section><div class="sec"><h2>Klanten</h2><small>${S.clients.length}</small></div>
    ${S.clients.length ? `<div class="list">${S.clients.map(c => { const a = asgOf(c.id).length, l = logsOf(c.id)[0];
      return `<a class="row" href="#klant-${esc(c.id)}"><span class="main"><span class="t">${esc(nameOf(c))}</span><span class="s">${a ? `${a} ${a === 1 ? "workout" : "workouts"}` : "Nog niets toegewezen"} · ${l ? "laatst getraind " + esc(shortDay(l.date)) : "nog niet getraind"}</span></span>${a ? "" : `<span class="badge">Nieuw</span>`}</a>`; }).join("")}</div>`
      : `<p class="note">Nog geen klanten. Zodra iemand inlogt, verschijnt die hier.</p>`}</section>
    <section class="invite"><h2>Klant uitnodigen</h2><p class="note">Stuur je klant deze link. Hij logt in met zijn e-mailadres en verschijnt dan in je lijst. Daarna wijs je hem workouts toe.</p>
      <div class="copyline"><code>${esc(link)}</code><button class="btn small" data-a="copy" data-v="${esc(link)}">Kopieer</button></div></section>`;
}
const woCopy = w => ({ title: w.title, note: w.note || "", min: w.min || null,
  blocks: (w.blocks || []).map(b => ({ name: b.name || "", items: (b.items || []).map(i => ({ n: i.n, s: i.s || "", r: i.r || "", c: i.c || "", ex: i.ex || "" })) })) });
function woMatches(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const text = w => norm([w.title, w.client, w.cat, ...(w.blocks || []).flatMap(b => (b.items || []).map(i => i.n))].join(" "));
  return S.workouts.filter(w => words.every(x => text(w).includes(x)));
}
function clientView(id) {
  const c = S.clients.find(x => x.id === id);
  if (!c) return `<p class="note">Deze klant bestaat niet (meer).</p><a class="btn" href="#klanten">Terug</a>`;
  const asg = asgOf(id), logs = logsOf(id), have = new Set(asg.map(a => a.workout_id));
  const found = S.q.trim() ? woMatches(S.q).slice(0, 30) : [];
  return `<div class="cbar"><a class="round" href="#klanten" aria-label="Terug naar je klanten">${BACK}</a></div>
    <div class="chead"><small>${esc(c.email || "")}</small><h1>${esc(nameOf(c))}</h1></div>
    <form class="inline" data-form="cname" data-v="${esc(id)}"><label class="field">Naam<input id="c-name" value="${esc(c.name)}" maxlength="60"></label><button class="btn small">Bewaar</button></form>
    <section><div class="sec"><h2>Toegewezen workouts</h2><small>${asg.length}</small></div>
    ${asg.length ? `<div class="list">${asg.map(a => { const done = logs.filter(l => l.workout_id === a.workout_id);
      return `<div class="row"><a class="main" href="#w-${encodeURIComponent(a.id)}"><span class="t">${esc(a.data.title)}</span><span class="s">Toegewezen ${esc(shortDay(a.assigned_at))} · ${done.length ? `${done.length}× gedaan, laatst ${esc(shortDay(done[0].date))}` : "nog niet gedaan"}</span></a>
      <button class="btn small" data-a="unassign" data-v="${esc(a.id)}">${S.confirm === a.id ? "Zeker?" : "Haal weg"}</button></div>`; }).join("")}</div>` : `<p class="note">${esc(nameOf(c))} ziet nog niets in de app.</p>`}
    <label class="field">Workout toewijzen<input type="search" id="as-q" value="${esc(S.q)}" placeholder="Typ een titel, klant of oefening" autocomplete="off"></label>
    <div id="as-list">${assignList(found, have, id)}</div></section>
    <section><div class="sec"><h2>Trainingen</h2><small>${logs.length}</small></div>
    ${logs.length ? `<div class="list">${logs.map(l => `<div class="row"><span class="main"><span class="t">${esc(l.title || "Training")}</span><span class="s">${esc(logSummary(l) || "Voltooid zonder cijfers")}</span>${l.note ? `<span class="s">“${esc(l.note)}”</span>` : ""}</span><span class="end">${esc(shortDay(l.date))}</span></div>`).join("")}</div>` : `<p class="note">Nog geen trainingen gelogd.</p>`}</section>`;
}
function assignList(found, have, id) {
  if (!S.q.trim()) return S.workouts.length ? "" : `<p class="note">Zet eerst je workouts over uit MVMNT, bij <a href="#workouts">Workouts</a>.</p>`;
  if (!found.length) return `<p class="note">Geen workout gevonden.</p>`;
  return `<div class="list">${found.map(w => `<div class="row"><span class="main"><span class="t">${esc(w.title)}</span><span class="s">${esc([w.client, w.cat, (w.blocks || []).reduce((t, b) => t + (b.items || []).length, 0) + " oefeningen"].filter(Boolean).join(" · "))}</span></span>
    <button class="btn small${have.has(w.id) ? "" : " primary"}" data-a="assign" data-v="${esc(id)}|${esc(w.id)}">${have.has(w.id) ? "Opnieuw" : "Wijs toe"}</button></div>`).join("")}</div>`;
}
function workoutsView() {
  const list = S.wq.trim() ? woMatches(S.wq) : S.workouts;
  return `<div class="chead"><small>Coach</small><h1>Workouts</h1></div>
    <section class="invite"><h2>Overzetten uit MVMNT</h2>
      <p class="note">Tik in MVMNT bij Workouts op <strong>Kopieer voor klantenapp</strong>, plak het hier en tik op Importeer. Doe dit opnieuw als je workouts aanpast: toegewezen workouts worden dan ook bijgewerkt.</p>
      <textarea id="imp" placeholder="Plak hier wat je in MVMNT kopieerde"></textarea>
      <button class="btn primary" data-a="import" ${S.busy ? "disabled" : ""}>${S.busy ? "Bezig…" : "Importeer"}</button></section>
    <section><div class="sec"><h2>In de klantenapp</h2><small>${S.workouts.length}</small></div>
      <label class="field">Zoek<input type="search" id="w-q" value="${esc(S.wq)}" placeholder="titel, klant of oefening"></label>
      <div class="list" id="w-list">${list.slice(0, 60).map(w => `<div class="row"><span class="main"><span class="t">${esc(w.title)}</span><span class="s">${esc([w.client, w.cat].filter(Boolean).join(" · "))}</span></span><span class="end">${S.asg.filter(a => a.workout_id === w.id).length || ""}</span></div>`).join("") || `<div class="empty">Nog geen workouts.</div>`}</div></section>`;
}
function videosView() {
  const used = new Set(S.workouts.flatMap(w => (w.blocks || []).flatMap(b => (b.items || []).map(i => i.ex))).filter(Boolean));
  const words = norm(S.vq).split(/\s+/).filter(Boolean);
  const list = Object.values(S.ex).filter(e => (S.vall || used.has(e.id)) && words.every(x => norm(e.name).includes(x))).sort((a, b) => !!a.video - !!b.video || a.name.localeCompare(b.name, "nl"));
  const withV = Object.values(S.ex).filter(e => e.video && used.has(e.id)).length;
  return `<div class="chead"><small>Coach</small><h1>Video's</h1></div>
    <p class="note">${withV} van ${used.size} oefeningen uit je workouts hebben een video. Een video komt meteen in elke workout waarin die oefening zit. Het gratis plan heeft 1 GB opslag: hou video's kort, liefst onder 20 MB.</p>
    <div class="filters"><label class="field">Zoek<input type="search" id="v-q" value="${esc(S.vq)}" placeholder="naam van een oefening"></label>
    <button class="chip" data-a="vall" aria-pressed="${S.vall}">Ook oefeningen buiten je workouts</button></div>
    <div class="list">${list.slice(0, 150).map(e => `<div class="row"><span class="main"><span class="t">${esc(e.name)}</span><span class="s">${S.uploading[e.id] ? "Bezig met opladen…" : e.video ? "Video staat klaar" : "Nog geen video"}</span></span>
      <label class="btn small${e.video ? "" : " primary"}">${e.video ? "Vervang" : "Kies video"}<input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" data-up="${esc(e.id)}" hidden></label></div>`).join("") || `<div class="empty">Geen oefeningen gevonden.</div>`}</div>`;
}

/* ---------- actions ---------- */
const A = {
  "login-back": () => { S.login.step = "email"; render(); },
  copy: async v => { try { await navigator.clipboard.writeText(v); toast("Link gekopieerd"); } catch (e) { toast("Kopiëren lukte niet. Selecteer de link en kopieer hem zelf."); } },
  addset: v => { const [id, bi, ii] = v.split("|"), d = S.drafts[id]; if (!d) return; const l = d.sets[bi + "|" + ii], p = l[l.length - 1] || { kg: "", r: "" }; l.push({ kg: p.kg, r: p.r }); lsSet("mv-cdraft", S.drafts); render(); },
  save: async id => {
    const a = S.asg.find(x => x.id === id), d = S.drafts[id];
    if (!a || !d || S.busy) return;
    const items = [];
    a.data.blocks.forEach((b, bi) => b.items.forEach((it, ii) => {
      const sets = (d.sets[bi + "|" + ii] || []).map(s => ({ kg: cnum(s.kg), r: cnum(s.r) })).filter(s => s.kg > 0 || s.r > 0);
      if (sets.length) items.push({ n: it.n, ex: it.ex || "", target: dose(it), sets });
    }));
    S.busy = true; render();
    const { data, error } = await sb.from("logs").insert({ workout_id: a.workout_id, title: a.data.title, date: today(), items, note: d.note.trim() }).select().single();
    S.busy = false;
    if (error) { render(); toast("Bewaren is niet gelukt. Controleer je internet en probeer opnieuw."); return; }
    S.logs.unshift(data); delete S.drafts[id]; lsSet("mv-cdraft", S.drafts);
    toast("Goed gedaan! Je training is bewaard."); location.hash = "";
  },
  assign: async v => {
    const [client, wid] = v.split("|"), w = S.workouts.find(x => x.id === wid);
    if (!w) return;
    const { data, error } = await sb.from("assignments").upsert({ client, workout_id: wid, data: woCopy(w), assigned_at: new Date().toISOString() }, { onConflict: "client,workout_id" }).select().single();
    if (error) { toast("Toewijzen is niet gelukt."); return; }
    S.asg = [data, ...S.asg.filter(a => a.id !== data.id)]; S.q = ""; render(); toast("Toegewezen");
  },
  unassign: async id => {
    if (S.confirm !== id) { S.confirm = id; render(); return; }
    S.confirm = "";
    const { error } = await sb.from("assignments").delete().eq("id", id);
    if (error) { toast("Weghalen is niet gelukt."); return; }
    S.asg = S.asg.filter(a => a.id !== id); render(); toast("Weggehaald bij je klant");
  },
  vall: () => { S.vall = !S.vall; render(); },
  import: async () => {
    let src;
    try { src = JSON.parse($("#imp").value); } catch (e) { toast("Dat is niet wat MVMNT kopieert. Kopieer opnieuw en plak alles."); return; }
    if (!src || src.v !== 1 || !Array.isArray(src.workouts)) { toast("Dat is niet wat MVMNT kopieert. Kopieer opnieuw en plak alles."); return; }
    S.busy = true; render();
    try {
      const ex = (src.exercises || []).filter(e => e && e.id && e.name).map(e => ({ id: String(e.id), name: String(e.name) }));
      for (let i = 0; i < ex.length; i += 300) { const { error } = await sb.from("exercises").upsert(ex.slice(i, i + 300), { onConflict: "id" }); if (error) throw error; }
      const now = new Date().toISOString();
      const wo = src.workouts.filter(w => w && w.id && w.title).map(w => ({ id: String(w.id), title: String(w.title), note: w.note || "", min: parseInt(w.min, 10) || null, client: w.client || "", cat: w.cat || "", blocks: woCopy(w).blocks, updated_at: now }));
      for (let i = 0; i < wo.length; i += 40) { const { error } = await sb.from("workouts").upsert(wo.slice(i, i + 40), { onConflict: "id" }); if (error) throw error; }
      // what clients already have follows the new version
      const byId = Object.fromEntries(wo.map(w => [w.id, w]));
      const upd = S.asg.filter(a => byId[a.workout_id]).map(a => ({ ...a, data: woCopy(byId[a.workout_id]) }));
      for (let i = 0; i < upd.length; i += 40) { const { error } = await sb.from("assignments").upsert(upd.slice(i, i + 40)); if (error) throw error; }
      S.busy = false; await refresh(); toast(`${wo.length} workouts en ${ex.length} oefeningen staan klaar`);
    } catch (e) { S.busy = false; render(); toast("Importeren is niet (helemaal) gelukt. Probeer opnieuw."); }
  }
};
async function upload(id, file) {
  if (!file) return;
  if (file.size > 50 * 1024 * 1024) { toast("Deze video is groter dan 50 MB. Maak hem korter of kleiner."); return; }
  const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
  const path = `ex/${id.replace(/[^a-z0-9-]/gi, "-")}-${Date.now()}.${ext}`, old = (S.ex[id] || {}).video;
  S.uploading[id] = true; render();
  const { error } = await sb.storage.from("videos").upload(path, file, { contentType: file.type || "video/mp4", upsert: false });
  if (!error) {
    const r = await sb.from("exercises").update({ video: path }).eq("id", id);
    if (!r.error) { S.ex[id].video = path; if (old) sb.storage.from("videos").remove([old]); }
  }
  delete S.uploading[id]; render();
  toast(error ? "Opladen is niet gelukt. Probeer opnieuw." : "Video staat klaar");
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-a]");
  if (el && A[el.dataset.a]) { e.preventDefault(); A[el.dataset.a](el.dataset.v); }
});
document.addEventListener("submit", async e => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form;
  if (kind === "mail") {
    const email = $("#l-mail").value.trim();
    if (!email) return;
    S.busy = true; S.login.email = email; render();
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    S.busy = false;
    if (error) { render(); toast(/rate|limit/i.test(error.message) ? "Er zijn net te veel mails verstuurd. Probeer over een paar minuten opnieuw." : "De mail kon niet verstuurd worden. Controleer je e-mailadres."); return; }
    S.login.step = "code"; render();
  } else if (kind === "code") {
    const token = $("#l-code").value.replace(/\s/g, "");
    S.busy = true; render();
    const { error } = await sb.auth.verifyOtp({ email: S.login.email, token, type: "email" });
    S.busy = false;
    if (error) { render(); toast("Die code klopt niet of is verlopen. Vraag een nieuwe aan."); }
  } else if (kind === "name") {
    const name = $("#n-name").value.trim();
    if (!name) return;
    const { error } = await sb.from("profiles").update({ name }).eq("id", S.me.id);
    if (error) { toast("Bewaren is niet gelukt."); return; }
    S.me.name = name; render();
  } else if (kind === "cname") {
    const id = f.dataset.v, name = $("#c-name").value.trim();
    const { error } = await sb.from("profiles").update({ name }).eq("id", id);
    if (error) { toast("Bewaren is niet gelukt."); return; }
    S.clients.find(c => c.id === id).name = name; render(); toast("Naam bewaard");
  }
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.cs) {
    const id = route().slice(2), d = S.drafts[id]; if (!d) return;
    const [bi, ii, j, k] = t.dataset.cs.split("|"); d.sets[bi + "|" + ii][+j][k] = t.value; lsSet("mv-cdraft", S.drafts);
  } else if (t.id === "c-note") { const d = S.drafts[t.dataset.v]; if (d) { d.note = t.value; lsSet("mv-cdraft", S.drafts); } }
  else if (t.id === "as-q") { S.q = t.value; const id = route().slice(6), have = new Set(asgOf(id).map(a => a.workout_id)); $("#as-list").innerHTML = assignList(S.q.trim() ? woMatches(S.q).slice(0, 30) : [], have, id); }
  else if (t.id === "w-q" || t.id === "v-q") { S[t.id === "w-q" ? "wq" : "vq"] = t.value; render(); const again = $("#" + t.id); again.focus(); again.setSelectionRange(t.value.length, t.value.length); }
});
document.addEventListener("change", e => { const t = e.target; if (t.dataset.up) upload(t.dataset.up, t.files[0]); });
$("#logout").addEventListener("click", async () => { await sb.auth.signOut(); S.login = { step: "email", email: "" }; location.hash = ""; });
window.addEventListener("hashchange", () => { S.confirm = ""; render(); window.scrollTo(0, 0); });

// fresh data when the app comes back into view, and every minute while it is open
let lastLoad = 0;
const soft = () => { if (S.session && S.loaded && !S.busy && Date.now() - lastLoad > 20000 && !document.activeElement.matches("input,textarea")) { lastLoad = Date.now(); refresh().catch(() => {}); } };
document.addEventListener("visibilitychange", () => { if (!document.hidden) soft(); });
setInterval(() => { if (!document.hidden) soft(); }, 60000);
sb.auth.onAuthStateChange((ev, session) => {
  const was = S.session && S.session.user.id, now = session && session.user.id;
  S.session = session;
  if (was !== now) setTimeout(load, 0);
});
sb.auth.getSession().then(({ data }) => { S.session = data.session; load(); });
})();
