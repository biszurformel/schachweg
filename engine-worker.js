'use strict';
importScripts('chess-core.js', 'engine.js');
const eng = new ChessEngine.Engine(20);
onmessage = e => {
  const { id, cmd, fen, moves, opts } = e.data;
  try {
    if (cmd === 'clear') { eng.clear(); postMessage({ id, result: true }); return; }
    const pos = new Chess.Position(fen || Chess.START_FEN);
    for (const u of moves || []) { const m = pos.fromUci(u); if (!m) break; pos.make(m); }
    let result;
    if (cmd === 'analyse') result = eng.analyse(pos, opts || {});
    else if (cmd === 'scoreAll') result = eng.scoreAll(pos, (opts && opts.depth) || 2, (opts && opts.time) || 3000);
    else if (cmd === 'threat') {
      // Was droht? Gegner dürfte nochmal ziehen
      if (pos.inCheck()) result = { lines: [] };
      else { pos.makeNull(); result = eng.analyse(pos, opts || { depth: 6 }); }
    }
    postMessage({ id, result });
  } catch (err) { postMessage({ id, error: String(err && err.message || err) }); }
};
