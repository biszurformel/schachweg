'use strict';
/* Rätsel: Lichess-Rätsel nach Thema und Schwierigkeit, eigene Rätselwertung, Fehler-Training aus eigenen Partien. */
(() => {
  const C = window.Chess, { h, $, $$, esc } = App;
  const THEMES = [
    ['mix', 'Gemischt'], ['hangingPiece', 'Hängende Figur'], ['fork', 'Gabel'], ['pin', 'Fesselung'], ['skewer', 'Spieß'],
    ['discoveredAttack', 'Abzug'], ['mateIn1', 'Matt in 1'], ['mateIn2', 'Matt in 2'], ['backRankMate', 'Grundreihe'],
    ['deflection', 'Ablenkung'], ['sacrifice', 'Opfer'], ['endgame', 'Endspiel'], ['opening', 'Eröffnung'], ['defensiveMove', 'Verteidigen']
  ];
  const tName = k => (THEMES.find(t => t[0] === k) || [k, (window.THEME_NAMES && THEME_NAMES[k]) || k])[1];
  function difficulty(r) { const d = r - 1500; return d <= -450 ? 'easiest' : d <= -150 ? 'easier' : d < 150 ? 'normal' : d < 450 ? 'harder' : 'hardest'; }

  // Lichess-Rätsel holen und in Stellung + Lösung umwandeln
  async function fetchLichess(theme) {
    const S = App.S;
    const url = `https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(theme === 'mix' ? 'mix' : theme)}&difficulty=${difficulty(S.puzzle.rating)}`;
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (r.status === 429) throw new Error('Lichess bittet um eine kurze Pause (zu viele Anfragen). Gleich nochmal.');
      if (!r.ok) throw new Error('Lichess antwortet nicht (' + r.status + ')');
      const j = await r.json();
      const pz = toPuzzle(j);
      if (!pz) continue;
      if (S.puzzle.seen.includes(pz.id) && attempt < 3) continue;
      return pz;
    }
    throw new Error('Kein passendes Rätsel gefunden.');
  }
  function toPuzzle(j) {
    const sans = j.game.pgn.split(/\s+/).filter(Boolean);
    const sol = j.puzzle.solution;
    const tryN = n => {
      const p = new C.Position(); let last = null;
      for (let i = 0; i < n; i++) { const m = p.fromSan(sans[i]); if (!m) return null; last = p.uci(m); p.make(m); }
      if (!p.fromUci(sol[0])) return null;
      // ganze Lösung muss legal sein
      const q = p.clone(); for (const u of sol) { const m = q.fromUci(u); if (!m) return null; q.make(m); }
      return { fen: p.fen(), last };
    };
    let r = tryN(sans.length) || tryN(j.puzzle.initialPly + 1) || tryN(j.puzzle.initialPly);
    if (!r) return null;
    return { id: j.puzzle.id, fen: r.fen, last: r.last, solution: sol, rating: j.puzzle.rating, themes: j.puzzle.themes || [], src: 'lichess' };
  }
  // Offline-Ersatz: Lektionsaufgaben + zwischengespeicherte Rätsel
  function offlinePuzzle() {
    const S = App.S;
    const pool = S.cache.puzzles.filter(p => !S.puzzle.seen.slice(-30).includes(p.id));
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    const ts = [];
    for (const l of window.Lessons.LESSONS) l.tasks.forEach((t, i) => { if (t.solution) ts.push({ id: l.id + i, fen: t.fen, solution: sanToUci(t.fen, t.solution), rating: 600 + l.stage * 300, themes: [l.theme], src: 'offline' }); });
    return ts[Math.floor(Math.random() * ts.length)];
  }
  function updateRating(pr, ok) {
    const P = App.S.puzzle;
    const E = 1 / (1 + Math.pow(10, (pr - P.rating) / 400));
    const K = P.n < 20 ? 40 : P.n < 60 ? 24 : 16;
    const d = K * ((ok ? 1 : 0) - E);
    P.rating = Math.max(100, P.rating + d); P.n++;
    P.hist.push([Date.now(), Math.round(P.rating)]); if (P.hist.length > 300) P.hist.shift();
    if (ok) { P.solved++; P.streak++; P.best = Math.max(P.best, P.streak); } else { P.failed++; P.streak = 0; }
    return d;
  }

  App.route('raetsel', (main, arg) => {
    const S = App.S;
    let theme = S.settings.theme || 'mix';
    if (arg && arg.startsWith('theme:')) theme = arg.slice(6);
    let mode = arg === 'fehler' ? 'fehler' : 'lichess';
    const dueMis = () => S.mistakes.filter(m => (m.due || 0) <= Date.now());
    main.innerHTML = `
      <div class="play">
        <div><div id="bb"></div></div>
        <div class="stack">
          <div class="card">
            <div class="row between"><div><div class="tiny">Rätsel-Wertung</div><div class="rating-big" id="rt">${Math.round(S.puzzle.rating)}</div></div>
              <div style="text-align:right"><div class="tiny">Serie</div><div class="rating-big" style="font-size:1.4rem" id="sk">🔥 ${S.puzzle.streak}</div></div></div>
            <div class="seg" style="margin-top:10px"><button data-m="lichess">Rätsel</button><button data-m="fehler">Meine Fehler (${dueMis().length})</button></div>
          </div>
          <div class="card" id="themes"></div>
          <div class="card">
            <div class="status-line" id="st">Lade …</div>
            <div class="small muted" id="info" style="margin-top:4px"></div>
            <div class="row" style="margin-top:12px">
              <button class="btn" id="hint">💡 Tipp</button><button class="btn" id="sol">Lösung</button>
              <button class="btn pri" id="next">Nächstes ›</button>
            </div>
            <div id="after" class="small" style="margin-top:10px"></div>
          </div>
        </div>
      </div>`;
    const bb = App.boardBlock({}); $('#bb').appendChild(bb.el);
    const board = bb.board;
    let solver = null, cur = null, rated = false, prefetch = null, busy = false;
    const st = $('#st'), info = $('#info'), after = $('#after');
    function status(msg, kind) {
      const side = solver ? solver.side : 'w';
      st.innerHTML = `<span class="turn-dot" style="background:${side === 'w' ? '#f0f0f0' : '#222'}"></span>${esc(msg)}`;
      st.style.color = kind === 'ok' ? 'var(--acc)' : kind === 'bad' ? 'var(--bad)' : '';
    }
    function renderModes() {
      $$('.seg button', main).forEach(b => b.classList.toggle('on', b.dataset.m === mode));
      const tc = $('#themes');
      if (mode === 'lichess') {
        tc.innerHTML = `<div class="tiny" style="margin-bottom:6px">Thema</div><div class="row">${THEMES.map(([k, n]) => `<button class="chip${k === theme ? ' on' : ''}" data-t="${k}">${n}</button>`).join('')}${THEMES.some(t => t[0] === theme) ? '' : `<button class="chip on">${esc(tName(theme))}</button>`}</div>`;
        $$('[data-t]', tc).forEach(b => b.onclick = () => { theme = b.dataset.t; S.settings.theme = theme; App.save(); prefetch = null; renderModes(); next(); });
      } else {
        const n = dueMis().length;
        tc.innerHTML = `<b>Fehler-Training</b><p class="small muted" style="margin:4px 0 0">Stellungen aus deinen analysierten Partien, in denen du daneben gegriffen hast. ${S.mistakes.length} gesammelt, ${n} heute fällig. Richtig gelöste kommen später wieder (nach 1, 3, 7, 14, 30 Tagen).</p>`;
      }
    }
    $$('.seg button', main).forEach(b => b.onclick = () => { mode = b.dataset.m; renderModes(); next(); });

    async function loadLichess() {
      if (prefetch) { const p = prefetch; prefetch = null; try { return await p; } catch (e) { } }
      return fetchLichess(theme);
    }
    async function next() {
      if (busy) return; busy = true;
      after.innerHTML = ''; info.textContent = ''; rated = false;
      try {
        if (mode === 'fehler') {
          const list = dueMis();
          if (!list.length) { board.movable = null; board.set(new C.Position()); status(S.mistakes.length ? 'Alles erledigt für heute! 🎉' : 'Noch keine Fehler gesammelt.'); info.textContent = S.mistakes.length ? 'Morgen kommen wieder welche.' : 'Analysiere eine Partie und tippe dort auf „Fehler ins Training“.'; return; }
          const mis = list[0];
          cur = { id: mis.id, fen: mis.fen, solution: [mis.bestUci], rating: null, mistake: mis, last: mis.lastUci };
          startPuzzle();
          info.innerHTML = `Aus deiner Partie ${esc(mis.from || '')}. Du hast <b>${esc(mis.playedSan)}</b> gespielt (${esc((CLS[mis.cls] || {}).name || '')}).`;
          return;
        }
        status('Lade Rätsel …');
        try {
          cur = await loadLichess();
          S.cache.puzzles.push(cur); if (S.cache.puzzles.length > 150) S.cache.puzzles.shift();
        } catch (e) {
          cur = offlinePuzzle(); App.toast((e.message || 'Offline') + ' – nutze gespeicherte Rätsel.');
        }
        S.puzzle.seen.push(cur.id); if (S.puzzle.seen.length > 500) S.puzzle.seen.shift();
        App.save();
        startPuzzle();
        info.innerHTML = `${cur.rating ? 'Schwierigkeit ' + cur.rating + ' · ' : ''}${cur.themes.slice(0, 3).map(tName).join(', ')}`;
        if (mode === 'lichess' && !prefetch) { prefetch = fetchLichess(theme); prefetch.catch(() => { }); }
      } finally { busy = false; }
    }
    function startPuzzle() {
      solver = new Solver({
        board, fen: cur.fen, solution: cur.solution, lastMove: cur.last, retry: mode === 'fehler',
        judge: mode === 'fehler' ? async u => {
          const r = await App.eng().analyse(cur.fen, [], { depth: 9, moves: [u], time: 4000 });
          const l = r.lines[0]; if (!l) return false;
          return Coach.winPct(cur.mistake.bestScore != null ? cur.mistake.bestScore : l.score) - Coach.winPct(l.score) < 3.5;
        } : null,
        onStatus: status,
        onFirstFail: () => { if (mode === 'lichess' && !rated) { rated = true; const d = updateRating(cur.rating || S.puzzle.rating, false); App.save(); showRating(d); } },
        onDone: (ok, first) => {
          if (mode === 'fehler') return mistakeDone(ok && first);
          if (ok) {
            if (!rated) { rated = true; const d = updateRating(cur.rating || S.puzzle.rating, true); showRating(d); }
            status('Gelöst! ✓', 'ok'); App.activity('puzzles');
          } else {
            status('Leider falsch. So geht es:', 'bad');
            solver.showSolution(800);
            App.activity('puzzles');
          }
          App.save();
          after.innerHTML = cur.src === 'lichess' ? `<a href="https://lichess.org/training/${esc(cur.id)}" target="_blank" rel="noopener">Rätsel auf lichess.org ansehen ↗</a>` : '';
        }
      });
      const side = solver.side === 'w' ? 'Weiß' : 'Schwarz';
      status(`Du spielst ${side} – finde den besten Zug.`);
    }
    async function mistakeDone(ok) {
      const m = cur.mistake;
      const days = [1, 3, 7, 14, 30, 60];
      if (ok) { m.box = Math.min(5, (m.box || 0) + 1); m.due = Date.now() + days[m.box - 1] * 864e5; status('Richtig! Diesmal hast du es gefunden. ✓', 'ok'); App.activity('puzzles'); }
      else { m.box = 0; m.due = Date.now() + 864e5; status('Gelöst – mit Hilfe. Morgen nochmal!', 'ok'); }
      if (m.box >= 5) { S.mistakes = S.mistakes.filter(x => x !== m); App.toast('Fehler gemeistert – aus dem Training entfernt.'); }
      App.save(); App.updateDots(); renderModes();
    }
    function showRating(d) {
      $('#rt').innerHTML = `${Math.round(S.puzzle.rating)} <span class="delta ${d >= 0 ? 'up' : 'down'}" style="font-size:1rem">${d >= 0 ? '+' : ''}${Math.round(d)}</span>`;
      $('#sk').textContent = '🔥 ' + S.puzzle.streak;
    }
    $('#hint').onclick = () => { if (solver && !solver.done) { solver.hint(); if (mode === 'lichess' && !rated) { rated = true; const d = updateRating(cur.rating || S.puzzle.rating, false); App.save(); showRating(d); } } };
    $('#sol').onclick = () => { if (!solver || solver.done) return; if (mode === 'lichess' && !rated) { rated = true; const d = updateRating(cur.rating || S.puzzle.rating, false); App.save(); showRating(d); } solver.showSolution(800); status('Lösung', ''); if (mode === 'fehler') { const m = cur.mistake; m.box = 0; m.due = Date.now() + 864e5; App.save(); } };
    $('#next').onclick = () => next();
    renderModes(); next();
  });
})();
