'use strict';
/* Coach: Engine-Anbindung (Web Worker), Zugbewertung wie bei großen Schachseiten,
   Genauigkeit und verständliche Erklärungen. */
(function (G) {
  const C = G.Chess;

  // ---------- Engine im Hintergrund ----------
  class EngineClient {
    constructor() { this.spawn(); }
    spawn() {
      this.w = new Worker('engine-worker.js');
      this.n = 0; this.pending = new Map();
      this.w.onmessage = e => { const p = this.pending.get(e.data.id); if (!p) return; this.pending.delete(e.data.id); e.data.error ? p.reject(new Error(e.data.error)) : p.resolve(e.data.result); };
    }
    req(cmd, fen, moves, opts) {
      const id = ++this.n;
      return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.w.postMessage({ id, cmd, fen, moves, opts }); });
    }
    analyse(fen, moves, opts) { return this.req('analyse', fen, moves, opts); }
    scoreAll(fen, moves, opts) { return this.req('scoreAll', fen, moves, opts); }
    threat(fen, moves, opts) { return this.req('threat', fen, moves, opts); }
    // laufende Rechnung abbrechen (Worker neu starten)
    cancel() { this.w.terminate(); for (const p of this.pending.values()) p.reject(new Error('abgebrochen')); this.spawn(); }
  }

  // ---------- Bewertungshilfen ----------
  const MATE_BOUND = 30000, MATE = 31000;
  function winPct(cp) {
    if (cp > MATE_BOUND) return 100; if (cp < -MATE_BOUND) return 0;
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  }
  function fmtScore(cp, mate) {
    if (mate) return (mate > 0 ? '#' : '#-') + Math.abs(mate);
    const v = cp / 100; return (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',');
  }
  function moveAcc(loss) { return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)); }
  function gameAcc(list) {
    if (!list.length) return null;
    const mean = list.reduce((a, b) => a + b, 0) / list.length;
    const harm = list.length / list.reduce((a, b) => a + 1 / Math.max(5, b), 0);
    return (mean + harm) / 2;
  }
  const PNAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
  const PNAME_AKK = { p: 'Bauern', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
  const VAL = [0, 1, 3, 3, 5, 9, 0];

  function materialDiff(pos, side) { return pos.material(side) - pos.material(side ^ 1); }

  // Gibt der Zug Material her? (Opfer-Erkennung für „Brillant“)
  function sacrificeInfo(pos, move) {
    const E = G.ChessEngine;
    const us = pos.turn, them = us ^ 1;
    const isCap = !!(C.mFlags(move) & C.F_CAP);
    const capV = isCap ? ((C.mFlags(move) & C.F_EP) ? 100 : E.SEE_VAL[pos.b[C.mTo(move)] & 7]) : 0;
    const from = C.mFrom(move), to = C.mTo(move);
    // Was hing schon vorher? (kein neues Opfer)
    const before = {};
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = pos.b[s];
      if (p && (p >> 3) === us && pos.attacked(s, them)) before[s] = E.see(pos, s, them);
    }
    pos.make(move);
    let worst = 0, piece = null;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = pos.b[s];
      if (!p || (p >> 3) !== us || (p & 7) === C.KING || (p & 7) === C.PAWN) continue;
      if (isCap && s !== to) continue; // Schlagzug: nur die ziehende Figur zählt
      if (!pos.attacked(s, them)) continue;
      let g = E.see(pos, s, them);
      if (s !== to && before[s] !== undefined) g -= Math.max(0, before[s]);
      if (g > worst) { worst = g; piece = C.PIECE_CH[p & 7]; }
    }
    pos.unmake();
    // Netto: was wir geben minus was wir gerade genommen haben (z. B. Abtausch ist kein Opfer)
    const net = worst - capV;
    return { sac: net >= 200, net, piece };
  }

  // ---------- Klassifizierung eines Zuges ----------
  /* d = { best: line, second: line|null, played: line (Bewertung des gespielten Zuges, Sicht Ziehender),
           book, forced(only one legal move), prevLoss (Verlust des Gegners im Zug davor), prevWpBefore } */
  function classify(pos, move, d) {
    const sBest = d.best.score, sPlayed = d.played.score;
    const wBest = winPct(sBest), wPlayed = winPct(sPlayed);
    const loss = Math.max(0, wBest - wPlayed);
    const isBest = d.best.uci === pos.uci(move) || loss < 0.6;
    let cls;
    if (d.book) cls = 'book';
    else if (d.forced) cls = 'forced';
    else if (isBest) cls = 'best';
    else if (loss < 2.5) cls = 'excellent';
    else if (loss < 6.5 || Math.abs(sBest - sPlayed) < 55) cls = 'good';
    else if (loss < 12) cls = 'inaccuracy';
    else if (loss < 22) cls = 'mistake';
    else cls = 'blunder';
    // Matt verpasst / Matt erlaubt härter einstufen
    if (d.best.mate > 0 && !(d.played.mate > 0) && !d.book) cls = sPlayed > 400 ? (cls === 'best' ? 'excellent' : (loss >= 12 ? 'miss' : 'inaccuracy')) : 'miss';
    if (d.played.mate < 0 && !(d.best.mate < 0)) cls = 'blunder';
    let sac = null;
    if ((cls === 'best' || cls === 'excellent') && !d.book && !d.forced) {
      sac = sacrificeInfo(pos, move);
      const already = wBest > 97 && !(d.best.mate > 0);
      if (sac.sac && wPlayed >= 45 && !already && d.played.mate !== 1) cls = 'brilliant';
      else if (cls === 'best' && d.second) {
        const gap = wBest - winPct(d.second.score);
        const isCap = !!(C.mFlags(move) & C.F_CAP);
        const recapture = isCap && C.mTo(move) === d.prevMoveTo;
        // offensichtliches Schlagen (Figur einfach gewonnen) ist „bester Zug“, nicht „großartig“
        const obviousCap = isCap && G.ChessEngine.see(pos, C.mTo(move), pos.turn) > 0;
        const inCheck = pos.inCheck();
        if (!recapture && !obviousCap && !inCheck) {
          if (gap >= 18 && wBest < 90 && wBest > 30) cls = 'great';
          else if (d.prevLoss >= 15 && gap >= 12 && wBest > 60 && wBest < 97) cls = 'great';
        }
      }
    }
    // Verpasst: Gegner hat gerade gepatzt und du nutzt es nicht
    if ((cls === 'mistake' || cls === 'blunder' || cls === 'inaccuracy') && d.prevLoss >= 12 && wBest >= 62 && wPlayed >= 35 && loss >= 10) cls = 'miss';
    return { cls, loss, wBest, wPlayed, sac };
  }

  // ---------- Erklärung in Worten ----------
  function playPv(pos, pv, n) {
    const p = pos.clone(); const sans = []; let i = 0;
    for (const u of pv) { if (i >= n) break; const m = p.fromUci(u); if (!m) break; sans.push(p.san(m)); p.make(m); i++; }
    return { p, sans };
  }
  function explain(pos, move, d, res) {
    const us = pos.turn;
    const san = pos.san(move);
    const bestSan = d.best.san;
    const out = [];
    const capName = m => { const t = pos.b[C.mTo(m)] & 7; return t ? PNAME_AKK[C.PIECE_CH[t]] : (C.mFlags(m) & C.F_EP ? 'Bauern' : ''); };
    switch (res.cls) {
      case 'book': out.push(`${san} ist ein bekannter Eröffnungszug${d.openingName ? ' (' + d.openingName + ')' : ''}.`); break;
      case 'forced': out.push(`${san} war der einzige legale Zug.`); break;
      case 'brilliant': out.push(`Brillant! Du opferst ${res.sac && res.sac.piece ? 'deinen ' + PNAME_AKK[res.sac.piece] : 'Material'} – und die Engine bestätigt: Es ist der beste Zug.`); break;
      case 'great': out.push(d.prevLoss >= 12 ? `Großartig! Du bestrafst den Fehler deines Gegners mit dem einzigen starken Zug.` : `Großartig! Der einzige Zug, der die Stellung hält – alles andere wäre deutlich schlechter.`); break;
      case 'best': out.push(`${san} ist der beste Zug.`); break;
      case 'excellent': out.push(`${san} ist ein exzellenter Zug – fast so gut wie ${bestSan}.`); break;
      case 'good': out.push(`${san} ist in Ordnung. Etwas genauer war ${bestSan}.`); break;
      default: break;
    }
    if (['inaccuracy', 'mistake', 'blunder', 'miss'].includes(res.cls)) {
      const after = pos.clone(); after.make(move);
      // 1) Matt erlaubt
      if (d.played.mate < 0) out.push(`Nach ${san} kann dein Gegner in ${-d.played.mate} ${-d.played.mate === 1 ? 'Zug' : 'Zügen'} mattsetzen${d.played.pvSan && d.played.pvSan[1] ? ' – beginnend mit ' + d.played.pvSan[1] : ''}.`);
      // 2) Matt verpasst
      else if (d.best.mate > 0) out.push(`Du hattest ein Matt in ${d.best.mate}: ${d.best.pvSan.slice(0, Math.min(5, d.best.mate * 2 - 1)).join(' ')}.`);
      else {
        // 3) Was antwortet der Gegner? (Materialverlust)
        const reply = d.played.pv && d.played.pv[1];
        let said = false;
        if (reply) {
          const rm = after.fromUci(reply);
          if (rm && (C.mFlags(rm) & C.F_CAP)) {
            const t = after.b[C.mTo(rm)] & 7;
            const pv = playPv(pos, d.played.pv, 6);
            const matLoss = materialDiff(pos, us) - materialDiff(pv.p, us);
            if (matLoss >= 1 && t) { out.push(`Nach ${san} schlägt dein Gegner mit ${after.san(rm)} deinen ${PNAME_AKK[C.PIECE_CH[t]]}${matLoss >= 2 ? ' – das kostet dich Material' : ''}.`); said = true; }
          }
          if (!said && rm) {
            const pv = playPv(pos, d.played.pv, 6);
            const matLoss = materialDiff(pos, us) - materialDiff(pv.p, us);
            if (matLoss >= 2) { out.push(`Nach ${san} verlierst du Material, z. B. ${pv.sans.slice(1, 5).join(' ')}.`); said = true; }
            else if (after.inCheck() === false && rm && (() => { const a = after.clone(); a.make(rm); return a.inCheck(); })()) { out.push(`Dein Gegner bekommt mit ${after.san(rm)} gefährliches Spiel.`); said = true; }
          }
        }
        // 4) Was hätte der beste Zug gebracht?
        const bm = pos.fromUci(d.best.uci);
        let why = '';
        if (bm && (C.mFlags(bm) & C.F_CAP)) why = ` – damit schlägst du ${capName(bm) === 'Bauern' ? 'einen' : 'den'} ${capName(bm)}`;
        else {
          const pvb = playPv(pos, d.best.pv, 6);
          const gain = materialDiff(pvb.p, us) - materialDiff(pos, us);
          if (gain >= 2) why = ` – das gewinnt Material (${pvb.sans.slice(0, 5).join(' ')})`;
          else if (bm) { const a = pos.clone(); a.make(bm); if (a.inCheck()) why = ' mit Schach'; }
        }
        if (res.cls === 'miss') out.push(`Verpasst! Dein Gegner hatte gerade einen Fehler gemacht. Mit ${bestSan}${why} hättest du ihn bestraft.`);
        else out.push(`Besser war ${bestSan}${why}.`);
        if (!said && res.cls !== 'miss') out.push(`Deine Gewinnchance sinkt von ${Math.round(res.wBest)} % auf ${Math.round(res.wPlayed)} %.`);
      }
      if (d.played.mate < 0 || d.best.mate > 0) out.push(`Besser war ${bestSan}.`);
    }
    return [...new Set(out)].join(' ');
  }

  // ---------- Partieanalyse ----------
  /* game = { startFen, sans: [...], white, black, ... }; opts = { depth, onProgress } */
  async function reviewGame(engine, game, opts = {}) {
    const depth = opts.depth || 10;
    const pos = new C.Position(game.startFen);
    const moves = []; // uci
    const plies = [];
    const opening = G.Openings ? G.Openings.identify(C, game.sans, game.startFen) : { name: '', bookPlies: 0 };
    let prevLoss = 0, prevMoveTo = -1;
    for (let i = 0; i < game.sans.length; i++) {
      const m = pos.fromSan(game.sans[i]);
      if (!m) break;
      const uci = pos.uci(m);
      const legal = pos.legalMoves();
      const fen = pos.fen();
      let best, second = null, played;
      const book = i < opening.bookPlies;
      if (legal.length === 1) {
        const r = await engine.analyse(game.startFen, moves, { depth: Math.min(depth, 8), multipv: 1 });
        best = played = r.lines[0];
      } else {
        const r = await engine.analyse(game.startFen, moves, { depth, multipv: 2, time: opts.time || 15000 });
        best = r.lines[0]; second = r.lines[1] || null;
        if (best.uci === uci) played = best;
        else if (second && second.uci === uci) played = second;
        else played = (await engine.analyse(game.startFen, moves, { depth, moves: [uci], time: opts.time || 15000 })).lines[0];
      }
      const d = { best, second, played, book, forced: legal.length === 1, prevLoss, prevMoveTo, openingName: opening.name };
      const res = classify(pos, m, d);
      const text = explain(pos, m, d, res);
      const side = pos.turn;
      const acc = moveAcc(res.loss);
      plies.push({
        san: game.sans[i].replace(/[!?]+$/, ''), uci, fen, side, cls: res.cls, loss: res.loss,
        acc, text, best: { san: best.san, uci: best.uci, score: best.score, mate: best.mate, pv: best.pvSan.slice(0, 8) },
        // Bewertung nach dem Zug aus Sicht Weiß
        evalW: (side ? -1 : 1) * played.score, mateW: played.mate ? (side ? -1 : 1) * played.mate : 0,
        playedPv: played.pvSan.slice(0, 6)
      });
      prevLoss = res.cls === 'book' ? 0 : res.loss; prevMoveTo = C.mTo(m);
      pos.make(m); moves.push(uci);
      if (opts.onProgress) opts.onProgress((i + 1) / game.sans.length, plies[plies.length - 1]);
      if (opts.cancelled && opts.cancelled()) throw new Error('abgebrochen');
    }
    const sum = summarize(plies);
    return { plies, opening: opening.name, summary: sum, result: game.result || '', white: game.white, black: game.black, startFen: game.startFen };
  }
  function summarize(plies) {
    const out = [{}, {}];
    const accs = [[], []];
    for (const p of plies) {
      out[p.side][p.cls] = (out[p.side][p.cls] || 0) + 1;
      if (p.cls !== 'book' && p.cls !== 'forced') accs[p.side].push(p.acc);
    }
    return { counts: out, accuracy: [gameAcc(accs[0]), gameAcc(accs[1])] };
  }

  // Grobe Einschätzung einer Partieleistung nach Genauigkeit (nur als Orientierung)
  function perfFromAcc(acc) {
    if (acc == null) return null;
    const pts = [[40, 300], [55, 600], [65, 900], [72, 1200], [78, 1500], [83, 1800], [88, 2100], [92, 2400], [96, 2700]];
    if (acc <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (acc <= pts[i][0]) { const [a0, r0] = pts[i - 1], [a1, r1] = pts[i]; return Math.round((r0 + (acc - a0) / (a1 - a0) * (r1 - r0)) / 50) * 50; }
    return 2800;
  }

  G.Coach = { EngineClient, classify, explain, reviewGame, summarize, winPct, fmtScore, moveAcc, gameAcc, perfFromAcc, sacrificeInfo, PNAME };
})(window);
