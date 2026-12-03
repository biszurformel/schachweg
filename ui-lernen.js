'use strict';
/* Lernpfad + Lektionen + gemeinsamer Aufgaben-Löser (Solver) und Endspiel gegen die Engine (PlayTask). */
(() => {
  const C = window.Chess, { h, $, $$, esc } = App;

  // ---------- Aufgaben-Löser ----------
  class Solver {
    /* opts: board, fen, solution (UCI), alt (UCI erste Züge), retry, onStatus(text, kind), onDone(ok, firstTry) */
    constructor(opts) {
      Object.assign(this, opts);
      this.pos = new C.Position(this.fen);
      this.idx = 0; this.failed = false; this.done = false;
      this.side = this.pos.turn ? 'b' : 'w';
      this.board.setOrientation(this.side);
      this.board.movable = this.side;
      this.board.onMove = (u, m) => this.userMove(u, m);
      this.board.set(this.pos, { lastMove: this.lastMove || null, animate: !!this.lastMove });
    }
    givesMate(m) { this.pos.make(m); const r = this.pos.inCheck() && this.pos.legalMoves().length === 0; this.pos.unmake(); return r; }
    userMove(u, m) {
      if (this.done) return;
      const want = this.solution[this.idx];
      const wantM = this.pos.fromUci(want);
      const ok = u === want || (this.idx === 0 && this.alt && this.alt.includes(u)) || (wantM && this.givesMate(wantM) && this.givesMate(m));
      if (!ok && this.judge && !this.judging) {
        // anderen Zug von der Engine prüfen lassen
        this.judging = true; this.board.movable = null;
        this.pos.make(m); this.board.set(this.pos, { lastMove: u }); this.pos.unmake();
        this.onStatus && this.onStatus('Ich prüfe deinen Zug …', '');
        this.judge(u).then(good => {
          this.judging = false; this.board.set(this.pos, { lastMove: null }); this.board.movable = this.side;
          if (good) { this.solution = [u]; this.onStatus && this.onStatus('Auch gut! Das ist genauso stark.', 'ok'); this.userMove(u, m); }
          else { this.judge0 = this.judge; this.judge = null; this.userMove(u, m); this.judge = this.judge0; }
        }).catch(() => { this.judging = false; this.board.movable = this.side; });
        return;
      }
      if (ok) {
        App.moveSound(this.pos, m);
        this.pos.make(m); this.idx++;
        this.board.set(this.pos, { lastMove: u, marks: { [u.slice(2, 4)]: 'good' } });
        if (this.idx >= this.solution.length || (this.solution.length - this.idx === 1 && false)) return this.finish(true);
        if (this.idx >= this.solution.length) return this.finish(true);
        this.onStatus && this.onStatus('Richtig! Weiter …', 'ok');
        this.board.movable = null;
        setTimeout(() => {
          const r = this.solution[this.idx]; const rm = this.pos.fromUci(r);
          if (!rm) return this.finish(true);
          App.moveSound(this.pos, rm);
          this.pos.make(rm); this.idx++;
          this.board.set(this.pos, { lastMove: r });
          this.board.movable = this.side;
          if (this.idx >= this.solution.length) return this.finish(true);
          this.onStatus && this.onStatus('Gut. Und jetzt?', 'ok');
        }, 450);
      } else {
        App.sound('bad');
        const firstFail = !this.failed; this.failed = true;
        // Zug kurz zeigen, dann zurück
        this.pos.make(m); this.board.set(this.pos, { lastMove: u, marks: { [u.slice(2, 4)]: 'bad' } }); this.pos.unmake();
        this.board.movable = null;
        setTimeout(() => {
          this.board.set(this.pos, { lastMove: null });
          this.board.movable = this.side;
          if (this.retry) this.onStatus && this.onStatus('Nicht ganz. Versuch es noch einmal!', 'bad');
          else { this.done = true; this.onDone && this.onDone(false, false, u); }
        }, 650);
        if (firstFail && this.onFirstFail) this.onFirstFail(u);
      }
    }
    finish(ok) { this.done = true; this.board.movable = null; App.sound('ok'); this.onDone && this.onDone(ok, !this.failed); }
    hint() { const want = this.solution[this.idx]; if (!want) return; this.board.setMarks({ [want.slice(0, 2)]: 'hint' }); }
    showSolution(stepMs = 700) {
      this.done = true; this.board.movable = null;
      const step = () => {
        if (this.idx >= this.solution.length) return;
        const u = this.solution[this.idx], m = this.pos.fromUci(u); if (!m) return;
        this.pos.make(m); this.idx++;
        this.board.set(this.pos, { lastMove: u, arrows: [] });
        setTimeout(step, stepMs);
      };
      step();
    }
  }
  // SAN-Lösung → UCI
  function sanToUci(fen, sans) {
    const p = new C.Position(fen), out = [];
    for (const s of sans) { const m = p.fromSan(s); if (!m) break; out.push(p.uci(m)); p.make(m); }
    return out;
  }

  // ---------- Ausspielen gegen die Engine ----------
  class PlayTask {
    constructor(opts) {
      Object.assign(this, opts);
      this.reset();
    }
    reset() {
      this.pos = new C.Position(this.fen); this.moves = []; this.over = false;
      this.side = this.pos.turn ? 'b' : 'w';
      this.board.setOrientation(this.side); this.board.movable = this.side;
      this.board.onMove = (u, m) => this.userMove(u, m);
      this.board.set(this.pos);
      this.onStatus && this.onStatus(this.goal === 'matt' ? 'Setze matt! Die Engine verteidigt sich.' : 'Wandle den Bauern um! Die Engine verteidigt sich.', '');
    }
    check() {
      const st = this.pos.status();
      const us = this.side === 'w' ? 0 : 1;
      if (this.goal === 'umwandeln') {
        let q = false; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = this.pos.b[s]; if (p && (p >> 3) === us && (p & 7) === C.QUEEN) q = true; }
        if (q) return this.end(true, 'Umgewandelt! Geschafft.');
        let pawns = 0; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = this.pos.b[s]; if (p && (p >> 3) === us && (p & 7) === C.PAWN) pawns++; }
        if (!pawns) return this.end(false, 'Der Bauer ist weg. Noch einmal!');
      }
      if (st === 'matt') return this.end(this.pos.turn !== us, this.pos.turn !== us ? 'Matt! Sehr gut.' : 'Du wurdest mattgesetzt.');
      if (st) return this.end(false, st === 'patt' ? 'Patt – das ist leider nur Remis. Lass dem König immer ein Feld!' : 'Remis. Versuch es noch einmal.');
      if (this.moves.length > 120) return this.end(false, 'Zu viele Züge – noch einmal, diesmal zielstrebiger.');
      return false;
    }
    end(ok, msg) { this.over = true; this.board.movable = null; App.sound(ok ? 'ok' : 'bad'); this.onDone && this.onDone(ok, msg); return true; }
    async userMove(u, m) {
      if (this.over) return;
      App.moveSound(this.pos, m);
      this.pos.make(m); this.moves.push(u); this.board.set(this.pos, { lastMove: u });
      if (this.check()) return;
      this.board.movable = null;
      this.onStatus && this.onStatus('Engine denkt …', '');
      try {
        const r = await App.eng().analyse(this.fen, this.moves, { depth: 14, time: 900 });
        const best = r.lines[0]; const bm = this.pos.fromUci(best.uci);
        App.moveSound(this.pos, bm);
        this.pos.make(bm); this.moves.push(best.uci); this.board.set(this.pos, { lastMove: best.uci });
        if (this.check()) return;
        this.board.movable = this.side;
        this.onStatus && this.onStatus('Du bist am Zug.', '');
      } catch (e) { }
    }
  }
  window.Solver = Solver; window.PlayTask = PlayTask; window.sanToUci = sanToUci;

  // ---------- Lernpfad ----------
  function lessonState(id) { const S = App.S; if (!S.lessons[id]) S.lessons[id] = { done: [], completed: false }; return S.lessons[id]; }
  App.route('lernen', (main, lessonId) => {
    if (lessonId) return showLesson(main, lessonId);
    const S = App.S; const L = window.Lessons;
    const cur = App.stageOf(S.profile.rating);
    let html = `<h1>Lernpfad</h1><p class="muted">Arbeite dich Stufe für Stufe hoch. Jede Lektion: kurz lesen, Aufgaben lösen, dann gezielt Rätsel zum Thema üben.</p>`;
    for (const st of L.STAGES) {
      const ls = L.LESSONS.filter(l => l.stage === st.n);
      const done = ls.filter(l => S.lessons[l.id] && S.lessons[l.id].completed).length;
      html += `<div class="stage-h"><h2>Stufe ${st.n}: ${st.name}</h2><span class="r">${st.range}${st.n === cur ? ' · <b style="color:var(--acc)">deine Stufe</b>' : ''}</span></div>
        <div class="bar" style="margin-bottom:10px"><i style="width:${done / ls.length * 100}%"></i></div>
        <div class="grid g2">${ls.map(l => { const s = S.lessons[l.id]; const n = l.tasks.length, d = s ? s.done.length : 0;
        return `<button class="list-item" data-id="${l.id}"><div class="ic">${l.icon}</div><div class="main"><div class="t">${esc(l.title)}</div><div class="s">${n ? `${d}/${n} Aufgaben` : 'Lesen'}${l.theme ? ' · + Rätsel' : ''}</div></div>${s && s.completed ? '<span class="done-mark">✓</span>' : '<span class="muted">›</span>'}</button>`; }).join('')}</div>`;
    }
    main.innerHTML = html;
    $$('.list-item', main).forEach(b => b.onclick = () => App.go('lernen', b.dataset.id));
  });

  const THEME_NAMES = { hangingPiece: 'Hängende Figuren', mateIn1: 'Matt in 1', fork: 'Gabel', opening: 'Eröffnung', mate: 'Matt', pin: 'Fesselung', skewer: 'Spieß', discoveredAttack: 'Abzug', mateIn2: 'Matt in 2', pawnEndgame: 'Bauernendspiele', deflection: 'Ablenkung', intermezzo: 'Zwischenzug', rookEndgame: 'Turmendspiele', kingsideAttack: 'Königsangriff', long: 'Lange Rätsel', sacrifice: 'Opfer' };
  window.THEME_NAMES = THEME_NAMES;

  function showLesson(main, id) {
    const L = window.Lessons.LESSONS; const l = L.find(x => x.id === id); if (!l) return App.go('lernen');
    const st = lessonState(id);
    main.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="back">‹ Lernpfad</button><span class="pill">Stufe ${l.stage}</span></div>
      <div class="play">
        <div class="stack"><div id="bb"></div><div class="card" id="taskcard"></div></div>
        <div class="stack lesson-side">
          <div class="card"><h1>${l.icon} ${esc(l.title)}</h1><div class="lesson-text">${l.text}</div></div>
          <div class="card"><div class="row between"><div><b>Weiter üben</b><div class="tiny">Echte Rätsel von lichess.org zum Thema „${esc(THEME_NAMES[l.theme] || l.theme)}“</div></div><button class="btn" id="more">🧩 Rätsel</button></div></div>
        </div>
      </div>`;
    $('#back').onclick = () => App.go('lernen');
    $('#more').onclick = () => App.go('raetsel', 'theme:' + l.theme);
    const bb = App.boardBlock({}); $('#bb').appendChild(bb.el);
    const board = bb.board;
    let ti = l.tasks.findIndex((t, i) => !st.done.includes(i)); if (ti < 0) ti = 0;
    let runner = null;
    function markDone(i) {
      if (!st.done.includes(i)) st.done.push(i);
      if (st.done.length >= l.tasks.length && !st.completed) { st.completed = true; App.activity('lesson'); App.toast('Lektion abgeschlossen! 🎉'); }
      App.save();
    }
    function renderTask() {
      const tc = $('#taskcard');
      if (!l.tasks.length) {
        const ex = { 'eroeffnung': 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', zwischenzug: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', rechnen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7', opfer: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4' }[id] || C.START_FEN;
        board.movable = null; board.set(new C.Position(ex));
        tc.innerHTML = `<p class="muted small">Diese Lektion hat keine eigenen Aufgaben – übe das Thema direkt mit Rätseln.</p><button class="btn pri" id="read">${st.completed ? '✓ Gelesen' : 'Als gelesen markieren'}</button>`;
        $('#read').onclick = () => { if (!st.completed) { st.completed = true; App.activity('lesson'); } App.save(); App.go('lernen'); };
        return;
      }
      const t = l.tasks[ti];
      tc.innerHTML = `<div class="row between"><b>Aufgabe ${ti + 1} von ${l.tasks.length}</b><div class="row">${l.tasks.map((_, i) => `<span class="pill" style="${st.done.includes(i) ? 'background:var(--acc);color:#10200a' : ''}${i === ti ? ';outline:2px solid var(--tx2)' : ''}">${i + 1}</span>`).join('')}</div></div>
        <p style="margin:8px 0 4px">${esc(t.prompt)}</p>
        <div class="status-line" id="st"></div>
        <div class="row" style="margin-top:10px">
          ${t.play ? '<button class="btn" id="reset">↺ Neu starten</button>' : '<button class="btn" id="hint">💡 Tipp</button><button class="btn" id="sol">Lösung</button>'}
          <button class="btn ${st.done.includes(ti) ? 'pri' : 'ghost'}" id="next">${ti < l.tasks.length - 1 ? 'Nächste ›' : 'Fertig'}</button>
        </div>`;
      const stEl = $('#st');
      const side = new C.Position(t.fen).turn ? 'Schwarz' : 'Weiß';
      const status = (msg, kind) => { stEl.innerHTML = `<span class="turn-dot" style="background:${side === 'Weiß' ? '#f0f0f0' : '#222'}"></span>${esc(msg)}`; stEl.style.color = kind === 'ok' ? 'var(--acc)' : kind === 'bad' ? 'var(--bad)' : ''; };
      if (t.play) {
        runner = new PlayTask({ board, fen: t.fen, goal: t.goal, onStatus: status, onDone: (ok, msg) => { status(msg, ok ? 'ok' : 'bad'); if (ok) { markDone(ti); $('#next').classList.add('pri'); } } });
        $('#reset').onclick = () => runner.reset();
      } else {
        const sol = sanToUci(t.fen, t.solution), alt = t.alt ? t.alt.map(s => sanToUci(t.fen, [s])[0]) : [];
        status(`${side} am Zug – finde den besten Zug.`);
        runner = new Solver({ board, fen: t.fen, solution: sol, alt, retry: true, onStatus: status, onDone: ok => { status('Gelöst! ✓', 'ok'); markDone(ti); $('#next').classList.add('pri'); } });
        $('#hint').onclick = () => { runner.hint(); status(t.hint || 'Die markierte Figur zieht.', ''); };
        $('#sol').onclick = () => { runner.showSolution(); status('So geht es: ' + t.solution.join(' '), ''); };
      }
      $('#next').onclick = () => { if (ti < l.tasks.length - 1) { ti++; renderTask(); } else App.go('lernen'); };
    }
    renderTask();
  }
})();
