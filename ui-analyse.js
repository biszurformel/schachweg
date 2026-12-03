'use strict';
/* Partieanalyse: Chess.com-Partien laden oder PGN einfügen, jede Partie Zug für Zug bewerten (Brillant bis Patzer),
   Genauigkeit, Bewertungskurve, Coach-Erklärungen, Fehler ins Training übernehmen. */
(() => {
  const C = window.Chess, { h, $, $$, esc } = App;
  const ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
  const DEPTHS = { schnell: 7, normal: 9, gruendlich: 11 };
  let ccCache = null;

  App.route('analyse', (main, a1, a2) => {
    if (a1 === 'neu') return runReview(main, a2);
    if (a1 === 'review') return showReview(main, App.S.reviews[a2], a2);
    home(main);
  });

  function home(main) {
    const S = App.S;
    const tab = S.settings.anaTab || (S.profile.ccUser ? 'cc' : 'pgn');
    main.innerHTML = `<h1>Partieanalyse</h1>
      <p class="muted">Der Coach bewertet jeden Zug – von <b style="color:#1bada6">brillant</b> bis <b style="color:#fa412d">Patzer</b> – und erklärt dir, was besser gewesen wäre. Kostenlos und so oft du willst.</p>
      <div class="row between" style="margin-bottom:12px"><div class="seg" id="tabs"><button data-t="cc">Chess.com</button><button data-t="pgn">PGN einfügen</button><button data-t="mine">Meine Analysen (${S.games.length})</button></div>
      <div class="seg" id="dp">${Object.keys(DEPTHS).map(k => `<button data-d="${k}">${{ schnell: 'Schnell', normal: 'Normal', gruendlich: 'Gründlich' }[k]}</button>`).join('')}</div></div>
      <div id="tc"></div>`;
    const dsel = S.settings.anaDepth || 'normal';
    $$('#dp button').forEach(b => { b.classList.toggle('on', b.dataset.d === dsel); b.onclick = () => { S.settings.anaDepth = b.dataset.d; App.save(); $$('#dp button').forEach(x => x.classList.toggle('on', x === b)); }; });
    $$('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === tab); b.onclick = () => { S.settings.anaTab = b.dataset.t; App.save(); home(main); }; });
    const tc = $('#tc');
    if (tab === 'pgn') {
      tc.innerHTML = `<div class="card"><p class="small muted" style="margin-top:0">Füge eine Partie im PGN-Format ein (bei Chess.com: Partie öffnen → Teilen → PGN kopieren).</p>
        <textarea id="pgn" placeholder="[Event &quot;Live Chess&quot;]&#10;1. e4 e5 2. Nf3 ..."></textarea>
        <div class="row" style="margin-top:8px"><span class="small muted">Ich war:</span><div class="seg" id="uc"><button data-c="0">Weiß</button><button data-c="1">Schwarz</button><button data-c="-1">egal</button></div>
        <span style="flex:1"></span><button class="btn pri" id="go">Analysieren</button></div></div>`;
      let uc = '0'; const upd = () => $$('#uc button').forEach(b => b.classList.toggle('on', b.dataset.c === uc)); upd();
      $$('#uc button').forEach(b => b.onclick = () => { uc = b.dataset.c; upd(); });
      $('#go').onclick = () => {
        const txt = $('#pgn').value.trim(); if (!txt) return;
        const g = gameFromPgn(txt); if (!g) { App.toast('Diese PGN kann ich nicht lesen.'); return; }
        if (S.profile.ccUser) { const u = S.profile.ccUser.toLowerCase(); if ((g.white || '').toLowerCase() === u) uc = '0'; else if ((g.black || '').toLowerCase() === u) uc = '1'; }
        g.userColor = uc === '-1' ? null : +uc;
        App.go('analyse', 'neu', g);
      };
    } else if (tab === 'mine') {
      const list = S.games.slice().reverse();
      tc.innerHTML = list.length ? `<div class="stack">${list.map(g => gameRow(g, true)).join('')}</div>` : `<div class="card muted">Noch keine Analysen.</div>`;
      $$('[data-rev]', tc).forEach(b => b.onclick = () => { if (S.reviews[b.dataset.rev]) App.go('analyse', 'review', b.dataset.rev); else App.toast('Diese Analyse ist nicht mehr gespeichert.'); });
    } else {
      if (!S.profile.ccUser) {
        tc.innerHTML = `<div class="card" style="max-width:560px"><p style="margin-top:0">Trag deinen Chess.com-Benutzernamen ein. Ich lade dann deine letzten Partien – ohne Passwort, über die öffentliche Schnittstelle von Chess.com.</p>
          <div class="row"><input id="u" placeholder="Benutzername" style="flex:1"><button class="btn pri" id="ok">Partien laden</button></div><div id="msg" class="small muted" style="margin-top:6px"></div></div>`;
        $('#ok').onclick = async () => { const u = $('#u').value.trim(); if (!u) return; $('#msg').textContent = 'Frage Chess.com …'; try { await App.ccStats(u); S.profile.ccUser = u; App.save(); home(main); } catch (e) { $('#msg').textContent = '✕ ' + e.message; } };
        return;
      }
      tc.innerHTML = `<div class="row between" style="margin-bottom:8px"><span class="small muted">Letzte Partien von <b>${esc(S.profile.ccUser)}</b></span><button class="btn sm ghost" id="rl">↻ Neu laden</button></div><div id="gl" class="stack"><div class="card muted">Lade Partien …</div></div>`;
      $('#rl').onclick = () => { ccCache = null; home(main); };
      loadCC().then(games => {
        const gl = $('#gl'); if (!gl) return;
        if (!games.length) { gl.innerHTML = '<div class="card muted">Keine Partien in den letzten zwei Monaten gefunden.</div>'; return; }
        gl.innerHTML = games.slice(0, 40).map((g, i) => gameRow(g, false, i)).join('');
        $$('[data-i]', gl).forEach(b => b.onclick = () => { const g = games[+b.dataset.i]; if (S.reviews[g.id]) App.go('analyse', 'review', g.id); else App.go('analyse', 'neu', g); });
      }).catch(e => { const gl = $('#gl'); if (gl) gl.innerHTML = `<div class="card">✕ ${esc(e.message)}<br><span class="small muted">Ohne Internet geht das Laden nicht – PGN einfügen funktioniert aber.</span></div>`; });
    }
  }
  function resultFor(g) {
    if (g.userColor == null || !g.result) return '';
    if (g.result === '1/2-1/2') return '<span class="res-d">½</span>';
    const won = (g.result === '1-0') === (g.userColor === 0);
    return won ? '<span class="res-w">Sieg</span>' : '<span class="res-l">Niederlage</span>';
  }
  function gameRow(g, mine, i) {
    const S = App.S; const done = !!S.reviews[g.id];
    const opp = g.userColor === 0 ? `${g.black}${g.blackElo ? ' (' + g.blackElo + ')' : ''}` : g.userColor === 1 ? `${g.white}${g.whiteElo ? ' (' + g.whiteElo + ')' : ''}` : `${g.white} – ${g.black}`;
    const d = g.date ? new Date(g.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : '';
    const acc = g.acc && g.userColor != null && g.acc[g.userColor] != null ? `${Math.round(g.acc[g.userColor])} %` : '';
    return `<button class="list-item" ${mine ? `data-rev="${esc(g.id)}"` : `data-i="${i}"`}><div class="ic">${g.userColor === 1 ? '♚' : '♔'}</div>
      <div class="main"><div class="t">${g.userColor != null ? 'gegen ' : ''}${esc(opp)}</div><div class="s">${d}${g.timeClass ? ' · ' + esc({ rapid: 'Schnellschach', blitz: 'Blitz', bullet: 'Bullet', daily: 'Täglich' }[g.timeClass] || g.timeClass) : ''}${g.opening ? ' · ' + esc(g.opening) : ''}</div></div>
      <div style="text-align:right">${resultFor(g)}<div class="tiny">${done ? '✓ analysiert ' + acc : 'Analysieren ›'}</div></div></button>`;
  }
  function gameFromPgn(txt) {
    try {
      const p = C.parsePgn(txt);
      const pos = new C.Position(p.startFen); const sans = [];
      for (const s of p.sans) { const m = pos.fromSan(s); if (!m) break; sans.push(pos.san(m)); pos.make(m); }
      if (!sans.length) return null;
      const H = p.headers;
      return { id: 'g' + hash(txt), startFen: p.startFen, sans, white: H.White || 'Weiß', black: H.Black || 'Schwarz', whiteElo: H.WhiteElo, blackElo: H.BlackElo, result: H.Result || '', date: H.UTCDate || H.Date ? Date.parse((H.UTCDate || H.Date).replace(/\./g, '-')) || Date.now() : Date.now(), source: 'pgn' };
    } catch (e) { return null; }
  }
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }

  async function loadCC() {
    const S = App.S;
    if (ccCache && ccCache.user === S.profile.ccUser && Date.now() - ccCache.ts < 120e3) return ccCache.games;
    const user = S.profile.ccUser.toLowerCase();
    const arch = await App.ccFetch('player/' + encodeURIComponent(user) + '/games/archives');
    const urls = (arch.archives || []).slice(-2).reverse();
    let games = [];
    for (const u of urls) {
      const r = await fetch(u); if (!r.ok) continue;
      const j = await r.json();
      for (const x of (j.games || []).reverse()) {
        if (x.rules !== 'chess' || !x.pgn) continue;
        const g = gameFromPgn(x.pgn); if (!g) continue;
        g.id = 'cc' + (x.uuid || hash(x.url || x.pgn));
        g.white = x.white.username; g.black = x.black.username; g.whiteElo = x.white.rating; g.blackElo = x.black.rating;
        g.userColor = x.white.username.toLowerCase() === user ? 0 : x.black.username.toLowerCase() === user ? 1 : null;
        g.timeClass = x.time_class; g.url = x.url; g.date = (x.end_time || 0) * 1000;
        const wr = x.white.result, br = x.black.result;
        g.result = wr === 'win' ? '1-0' : br === 'win' ? '0-1' : '1/2-1/2';
        g.endReason = wr === 'win' ? br : wr;
        games.push(g);
      }
      if (games.length >= 25) break;
    }
    ccCache = { user: S.profile.ccUser, ts: Date.now(), games };
    return games;
  }

  // ---------- Analyse laufen lassen ----------
  function runReview(main, game) {
    if (!game) return home(main);
    const S = App.S; let cancelled = false;
    const depth = DEPTHS[S.settings.anaDepth || 'normal'];
    main.innerHTML = `<div class="card progress-wrap" style="max-width:560px;margin:30px auto">
      <div class="coach" style="text-align:left"><div class="av">🎓</div><div class="bub"><b>Ich analysiere deine Partie.</b><br><span class="small muted" id="pt">Zug 0 von ${game.sans.length}</span></div></div>
      <div class="bar" style="margin:18px 0 8px"><i id="pb" style="width:0%"></i></div>
      <div class="small muted" id="last"></div>
      <button class="btn ghost" id="cx" style="margin-top:14px">Abbrechen</button></div>`;
    $('#cx').onclick = () => { cancelled = true; App.eng().cancel(); App.go('analyse'); };
    const t0 = Date.now();
    Coach.reviewGame(App.eng(), game, {
      depth, time: 20000, cancelled: () => cancelled,
      onProgress: (f, p) => {
        const pb = $('#pb'); if (!pb) return;
        pb.style.width = (f * 100).toFixed(1) + '%';
        const n = Math.round(f * game.sans.length); const el = (Date.now() - t0) / 1000; const rest = Math.max(0, el / f * (1 - f));
        $('#pt').textContent = `Zug ${n} von ${game.sans.length} · noch ca. ${Math.ceil(rest)} s`;
        $('#last').innerHTML = `${App.clsIcon(p.cls)} ${esc(p.san)} – ${esc(CLS[p.cls].name)}`;
      }
    }).then(rev => {
      if (cancelled) return;
      rev.game = { id: game.id, white: game.white, black: game.black, whiteElo: game.whiteElo, blackElo: game.blackElo, result: game.result, userColor: game.userColor, date: game.date, url: game.url, timeClass: game.timeClass, endReason: game.endReason, source: game.source };
      storeReview(game, rev);
      App.activity('review');
      App.onCleanup(showReview($('#main'), rev, game.id));
    }).catch(e => { if (!cancelled) { $('#main').innerHTML = `<div class="card">Analyse fehlgeschlagen: ${esc(e.message)}</div>`; } });
    return () => { if (!cancelled) { cancelled = true; App.eng().cancel(); } };
  }
  function phaseOf(fen, ply) {
    if (ply < 20) return 0;
    const p = new C.Position(fen); const np = (p.material(0) + p.material(1)) - countPawns(p);
    return np <= 20 ? 2 : 1;
  }
  function countPawns(p) { let n = 0; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } if ((p.b[s] & 7) === C.PAWN) n++; } return n; }
  function storeReview(game, rev) {
    const S = App.S;
    const uc = game.userColor;
    const errPhase = [0, 0, 0];
    rev.plies.forEach((p, i) => { if (uc != null && p.side === uc && ['mistake', 'blunder', 'miss'].includes(p.cls)) errPhase[phaseOf(p.fen, i)]++; });
    const sum = { id: game.id, date: game.date, white: game.white, black: game.black, whiteElo: game.whiteElo, blackElo: game.blackElo, result: game.result, opening: rev.opening, acc: rev.summary.accuracy, userColor: uc, counts: rev.summary.counts, errPhase, timeClass: game.timeClass };
    S.games = S.games.filter(g => g.id !== game.id); S.games.push(sum); if (S.games.length > 60) S.games.shift();
    S.reviews[game.id] = rev;
    const ids = Object.keys(S.reviews); while (ids.length > 25) delete S.reviews[ids.shift()];
    App.save();
  }

  // ---------- Bericht anzeigen ----------
  function showReview(main, rev, id) {
    if (!rev) return home(main);
    const S = App.S; const g = rev.game || {};
    const plies = rev.plies; const N = plies.length;
    const uc = g.userColor;
    let cur = N - 1, showBest = true;
    const positions = [new C.Position(rev.startFen)];
    for (const p of plies) { const q = positions[positions.length - 1].clone(); q.make(q.fromUci(p.uci)); positions.push(q); }
    const acc = rev.summary.accuracy;
    const nonBook = side => plies.filter(p => p.side === side && p.cls !== 'book' && p.cls !== 'forced').length;
    const perf = [nonBook(0) >= 12 ? Coach.perfFromAcc(acc[0]) : null, nonBook(1) >= 12 ? Coach.perfFromAcc(acc[1]) : null];
    const cnt = rev.summary.counts;
    const mineBad = uc != null ? plies.filter(p => p.side === uc && ['mistake', 'blunder', 'miss'].includes(p.cls)) : [];
    main.innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn sm ghost" id="back">‹ Analysen</button>
        <div class="small muted">${esc(rev.opening || '')}${g.url ? ` · <a href="${esc(g.url)}" target="_blank" rel="noopener">auf Chess.com ↗</a>` : ''}</div></div>
      <div class="play">
        <div><div id="bb"></div><svg class="graph" id="graph" style="margin-top:10px"></svg></div>
        <div class="stack">
          <div class="card">
            <div class="acc-box">
              <div><div class="tiny">⬜ ${esc(g.white || 'Weiß')}${uc === 0 ? ' (du)' : ''}</div><div class="v">${acc[0] != null ? acc[0].toFixed(1).replace('.', ',') : '–'}</div><div class="tiny">Genauigkeit${perf[0] ? ' · Leistung ≈ ' + perf[0] : ''}</div></div>
              <div><div class="tiny">⬛ ${esc(g.black || 'Schwarz')}${uc === 1 ? ' (du)' : ''}</div><div class="v">${acc[1] != null ? acc[1].toFixed(1).replace('.', ',') : '–'}</div><div class="tiny">Genauigkeit${perf[1] ? ' · Leistung ≈ ' + perf[1] : ''}</div></div>
            </div>
            <table class="summary" style="margin-top:10px">${ORDER.map(k => `<tr><td class="n">${(cnt[0] && cnt[0][k]) || 0}</td><td>${App.clsIcon(k)} ${CLS[k].name}</td><td class="n">${(cnt[1] && cnt[1][k]) || 0}</td></tr>`).join('')}</table>
          </div>
          <div class="card">
            <div class="coach"><div class="av">🎓</div><div class="bub" id="cm"></div></div>
            <div class="navrow" style="margin-top:12px"><button class="btn" id="first">⏮</button><button class="btn" id="prev">◀</button><button class="btn" id="nxt">▶</button><button class="btn" id="last">⏭</button></div>
            <div class="row" style="margin-top:8px"><button class="btn sm" id="key">⚡ Nächster Fehler</button><button class="btn sm" id="bst">Bester Zug: an</button><button class="btn sm" id="flip">⇅</button>
            ${mineBad.length ? `<button class="btn sm pri" id="train">➕ ${mineBad.length} Fehler ins Training</button>` : ''}</div>
          </div>
          <div class="card"><div class="moves" id="ml"></div></div>
        </div>
      </div>`;
    $('#back').onclick = () => { S.settings.anaTab = 'mine'; App.go('analyse'); };
    const bb = App.boardBlock({ evalbar: true, players: true }); $('#bb').appendChild(bb.el);
    const board = bb.board; board.movable = null; board.setOrientation(uc === 1 ? 'b' : 'w');
    const sans = plies.map(p => p.san);
    const clsList = plies.map(p => p.cls);
    function show(anim) {
      const pos = positions[cur + 1];
      const p = plies[cur];
      const arrows = [];
      if (p && showBest && p.best && p.best.uci !== p.uci && !['book', 'best', 'brilliant', 'great', 'forced'].includes(p.cls)) arrows.push({ from: p.best.uci.slice(0, 2), to: p.best.uci.slice(2, 4), color: 'g' });
      board.set(pos, { lastMove: p ? p.uci : null, animate: anim, arrows, badge: p ? { sq: p.uci.slice(2, 4), cls: p.cls } : null });
      bb.setPlayers((g.white || 'Weiß') + (g.whiteElo ? ` (${g.whiteElo})` : ''), (g.black || 'Schwarz') + (g.blackElo ? ` (${g.blackElo})` : ''), pos);
      if (bb.bar) bb.bar.set(p ? p.evalW : 30, p ? p.mateW : 0, board.orientation);
      const cm = $('#cm');
      if (!p) cm.innerHTML = `Grundstellung. Klick dich mit ▶ durch die Partie oder spring mit „Nächster Fehler“ zu den wichtigen Momenten.`;
      else {
        const c = CLS[p.cls]; const no = `${Math.floor(cur / 2) + 1}${p.side ? '...' : '.'}`;
        const ev = p.mateW ? (p.mateW > 0 ? '#' : '#-') + Math.abs(p.mateW) : Coach.fmtScore(p.evalW);
        cm.innerHTML = `<div class="row between"><b class="cl" style="color:${c.col}">${App.clsIcon(p.cls)} ${no} ${esc(p.san)} – ${c.name}</b><span class="pill">${ev}</span></div><div style="margin-top:4px">${esc(p.text)}</div>` +
          (p.best && p.best.uci !== p.uci && !['book', 'forced'].includes(p.cls) ? `<div class="tiny" style="margin-top:6px">Engine-Linie: ${esc(p.best.pv.join(' '))}</div>` : '');
      }
      $('#ml').innerHTML = App.moveListHtml(sans, cur, clsList);
      $$('#ml .mv').forEach(e => e.onclick = () => { cur = +e.dataset.i; show(false); });
      const ce = $('#ml .mv.cur'); if (ce) { const ml = $('#ml'); const top = ce.offsetTop - ml.offsetTop; if (top < ml.scrollTop || top > ml.scrollTop + ml.clientHeight - 30) ml.scrollTop = top - 60; }
      drawGraph();
    }
    function drawGraph() {
      const svg = $('#graph'); const W = 600, H = 90;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none');
      const ys = [50, ...plies.map(p => p.mateW ? (p.mateW > 0 ? 100 : 0) : Coach.winPct(p.evalW))];
      const x = i => i / Math.max(1, ys.length - 1) * W, y = v => H - v / 100 * H;
      let d = `M0 ${H} ` + ys.map((v, i) => `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ') + ` L${W} ${H} Z`;
      let dots = '';
      plies.forEach((p, i) => { if (['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(p.cls)) dots += `<circle cx="${x(i + 1)}" cy="${y(ys[i + 1])}" r="4" fill="${CLS[p.cls].col}" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/>`; });
      svg.innerHTML = `<path d="${d}" fill="#f0f0f0"/><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#888" stroke-dasharray="4 4" stroke-width="1" vector-effect="non-scaling-stroke"/><line x1="${x(cur + 1)}" y1="0" x2="${x(cur + 1)}" y2="${H}" stroke="#7fc34d" stroke-width="2" vector-effect="non-scaling-stroke"/>${dots}`;
      svg.onclick = e => { const r = svg.getBoundingClientRect(); const i = Math.round((e.clientX - r.left) / r.width * (ys.length - 1)) - 1; cur = Math.max(-1, Math.min(N - 1, i)); show(false); };
    }
    $('#first').onclick = () => { cur = -1; show(false); };
    $('#prev').onclick = () => { if (cur > -1) { cur--; show(false); } };
    $('#nxt').onclick = () => { if (cur < N - 1) { cur++; show(true); App.sound('move'); } };
    $('#last').onclick = () => { cur = N - 1; show(false); };
    $('#flip').onclick = () => { board.flip(); show(false); };
    $('#bst').onclick = () => { showBest = !showBest; $('#bst').textContent = 'Bester Zug: ' + (showBest ? 'an' : 'aus'); show(false); };
    $('#key').onclick = () => {
      const bad = ['blunder', 'mistake', 'miss', 'brilliant', 'great', 'inaccuracy'];
      for (let i = cur + 1; i < N; i++) if (bad.includes(plies[i].cls) && (uc == null || plies[i].side === uc)) { cur = i; return show(false); }
      App.toast('Keine weiteren wichtigen Momente.'); cur = N - 1; show(false);
    };
    if ($('#train')) $('#train').onclick = () => {
      let n = 0;
      plies.forEach((p, i) => {
        if (p.side !== uc || !['mistake', 'blunder', 'miss'].includes(p.cls)) return;
        const mid = id + ':' + i; if (S.mistakes.some(m => m.id === mid)) return;
        const opp = uc === 0 ? g.black : g.white;
        S.mistakes.push({ id: mid, fen: p.fen, bestUci: p.best.uci, bestSan: p.best.san, bestScore: p.best.score, playedSan: p.san, cls: p.cls, lastUci: i > 0 ? plies[i - 1].uci : null, from: `gegen ${opp || '?'}${g.date ? ', ' + new Date(g.date).toLocaleDateString('de-DE') : ''}`, box: 0, due: Date.now(), added: Date.now() });
        n++;
      });
      App.save(); App.updateDots();
      App.toast(n ? `${n} Stellungen ins Fehler-Training übernommen. Du findest sie unter Rätsel → Meine Fehler.` : 'Schon im Training.');
    };
    const key = e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; if (e.key === 'ArrowRight') $('#nxt').click(); if (e.key === 'ArrowLeft') $('#prev').click(); };
    window.addEventListener('keydown', key);
    // Mit dem ersten wichtigen Moment beginnen
    cur = -1; show(false);
    return () => window.removeEventListener('keydown', key);
  }
})();
