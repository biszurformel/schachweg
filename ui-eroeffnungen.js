'use strict';
/* Eröffnungstrainer: Kurse → Linien → Lernen (mit Erklärung) und Üben (aus dem Gedächtnis, Wiederholung nach Lernkartei). */
(() => {
  const C = window.Chess, { h, $, $$, esc } = App;
  const O = window.Openings;
  const INTERVAL = [0, 1, 3, 7, 14, 30, 60]; // Tage je Fach
  const allLines = () => O.COURSES.flatMap(c => c.lines.map(l => ({ ...l, course: c, side: l.side || c.side })));
  const st = id => App.S.openings[id];
  function dueList() { const now = Date.now(); return allLines().filter(l => st(l.id) && st(l.id).due <= now); }
  App.registerOpening({ dueCount: () => dueList().length });

  App.route('eroeffnungen', (main, arg) => {
    if (arg && arg.startsWith('kurs:')) return showCourse(main, arg.slice(5));
    if (arg && arg.startsWith('lernen:')) return learnLine(main, arg.slice(7));
    if (arg && arg.startsWith('ueben:')) return drill(main, arg.slice(6).split(','));
    const due = dueList();
    main.innerHTML = `<h1>Eröffnungen</h1>
      <p class="muted">Lerne ein kleines, solides Repertoire – mit Erklärung zu jedem Zug. Danach übst du es aus dem Gedächtnis; die App wiederholt jede Linie in wachsenden Abständen.</p>
      ${due.length ? `<div class="card" style="margin-bottom:12px"><div class="row between"><div><b>${due.length} Linien fällig</b><div class="tiny">Kurz wiederholen, damit es sitzt.</div></div><button class="btn pri" id="due">Jetzt wiederholen</button></div></div>` : ''}
      <div class="grid g2">${O.COURSES.map(c => {
        const n = c.lines.length, learned = c.lines.filter(l => st(l.id)).length, mastered = c.lines.filter(l => st(l.id) && st(l.id).box >= 3).length;
        return `<button class="list-item" data-c="${c.id}" style="align-items:flex-start"><div class="ic">${c.icon}</div><div class="main"><div class="t">${esc(c.name)} <span class="pill">${c.side === 'w' ? 'Weiß' : c.side === 'b' ? 'Schwarz' : 'beide'}</span></div><div class="s">${esc(c.desc)}</div>
          <div class="bar" style="margin-top:8px"><i style="width:${mastered / n * 100}%"></i></div><div class="tiny">${learned}/${n} begonnen · ${mastered} sicher</div></div></button>`;
      }).join('')}</div>`;
    $$('[data-c]', main).forEach(b => b.onclick = () => App.go('eroeffnungen', 'kurs:' + b.dataset.c));
    if (due.length) $('#due').onclick = () => App.go('eroeffnungen', 'ueben:' + due.map(l => l.id).join(','));
  });

  function boxDots(id) { const s = st(id); const b = s ? s.box : -1; let o = ''; for (let i = 0; i < 5; i++) o += `<span style="display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:2px;background:${i < b ? 'var(--acc)' : 'var(--line)'}"></span>`; return o; }

  function showCourse(main, cid) {
    const c = O.COURSES.find(x => x.id === cid); if (!c) return App.go('eroeffnungen');
    const now = Date.now();
    main.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="back">‹ Eröffnungen</button></div>
      <h1>${c.icon} ${esc(c.name)}</h1><p class="muted">${esc(c.desc)}</p>
      <div class="row" style="margin-bottom:12px"><button class="btn pri" id="all">Ganzen Kurs üben</button></div>
      <div class="stack">${c.lines.map(l => { const s = st(l.id); const side = l.side || c.side; const n = O.parseLine(l.pgn).length;
        return `<div class="list-item" style="cursor:default"><div class="ic">${side === 'w' ? '♔' : '♚'}</div><div class="main"><div class="t">${esc(l.name)}</div><div class="s">${n} Halbzüge · ${s ? (s.due <= now ? '<b style="color:var(--warn)">fällig</b>' : 'wieder in ' + Math.max(1, Math.round((s.due - now) / 864e5)) + ' Tagen') : 'neu'} · ${boxDots(l.id)}</div></div>
        <div class="row"><button class="btn sm" data-l="${l.id}">Lernen</button><button class="btn sm pri" data-u="${l.id}">Üben</button></div></div>`; }).join('')}</div>`;
    $('#back').onclick = () => App.go('eroeffnungen');
    $('#all').onclick = () => App.go('eroeffnungen', 'ueben:' + c.lines.map(l => l.id).join(','));
    $$('[data-l]', main).forEach(b => b.onclick = () => App.go('eroeffnungen', 'lernen:' + b.dataset.l));
    $$('[data-u]', main).forEach(b => b.onclick = () => App.go('eroeffnungen', 'ueben:' + b.dataset.u));
  }

  function findLine(id) { return allLines().find(l => l.id === id); }

  // Durchklicken mit Erklärungen
  function learnLine(main, id) {
    const l = findLine(id); if (!l) return App.go('eroeffnungen');
    const plies = O.parseLine(l.pgn);
    const positions = [new C.Position()]; const ucis = [];
    for (const p of plies) { const q = positions[positions.length - 1].clone(); const m = q.fromSan(p.san); ucis.push(q.uci(m)); q.make(m); positions.push(q); }
    let k = 0;
    main.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="back">‹ ${esc(l.course.name)}</button></div>
      <div class="play"><div><div id="bb"></div></div>
      <div class="stack"><div class="card"><h2>${esc(l.name)}</h2>
        <div class="coach"><div class="av">🎓</div><div class="bub" id="cm"></div></div>
        <div class="navrow" style="margin-top:12px"><button class="btn" id="first">⏮</button><button class="btn" id="prev">◀</button><button class="btn" id="nxt">▶</button><button class="btn" id="last">⏭</button></div>
      </div>
      <div class="card"><div class="moves" id="ml"></div></div>
      <button class="btn pri big" id="drill">Jetzt aus dem Gedächtnis üben</button></div></div>`;
    const bb = App.boardBlock({}); $('#bb').appendChild(bb.el);
    const board = bb.board; board.movable = null; board.setOrientation(l.side === 'b' ? 'b' : 'w');
    function show(anim) {
      const pos = positions[k];
      const arrows = k < plies.length ? [{ from: ucis[k].slice(0, 2), to: ucis[k].slice(2, 4), color: 'g' }] : [];
      board.set(pos, { lastMove: k ? ucis[k - 1] : null, arrows, animate: anim });
      const mover = k ? (positions[k - 1].turn ? 'Schwarz' : 'Weiß') : '';
      $('#cm').innerHTML = k === 0 ? `Grundstellung. Der grüne Pfeil zeigt den nächsten Zug. Klick auf ▶ oder nutze die Pfeiltasten.` :
        `<b>${Math.ceil(k / 2)}${k % 2 ? '.' : '...'} ${esc(plies[k - 1].san)}</b> <span class="tiny">(${mover})</span><br>${esc(plies[k - 1].comment || 'Ein normaler Entwicklungszug.')}` + (k === plies.length ? '<br><br><b>Ende der Linie.</b> Jetzt üben!' : '');
      $('#ml').innerHTML = App.moveListHtml(plies.map(p => p.san), k - 1);
      $$('#ml .mv').forEach(e => e.onclick = () => { k = +e.dataset.i + 1; show(false); });
    }
    $('#first').onclick = () => { k = 0; show(false); };
    $('#prev').onclick = () => { if (k > 0) { k--; show(false); } };
    $('#nxt').onclick = () => { if (k < plies.length) { k++; show(true); App.sound('move'); } };
    $('#last').onclick = () => { k = plies.length; show(false); };
    $('#back').onclick = () => App.go('eroeffnungen', 'kurs:' + l.course.id);
    $('#drill').onclick = () => App.go('eroeffnungen', 'ueben:' + id);
    const key = e => { if (e.key === 'ArrowRight') $('#nxt').click(); if (e.key === 'ArrowLeft') $('#prev').click(); };
    window.addEventListener('keydown', key);
    show(false);
    return () => window.removeEventListener('keydown', key);
  }

  // Üben aus dem Gedächtnis
  function drill(main, ids) {
    const queue = ids.map(findLine).filter(Boolean);
    if (!queue.length) return App.go('eroeffnungen');
    let qi = 0, results = [];
    main.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="back">‹ Zurück</button><span class="pill" id="prog"></span></div>
      <div class="play"><div><div id="bb"></div></div>
      <div class="stack"><div class="card"><h2 id="title"></h2>
        <div class="status-line" id="st"></div>
        <div class="coach" style="margin-top:10px"><div class="av">🎓</div><div class="bub" id="cm">Spiele deine Züge. Ich spiele die Antworten des Gegners.</div></div>
        <div class="row" style="margin-top:12px"><button class="btn" id="hint">💡 Tipp</button><button class="btn pri hidden" id="next">Weiter ›</button></div>
      </div></div></div>`;
    const bb = App.boardBlock({}); $('#bb').appendChild(bb.el);
    const board = bb.board;
    $('#back').onclick = () => App.go('eroeffnungen', 'kurs:' + queue[0].course.id);
    let timer = null;
    function runLine() {
      const l = queue[qi];
      const plies = O.parseLine(l.pgn);
      const side = l.side === 'b' ? 1 : 0;
      const pos = new C.Position(); let k = 0, errors = 0, hinted = false;
      $('#title').textContent = l.name; $('#prog').textContent = `Linie ${qi + 1} von ${queue.length}`;
      $('#next').classList.add('hidden');
      board.setOrientation(side ? 'b' : 'w'); board.movable = null; board.set(pos);
      const stEl = $('#st');
      const status = (t, kind) => { stEl.textContent = t; stEl.style.color = kind === 'ok' ? 'var(--acc)' : kind === 'bad' ? 'var(--bad)' : ''; };
      function step() {
        if (k >= plies.length) return finish();
        const m = pos.fromSan(plies[k].san);
        if (pos.turn !== side) {
          board.movable = null;
          timer = setTimeout(() => { const u = pos.uci(m); App.moveSound(pos, m); pos.make(m); k++; board.set(pos, { lastMove: u }); if (plies[k - 1].comment) $('#cm').innerHTML = `<b>${esc(plies[k - 1].san)}</b>: ${esc(plies[k - 1].comment)}`; step(); }, 500);
        } else {
          board.movable = side ? 'b' : 'w'; hinted = false;
          status('Dein Zug.');
        }
      }
      board.onMove = (u, mv) => {
        const want = pos.fromSan(plies[k].san), wu = pos.uci(want);
        if (u === wu) {
          App.moveSound(pos, mv); pos.make(mv); k++;
          board.set(pos, { lastMove: u, marks: { [u.slice(2, 4)]: 'good' } });
          status('Richtig ✓', 'ok');
          $('#cm').innerHTML = `<b>${esc(plies[k - 1].san)}</b>: ${esc(plies[k - 1].comment || 'Genau so.')}`;
          step();
        } else {
          errors++; App.sound('bad');
          const san = pos.san(mv);
          board.set(pos, { arrows: [{ from: wu.slice(0, 2), to: wu.slice(2, 4), color: 'g' }] });
          status(`${san} ist nicht der Repertoirezug. Spiele ${plies[k].san}.`, 'bad');
          $('#cm').innerHTML = `<b>${esc(plies[k].san)}</b>: ${esc(plies[k].comment || 'Das ist der Zug aus deinem Repertoire.')}`;
        }
      };
      function finish() {
        board.movable = null;
        const S = App.S; const s = S.openings[l.id] || { box: 0, due: 0, reps: 0 };
        s.reps++;
        if (!errors && !hinted) s.box = Math.min(6, s.box + 1); else s.box = Math.max(0, s.box - 1);
        s.due = Date.now() + INTERVAL[s.box] * 864e5 - 3600e3;
        S.openings[l.id] = s; App.activity('lines'); App.save();
        results.push(errors);
        status(errors ? `Linie geschafft – mit ${errors} Fehler${errors > 1 ? 'n' : ''}. Kommt bald wieder.` : `Fehlerfrei! ✓ Nächste Wiederholung in ${INTERVAL[s.box]} Tag${INTERVAL[s.box] === 1 ? '' : 'en'}.`, errors ? '' : 'ok');
        const nb = $('#next'); nb.classList.remove('hidden');
        nb.textContent = qi < queue.length - 1 ? 'Nächste Linie ›' : 'Fertig';
        nb.onclick = () => { if (qi < queue.length - 1) { qi++; runLine(); } else App.go('eroeffnungen', 'kurs:' + l.course.id); };
      }
      $('#hint').onclick = () => {
        if (k >= plies.length || pos.turn !== side) return;
        hinted = true; const wu = pos.uci(pos.fromSan(plies[k].san));
        board.setMarks({ [wu.slice(0, 2)]: 'hint' });
      };
      $('#cm').textContent = 'Spiele deine Züge. Ich spiele die Antworten des Gegners.';
      step();
    }
    runLine();
    return () => clearTimeout(timer);
  }
})();
