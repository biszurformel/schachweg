'use strict';
/* Eigene Schach-Engine für „Schachweg“: Alpha-Beta (PVS), iterative Vertiefung,
   Transpositionstabelle, Ruhesuche, Nullzug, LMR. Bewertung: Material + Feldtabellen
   (Mittel-/Endspiel überblendet), Bauernstruktur, Freibauern, Mobilität, Königssicherheit. */
(function (G) {
  const C = G.Chess || (typeof require !== 'undefined' ? require('./chess-core.js') : null);
  const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, N_DIRS, B_DIRS, R_DIRS, K_DIRS, F_CAP, F_PROMO } = C;
  const INF = 32000, MATE = 31000, MATE_BOUND = 30000, MAXPLY = 96;
  const SEE_VAL = [0, 100, 320, 330, 500, 950, 20000];

  const PASS_MG = [0, 5, 10, 15, 25, 40, 60, 0];
  const PASS_EG = [0, 10, 18, 32, 55, 90, 140, 0];

  function centerDist(s) { const f = s & 7, r = s >> 4; return Math.max(3 - f, f - 4) + Math.max(3 - r, r - 4); }
  function dist(a, b) { return Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4))); }

  function evaluate(pos) {
    const b = pos.b;
    let mg = pos.mg, eg = pos.eg;
    const wMax = new Int8Array(10).fill(-1), wMin = new Int8Array(10).fill(9), bMax = new Int8Array(10).fill(-1), bMin = new Int8Array(10).fill(9);
    const wCnt = new Int8Array(10), bCnt = new Int8Array(10);
    let wB = 0, bB = 0, wNP = 0, bNP = 0, wP = 0, bP = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const t = p & 7, f = (s & 7) + 1, r = s >> 4;
      if (t === PAWN) {
        if (p & 8) { bCnt[f]++; bP++; if (r > bMax[f]) bMax[f] = r; if (r < bMin[f]) bMin[f] = r; }
        else { wCnt[f]++; wP++; if (r > wMax[f]) wMax[f] = r; if (r < wMin[f]) wMin[f] = r; }
      } else if (t !== KING) {
        const v = SEE_VAL[t];
        if (p & 8) { bNP += v; if (t === BISHOP) bB++; } else { wNP += v; if (t === BISHOP) wB++; }
      }
    }
    if (wB >= 2) { mg += 30; eg += 50; }
    if (bB >= 2) { mg -= 30; eg -= 50; }
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const t = p & 7, f = (s & 7) + 1, r = s >> 4, black = p & 8;
      if (t === PAWN) {
        if (!black) {
          if (bMax[f - 1] <= r && bMax[f] <= r && bMax[f + 1] <= r) {
            let bonusE = PASS_EG[r];
            if (b[s + 16]) bonusE >>= 1;
            mg += PASS_MG[r]; eg += bonusE + 4 * dist(pos.kings[1], s + 16) * (r - 1) - 2 * dist(pos.kings[0], s + 16) * (r - 1);
          }
          if (!wCnt[f - 1] && !wCnt[f + 1]) { mg -= 10; eg -= 15; }
        } else {
          const rr = 7 - r;
          if (wMin[f - 1] >= r && wMin[f] >= r && wMin[f + 1] >= r) {
            let bonusE = PASS_EG[rr];
            if (b[s - 16]) bonusE >>= 1;
            mg -= PASS_MG[rr]; eg -= bonusE + 4 * dist(pos.kings[0], s - 16) * (rr - 1) - 2 * dist(pos.kings[1], s - 16) * (rr - 1);
          }
          if (!bCnt[f - 1] && !bCnt[f + 1]) { mg += 10; eg += 15; }
        }
        continue;
      }
      if (t === KING) continue;
      // Mobilität
      let mob = 0;
      if (t === KNIGHT) {
        for (let i = 0; i < 8; i++) { const x = s + N_DIRS[i]; if (x & 0x88) continue; const q = b[x]; if (!q || ((q & 8) !== black)) mob++; }
        const m1 = (mob - 4) * 4; if (black) { mg -= m1; eg -= m1; } else { mg += m1; eg += m1; }
      } else {
        const dirs = t === BISHOP ? B_DIRS : t === ROOK ? R_DIRS : K_DIRS;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i]; let x = s + d;
          while (!(x & 0x88)) { const q = b[x]; if (!q) mob++; else { if ((q & 8) !== black) mob++; break; } x += d; }
        }
        let a, e;
        if (t === BISHOP) { a = (mob - 7) * 5; e = (mob - 7) * 5; }
        else if (t === ROOK) { a = (mob - 7) * 2; e = (mob - 7) * 4; }
        else { a = (mob - 14); e = (mob - 14) * 2; }
        if (t === ROOK) {
          const own = black ? bCnt[f] : wCnt[f], opp = black ? wCnt[f] : bCnt[f];
          if (!own) { if (!opp) { a += 25; e += 10; } else { a += 12; e += 5; } }
          if ((black && r === 1) || (!black && r === 6)) { a += 10; e += 20; }
        }
        if (black) { mg -= a; eg -= e; } else { mg += a; eg += e; }
      }
    }
    // doppelte Bauern
    for (let f = 1; f <= 8; f++) {
      if (wCnt[f] > 1) { mg -= 10 * (wCnt[f] - 1); eg -= 20 * (wCnt[f] - 1); }
      if (bCnt[f] > 1) { mg += 10 * (bCnt[f] - 1); eg += 20 * (bCnt[f] - 1); }
    }
    // Königssicherheit (nur Mittelspiel)
    mg += kingShield(pos, 0, bNP) - kingShield(pos, 1, wNP);
    let phase = pos.phase; if (phase > 24) phase = 24;
    let score = ((mg * phase) + (eg * (24 - phase))) / 24;
    // Matt-Hilfe im Endspiel: schwachen König an den Rand drängen
    const diff = (wNP + wP * 100) - (bNP + bP * 100);
    if (phase <= 8 && Math.abs(diff) >= 300) {
      const strong = diff > 0 ? 0 : 1, weak = strong ^ 1;
      const losePawns = weak ? bP : wP;
      if (!losePawns || Math.abs(diff) >= 500) {
        const bonus = 12 * centerDist(pos.kings[weak]) + 4 * (14 - (Math.abs((pos.kings[0] & 7) - (pos.kings[1] & 7)) + Math.abs((pos.kings[0] >> 4) - (pos.kings[1] >> 4))));
        score += strong ? -bonus : bonus;
      }
    }
    // Remis-Tendenz ohne Bauern bei kleinem Vorteil
    if (score > 0 && !wP && wNP - bNP < 400) score /= 4;
    else if (score < 0 && !bP && bNP - wNP < 400) score /= 4;
    if (pos.insufficient()) return 0;
    score = Math.round(score);
    return (pos.turn ? -score : score) + 10;
  }

  function kingShield(pos, side, oppNP) {
    if (oppNP < 1300) return 0;
    const k = pos.kings[side], f = k & 7, r = k >> 4, b = pos.b;
    const pawn = PAWN | (side ? 8 : 0), d = side ? -16 : 16;
    if ((side === 0 && r > 1) || (side === 1 && r < 6)) return -30;
    if (f >= 3 && f <= 4) return -15; // König in der Mitte geblieben
    let sh = 0;
    for (let df = -1; df <= 1; df++) {
      const ff = f + df; if (ff < 0 || ff > 7) continue;
      const s1 = k + df + d, s2 = s1 + d;
      if (!(s1 & 0x88) && b[s1] === pawn) sh += 12; else if (!(s2 & 0x88) && b[s2] === pawn) sh += 6; else sh -= 10;
    }
    return sh;
  }

  // Statischer Abtausch auf einem Feld (grob): Gewinn für Seite am Zug, wenn sie mit dem
  // billigsten Angreifer auf sq schlägt
  function leastAttacker(pos, sq, side) {
    const b = pos.b, cb = side ? 8 : 0;
    let best = -1, bv = 1e9;
    const pd = side ? [15, 17] : [-15, -17];
    for (const d of pd) { const x = sq + d; if (!(x & 0x88) && b[x] === (PAWN | cb)) return x; }
    for (const d of N_DIRS) { const x = sq + d; if (!(x & 0x88) && b[x] === (KNIGHT | cb)) return x; }
    for (const d of B_DIRS) { let x = sq + d; while (!(x & 0x88)) { const p = b[x]; if (p) { if ((p === (BISHOP | cb) || p === (QUEEN | cb)) && SEE_VAL[p & 7] < bv) { bv = SEE_VAL[p & 7]; best = x; } break; } x += d; } }
    for (const d of R_DIRS) { let x = sq + d; while (!(x & 0x88)) { const p = b[x]; if (p) { if ((p === (ROOK | cb) || p === (QUEEN | cb)) && SEE_VAL[p & 7] < bv) { bv = SEE_VAL[p & 7]; best = x; } break; } x += d; } }
    if (best >= 0) return best;
    for (const d of K_DIRS) { const x = sq + d; if (!(x & 0x88) && b[x] === (KING | cb)) return x; }
    return -1;
  }
  // SEE: Materialgewinn (in cp) für 'side', wenn sie auf sq schlägt (Stück auf sq gehört dem Gegner)
  function see(pos, sq, side) {
    const b = pos.b, victim = b[sq];
    if (!victim) return 0;
    let from = leastAttacker(pos, sq, side);
    if (from < 0) return 0;
    const gain = [SEE_VAL[victim & 7]], saved = [];
    let d = 0, s = side, attVal = SEE_VAL[b[from] & 7];
    while (true) {
      d++;
      gain[d] = attVal - gain[d - 1];
      saved.push(from, b[from]); b[from] = 0; // Angreifer weg → Röntgen wird sichtbar
      s ^= 1;
      from = leastAttacker(pos, sq, s);
      if (from < 0) break;
      if (Math.max(-gain[d - 1], gain[d]) < 0) break;
      attVal = SEE_VAL[b[from] & 7];
    }
    for (let i = saved.length - 2; i >= 0; i -= 2) b[saved[i]] = saved[i + 1];
    while (--d) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
    return gain[0];
  }

  class Engine {
    constructor(ttBits = 20) {
      this.ttSize = 1 << ttBits; this.ttMask = this.ttSize - 1;
      this.ttLo = new Int32Array(this.ttSize); this.ttHi = new Int32Array(this.ttSize);
      this.ttMove = new Int32Array(this.ttSize); this.ttScore = new Int16Array(this.ttSize);
      this.ttDepth = new Int8Array(this.ttSize); this.ttFlag = new Uint8Array(this.ttSize);
      this.killers = new Int32Array(MAXPLY * 2); this.history = new Int32Array(16 * 128);
      this.moveBuf = []; this.scoreBuf = [];
      for (let i = 0; i < MAXPLY + 4; i++) { this.moveBuf.push(new Int32Array(256)); this.scoreBuf.push(new Int32Array(256)); }
      this.pvTable = []; for (let i = 0; i < MAXPLY + 2; i++) this.pvTable.push(new Int32Array(MAXPLY + 2));
      this.pvLen = new Int32Array(MAXPLY + 2);
      this.nodes = 0; this.stop = false; this.deadline = Infinity;
    }
    clear() { this.ttLo.fill(0); this.ttHi.fill(0); this.ttMove.fill(0); this.ttFlag.fill(0); this.history.fill(0); this.killers.fill(0); }

    ttProbe(pos) { const i = pos.hLo & this.ttMask; if (this.ttFlag[i] && this.ttLo[i] === pos.hLo && this.ttHi[i] === pos.hHi) return i; return -1; }
    ttStore(pos, depth, flag, score, move, ply) {
      const i = pos.hLo & this.ttMask;
      if (this.ttFlag[i] && this.ttLo[i] === pos.hLo && this.ttHi[i] === pos.hHi && this.ttDepth[i] > depth && flag !== 3) return;
      if (score > MATE_BOUND) score += ply; else if (score < -MATE_BOUND) score -= ply;
      this.ttLo[i] = pos.hLo; this.ttHi[i] = pos.hHi; this.ttMove[i] = move; this.ttScore[i] = score; this.ttDepth[i] = depth; this.ttFlag[i] = flag;
    }

    orderMoves(pos, moves, scores, n, ttMove, ply) {
      const b = pos.b;
      for (let i = 0; i < n; i++) {
        const m = moves[i];
        if (m === ttMove) { scores[i] = 1e7; continue; }
        const fl = m >> 17, to = (m >> 7) & 127, from = m & 127;
        if (fl & F_CAP) {
          const victim = (fl & 2) ? PAWN : (b[to] & 7);
          scores[i] = 1e6 + SEE_VAL[victim] * 10 - SEE_VAL[b[from] & 7] / 10;
        } else if (fl & F_PROMO) scores[i] = 9e5 + ((m >> 14) & 7);
        else if (m === this.killers[ply * 2]) scores[i] = 8e5;
        else if (m === this.killers[ply * 2 + 1]) scores[i] = 7e5;
        else scores[i] = this.history[(b[from] & 15) * 128 + to];
      }
    }
    pick(moves, scores, n, i) {
      let bi = i, bs = scores[i];
      for (let j = i + 1; j < n; j++) if (scores[j] > bs) { bs = scores[j]; bi = j; }
      if (bi !== i) { const tm = moves[i]; moves[i] = moves[bi]; moves[bi] = tm; const ts = scores[i]; scores[i] = scores[bi]; scores[bi] = ts; }
      return moves[i];
    }

    qsearch(pos, alpha, beta, ply) {
      if ((++this.nodes & 2047) === 0 && Date.now() > this.deadline) this.stop = true;
      if (this.stop) return 0;
      this.pvLen[ply] = ply;
      const inCheck = pos.inCheck();
      if (ply >= MAXPLY) return evaluate(pos);
      let best = -INF, stand = 0;
      if (!inCheck) {
        stand = evaluate(pos);
        if (stand >= beta) return stand;
        if (stand > alpha) alpha = stand;
        best = stand;
      }
      const moves = this.moveBuf[ply], scores = this.scoreBuf[ply];
      const n = pos.gen(moves, 0, !inCheck);
      this.orderMoves(pos, moves, scores, n, 0, ply);
      let legal = 0;
      for (let i = 0; i < n; i++) {
        const m = this.pick(moves, scores, n, i);
        if (!inCheck) {
          const fl = m >> 17, to = (m >> 7) & 127;
          const victim = (fl & 2) ? PAWN : (pos.b[to] & 7);
          if (!(fl & F_PROMO) && stand + SEE_VAL[victim] + 200 < alpha) continue;
          const att = pos.b[m & 127] & 7;
          if (!(fl & F_PROMO) && SEE_VAL[att] > SEE_VAL[victim] && see(pos, to, pos.turn) < 0) continue;
        }
        if (!pos.make(m)) continue;
        legal++;
        const s = -this.qsearch(pos, -beta, -alpha, ply + 1);
        pos.unmake();
        if (this.stop) return 0;
        if (s > best) {
          best = s;
          if (s > alpha) {
            alpha = s;
            this.pvTable[ply][ply] = m;
            for (let j = ply + 1; j < this.pvLen[ply + 1]; j++) this.pvTable[ply][j] = this.pvTable[ply + 1][j];
            this.pvLen[ply] = this.pvLen[ply + 1];
            if (s >= beta) break;
          }
        }
      }
      if (inCheck && !legal) return -MATE + ply;
      return best;
    }

    negamax(pos, depth, alpha, beta, ply, allowNull) {
      if ((++this.nodes & 2047) === 0 && Date.now() > this.deadline) this.stop = true;
      if (this.stop) return 0;
      this.pvLen[ply] = ply;
      const inCheck = pos.inCheck();
      if (inCheck) depth++;
      if (depth <= 0) return this.qsearch(pos, alpha, beta, ply);
      if (ply >= MAXPLY) return evaluate(pos);
      if (pos.half >= 100 || pos.isRepetition() || pos.insufficient()) return 0;
      alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
      if (alpha >= beta) return alpha;
      const pvNode = beta - alpha > 1;
      let ttMove = 0;
      const ti = this.ttProbe(pos);
      if (ti >= 0) {
        ttMove = this.ttMove[ti];
        if (!pvNode && this.ttDepth[ti] >= depth) {
          let s = this.ttScore[ti];
          if (s > MATE_BOUND) s -= ply; else if (s < -MATE_BOUND) s += ply;
          const fl = this.ttFlag[ti];
          if (fl === 3 || (fl === 2 && s >= beta) || (fl === 1 && s <= alpha)) return s;
        }
      }
      const staticEval = inCheck ? -INF : evaluate(pos);
      if (!inCheck && !pvNode) {
        if (depth <= 3 && staticEval - 110 * depth >= beta && Math.abs(beta) < MATE_BOUND) return staticEval;
        if (allowNull && depth >= 3 && staticEval >= beta && this.hasPieces(pos)) {
          const R = 2 + (depth >> 2);
          pos.makeNull();
          const s = -this.negamax(pos, depth - 1 - R, -beta, -beta + 1, ply + 1, false);
          pos.unmakeNull();
          if (this.stop) return 0;
          if (s >= beta) return s > MATE_BOUND ? beta : s;
        }
      }
      const moves = this.moveBuf[ply], scores = this.scoreBuf[ply];
      const n = pos.gen(moves, 0, false);
      this.orderMoves(pos, moves, scores, n, ttMove, ply);
      let legal = 0, best = -INF, bestMove = 0; const origAlpha = alpha;
      for (let i = 0; i < n; i++) {
        const m = this.pick(moves, scores, n, i);
        if (!pos.make(m)) continue;
        legal++;
        const fl = m >> 17;
        const quiet = !(fl & (F_CAP | F_PROMO));
        const givesCheck = pos.inCheck();
        if (!pvNode && !inCheck && !givesCheck && quiet && legal > 1 && depth <= 2 && staticEval + 120 * depth <= alpha) { pos.unmake(); continue; }
        let s;
        if (legal === 1) s = -this.negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
        else {
          let r = 0;
          if (depth >= 3 && quiet && !inCheck && !givesCheck && legal > 3 && m !== this.killers[ply * 2] && m !== this.killers[ply * 2 + 1]) {
            r = 1 + (legal > 8 ? 1 : 0) + (depth > 7 ? 1 : 0);
            if (pvNode) r--;
            if (r > depth - 2) r = depth - 2;
            if (r < 0) r = 0;
          }
          s = -this.negamax(pos, depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
          if (s > alpha && r > 0) s = -this.negamax(pos, depth - 1, -alpha - 1, -alpha, ply + 1, true);
          if (s > alpha && s < beta) s = -this.negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
        }
        pos.unmake();
        if (this.stop) return 0;
        if (s > best) {
          best = s; bestMove = m;
          if (s > alpha) {
            alpha = s;
            this.pvTable[ply][ply] = m;
            for (let j = ply + 1; j < this.pvLen[ply + 1]; j++) this.pvTable[ply][j] = this.pvTable[ply + 1][j];
            this.pvLen[ply] = this.pvLen[ply + 1];
            if (s >= beta) {
              if (quiet) {
                if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
                const hi = (pos.b[m & 127] & 15) * 128 + ((m >> 7) & 127);
                this.history[hi] += depth * depth; if (this.history[hi] > 5e5) for (let k = 0; k < this.history.length; k++) this.history[k] >>= 1;
              }
              break;
            }
          }
        }
      }
      if (!legal) return inCheck ? -MATE + ply : 0;
      this.ttStore(pos, depth, best >= beta ? 2 : best > origAlpha ? 3 : 1, best, bestMove, ply);
      return best;
    }
    hasPieces(pos) {
      const cb = pos.turn ? 8 : 0;
      for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = pos.b[s]; if (p && (p & 8) === cb) { const t = p & 7; if (t !== PAWN && t !== KING) return true; } }
      return false;
    }

    // Wurzelsuche über eine feste Zugliste; liefert bestes Ergebnis
    rootSearch(pos, rootMoves, depth, alpha, beta) {
      let best = -INF, bestMove = 0, bestPv = [];
      for (let i = 0; i < rootMoves.length; i++) {
        const m = rootMoves[i];
        pos.make(m);
        let s;
        if (i === 0) s = -this.negamax(pos, depth - 1, -beta, -alpha, 1, true);
        else {
          s = -this.negamax(pos, depth - 1, -alpha - 1, -alpha, 1, true);
          if (s > alpha && s < beta && !this.stop) s = -this.negamax(pos, depth - 1, -beta, -alpha, 1, true);
        }
        pos.unmake();
        if (this.stop) break;
        if (s > best) {
          best = s; bestMove = m;
          bestPv = [m]; for (let j = 1; j < this.pvLen[1]; j++) bestPv.push(this.pvTable[1][j]);
          if (s > alpha) alpha = s;
          if (s >= beta) break;
        }
      }
      return { score: best, move: bestMove, pv: bestPv };
    }

    // Iterative Vertiefung auf einer Zugliste
    think(pos, moves, maxDepth, timeMs, onInfo) {
      let result = null;
      let order = moves.slice();
      const start = Date.now();
      for (let d = 1; d <= maxDepth; d++) {
        const r = this.rootSearch(pos, order, d, -INF, INF);
        if (this.stop && result) break;
        if (r.move) {
          result = { move: r.move, score: r.score, pv: r.pv, depth: d };
          order = [r.move, ...order.filter(m => m !== r.move)];
          if (onInfo) onInfo(result);
        }
        if (this.stop) break;
        if (Math.abs(r.score) > MATE_BOUND && d >= 4 && MATE - Math.abs(r.score) < d) break;
        if (timeMs && Date.now() - start > timeMs * 0.55) break;
      }
      return result;
    }

    /* Analyse: opts = { depth, time, multipv, moves (UCI-Liste nur diese Züge) }
       liefert lines: [{ uci, san, score (cp aus Sicht Seite am Zug), mate, pv: [uci...], pvSan }] */
    analyse(pos, opts = {}) {
      const depth = opts.depth || 10, time = opts.time || 0, multipv = opts.multipv || 1;
      this.stop = false; this.nodes = 0;
      this.deadline = time ? Date.now() + time : Infinity;
      let all = pos.legalMoves();
      if (opts.moves) { const set = new Set(opts.moves); all = all.filter(m => set.has(pos.uci(m))); }
      const lines = [];
      const per = time ? time / Math.max(1, Math.min(multipv, all.length)) : 0;
      let remaining = all.slice();
      for (let k = 0; k < multipv && remaining.length; k++) {
        if (time) { this.stop = false; this.deadline = Date.now() + per; }
        const r = this.think(pos, remaining, depth, per, null);
        if (!r) break;
        lines.push(this.formatLine(pos, r));
        remaining = remaining.filter(m => m !== r.move);
      }
      return { lines, nodes: this.nodes };
    }
    formatLine(pos, r) {
      const pv = []; const pvSan = [];
      let made = 0;
      for (const m of r.pv) {
        const legal = pos.legalMoves();
        if (!legal.includes(m)) break;
        pvSan.push(pos.san(m)); pv.push(pos.uci(m)); pos.make(m); made++;
        if (made >= 12) break;
      }
      while (made--) pos.unmake();
      let mate = 0;
      if (r.score > MATE_BOUND) mate = Math.ceil((MATE - r.score) / 2);
      else if (r.score < -MATE_BOUND) mate = -Math.ceil((MATE + r.score) / 2);
      return { uci: pos.uci(r.move), san: pvSan[0] || pos.san(r.move), score: r.score, mate, pv, pvSan, depth: r.depth };
    }

    // Bewertung aller Züge in geringer Tiefe (für schwache Spielstufen)
    scoreAll(pos, depth, time) {
      this.stop = false; this.nodes = 0; this.deadline = time ? Date.now() + time : Infinity;
      const out = [];
      for (const m of pos.legalMoves()) {
        pos.make(m);
        let s = depth <= 1 ? -this.qsearch(pos, -INF, INF, 1) : -this.negamax(pos, depth - 1, -INF, INF, 1, true);
        pos.unmake();
        if (this.stop) break;
        out.push({ uci: pos.uci(m), san: pos.san(m), score: s });
      }
      out.sort((a, b) => b.score - a.score);
      return out;
    }
  }

  const api = { Engine, evaluate, see, MATE, MATE_BOUND, INF, SEE_VAL };
  G.ChessEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
