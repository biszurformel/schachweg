'use strict';
/* Schachbrett-Oberfläche: Tippen oder Ziehen, Zugpunkte, Pfeile, Bewertungs-Abzeichen. */
(function (G) {
  const C = G.Chess;
  // Eigene Figuren (SVG, viewBox 0 0 100 100)
  const BASE = '<path d="M22 88 h56 a4 4 0 0 0 4-4 v-3 a4 4 0 0 0-4-4 H22 a4 4 0 0 0-4 4 v3 a4 4 0 0 0 4 4z"/>';
  const SHAPES = {
    p: '<circle cx="50" cy="31" r="12"/><path d="M38 46 Q50 40 62 46 L58 52 Q66 63 69 77 H31 Q34 63 42 52z"/>' + BASE,
    r: '<path d="M27 18 h10 v8 h7 v-8 h12 v8 h7 v-8 h10 v18 l-6 5 H33 l-6-5z"/><path d="M34 41 h32 l3 36 H31z"/>' + BASE + '<path class="ln" d="M33 41 h34 M31 77 h38" />',
    n: '<path d="M30 77 C30 66 34 60 42 54 C36 54 31 58 27 62 C22 64 17 60 19 55 C23 46 30 38 34 30 C35 25 36 20 40 16 L43 22 C46 19 50 17 54 16 L54 22 C66 26 74 40 72 56 C71 64 70 70 70 77 z"/>' + BASE + '<circle class="eye" cx="40" cy="32" r="3"/><path class="ln" d="M57 25 C65 33 68 45 66 60"/>',
    b: '<circle cx="50" cy="15" r="6"/><path d="M50 21 C62 30 66 42 60 52 H40 C34 42 38 30 50 21z"/><path d="M40 52 h20 l2 7 H38z"/><path d="M38 59 h24 C64 66 66 72 68 77 H32 C34 72 36 66 38 59z"/>' + BASE + '<path class="ln" d="M53 30 L46 42 M40 52 h20 M38 59 h24"/>',
    q: '<circle cx="18" cy="30" r="5"/><circle cx="34" cy="22" r="5"/><circle cx="50" cy="18" r="5"/><circle cx="66" cy="22" r="5"/><circle cx="82" cy="30" r="5"/><path d="M30 77 L18 33 L35 56 L34 25 L45 52 L50 21 L55 52 L66 25 L65 56 L82 33 L70 77z"/>' + BASE + '<path class="ln" d="M28 68 h44"/>',
    k: '<path d="M46 8 h8 v7 h7 v8 h-7 v9 h-8 v-9 h-7 v-8 h7z"/><path d="M50 36 C42 28 26 30 24 42 C22 54 32 62 34 77 H66 C68 62 78 54 76 42 C74 30 58 28 50 36z"/>' + BASE + '<path class="ln" d="M50 36 V58 M34 68 h32"/>'
  };
  function pieceSvg(color, type) {
    return `<svg viewBox="0 0 100 100" class="pc-svg ${color === 'w' ? 'pw' : 'pb'}">${SHAPES[type]}</svg>`;
  }

  const CLS = {
    brilliant: { sym: '!!', col: '#1bada6', name: 'Brillant' },
    great: { sym: '!', col: '#5c8bb0', name: 'Großartig' },
    best: { sym: '★', col: '#81b64c', name: 'Bester Zug' },
    excellent: { sym: '👍', col: '#81b64c', name: 'Exzellent' },
    good: { sym: '✓', col: '#95b776', name: 'Gut' },
    book: { sym: '📖', col: '#a88865', name: 'Buchzug' },
    inaccuracy: { sym: '?!', col: '#f7c631', name: 'Ungenau' },
    mistake: { sym: '?', col: '#ffa459', name: 'Fehler' },
    miss: { sym: '✕', col: '#ff7769', name: 'Verpasst' },
    blunder: { sym: '??', col: '#fa412d', name: 'Patzer' },
    forced: { sym: '→', col: '#97af8b', name: 'Erzwungen' }
  };

  class Board {
    constructor(el, opts = {}) {
      this.el = el; this.opts = opts;
      this.orientation = opts.orientation || 'w';
      this.movable = opts.movable === undefined ? 'both' : opts.movable;
      this.onMove = opts.onMove || null;
      this.pos = null; this.lastMove = null; this.selected = -1; this.arrows = []; this.badge = null; this.marks = {};
      el.classList.add('board');
      el.innerHTML = '<div class="sqs"></div><div class="pcs"></div><svg class="arrows" viewBox="0 0 8 8"></svg><div class="badges"></div><div class="promo hidden"></div>';
      this.sqEl = el.querySelector('.sqs'); this.pcEl = el.querySelector('.pcs'); this.arEl = el.querySelector('.arrows');
      this.bdEl = el.querySelector('.badges'); this.promoEl = el.querySelector('.promo');
      for (let i = 0; i < 64; i++) { const d = document.createElement('div'); d.className = 'sq'; this.sqEl.appendChild(d); }
      el.addEventListener('pointerdown', e => this.down(e));
      window.addEventListener('pointermove', e => this.move(e));
      window.addEventListener('pointerup', e => this.up(e));
      el.addEventListener('contextmenu', e => e.preventDefault());
    }
    // Feld (0x88) ↔ Anzeigeposition
    xy(s) { const f = s & 7, r = s >> 4; return this.orientation === 'w' ? [f, 7 - r] : [7 - f, r]; }
    sqAt(x, y) { return this.orientation === 'w' ? (7 - y) * 16 + x : y * 16 + (7 - x); }
    flip() { this.orientation = this.orientation === 'w' ? 'b' : 'w'; this.render(false); }
    setOrientation(o) { if (o !== this.orientation) { this.orientation = o; this.render(false); } }

    set(pos, o = {}) {
      this.pos = pos; this.lastMove = o.lastMove || null; this.selected = -1;
      if (o.arrows !== undefined) this.arrows = o.arrows; else this.arrows = [];
      this.badge = o.badge || null; this.marks = o.marks || {};
      this.render(o.animate !== false && !!o.lastMove);
    }
    setArrows(a) { this.arrows = a || []; this.drawArrows(); }
    setBadge(b) { this.badge = b; this.drawBadge(); }
    setMarks(m) { this.marks = m || {}; this.drawSquares(); }

    render(animate) {
      this.drawSquares();
      // Figuren
      this.pcEl.innerHTML = '';
      if (!this.pos) return;
      const b = this.pos.b;
      let animFrom = -1, animTo = -1;
      if (animate && this.lastMove) { animFrom = C.sqIndex(this.lastMove.slice(0, 2)); animTo = C.sqIndex(this.lastMove.slice(2, 4)); }
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s]; if (!p) continue;
        const d = document.createElement('div');
        d.className = 'pc'; d.dataset.sq = s;
        d.innerHTML = pieceSvg(p & 8 ? 'b' : 'w', C.PIECE_CH[p & 7]);
        const [x, y] = this.xy(s);
        if (s === animTo) {
          const [fx, fy] = this.xy(animFrom);
          d.style.transform = `translate(${fx * 100}%, ${fy * 100}%)`;
          requestAnimationFrame(() => requestAnimationFrame(() => { d.classList.add('anim'); d.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }));
        } else d.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
        this.pcEl.appendChild(d);
      }
      // Rochade: Turm mit animieren ist verzichtbar
      this.drawArrows(); this.drawBadge();
    }
    drawSquares() {
      const kids = this.sqEl.children;
      const lmF = this.lastMove ? C.sqIndex(this.lastMove.slice(0, 2)) : -1, lmT = this.lastMove ? C.sqIndex(this.lastMove.slice(2, 4)) : -1;
      let check = -1;
      if (this.pos && this.pos.inCheck()) check = this.pos.kings[this.pos.turn];
      const targets = new Map();
      if (this.selected >= 0 && this.pos) for (const m of this.pos.legalMoves()) if (C.mFrom(m) === this.selected) targets.set(C.mTo(m), !!(C.mFlags(m) & C.F_CAP));
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const s = this.sqAt(x, y), d = kids[y * 8 + x];
        const light = ((s & 7) + (s >> 4)) % 2 === 1;
        let cls = 'sq ' + (light ? 'l' : 'd');
        if (s === lmF || s === lmT) cls += ' lm';
        if (s === this.selected) cls += ' sel';
        if (s === check) cls += ' chk';
        const mk = this.marks[C.sqName(s)]; if (mk) cls += ' mk-' + mk;
        if (targets.has(s)) cls += targets.get(s) ? ' tcap' : ' tgt';
        d.className = cls;
        // Koordinaten
        let lab = '';
        if (x === 0) lab += `<span class="rk">${(s >> 4) + 1}</span>`;
        if (y === 7) lab += `<span class="fl">${'abcdefgh'[s & 7]}</span>`;
        if (d.innerHTML !== lab) d.innerHTML = lab;
      }
    }
    drawArrows() {
      const cols = { g: '#15781b', b: '#2f6fd6', r: '#d23b2f', y: '#e0a800', o: '#e36c0a', t: '#1bada6' };
      let h = '<defs>';
      for (const k in cols) h += `<marker id="ah-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="${cols[k]}"/></marker>`;
      h += '</defs>';
      for (const a of this.arrows) {
        const f = C.sqIndex(a.from), t = C.sqIndex(a.to);
        const [x1, y1] = this.xy(f), [x2, y2] = this.xy(t);
        const cx1 = x1 + .5, cy1 = y1 + .5, cx2 = x2 + .5, cy2 = y2 + .5;
        const dx = cx2 - cx1, dy = cy2 - cy1, len = Math.hypot(dx, dy);
        const ex = cx2 - dx / len * .38, ey = cy2 - dy / len * .38;
        const c = a.color || 'g';
        h += `<line x1="${cx1}" y1="${cy1}" x2="${ex}" y2="${ey}" stroke="${cols[c]}" stroke-width=".16" stroke-linecap="round" opacity=".82" marker-end="url(#ah-${c})"/>`;
      }
      this.arEl.innerHTML = h;
    }
    drawBadge() {
      this.bdEl.innerHTML = '';
      if (!this.badge || !CLS[this.badge.cls]) return;
      const s = C.sqIndex(this.badge.sq), [x, y] = this.xy(s), c = CLS[this.badge.cls];
      const d = document.createElement('div');
      d.className = 'badge'; d.style.left = `${(x + 1) * 12.5}%`; d.style.top = `${y * 12.5}%`; d.style.background = c.col;
      d.textContent = c.sym; d.title = c.name;
      this.bdEl.appendChild(d);
    }

    canMove(s) {
      if (!this.pos || !this.movable) return false;
      const p = this.pos.b[s]; if (!p) return false;
      const col = p & 8 ? 'b' : 'w';
      const turn = this.pos.turn ? 'b' : 'w';
      if (col !== turn) return false;
      return this.movable === 'both' || this.movable === col;
    }
    sqFromEvent(e) {
      const r = this.el.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
      return this.sqAt(x, y);
    }
    down(e) {
      if (!this.promoEl.classList.contains('hidden')) return;
      if (e.button === 2) return;
      const s = this.sqFromEvent(e); if (s < 0) return;
      if (this.selected >= 0 && s !== this.selected && this.tryMove(this.selected, s)) return;
      if (this.canMove(s)) {
        e.preventDefault();
        this.selected = s; this.drawSquares();
        const pc = this.pcEl.querySelector(`.pc[data-sq="${s}"]`);
        if (pc) {
          this.drag = { s, pc, startX: e.clientX, startY: e.clientY, moved: false };
        }
      } else { this.selected = -1; this.drawSquares(); }
    }
    move(e) {
      if (!this.drag) return;
      const d = this.drag;
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4) return;
      d.moved = true;
      const r = this.el.getBoundingClientRect(), sz = r.width / 8;
      const x = (e.clientX - r.left - sz / 2) / sz * 100, y = (e.clientY - r.top - sz / 2) / sz * 100;
      d.pc.classList.remove('anim'); d.pc.classList.add('drag');
      d.pc.style.transform = `translate(${x}%, ${y}%)`;
    }
    up(e) {
      if (!this.drag) return;
      const d = this.drag; this.drag = null;
      d.pc.classList.remove('drag');
      if (!d.moved) return;
      const s = this.sqFromEvent(e);
      if (s >= 0 && s !== d.s && this.tryMove(d.s, s)) return;
      const [x, y] = this.xy(d.s); d.pc.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
    }
    tryMove(from, to) {
      if (!this.canMove(from)) return false;
      const cands = this.pos.legalMoves().filter(m => C.mFrom(m) === from && C.mTo(m) === to);
      if (!cands.length) return false;
      this.selected = -1;
      if (cands.length > 1) { this.askPromo(cands); return true; }
      this.emit(cands[0]);
      return true;
    }
    askPromo(cands) {
      const col = this.pos.turn ? 'b' : 'w';
      this.promoEl.innerHTML = '';
      for (const t of ['q', 'r', 'b', 'n']) {
        const m = cands.find(c => C.PIECE_CH[C.mPromo(c)] === t);
        const b = document.createElement('button'); b.innerHTML = pieceSvg(col, t);
        b.onclick = ev => { ev.stopPropagation(); this.promoEl.classList.add('hidden'); this.emit(m); };
        this.promoEl.appendChild(b);
      }
      const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕';
      x.onclick = ev => { ev.stopPropagation(); this.promoEl.classList.add('hidden'); this.render(false); };
      this.promoEl.appendChild(x);
      this.promoEl.classList.remove('hidden');
    }
    emit(m) {
      const uci = this.pos.uci(m);
      if (this.onMove) this.onMove(uci, m);
    }
  }
  G.Board = Board; G.pieceSvg = pieceSvg; G.CLS = CLS;
})(window);
