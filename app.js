'use strict';
/* Schachweg – Grundgerüst: Speicher, Navigation, gemeinsame Bausteine, Startseite. */
const App = (() => {
  const C = window.Chess;
  const KEY = 'schachweg-v1';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const DEFAULT = () => ({
    v: 1,
    profile: { ccUser: '', rating: 500, goal: 1000, cc: null },
    puzzle: { rating: 800, n: 0, hist: [], solved: 0, failed: 0, streak: 0, best: 0, seen: [] },
    lessons: {}, openings: {}, mistakes: [], games: [], reviews: {},
    daily: { date: today(), puzzles: 0, lines: 0, review: 0, lesson: 0, game: 0 },
    streak: { days: 0, last: '' },
    settings: { depth: 10, sound: true, coachLive: true, botLevel: 600, botColor: 'w', theme: '' },
    cache: { puzzles: [] }
  });
  let S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || DEFAULT(); } catch (e) { S = DEFAULT(); }
    const d = DEFAULT();
    for (const k in d) if (S[k] === undefined) S[k] = d[k];
    for (const k in d.settings) if (S.settings[k] === undefined) S.settings[k] = d.settings[k];
    for (const k in d.puzzle) if (S.puzzle[k] === undefined) S.puzzle[k] = d.puzzle[k];
    for (const k in d.profile) if (S.profile[k] === undefined) S.profile[k] = d.profile[k];
    if (S.daily.date !== today()) S.daily = d.daily;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { // Speicher voll: alte Analysen löschen
      const ids = Object.keys(S.reviews); if (ids.length > 3) { delete S.reviews[ids[0]]; save(); }
    }
  }
  function activity(kind, n = 1) {
    if (S.daily.date !== today()) S.daily = DEFAULT().daily;
    S.daily[kind] = (S.daily[kind] || 0) + n;
    const t = today();
    if (S.streak.last !== t) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const ys = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
      S.streak.days = S.streak.last === ys ? S.streak.days + 1 : 1; S.streak.last = t;
    }
    save(); updateDots();
  }

  // ---------- kleine Helfer ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let toastT;
  function toast(msg, ms = 2600) {
    let t = $('.toast'); if (!t) { t = h('<div class="toast"></div>'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms);
  }
  // Töne
  let actx;
  function sound(kind) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(); o.connect(g); g.connect(actx.destination);
      const f = { move: 520, cap: 330, ok: 880, bad: 180, check: 700 }[kind] || 500;
      o.frequency.value = f; o.type = kind === 'bad' ? 'sawtooth' : 'triangle';
      g.gain.setValueAtTime(.0001, actx.currentTime); g.gain.exponentialRampToValueAtTime(.18, actx.currentTime + .01);
      g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + (kind === 'ok' ? .25 : .12));
      o.start(); o.stop(actx.currentTime + .3);
      if (kind === 'ok') { const o2 = actx.createOscillator(), g2 = actx.createGain(); o2.connect(g2); g2.connect(actx.destination); o2.frequency.value = 1320; o2.type = 'triangle'; g2.gain.setValueAtTime(.0001, actx.currentTime + .1); g2.gain.exponentialRampToValueAtTime(.14, actx.currentTime + .11); g2.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .4); o2.start(actx.currentTime + .1); o2.stop(actx.currentTime + .45); }
    } catch (e) { }
  }
  function moveSound(pos, m) { sound((C.mFlags(m) & C.F_CAP) ? 'cap' : 'move'); }

  // Engine (eine für alle Bereiche)
  let engine = null;
  function eng() { if (!engine) engine = new Coach.EngineClient(); return engine; }

  // ---------- gemeinsame Bausteine ----------
  function clsIcon(cls) { const c = CLS[cls]; if (!c) return ''; return `<span class="cls-ic" style="background:${c.col}" title="${c.name}">${c.sym}</span>`; }
  class EvalBar {
    constructor(el) { this.el = el; el.classList.add('evalbar'); el.innerHTML = '<div class="w"></div><div class="n"></div>'; this.flip = false; }
    set(cpW, mateW, orientation) {
      this.flip = orientation === 'b'; this.el.classList.toggle('flip', this.flip);
      let pct;
      if (mateW) pct = mateW > 0 ? 100 : 0; else pct = Coach.winPct(cpW);
      if (mateW === 0 && cpW === null) pct = 50;
      this.el.querySelector('.w').style.height = pct + '%';
      const n = this.el.querySelector('.n');
      const txt = mateW ? 'M' + Math.abs(mateW) : Math.abs(cpW / 100).toFixed(1);
      n.textContent = txt;
      const whiteAhead = mateW ? mateW > 0 : cpW >= 0;
      const atBottom = whiteAhead !== this.flip;
      n.style.top = atBottom ? 'auto' : '3px'; n.style.bottom = atBottom ? '3px' : 'auto';
      n.style.color = whiteAhead ? '#333' : '#eee';
    }
  }
  function moveListHtml(sans, cur, clsList) {
    let s = '';
    for (let i = 0; i < sans.length; i += 2) {
      s += `<div class="mr"><span class="no">${i / 2 + 1}.</span>`;
      for (const j of [i, i + 1]) {
        if (j >= sans.length) { s += '<span></span>'; continue; }
        const c = clsList && clsList[j];
        s += `<span class="mv${j === cur ? ' cur' : ''}" data-i="${j}">${c ? clsIcon(c) : ''}${esc(sans[j])}</span>`;
      }
      s += '</div>';
    }
    return s;
  }
  function capturedInfo(pos) {
    // Materialvorsprung für Spieleranzeige
    const w = pos.material(0), b = pos.material(1);
    return { w: w - b, b: b - w };
  }

  // ---------- Navigation ----------
  const routes = {};
  let current = null, cleanup = null;
  function route(name, fn) { routes[name] = fn; }
  function go(name, ...args) {
    if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
    current = name;
    $$('.navbtn').forEach(b => b.classList.toggle('on', b.dataset.r === name.split('/')[0]));
    const main = $('#main'); main.innerHTML = ''; window.scrollTo(0, 0);
    const fn = routes[name.split('/')[0]];
    if (fn) { const c = fn(main, ...args); if (typeof c === 'function') cleanup = c; }
    if (location.hash !== '#' + name.split('/')[0]) history.replaceState(null, '', '#' + name.split('/')[0]);
  }
  function onCleanup(fn) { cleanup = fn; }
  function updateDots() {
    const dueLines = Opening ? Opening.dueCount() : 0;
    const dueMis = S.mistakes.filter(m => (m.due || 0) <= Date.now()).length;
    const d1 = $('#dot-eroeffnungen'), d2 = $('#dot-raetsel');
    if (d1) { d1.textContent = dueLines; d1.classList.toggle('hidden', !dueLines); }
    if (d2) { d2.textContent = dueMis; d2.classList.toggle('hidden', !dueMis); }
  }
  let Opening = null; // wird von ui-eroeffnungen gesetzt
  function registerOpening(o) { Opening = o; }

  // ---------- Chess.com ----------
  async function ccFetch(path) {
    const r = await fetch('https://api.chess.com/pub/' + path);
    if (r.status === 404) throw new Error('Benutzer nicht gefunden');
    if (!r.ok) throw new Error('Chess.com antwortet nicht (' + r.status + ')');
    return r.json();
  }
  async function ccStats(user) {
    const j = await ccFetch('player/' + encodeURIComponent(user.toLowerCase()) + '/stats');
    const g = k => j[k] && j[k].last ? j[k].last.rating : null;
    const cc = { rapid: g('chess_rapid'), blitz: g('chess_blitz'), bullet: g('chess_bullet'), daily: g('chess_daily'), puzzles: j.tactics && j.tactics.highest ? j.tactics.highest.rating : null, ts: Date.now() };
    S.profile.cc = cc;
    const main = cc.rapid || cc.blitz || cc.daily || cc.bullet;
    if (main) S.profile.rating = main;
    save(); return cc;
  }

  // ---------- Startseite ----------
  const LADDER = [500, 800, 1000, 1200, 1500];
  function stageOf(r) { return r < 800 ? 1 : r < 1200 ? 2 : 3; }
  function insights() {
    const g = S.games.filter(x => x.userColor != null).slice(-10);
    if (!g.length) return null;
    const n = g.length;
    const acc = g.map(x => x.acc && x.acc[x.userColor]).filter(x => x != null);
    const avgAcc = acc.length ? acc.reduce((a, b) => a + b, 0) / acc.length : null;
    const sum = k => g.reduce((a, x) => a + ((x.counts && x.counts[x.userColor] && x.counts[x.userColor][k]) || 0), 0);
    const bl = sum('blunder') / n, mi = sum('mistake') / n, ms = sum('miss') / n;
    const phases = [0, 0, 0]; for (const x of g) if (x.errPhase) for (let i = 0; i < 3; i++) phases[i] += x.errPhase[i] || 0;
    const ph = ['Eröffnung', 'Mittelspiel', 'Endspiel'][phases.indexOf(Math.max(...phases))];
    let rec;
    if (bl >= 1.5) rec = { t: 'Du stellst noch zu oft Figuren ein. Mach vor jedem Zug den Blunder-Check.', go: ['lernen', 'blundercheck'] };
    else if (ms >= 1) rec = { t: 'Du verpasst Chancen, wenn dein Gegner patzt. Trainiere Taktik-Rätsel.', go: ['raetsel'] };
    else if (Math.max(...phases) && ph === 'Eröffnung') rec = { t: 'Viele Fehler passieren in der Eröffnung. Übe dein Repertoire.', go: ['eroeffnungen'] };
    else if (Math.max(...phases) && ph === 'Endspiel') rec = { t: 'Im Endspiel verschenkst du Punkte. Schau dir die Endspiel-Lektionen an.', go: ['lernen', 'bauernendspiel'] };
    else rec = { t: 'Weiter so! Löse täglich Rätsel und analysiere jede Partie.', go: ['raetsel'] };
    return { n, avgAcc, bl, mi, ms, ph: Math.max(...phases) ? ph : null, rec };
  }
  function sparkline(hist) {
    if (hist.length < 2) return '<div class="tiny">Noch zu wenige Rätsel für eine Kurve.</div>';
    const pts = hist.slice(-60); const ys = pts.map(p => p[1]);
    const mn = Math.min(...ys) - 20, mx = Math.max(...ys) + 20, W = 300, H = 90;
    const d = pts.map((p, i) => `${(i / (pts.length - 1) * W).toFixed(1)},${(H - (p[1] - mn) / (mx - mn) * H).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${d}" fill="none" stroke="#7fc34d" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><div class="row between tiny"><span>${Math.round(mn + 20)}</span><span>letzte ${pts.length} Rätsel</span><span>${Math.round(mx - 20)}</span></div>`;
  }
  route('start', main => {
    const r = S.profile.rating, goal = S.profile.goal;
    const nextLesson = window.Lessons.LESSONS.find(l => !(S.lessons[l.id] && S.lessons[l.id].completed));
    const dueLines = Opening ? Opening.dueCount() : 0;
    const dueMis = S.mistakes.filter(m => (m.due || 0) <= Date.now()).length;
    const ins = insights();
    const tasks = [
      { ok: S.daily.puzzles >= 10, t: `10 Rätsel lösen`, s: `${Math.min(10, S.daily.puzzles)} / 10 heute`, go: ['raetsel'] },
      { ok: S.daily.lines >= 3 || (dueLines === 0 && S.daily.lines > 0), t: 'Eröffnung wiederholen', s: dueLines ? `${dueLines} Linien fällig` : `${S.daily.lines} / 3 Linien heute`, go: ['eroeffnungen'] },
      nextLesson ? { ok: S.daily.lesson >= 1, t: `Lektion: ${nextLesson.title}`, s: `Stufe ${nextLesson.stage}`, go: ['lernen', nextLesson.id] } : null,
      { ok: S.daily.review >= 1, t: 'Eine eigene Partie analysieren', s: S.profile.ccUser ? 'von Chess.com laden' : 'Chess.com-Name eintragen oder PGN einfügen', go: ['analyse'] },
      dueMis ? { ok: false, t: 'Fehler-Training', s: `${dueMis} eigene Fehler wiederholen`, go: ['raetsel', 'fehler'] } : null
    ].filter(Boolean);
    const doneN = tasks.filter(t => t.ok).length;
    const cc = S.profile.cc;
    main.innerHTML = `
      <div class="grid g2">
        <div class="card hero">
          <div class="row between"><h1>Hallo! 👋</h1><span class="chip">🔥 ${S.streak.days} ${S.streak.days === 1 ? 'Tag' : 'Tage'}</span></div>
          <div class="muted">Dein Weg: <b>${r}</b> → <b>${goal}</b>${goal < 1500 ? ' → 1500' : ''}</div>
          <div class="ladder">${LADDER.slice(0, -1).map((a, i) => { const b = LADDER[i + 1]; const p = Math.max(0, Math.min(1, (r - a) / (b - a))); return `<div class="st"><div class="b"><i style="width:${p * 100}%"></i></div>${a}–${b}</div>`; }).join('')}</div>
          <div class="row" style="margin-top:12px">
            ${cc ? `<span class="chip">Schnellschach ${cc.rapid || '–'}</span><span class="chip">Blitz ${cc.blitz || '–'}</span>` : ''}
            <span class="chip">🧩 Rätsel ${Math.round(S.puzzle.rating)}</span>
            <button class="chip" id="btn-profile">⚙ ${S.profile.ccUser ? esc(S.profile.ccUser) : 'Chess.com verbinden'}</button>
          </div>
        </div>
        <div class="card">
          <div class="row between"><h2>Dein Plan für heute</h2><span class="pill">${doneN}/${tasks.length}</span></div>
          ${tasks.map((t, i) => `<div class="task${t.ok ? ' ok' : ''}" data-i="${i}" style="cursor:pointer"><div class="ck">${t.ok ? '✓' : ''}</div><div style="flex:1"><div style="font-weight:700">${esc(t.t)}</div><div class="tiny">${esc(t.s)}</div></div><span class="muted">›</span></div>`).join('')}
        </div>
        <div class="card">
          <h2>Coach-Auswertung</h2>
          ${ins ? `<div class="grid g3" style="grid-template-columns:repeat(3,1fr)">
              <div><div class="rating-big" style="font-size:1.5rem">${ins.avgAcc != null ? Math.round(ins.avgAcc) + ' %' : '–'}</div><div class="tiny">Ø Genauigkeit</div></div>
              <div><div class="rating-big" style="font-size:1.5rem;color:#fa412d">${ins.bl.toFixed(1).replace('.', ',')}</div><div class="tiny">Patzer pro Partie</div></div>
              <div><div class="rating-big" style="font-size:1.5rem;color:#ffa459">${(ins.mi + ins.ms).toFixed(1).replace('.', ',')}</div><div class="tiny">Fehler pro Partie</div></div></div>
              <p class="small">${ins.ph ? `Die meisten Fehler passieren im <b>${ins.ph}</b>. ` : ''}${esc(ins.rec.t)}</p>
              <button class="btn sm" id="btn-rec">Los geht’s</button>
              <div class="tiny" style="margin-top:6px">aus deinen letzten ${ins.n} analysierten Partien</div>`
        : `<p class="muted small">Analysiere ein paar deiner Partien – dann sage ich dir, woran du am meisten arbeiten solltest.</p><button class="btn sm" data-go="analyse">Partie analysieren</button>`}
        </div>
        <div class="card">
          <div class="row between"><h2>Rätsel-Wertung</h2><span class="rating-big" style="font-size:1.4rem">${Math.round(S.puzzle.rating)}</span></div>
          ${sparkline(S.puzzle.hist)}
          <div class="row small muted" style="margin-top:6px"><span>✓ ${S.puzzle.solved} gelöst</span><span>✕ ${S.puzzle.failed} falsch</span><span>Beste Serie ${S.puzzle.best}</span></div>
        </div>
      </div>
      <div class="card" style="margin-top:12px">
        <h2>So kommst du auf 1000 – und weiter</h2>
        <div class="grid g3 small">
          <div><b>1. Keine Figuren verschenken.</b><br><span class="muted">Bis 1000 entscheidet fast jede Partie ein eingestellter Stein. Blunder-Check vor jedem Zug.</span></div>
          <div><b>2. Täglich Taktik.</b><br><span class="muted">10–20 Rätsel am Tag schulen den Blick für Gabeln, Fesselungen und Matts.</span></div>
          <div><b>3. Längere Partien.</b><br><span class="muted">Spiele 10 oder 15 Minuten statt Blitz – du brauchst Zeit für den Blunder-Check.</span></div>
          <div><b>4. Jede Partie analysieren.</b><br><span class="muted">Schau dir deine Patzer an und übe sie im Fehler-Training nach.</span></div>
          <div><b>5. Ein kleines Repertoire.</b><br><span class="muted">Mit Weiß Italienisch oder London, mit Schwarz 1...e5 und 1...d5 – mehr brauchst du lange nicht.</span></div>
          <div><b>6. Endspiele.</b><br><span class="muted">Ab 1200 gewinnt, wer Opposition, Lucena und Philidor kann.</span></div>
        </div>
      </div>`;
    $$('.task', main).forEach(el => el.onclick = () => go(...tasks[+el.dataset.i].go));
    $$('[data-go]', main).forEach(el => el.onclick = () => go(el.dataset.go));
    if (ins) $('#btn-rec', main).onclick = () => go(...ins.rec.go);
    $('#btn-profile', main).onclick = () => profileDialog();
    // Chess.com-Wertung gelegentlich aktualisieren
    if (S.profile.ccUser && (!cc || Date.now() - cc.ts > 6 * 3600e3)) ccStats(S.profile.ccUser).then(() => { if (current === 'start') go('start'); }).catch(() => { });
  });

  function profileDialog() {
    const main = $('#main');
    main.innerHTML = `<div class="card" style="max-width:520px">
      <h2>Profil</h2>
      <div class="stack">
        <label class="small muted">Dein Chess.com-Benutzername (öffentlich, kein Passwort nötig)</label>
        <div class="row"><input id="cc-user" placeholder="z. B. MaxMustermann" value="${esc(S.profile.ccUser)}" style="flex:1"><button class="btn pri" id="cc-ok">Verbinden</button></div>
        <div id="cc-msg" class="small muted"></div>
        <label class="small muted">Deine aktuelle Wertung (wird von Chess.com übernommen, sonst selbst eintragen)</label>
        <input id="rating" type="number" min="100" max="3000" value="${S.profile.rating}">
        <label class="small muted">Dein Ziel</label>
        <select id="goal">${[800, 1000, 1200, 1500, 1800].map(g => `<option ${g === S.profile.goal ? 'selected' : ''}>${g}</option>`).join('')}</select>
        <label class="row small"><input type="checkbox" id="snd" ${S.settings.sound ? 'checked' : ''}> Töne</label>
        <div class="row"><button class="btn pri" id="save">Speichern</button><button class="btn ghost" id="back">Zurück</button></div>
        <hr style="border-color:var(--line)">
        <div class="row"><button class="btn sm ghost" id="exp">Daten sichern</button><button class="btn sm ghost" id="imp">Daten einspielen</button><input type="file" id="impf" accept=".json" class="hidden"></div>
        <div class="tiny">Alle Daten bleiben auf diesem Gerät (im Browser). Rätsel kommen von lichess.org, deine Partien von api.chess.com – beide kostenlos und ohne Anmeldung.</div>
      </div></div>`;
    $('#cc-ok').onclick = async () => {
      const u = $('#cc-user').value.trim(); if (!u) return;
      $('#cc-msg').textContent = 'Frage Chess.com …';
      try { const cc = await ccStats(u); S.profile.ccUser = u; save(); $('#rating').value = S.profile.rating; $('#cc-msg').innerHTML = `✓ Verbunden. Schnellschach ${cc.rapid || '–'}, Blitz ${cc.blitz || '–'}, Bullet ${cc.bullet || '–'}.`; }
      catch (e) { $('#cc-msg').textContent = '✕ ' + e.message; }
    };
    $('#save').onclick = () => { S.profile.rating = +$('#rating').value || S.profile.rating; S.profile.goal = +$('#goal').value; S.settings.sound = $('#snd').checked; S.profile.ccUser = $('#cc-user').value.trim() || S.profile.ccUser; save(); go('start'); };
    $('#back').onclick = () => go('start');
    $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `schachweg-${today()}.json`; a.click(); };
    $('#imp').onclick = () => $('#impf').click();
    $('#impf').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j.v) throw 0; S = j; save(); load(); toast('Daten eingespielt'); go('start'); } catch (er) { toast('Datei nicht lesbar'); } };
  }

  // Brett mit Spielerleisten + Bewertungsbalken
  function boardBlock(opts = {}) {
    const el = h(`<div class="boardcol-wrap">
      <div class="player top"><span class="clr"></span><span class="nm"></span><span class="mat"></span></div>
      <div class="boardcol">${opts.evalbar ? '<div class="evalbar-el"></div>' : ''}<div class="boardwrap"><div class="board-el"></div></div></div>
      <div class="player bottom"><span class="clr"></span><span class="nm"></span><span class="mat"></span></div></div>`);
    const board = new Board($('.board-el', el), opts);
    const bar = opts.evalbar ? new EvalBar($('.evalbar-el', el)) : null;
    if (!opts.players) { $('.player.top', el).classList.add('hidden'); $('.player.bottom', el).classList.add('hidden'); }
    const setPlayers = (white, black, pos) => {
      const o = board.orientation; const top = o === 'w' ? ['b', black] : ['w', white], bot = o === 'w' ? ['w', white] : ['b', black];
      const mi = pos ? capturedInfo(pos) : { w: 0, b: 0 };
      for (const [sel, [c, name]] of [['.top', top], ['.bottom', bot]]) {
        const p = $('.player' + sel, el); $('.clr', p).style.background = c === 'w' ? '#f0f0f0' : '#222';
        $('.nm', p).textContent = name || (c === 'w' ? 'Weiß' : 'Schwarz');
        $('.mat', p).textContent = mi[c] > 0 ? '+' + mi[c] : '';
      }
    };
    if (bar) { const be = $('.evalbar-el', el); const ro = new ResizeObserver(() => { be.style.height = $('.board-el', el).offsetHeight + 'px'; }); ro.observe($('.board-el', el)); }
    return { el, board, bar, setPlayers };
  }

  function start() {
    load();
    $$('.navbtn').forEach(b => b.onclick = () => go(b.dataset.r));
    const r = location.hash.slice(1);
    go(routes[r] ? r : 'start');
    updateDots();
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
  }

  return {
    start, go, route, onCleanup, save, activity, toast, sound, moveSound, eng, h, $, $$, esc, clsIcon, EvalBar, moveListHtml,
    boardBlock, ccFetch, ccStats, today, registerOpening, updateDots, stageOf,
    get S() { return S; }, get current() { return current; }
  };
})();
