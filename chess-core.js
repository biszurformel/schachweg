'use strict';
/* Schachregeln für „Schachweg“ – eigene Implementierung (0x88-Brett).
   Läuft im Browser, im Web Worker und in Node (für Tests). */
(function (G) {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const WHITE = 0, BLACK = 1;
  const N_DIRS = [33, 31, 18, 14, -33, -31, -18, -14];
  const B_DIRS = [17, 15, -17, -15];
  const R_DIRS = [16, -16, 1, -1];
  const K_DIRS = [17, 15, -17, -15, 16, -16, 1, -1];
  const F_CAP = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8, F_PROMO = 16;

  const mFrom = m => m & 127, mTo = m => (m >> 7) & 127, mPromo = m => (m >> 14) & 7, mFlags = m => (m >> 17) & 31;
  const mk = (from, to, promo, flags) => from | (to << 7) | (promo << 14) | (flags << 17);

  const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sqIndex = n => (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 16;
  const PIECE_CH = ' pnbrqk';

  // Bewertungstabellen (Material + Feldtabellen, Mittelspiel/Endspiel)
  const VAL_MG = [0, 82, 337, 365, 477, 1025, 0];
  const VAL_EG = [0, 94, 281, 297, 512, 936, 0];
  const PHASE_W = [0, 0, 1, 1, 2, 4, 0];
  const T = {
    P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    PE: [0, 0, 0, 0, 0, 0, 0, 0, 90, 90, 90, 90, 90, 90, 90, 90, 55, 55, 50, 45, 45, 50, 55, 55, 30, 30, 25, 20, 20, 25, 30, 30, 15, 15, 10, 8, 8, 10, 15, 15, 5, 5, 3, 0, 0, 3, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    KE: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  const MG_TAB = [null, T.P, T.N, T.B, T.R, T.Q, T.K];
  const EG_TAB = [null, T.PE, T.N, T.B, T.R, T.Q, T.KE];
  // PST_MG[piece][sq] aus Sicht Weiß (schwarze Werte negativ), inkl. Material
  const PST_MG = [], PST_EG = [];
  for (let p = 0; p < 16; p++) { PST_MG.push(new Int16Array(128)); PST_EG.push(new Int16Array(128)); }
  for (let t = 1; t <= 6; t++) {
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const s = r * 16 + f;
      const wi = (7 - r) * 8 + f, bi = r * 8 + f;
      PST_MG[t][s] = VAL_MG[t] + MG_TAB[t][wi];
      PST_EG[t][s] = VAL_EG[t] + EG_TAB[t][wi];
      PST_MG[t | 8][s] = -(VAL_MG[t] + MG_TAB[t][bi]);
      PST_EG[t | 8][s] = -(VAL_EG[t] + EG_TAB[t][bi]);
    }
  }

  // Zobrist
  let seed = 0x9e3779b9;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) | 0; }
  const Z_LO = [], Z_HI = [];
  for (let p = 0; p < 16; p++) { const a = new Int32Array(128), b = new Int32Array(128); for (let s = 0; s < 128; s++) { a[s] = rnd(); b[s] = rnd(); } Z_LO.push(a); Z_HI.push(b); }
  const ZC_LO = new Int32Array(16), ZC_HI = new Int32Array(16); for (let i = 0; i < 16; i++) { ZC_LO[i] = rnd(); ZC_HI[i] = rnd(); }
  const ZE_LO = new Int32Array(8), ZE_HI = new Int32Array(8); for (let i = 0; i < 8; i++) { ZE_LO[i] = rnd(); ZE_HI[i] = rnd(); }
  const ZS_LO = rnd(), ZS_HI = rnd();

  const CASTLE_MASK = new Int8Array(128).fill(15);
  CASTLE_MASK[4] = 12; CASTLE_MASK[7] = 14; CASTLE_MASK[0] = 13;
  CASTLE_MASK[116] = 3; CASTLE_MASK[119] = 11; CASTLE_MASK[112] = 7;

  const STACK = 1024;

  class Position {
    constructor(fen) {
      this.b = new Int8Array(128);
      this.turn = WHITE; this.castle = 0; this.ep = -1; this.half = 0; this.full = 1;
      this.kings = [4, 116];
      this.hLo = 0; this.hHi = 0; this.mg = 0; this.eg = 0; this.phase = 0;
      this.sCap = new Int8Array(STACK); this.sCastle = new Int8Array(STACK); this.sEp = new Int16Array(STACK);
      this.sHalf = new Int16Array(STACK); this.sLo = new Int32Array(STACK); this.sHi = new Int32Array(STACK); this.sMove = new Int32Array(STACK);
      this.sp = 0;
      this.hist = new Int32Array(STACK + 512); this.histHi = new Int32Array(STACK + 512); this.hp = 0;
      this.load(fen || START_FEN);
    }
    put(s, p) { this.b[s] = p; this.hLo ^= Z_LO[p][s]; this.hHi ^= Z_HI[p][s]; this.mg += PST_MG[p][s]; this.eg += PST_EG[p][s]; this.phase += PHASE_W[p & 7]; }
    remove(s) { const p = this.b[s]; this.b[s] = 0; this.hLo ^= Z_LO[p][s]; this.hHi ^= Z_HI[p][s]; this.mg -= PST_MG[p][s]; this.eg -= PST_EG[p][s]; this.phase -= PHASE_W[p & 7]; }

    load(fen) {
      const parts = fen.trim().split(/\s+/);
      this.b.fill(0); this.hLo = 0; this.hHi = 0; this.mg = 0; this.eg = 0; this.phase = 0; this.sp = 0; this.hp = 0;
      const rows = parts[0].split('/');
      if (rows.length !== 8) throw new Error('FEN ungültig');
      for (let i = 0; i < 8; i++) {
        let f = 0; const r = 7 - i;
        for (const ch of rows[i]) {
          if (ch >= '1' && ch <= '8') { f += +ch; continue; }
          const t = PIECE_CH.indexOf(ch.toLowerCase());
          if (t <= 0 || f > 7) throw new Error('FEN ungültig');
          const p = t | (ch === ch.toLowerCase() ? 8 : 0);
          this.put(r * 16 + f, p);
          if (t === KING) this.kings[p & 8 ? 1 : 0] = r * 16 + f;
          f++;
        }
      }
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      this.castle = 0;
      const c = parts[2] || '-';
      if (c.includes('K')) this.castle |= 1; if (c.includes('Q')) this.castle |= 2;
      if (c.includes('k')) this.castle |= 4; if (c.includes('q')) this.castle |= 8;
      // Rochaderechte nur, wenn König/Turm wirklich stehen
      if (this.b[4] !== KING) this.castle &= ~3; if (this.b[7] !== ROOK) this.castle &= ~1; if (this.b[0] !== ROOK) this.castle &= ~2;
      if (this.b[116] !== (KING | 8)) this.castle &= ~12; if (this.b[119] !== (ROOK | 8)) this.castle &= ~4; if (this.b[112] !== (ROOK | 8)) this.castle &= ~8;
      this.ep = parts[3] && parts[3] !== '-' ? sqIndex(parts[3]) : -1;
      this.half = parseInt(parts[4] || '0', 10) || 0;
      this.full = parseInt(parts[5] || '1', 10) || 1;
      this.hLo ^= ZC_LO[this.castle]; this.hHi ^= ZC_HI[this.castle];
      if (this.ep >= 0) { this.hLo ^= ZE_LO[this.ep & 7]; this.hHi ^= ZE_HI[this.ep & 7]; }
      if (this.turn) { this.hLo ^= ZS_LO; this.hHi ^= ZS_HI; }
      this.hist[this.hp] = this.hLo; this.histHi[this.hp] = this.hHi; this.hp++;
      return this;
    }

    fen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) { e++; continue; }
          if (e) { s += e; e = 0; }
          const ch = PIECE_CH[p & 7];
          s += p & 8 ? ch : ch.toUpperCase();
        }
        if (e) s += e;
        if (r) s += '/';
      }
      let c = '';
      if (this.castle & 1) c += 'K'; if (this.castle & 2) c += 'Q'; if (this.castle & 4) c += 'k'; if (this.castle & 8) c += 'q';
      return `${s} ${this.turn ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
    }
    // Stellungsschlüssel ohne Zugzähler; e.p. nur, wenn wirklich schlagbar
    key() {
      const f = this.fen().split(' ');
      let ep = '-';
      if (this.ep >= 0) {
        const us = this.turn, pawn = PAWN | (us ? 8 : 0), d = us ? 16 : -16;
        for (const o of [d - 1, d + 1]) { const s = this.ep + o; if (!(s & 0x88) && this.b[s] === pawn) ep = f[3]; }
      }
      return `${f[0]} ${f[1]} ${f[2]} ${ep}`;
    }
    clone() { const p = new Position(this.fen()); return p; }

    attacked(s, by) {
      const b = this.b, cb = by ? 8 : 0;
      if (by === WHITE) {
        let x = s - 15; if (!(x & 0x88) && b[x] === PAWN) return true;
        x = s - 17; if (!(x & 0x88) && b[x] === PAWN) return true;
      } else {
        let x = s + 15; if (!(x & 0x88) && b[x] === (PAWN | 8)) return true;
        x = s + 17; if (!(x & 0x88) && b[x] === (PAWN | 8)) return true;
      }
      const kn = KNIGHT | cb, kg = KING | cb, bi = BISHOP | cb, ro = ROOK | cb, qu = QUEEN | cb;
      for (let i = 0; i < 8; i++) { const x = s + N_DIRS[i]; if (!(x & 0x88) && b[x] === kn) return true; }
      for (let i = 0; i < 8; i++) { const x = s + K_DIRS[i]; if (!(x & 0x88) && b[x] === kg) return true; }
      for (let i = 0; i < 4; i++) {
        const d = B_DIRS[i]; let x = s + d;
        while (!(x & 0x88)) { const p = b[x]; if (p) { if (p === bi || p === qu) return true; break; } x += d; }
      }
      for (let i = 0; i < 4; i++) {
        const d = R_DIRS[i]; let x = s + d;
        while (!(x & 0x88)) { const p = b[x]; if (p) { if (p === ro || p === qu) return true; break; } x += d; }
      }
      return false;
    }
    inCheck(side = this.turn) { return this.attacked(this.kings[side], side ^ 1); }

    // Pseudolegale Züge in buf ab Index n; gibt neues n zurück
    gen(buf, n, capsOnly) {
      const b = this.b, us = this.turn, them = us ^ 1, cb = us ? 8 : 0;
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s];
        if (!p || ((p >> 3) !== us)) continue;
        const t = p & 7;
        if (t === PAWN) {
          const d = us ? -16 : 16, rank = s >> 4, startR = us ? 6 : 1, promR = us ? 0 : 7;
          const to = s + d;
          if (!(to & 0x88) && !b[to]) {
            if ((to >> 4) === promR) { for (let q = QUEEN; q >= KNIGHT; q--) buf[n++] = mk(s, to, q, F_PROMO); }
            else if (!capsOnly) {
              buf[n++] = mk(s, to, 0, 0);
              if (rank === startR && !b[to + d]) buf[n++] = mk(s, to + d, 0, F_DOUBLE);
            }
          }
          for (const c of [d - 1, d + 1]) {
            const x = s + c; if (x & 0x88) continue;
            const q = b[x];
            if (q && (q >> 3) === them) {
              if ((x >> 4) === promR) { for (let pp = QUEEN; pp >= KNIGHT; pp--) buf[n++] = mk(s, x, pp, F_PROMO | F_CAP); }
              else buf[n++] = mk(s, x, 0, F_CAP);
            } else if (x === this.ep) buf[n++] = mk(s, x, 0, F_CAP | F_EP);
          }
          continue;
        }
        if (t === KNIGHT || t === KING) {
          const dirs = t === KNIGHT ? N_DIRS : K_DIRS;
          for (let i = 0; i < 8; i++) {
            const x = s + dirs[i]; if (x & 0x88) continue;
            const q = b[x];
            if (!q) { if (!capsOnly) buf[n++] = mk(s, x, 0, 0); }
            else if ((q >> 3) === them) buf[n++] = mk(s, x, 0, F_CAP);
          }
          if (t === KING && !capsOnly) {
            if (us === WHITE && s === 4) {
              if ((this.castle & 1) && !b[5] && !b[6] && b[7] === ROOK && !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them)) buf[n++] = mk(4, 6, 0, F_CASTLE);
              if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === ROOK && !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them)) buf[n++] = mk(4, 2, 0, F_CASTLE);
            } else if (us === BLACK && s === 116) {
              if ((this.castle & 4) && !b[117] && !b[118] && b[119] === (ROOK | 8) && !this.attacked(116, them) && !this.attacked(117, them) && !this.attacked(118, them)) buf[n++] = mk(116, 118, 0, F_CASTLE);
              if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (ROOK | 8) && !this.attacked(116, them) && !this.attacked(115, them) && !this.attacked(114, them)) buf[n++] = mk(116, 114, 0, F_CASTLE);
            }
          }
          continue;
        }
        const dirs = t === BISHOP ? B_DIRS : t === ROOK ? R_DIRS : K_DIRS;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i]; let x = s + d;
          while (!(x & 0x88)) {
            const q = b[x];
            if (!q) { if (!capsOnly) buf[n++] = mk(s, x, 0, 0); }
            else { if ((q >> 3) === them) buf[n++] = mk(s, x, 0, F_CAP); break; }
            x += d;
          }
        }
      }
      return n;
    }

    make(m) {
      const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, fl = m >> 17;
      const b = this.b, us = this.turn, them = us ^ 1, p = b[from];
      const sp = this.sp++;
      this.sCastle[sp] = this.castle; this.sEp[sp] = this.ep; this.sHalf[sp] = this.half;
      this.sLo[sp] = this.hLo; this.sHi[sp] = this.hHi; this.sMove[sp] = m;
      let cap = 0;
      if (this.ep >= 0) { this.hLo ^= ZE_LO[this.ep & 7]; this.hHi ^= ZE_HI[this.ep & 7]; }
      this.ep = -1;
      if (fl & F_EP) { const cs = us ? to + 16 : to - 16; cap = b[cs]; this.remove(cs); }
      else if (b[to]) { cap = b[to]; this.remove(to); }
      this.sCap[sp] = cap;
      this.remove(from);
      this.put(to, promo ? (promo | (us ? 8 : 0)) : p);
      if (fl & F_CASTLE) {
        if (to === 6) { this.remove(7); this.put(5, ROOK); }
        else if (to === 2) { this.remove(0); this.put(3, ROOK); }
        else if (to === 118) { this.remove(119); this.put(117, ROOK | 8); }
        else if (to === 114) { this.remove(112); this.put(115, ROOK | 8); }
      }
      if ((p & 7) === KING) this.kings[us] = to;
      const nc = this.castle & CASTLE_MASK[from] & CASTLE_MASK[to];
      if (nc !== this.castle) { this.hLo ^= ZC_LO[this.castle] ^ ZC_LO[nc]; this.hHi ^= ZC_HI[this.castle] ^ ZC_HI[nc]; this.castle = nc; }
      if (fl & F_DOUBLE) { this.ep = (from + to) >> 1; this.hLo ^= ZE_LO[this.ep & 7]; this.hHi ^= ZE_HI[this.ep & 7]; }
      this.half = ((p & 7) === PAWN || cap) ? 0 : this.half + 1;
      if (us === BLACK) this.full++;
      this.turn = them; this.hLo ^= ZS_LO; this.hHi ^= ZS_HI;
      this.hist[this.hp] = this.hLo; this.histHi[this.hp] = this.hHi; this.hp++;
      if (this.attacked(this.kings[us], them)) { this.unmake(); return false; }
      return true;
    }

    unmake() {
      const sp = --this.sp; const m = this.sMove[sp];
      const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, fl = m >> 17;
      this.hp--;
      this.turn ^= 1; const us = this.turn;
      const moved = promo ? (PAWN | (us ? 8 : 0)) : this.b[to];
      this.remove(to); this.put(from, moved);
      if (fl & F_CASTLE) {
        if (to === 6) { this.remove(5); this.put(7, ROOK); }
        else if (to === 2) { this.remove(3); this.put(0, ROOK); }
        else if (to === 118) { this.remove(117); this.put(119, ROOK | 8); }
        else if (to === 114) { this.remove(115); this.put(112, ROOK | 8); }
      }
      const cap = this.sCap[sp];
      if (fl & F_EP) this.put(us ? to + 16 : to - 16, cap);
      else if (cap) this.put(to, cap);
      if ((moved & 7) === KING) this.kings[us] = from;
      if (us === BLACK) this.full--;
      this.castle = this.sCastle[sp]; this.ep = this.sEp[sp]; this.half = this.sHalf[sp];
      this.hLo = this.sLo[sp]; this.hHi = this.sHi[sp];
    }
    makeNull() {
      const sp = this.sp++;
      this.sCastle[sp] = this.castle; this.sEp[sp] = this.ep; this.sHalf[sp] = this.half; this.sLo[sp] = this.hLo; this.sHi[sp] = this.hHi; this.sMove[sp] = 0; this.sCap[sp] = 0;
      if (this.ep >= 0) { this.hLo ^= ZE_LO[this.ep & 7]; this.hHi ^= ZE_HI[this.ep & 7]; }
      this.ep = -1; this.half++;
      this.turn ^= 1; this.hLo ^= ZS_LO; this.hHi ^= ZS_HI;
      this.hist[this.hp] = this.hLo; this.histHi[this.hp] = this.hHi; this.hp++;
    }
    unmakeNull() {
      const sp = --this.sp; this.hp--; this.turn ^= 1;
      this.castle = this.sCastle[sp]; this.ep = this.sEp[sp]; this.half = this.sHalf[sp]; this.hLo = this.sLo[sp]; this.hHi = this.sHi[sp];
    }

    legalMoves() {
      const buf = new Int32Array(256), n = this.gen(buf, 0, false), out = [];
      for (let i = 0; i < n; i++) if (this.make(buf[i])) { this.unmake(); out.push(buf[i]); }
      return out;
    }
    isRepetition(count = 1) {
      let c = 0;
      for (let i = this.hp - 3; i >= 0 && i >= this.hp - 1 - this.half; i -= 2)
        if (this.hist[i] === this.hLo && this.histHi[i] === this.hHi) { if (++c >= count) return true; }
      return false;
    }
    insufficient() {
      let minors = 0, other = 0;
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const t = this.b[s] & 7;
        if (!t || t === KING) continue;
        if (t === KNIGHT || t === BISHOP) minors++; else other++;
      }
      return other === 0 && minors <= 1;
    }
    // Status: null (läuft), 'matt', 'patt', 'remis-material', 'remis-50', 'remis-wdh'
    status() {
      const legal = this.legalMoves();
      if (!legal.length) return this.inCheck() ? 'matt' : 'patt';
      if (this.insufficient()) return 'remis-material';
      if (this.half >= 100) return 'remis-50';
      if (this.isRepetition(2)) return 'remis-wdh';
      return null;
    }

    san(m) {
      const from = mFrom(m), to = mTo(m), promo = mPromo(m), fl = mFlags(m);
      const p = this.b[from], t = p & 7;
      let s;
      if (fl & F_CASTLE) s = (to & 7) === 6 ? 'O-O' : 'O-O-O';
      else if (t === PAWN) {
        s = (fl & F_CAP) ? 'abcdefgh'[from & 7] + 'x' + sqName(to) : sqName(to);
        if (promo) s += '=' + PIECE_CH[promo].toUpperCase();
      } else {
        s = PIECE_CH[t].toUpperCase();
        const others = this.legalMoves().filter(o => o !== m && mTo(o) === to && (this.b[mFrom(o)] === p));
        if (others.length) {
          const sameFile = others.some(o => (mFrom(o) & 7) === (from & 7));
          const sameRank = others.some(o => (mFrom(o) >> 4) === (from >> 4));
          if (!sameFile) s += 'abcdefgh'[from & 7];
          else if (!sameRank) s += (from >> 4) + 1;
          else s += sqName(from);
        }
        if (fl & F_CAP) s += 'x';
        s += sqName(to);
      }
      this.make(m);
      if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
      this.unmake();
      return s;
    }
    uci(m) { return sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? PIECE_CH[mPromo(m)] : ''); }
    fromUci(u) {
      if (!u || u.length < 4) return 0;
      const f = sqIndex(u.slice(0, 2)), t = sqIndex(u.slice(2, 4)), pr = u[4] ? PIECE_CH.indexOf(u[4].toLowerCase()) : 0;
      for (const m of this.legalMoves()) if (mFrom(m) === f && mTo(m) === t && (mPromo(m) === pr || (!pr && mPromo(m) === QUEEN && false))) return m;
      // Rochade im Format König-auf-Turm (e1h1)
      for (const m of this.legalMoves()) if ((mFlags(m) & F_CASTLE) && mFrom(m) === f && ((t === 7 && mTo(m) === 6) || (t === 0 && mTo(m) === 2) || (t === 119 && mTo(m) === 118) || (t === 112 && mTo(m) === 114))) return m;
      return 0;
    }
    fromSan(san) {
      let s = String(san).trim().replace(/[+#!?]+$/g, '').replace(/[+#]/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O').replace('=', '');
      const legal = this.legalMoves();
      for (const m of legal) if (this.san(m).replace(/[+#]/g, '').replace('=', '') === s) return m;
      // tolerant: unnötige Eindeutigmachung (z. B. Ngf3) oder fehlendes x
      const mm = s.match(/^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])([NBRQ])?$/);
      if (mm) {
        const t = mm[1] ? PIECE_CH.indexOf(mm[1].toLowerCase()) : PAWN;
        const to = sqIndex(mm[4]);
        const pr = mm[5] ? PIECE_CH.indexOf(mm[5].toLowerCase()) : 0;
        const c = legal.filter(m => mTo(m) === to && (this.b[mFrom(m)] & 7) === t && mPromo(m) === pr &&
          (!mm[2] || (mFrom(m) & 7) === mm[2].charCodeAt(0) - 97) && (!mm[3] || (mFrom(m) >> 4) === +mm[3] - 1));
        if (c.length === 1) return c[0];
      }
      return 0;
    }
    pieceAt(name) { const p = this.b[sqIndex(name)]; if (!p) return null; return { type: PIECE_CH[p & 7], color: p & 8 ? 'b' : 'w' }; }
    material(side) { let v = 0; const V = [0, 1, 3, 3, 5, 9, 0]; for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = this.b[s]; if (p && (p >> 3) === side) v += V[p & 7]; } return v; }
  }

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // PGN einlesen: Kopfzeilen + Hauptvariante (SAN)
  function parsePgn(text) {
    const headers = {};
    text = String(text).replace(/\r/g, '');
    text = text.replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, k, v) => { headers[k] = v.replace(/\\"/g, '"'); return ''; });
    let body = text.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    // Varianten entfernen (verschachtelt)
    let prev; do { prev = body; body = body.replace(/\([^()]*\)/g, ' '); } while (body !== prev);
    body = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ');
    const sans = body.split(/\s+/).filter(x => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x) && !/^\.+$/.test(x));
    return { headers, sans, startFen: headers.FEN || START_FEN };
  }

  const api = {
    Position, START_FEN, parsePgn, sqName, sqIndex,
    PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK,
    F_CAP, F_EP, F_CASTLE, F_DOUBLE, F_PROMO, mFrom, mTo, mPromo, mFlags, mk,
    N_DIRS, B_DIRS, R_DIRS, K_DIRS, PIECE_CH
  };
  G.Chess = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
