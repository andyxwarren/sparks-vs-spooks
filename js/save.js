// Keeps every player's progress on this device. Nothing is ever sent anywhere.
// One saved game looks like:
//   { id, player: 'owl', hero: 'boy', stars: { '0': { easy: 3 } }, boosts: { shoes: 1 },
//     helpers: { hero: true, dog: true } (which of them come along), pockets: ['freeze', 'storm'], seen: ['wisp'], played: time, going: a half-finished level or null }
const Save = (() => {
  const KEY = 'sparks-vs-spooks', MOST = 6;
  const players = ['owl', 'fox', 'cat', 'hedgehog', 'frog', 'badger', 'rabbit', 'dragon'];
  let all = { games: [], sound: true }, now = null;

  const usable = g => !!g && typeof g === 'object' && players.includes(g.player) && !!g.stars && typeof g.stars === 'object';
  const whole = g => ({ hero: 'boy', helpers: { hero: true, dog: true }, boosts: {}, pockets: ['freeze', 'storm'], seen: [], played: 0, going: null, ...g });

  function load() {
    let text = null;
    try { text = localStorage.getItem(KEY); } catch { return; }
    if (!text) return;
    try {
      const read = JSON.parse(text);
      const good = read.games.filter(usable).map(whole);
      // anything we can't use is kept to one side, never written over
      if (good.length < read.games.length) localStorage.setItem(KEY + '-backup', text);
      all = { ...read, games: good };
    } catch { try { localStorage.setItem(KEY + '-backup', text); } catch {} }
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; } }

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const of = player => all.games.filter(g => g.player === player).sort((a, b) => b.played - a.played);

  function fresh(player, hero = 'boy') {
    if (of(player).length >= MOST) return null;
    const g = whole({ id: newId(), player, hero, stars: {}, played: Date.now() });
    all.games.push(g); now = g; store();
    return g;
  }
  function open(id) { now = all.games.find(g => g.id === id) || null; change(() => {}); return now; }
  function copy(id) {
    const from = all.games.find(g => g.id === id);
    if (!from || of(from.player).length >= MOST) return false;
    all.games.push({ ...structuredClone(from), id: newId() });
    return store();
  }
  function erase(id) { all.games = all.games.filter(g => g.id !== id); if (now && now.id === id) now = null; store(); }
  function change(how) { if (!now) return; how(now); now.played = Date.now(); store(); }

  // ---------- stars ----------
  const starsIn = g => Object.values(g.stars).reduce((sum, level) => sum + Object.values(level).reduce((a, b) => a + b, 0), 0);
  const spentIn = g => Object.entries(g.boosts).reduce((sum, [name, n]) => sum + Data.boosts[name].costs.slice(0, n).reduce((a, b) => a + b, 0), 0);
  const toSpend = () => starsIn(now) - spentIn(now);
  const best = level => Math.max(0, ...Object.values(now.stars[level] || {}));
  const reached = () => { let n = 0; while (n < Data.levels.length - 1 && best(n) > 0) n++; return n; };   // the furthest open level
  const unlocked = set => Object.keys(set).filter(k => set[k].unlock <= reached());

  function won(level, difficulty, stars) {
    change(g => { const l = g.stars[level] = g.stars[level] || {}; l[difficulty] = Math.max(l[difficulty] || 0, stars); });
  }
  function buy(name) {
    const step = now.boosts[name] || 0, cost = Data.boosts[name].costs[step];
    if (cost === undefined || cost > toSpend()) return false;
    change(g => { g.boosts[name] = step + 1; });
    return true;
  }

  // ---------- moving a saved game to another device ----------
  const toText = id => JSON.stringify({ game: 'sparks-vs-spooks', saved: all.games.find(g => g.id === id) });
  function fromText(text) {
    try {
      const read = JSON.parse(text);
      if (read.game !== 'sparks-vs-spooks' || !usable(read.saved) || of(read.saved.player).length >= MOST) return null;
      const g = { ...whole(read.saved), id: newId(), played: Date.now() };
      all.games.push(g); now = g;
      return store() ? g : null;
    } catch { return null; }
  }

  load();
  return {
    MOST, players, of, fresh, open, copy, erase, change, starsIn, toSpend, best, reached, unlocked, won, buy, toText, fromText,
    get now() { return now; },
    get sound() { return all.sound !== false; },
    set sound(on) { all.sound = on; store(); },
  };
})();
