'use strict';
/* Spielen gegen den Coach: einstellbare Stärke (400 bis volle Stärke), Bewertung jedes eigenen Zuges, Tipp, Drohung, Zurücknehmen. */
(() => {
  const C = window.Chess, { h, $, $$, esc } = App;
  const LEVELS = {
    400: { d: 1, t: 300, bl: .24, name: 'Anfänger' }, 600: { d: 2, t: 200, bl: .15, name: 'Einsteiger' }, 800: { d: 2, t: 130, bl: .09, name: 'Gelegenheitsspieler' },
    1000: { d: 3, t: 90, bl: .06, name: 'Vereinsneuling' }, 1200: { d: 3, t: 55, bl: .035, name: 'Fortgeschritten' }, 1400: { d: 4, t: 32, bl: .02, name: 'Vereinsspieler' },
    1600: { d: 5, t: 16, bl: .008, name: 'Stark' }, 2200: { d: 0, t: 0, bl: 0, name: 'Volle Stärke' }
  };
  const lvName = l => l >= 2200 ? 'Volle Stärke' : 'ca. ' + l;
  const book = () => window.Openings.buildBook(C);

  async function botMove(g) {
    const pos = posOf(g); const S = App.S; const L = LEVELS[g.level] || LEVELS[800];
    const legal = pos.legalMoves();
    // Eröffnung: Buchzüge für Abwechslung
    if (g.moves.length < 14 && Math.random() < .85) {
      const bk = legal.filter(m => { pos.make(m); const ok = book().has(pos.key()); pos.unmake(); return ok; });
      if (bk.length) return pos.uci(bk[Math.floor(Math.random() * bk.length)]);
    }
    if (g.level >= 2200) {
      const r = await App.eng().analyse(g.startFen, g.moves, { depth: 16, time: 1600 });
      return r.lines[0].uci;
    }
    const all = await App.eng().scoreAll(g.startFen, g.moves, { depth: L.d, time: 5000 });
    if (!all.length) return pos.uci(legal[0]);
    const best = all[0].score;
    if (Math.random() < L.bl) {
      const pool = all.filter(x => x.score <= best - 100 && x.score >= best - 700);
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)].uci;
    }
    const top = all.slice(0, 6);
    const w = top.map(x => Math.exp((x.score - best) / L.t));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < top.length; i++) { r -= w[i]; if (r <= 0) return top[i].uci; }
    return top[0].uci;
  }
  function posOf(g) { const p = new C.Position(g.startFen); for (const u of g.moves) p.make(p.fromUci(u)); return p; }

  App.route('spielen', main => {
    const S = App.S;
    if (S.playGame && !S.playGame.over) return gameView(main);
    setup(main);
  });

  function setup(main) {
    const S = App.S;
    main.innerHTML = `<h1>Spielen gegen den Coach</h1>
      <p class="muted">Spiele gegen einen Gegner in deiner Stärke. Der Coach bewertet jeden deiner Züge sofort – wie in der Partieanalyse, nur live.</p>
      <div class="card" style="max-width:620px">
        <div class="stack">
          <div><div class="small muted">Stärke des Gegners</div><div class="seg" id="lv">${Object.keys(LEVELS).map(l => `<button data-l="${l}">${l >= 2200 ? 'Max' : l}</button>`).join('')}</div><div class="tiny" id="lvn" style="margin-top:4px"></div></div>
          <div><div class="small muted">Deine Farbe</div><div class="seg" id="cl"><button data-c="w">♔ Weiß</button><button data-c="b">♚ Schwarz</button><button data-c="r">🎲 Zufall</button></div></div>
          <label class="row small"><input type="checkbox" id="live" ${S.settings.coachLive ? 'checked' : ''}> Coach bewertet jeden Zug sofort (sonst erst in der Analyse)</label>
          <div><div class="small muted">Startstellung (optional, FEN)</div><input id="fen" placeholder="leer = Grundstellung" style="width:100%"></div>
          <button class="btn pri big" id="go">Partie starten</button>
        </div>
      </div>
      <div class="card" style="max-width:620px;margin-top:12px"><b>Tipp:</b> <span class="small muted">Spiele zuerst gegen einen Gegner etwas über deiner Wertung. Gewinnst du drei Partien in Folge, eine Stufe höher.</span></div>`;
    let lv = S.settings.botLevel, cl = S.settings.botColor;
    const upd = () => { $$('#lv button').forEach(b => b.classList.toggle('on', +b.dataset.l === +lv)); $$('#cl button').forEach(b => b.classList.toggle('on', b.dataset.c === cl)); $('#lvn').textContent = (LEVELS[lv] || {}).name + ' · ' + lvName(+lv); };
    $$('#lv button').forEach(b => b.onclick = () => { lv = +b.dataset.l; upd(); });
    $$('#cl button').forEach(b => b.onclick = () => { cl = b.dataset.c; upd(); });
    upd();
    $('#go').onclick = () => {
      let startFen = $('#fen').value.trim() || C.START_FEN;
      try { new C.Position(startFen); } catch (e) { App.toast('Diese FEN ist ungültig.'); return; }
      S.settings.botLevel = lv; S.settings.botColor = cl; S.settings.coachLive = $('#live').checked;
      const color = cl === 'r' ? (Math.random() < .5 ? 'w' : 'b') : cl;
      S.playGame = { id: 'p' + Date.now(), startFen, moves: [], sans: [], cls: [], texts: [], userColor: color, level: lv, live: S.settings.coachLive, over: false, result: '', hints: 0, date: Date.now() };
      App.save(); gameView($('#main'));
    };
  }

  function gameView(main) {
    const S = App.S; const g = S.playGame;
    main.innerHTML = `<div class="play"><div><div id="bb"></div></div>
      <div class="stack">
        <div class="card">
          <div class="coach"><div class="av">🎓</div><div class="bub" id="cm">Viel Erfolg! Denk an den Blunder-Check: Was will mein Gegner? Schach, Schlagen, Drohung? Ist mein Zug sicher?</div></div>
          <div class="row" style="margin-top:12px">
            <button class="btn sm" id="hint">💡 Tipp</button><button class="btn sm" id="threat">⚠ Drohung</button><button class="btn sm" id="undo">↶ Zurück</button>
            <button class="btn sm" id="flip">⇅</button><button class="btn sm ghost" id="resign">Aufgeben</button>
          </div>
        </div>
        <div class="card"><div class="moves" id="ml"></div></div>
        <div class="card hidden" id="endcard"></div>
      </div></div>`;
    const bb = App.boardBlock({ players: true }); $('#bb').appendChild(bb.el);
    const board = bb.board; board.setOrientation(g.userColor);
    const botName = `Coach-Bot (${lvName(+g.level)})`;
    const names = () => g.userColor === 'w' ? ['Du', botName] : [botName, 'Du'];
    let pos = posOf(g), thinking = false, alive = true;
    function render(lastMove, anim, extra = {}) {
      board.set(pos, Object.assign({ lastMove, animate: anim }, extra));
      bb.setPlayers(names()[0], names()[1], pos);
      $('#ml').innerHTML = App.moveListHtml(g.sans, g.sans.length - 1, g.cls);
      const ml = $('#ml'); ml.scrollTop = ml.scrollHeight;
    }
    function userTurn() { return !g.over && (pos.turn ? 'b' : 'w') === g.userColor; }
    function checkEnd() {
      const st = pos.status();
      if (!st) return false;
      let res, txt;
      if (st === 'matt') { const winner = pos.turn ? 'w' : 'b'; res = winner === 'w' ? '1-0' : '0-1'; txt = winner === g.userColor ? 'Schachmatt – du hast gewonnen! 🎉' : 'Schachmatt – diesmal hat der Bot gewonnen.'; }
      else { res = '1/2-1/2'; txt = { patt: 'Patt – Remis.', 'remis-material': 'Remis – zu wenig Material.', 'remis-50': 'Remis – 50-Züge-Regel.', 'remis-wdh': 'Remis – dreifache Wiederholung.' }[st]; }
      endGame(res, txt); return true;
    }
    function endGame(res, txt) {
      g.over = true; g.result = res; board.movable = null; App.activity('game'); App.save();
      const ec = $('#endcard'); ec.classList.remove('hidden');
      ec.innerHTML = `<h2>${esc(txt)}</h2><div class="row" style="margin-top:8px"><button class="btn pri" id="ana">📈 Partie analysieren</button><button class="btn" id="again">Neue Partie</button></div>`;
      $('#ana').onclick = () => {
        const game = { id: g.id, startFen: g.startFen, sans: g.sans.slice(), white: names()[0], black: names()[1], result: g.result, userColor: g.userColor === 'w' ? 0 : 1, date: g.date, source: 'bot' };
        S.playGame = null; App.save(); App.go('analyse', 'neu', game);
      };
      $('#again').onclick = () => { S.playGame = null; App.save(); setup($('#main')); };
      $('#cm').textContent = txt + ' Lass die Partie analysieren – da lernst du am meisten.';
    }
    async function afterUser(u, m) {
      const before = pos.clone(); const movesBefore = g.moves.slice();
      g.sans.push(pos.san(m)); App.moveSound(pos, m); pos.make(m); g.moves.push(u); g.cls.push(null); App.save();
      render(u, true);
      if (checkEnd()) { if (g.live) await coachJudge(before, movesBefore, u, m); return; }
      board.movable = null; thinking = true;
      if (g.live) await coachJudge(before, movesBefore, u, m);
      if (!alive) return;
      await doBot();
    }
    async function coachJudge(before, movesBefore, u, m) {
      $('#cm').innerHTML = '<span class="muted">Coach schaut sich deinen Zug an …</span>';
      try {
        const legal = before.legalMoves();
        const r = await App.eng().analyse(g.startFen, movesBefore, { depth: 8, multipv: 2, time: 3000 });
        const best = r.lines[0], second = r.lines[1] || null;
        let played = best.uci === u ? best : second && second.uci === u ? second : (await App.eng().analyse(g.startFen, movesBefore, { depth: 8, moves: [u], time: 3000 })).lines[0];
        const idx = movesBefore.length;
        const prevC = idx > 0 ? g.cls[idx - 1] : null;
        const op = window.Openings.identify(C, g.sans.slice(0, idx + 1), g.startFen);
        const d = { best, second, played, book: op.bookPlies > idx, forced: legal.length === 1, prevLoss: g.prevLoss || 0, prevMoveTo: -1, openingName: op.name };
        const res = Coach.classify(before, m, d);
        const text = Coach.explain(before, m, d, res);
        if (!alive) return;
        g.cls[idx] = res.cls; g.texts[idx] = text; App.save();
        const c = CLS[res.cls];
        $('#cm').innerHTML = `<b class="cl" style="color:${c.col}">${App.clsIcon(res.cls)} ${c.name}</b><br>${esc(text)}`;
        board.setBadge({ sq: u.slice(2, 4), cls: res.cls });
        if (['mistake', 'blunder', 'miss'].includes(res.cls)) board.setArrows([{ from: best.uci.slice(0, 2), to: best.uci.slice(2, 4), color: 'g' }]);
        $('#ml').innerHTML = App.moveListHtml(g.sans, g.sans.length - 1, g.cls);
      } catch (e) { }
    }
    async function doBot() {
      thinking = true; board.movable = null;
      const t0 = Date.now();
      try {
        const u = await botMove(g);
        await new Promise(r => setTimeout(r, Math.max(0, 450 - (Date.now() - t0))));
        if (!alive || g.over) return;
        const m = pos.fromUci(u);
        g.sans.push(pos.san(m)); App.moveSound(pos, m); pos.make(m); g.moves.push(u); g.cls.push(null); App.save();
        render(u, true);
        if (pos.inCheck()) App.sound('check');
      } catch (e) { if (!alive) return; }
      thinking = false;
      if (!checkEnd()) board.movable = g.userColor;
    }
    board.onMove = (u, m) => { if (!userTurn() || thinking) return; board.setArrows([]); afterUser(u, m); };
    $('#flip').onclick = () => { board.flip(); bb.setPlayers(names()[0], names()[1], pos); };
    $('#hint').onclick = async () => {
      if (!userTurn() || thinking) return;
      g.hints++; $('#cm').innerHTML = '<span class="muted">Ich suche einen guten Zug …</span>';
      const r = await App.eng().analyse(g.startFen, g.moves, { depth: 10, time: 2500 });
      const b = r.lines[0];
      board.setArrows([{ from: b.uci.slice(0, 2), to: b.uci.slice(2, 4), color: 'b' }]);
      $('#cm').innerHTML = `Schau dir <b>${esc(b.san)}</b> an (blauer Pfeil). Überlege selbst, <i>warum</i> der Zug gut ist.`;
    };
    $('#threat').onclick = async () => {
      if (!userTurn() || thinking) return;
      if (pos.inCheck()) { $('#cm').textContent = 'Du stehst im Schach – das ist die Drohung!'; return; }
      const r = await App.eng().threat(g.startFen, g.moves, { depth: 6, time: 1500 });
      const t = r.lines && r.lines[0]; if (!t) return;
      // Bewertung ohne Drohung vergleichen
      const base = await App.eng().analyse(g.startFen, g.moves, { depth: 6, time: 1500 });
      const gain = t.score + base.lines[0].score; // aus Sicht des Gegners
      board.setArrows([{ from: t.uci.slice(0, 2), to: t.uci.slice(2, 4), color: 'r' }]);
      $('#cm').innerHTML = t.mate > 0 ? `Achtung! Dein Gegner droht <b>Matt</b> mit ${esc(t.san)}.` : gain > 150 ? `Dein Gegner droht <b>${esc(t.san)}</b> (roter Pfeil). Reagiere darauf!` : `Keine akute Drohung. Am liebsten würde dein Gegner ${esc(t.san)} spielen.`;
    };
    $('#undo').onclick = () => {
      if (thinking || g.over) return;
      let n = 0; while (g.moves.length && n < 2) { g.moves.pop(); g.sans.pop(); g.cls.pop(); n++; if ((posOf(g).turn ? 'b' : 'w') === g.userColor) break; }
      pos = posOf(g); App.save(); render(g.moves[g.moves.length - 1] || null, false);
      board.movable = userTurn() ? g.userColor : null;
      $('#cm').textContent = 'Zug zurückgenommen. Was ist diesmal der beste Zug?';
    };
    $('#resign').onclick = () => { if (g.over) return; if (!confirm('Wirklich aufgeben?')) return; endGame(g.userColor === 'w' ? '0-1' : '1-0', 'Aufgegeben.'); };
    render(g.moves[g.moves.length - 1] || null, false);
    board.movable = userTurn() ? g.userColor : null;
    if (!g.over && !userTurn()) doBot();
    return () => { alive = false; };
  }
})();
