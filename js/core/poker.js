/* Poker-Baustein: Handbewertung (beste 5 aus n, Omaha-Regel), Namen der Blätter, Nebentöpfe, Gewinnchance per Simulation. */
(function () {
  'use strict';
  const NAMES = ['Höchste Karte', 'Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush', 'Royal Flush'];
  const val = (c) => (c.r === 1 ? 14 : c.r);

  /** Bewertung von genau 5 Karten: größere Zahl = besseres Blatt. */
  function eval5(cs) {
    const v = cs.map(val).sort((a, b) => b - a);
    const flush = cs.every((c) => c.s === cs[0].s);
    let straightHigh = 0;
    const uniq = [...new Set(v)];
    if (uniq.length === 5) {
      if (v[0] - v[4] === 4) straightHigh = v[0];
      else if (v[0] === 14 && v[1] === 5) straightHigh = 5;
    }
    const counts = {};
    v.forEach((x) => { counts[x] = (counts[x] || 0) + 1; });
    const groups = Object.entries(counts).map(([k, n]) => [n, +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    let cat, ranks;
    if (straightHigh && flush) { cat = straightHigh === 14 ? 9 : 8; ranks = [straightHigh]; }
    else if (groups[0][0] === 4) { cat = 7; ranks = [groups[0][1], groups[1][1]]; }
    else if (groups[0][0] === 3 && groups[1][0] === 2) { cat = 6; ranks = [groups[0][1], groups[1][1]]; }
    else if (flush) { cat = 5; ranks = v; }
    else if (straightHigh) { cat = 4; ranks = [straightHigh]; }
    else if (groups[0][0] === 3) { cat = 3; ranks = groups.map((g) => g[1]); }
    else if (groups[0][0] === 2 && groups[1][0] === 2) { cat = 2; ranks = groups.map((g) => g[1]); }
    else if (groups[0][0] === 2) { cat = 1; ranks = groups.map((g) => g[1]); }
    else { cat = 0; ranks = v; }
    let score = cat;
    for (let i = 0; i < 5; i++) score = score * 15 + (ranks[i] || 0);
    return score;
  }
  const category = (score) => Math.floor(score / 759375); // 15^5

  function combos(arr, k, start, cur, out) {
    if (cur.length === k) { out.push(cur.slice()); return out; }
    for (let i = start; i < arr.length; i++) { cur.push(arr[i]); combos(arr, k, i + 1, cur, out); cur.pop(); }
    return out;
  }
  const IDX = {};
  const idxCombos = (n, k) => IDX[n + ':' + k] || (IDX[n + ':' + k] = combos([...Array(n).keys()], k, 0, [], []));

  /** Beste 5 aus beliebig vielen Karten. Liefert { score, cards, name }. */
  function best(cards) {
    if (cards.length < 5) {
      const counts = {};
      cards.forEach((c) => { counts[val(c)] = (counts[val(c)] || 0) + 1; });
      const g = Object.values(counts).sort((a, b) => b - a);
      const cat = g[0] === 4 ? 7 : g[0] === 3 ? 3 : g[0] === 2 && g[1] === 2 ? 2 : g[0] === 2 ? 1 : 0;
      return { score: cat * 759375, cards, name: NAMES[cat] };
    }
    let bs = -1, bc = null;
    for (const ix of idxCombos(cards.length, 5)) {
      const c5 = ix.map((i) => cards[i]);
      const sc = eval5(c5);
      if (sc > bs) { bs = sc; bc = c5; }
    }
    return { score: bs, cards: bc, name: NAMES[category(bs)] };
  }
  /** Omaha: genau 2 eigene und 3 Gemeinschaftskarten. */
  function bestOmaha(hole, board) {
    if (board.length < 3) return best(hole.slice(0, 2).concat(board));
    let bs = -1, bc = null;
    for (const h of idxCombos(hole.length, 2)) for (const b of idxCombos(board.length, 3)) {
      const c5 = [hole[h[0]], hole[h[1]], board[b[0]], board[b[1]], board[b[2]]];
      const sc = eval5(c5);
      if (sc > bs) { bs = sc; bc = c5; }
    }
    return { score: bs, cards: bc, name: NAMES[category(bs)] };
  }

  /** Töpfe aus den Gesamteinsätzen. contrib[i], eligible[i] (nicht ausgestiegen). */
  function pots(contrib, eligible) {
    const levels = [...new Set(contrib.filter((c) => c > 0))].sort((a, b) => a - b);
    const out = [];
    let prev = 0;
    for (const lv of levels) {
      let amount = 0;
      const who = [];
      contrib.forEach((c, i) => { if (c > prev) amount += Math.min(c, lv) - prev; if (c >= lv && eligible[i]) who.push(i); });
      if (amount > 0) {
        if (who.length) out.push({ amount, who });
        else if (out.length) out[out.length - 1].amount += amount;
        else out.push({ amount, who: contrib.map((_, i) => i).filter((i) => eligible[i]) });
      }
      prev = lv;
    }
    // Töpfe mit gleichen Berechtigten zusammenlegen
    const merged = [];
    out.forEach((p) => { const last = merged[merged.length - 1]; if (last && last.who.join() === p.who.join()) last.amount += p.amount; else merged.push({ ...p }); });
    return merged;
  }

  /** Gewinnchance gegen opp Gegner per Simulation. */
  function equity(hole, board, opp, rng, sims, omaha) {
    const used = new Set(hole.concat(board).map((c) => c.r + ':' + c.s));
    const rest = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) if (!used.has(r + ':' + s)) rest.push({ r, s });
    const holeN = omaha ? 4 : 2;
    const ev = omaha ? bestOmaha : (h, b) => best(h.concat(b));
    let win = 0;
    for (let k = 0; k < sims; k++) {
      // Teil-Mischen
      const need = 5 - board.length + opp * holeN;
      for (let i = 0; i < need; i++) { const j = i + Math.floor(rng() * (rest.length - i)); const t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
      let p = 0;
      const b = board.concat(rest.slice(p, p + 5 - board.length)); p += 5 - board.length;
      const me = ev(hole, b).score;
      let beaten = false, ties = 0;
      for (let o = 0; o < opp; o++) {
        const sc = ev(rest.slice(p, p + holeN), b).score; p += holeN;
        if (sc > me) { beaten = true; break; }
        if (sc === me) ties++;
      }
      if (!beaten) win += ties ? 1 / (ties + 1) : 1;
    }
    return win / sims;
  }

  window.Poker = { eval5, best, bestOmaha, pots, equity, NAMES, category, val };
})();
