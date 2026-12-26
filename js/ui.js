// Buttons, menus and messages. Everything is big and picture-led, so a child who can't read can play.
const UI = (() => {
  const $ = id => document.getElementById(id);
  const pic = name => `<img src="${Art.file(name)}" alt="" draggable="false">`;
  let openPad = null, bannerTimer, chosen = 'easy', worldShown = null;
  // files can only be saved and opened on the game's own page, not inside a frame
  const framed = window.self !== window.top;

  const words = {
    wave: s => `${pic('wisp')} Wave ${s.wave}`, last: s => `${pic(looks(Data.levels[s.level].last))} ${Data.ghosts[Data.levels[s.level].last].name}!`,
    gold: () => `${pic('coin')} +${Data.pickups.kinds.gold.coins}`, heart: () => `${pic('heart')} +1`,
    wrench: () => `${pic('tools')} Turbo towers!`, bone: () => `${pic('bone')} Woof! Slow spooks!`, magnet: () => `${pic('coin')} Double coins!`,
    shoes: () => `${pic('shoes')} Zoom!`, bang: () => `${pic('bomb')} Boom!`, present: () => `${pic('present')} Two surprises!`,
    ouch: () => `${pic('heart')} Ouch!`, asleep: () => `💤 Tap the sleepy tower!`,
  };
  const looks = kind => Data.ghosts[kind].looks || kind;

  function button(html, onTap, className = '') {
    const b = document.createElement('button');
    b.className = className; b.innerHTML = html;
    b.addEventListener('click', () => { Sound.play('tap'); onTap(b); });
    return b;
  }
  const el = (className, ...children) => { const d = document.createElement('div'); d.className = className; d.append(...children); return d; };
  const html = (className, text) => { const d = el(className); d.innerHTML = text; return d; };
  const starRow = n => '<span class="stars">' + [1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('') + '</span>';

  // Shows one menu screen. kind sets its width: '' is snug, 'big' fills the screen.
  function screen(kind, ...parts) {
    closeRing();
    $('banner').hidden = true;
    const panel = $('panel');
    panel.className = kind; panel.replaceChildren(...parts); panel.scrollTop = 0;
    $('veil').hidden = false;
  }
  const title = text => { const h = document.createElement('h1'); h.textContent = text; return h; };
  // a row along the top of a screen: a way back, a heading, and something on the right
  const bar = (back, text, ...right) => el('bar', back ? button('◀', back, 'round') : el('round-gap'), title(text), el('right', ...right));

  // ---------- who is playing ----------
  function showPlayers() {
    Game.stop(); $('hud').hidden = true; Sound.music(false);
    const grid = el('grid players');
    for (const p of Save.players) {
      const games = Save.of(p);
      grid.append(button(pic('p-' + p) + (games.length ? `<small>${pic('star')}${Save.starsIn(games[0])}</small>` : ''),
        () => games.length ? (Save.open(games[0].id), showMap()) : showHeroes(p), 'player' + (games.length ? '' : ' unused')));
    }
    screen('big', title('Sparks vs Spooks'), html('hint', 'Who is playing?'), grid);
  }

  function showHeroes(player) {
    const pick = hero => { if (player) Save.fresh(player, hero); else Save.change(g => { g.hero = hero; }); showMap(); };
    screen('', bar(player ? showPlayers : showMap, 'Pick your Spark'),
      el('choices', ...['boy', 'girl'].map(h => button(pic(h), () => pick(h), 'choice hero'))));
  }

  // ---------- the levels ----------
  function showMap() {
    Game.stop(); $('hud').hidden = true; Sound.music(false);
    const me = Save.now, open = Save.reached();
    if (worldShown === null) worldShown = Math.floor(open / 6);
    const tabs = el('tabs', ...Data.worlds.map((w, i) => {
      const b = button(`${pic(w.art)}<span>${w.name}</span>`, () => { worldShown = i; showMap(); }, 'tab' + (i === worldShown ? ' on' : ''));
      b.disabled = i * 6 > open;
      return b;
    }));
    const grid = el('grid levels');
    for (let i = worldShown * 6; i < worldShown * 6 + 6; i++) {
      const level = Data.levels[i], b = button(i > open ? '<b class="lock">🔒</b>' : `<b>${i + 1}</b>${starRow(Save.best(i))}`, () => showLevel(i), 'level' + (i === open ? ' newest' : ''));
      b.style.backgroundImage = `url(${Art.file(`map-${level.map}-${innerHeight > innerWidth ? 'tall' : 'wide'}`)})`;
      b.disabled = i > open; b.setAttribute('aria-label', level.name);
      if (level.back) b.classList.add('back');
      if (i % 6 === 5 && i <= open) b.insertAdjacentHTML('beforeend', `<span class="boss">${pic(level.last)}</span>`);
      grid.append(b);
    }
    const shop = button(`${pic('star')}<b>${Save.toSpend()}</b>`, showShop, 'pill gold');
    const parts = [bar(showPlayers, Data.worlds[worldShown].name, shop, button(pic(me.hero), () => showHeroes(null), 'round'), button('⚙', showGames, 'round')), tabs, grid];
    if (me.going) parts.splice(1, 0, button(`▶ ${pic(Data.difficulty[me.going.difficulty].art)}<span>Carry on: ${Data.levels[me.going.level].name}</span>`, () => play(me.going.level, me.going.difficulty, me.going), 'pill green wide'));
    screen('big', ...parts);
    parts[0].classList.add('busy');
  }

  function showLevel(i) {
    const level = Data.levels[i], me = Save.now, stars = me.stars[i] || {};
    const known = Save.unlocked(Data.powers), room = Data.pockets + (me.boosts.key ? 1 : 0);
    let pockets = me.pockets.filter(p => known.includes(p)).slice(0, room);
    for (const p of known) if (pockets.length < room && !pockets.includes(p)) pockets.push(p);
    const keep = () => Save.change(g => { g.pockets = pockets; });
    keep();
    const ghosts = html('meet', [...Object.keys(level.mix), level.last].map(g => pic(looks(g))).join(''));
    const parts = [bar(showMap, level.name), ghosts,
      el('choices', ...Object.entries(Data.difficulty).map(([name, d]) => button(`${pic(d.art)}<span>${d.label}</span>${starRow(stars[name] || 0)}`, () => play(i, name), 'choice ' + name)))];
    if (known.length > room) {
      const row = el('pockets', ...known.map(p => button(pic(Data.powers[p].art) + `<small>${Data.powers[p].name}</small>`, b => {
        if (pockets.includes(p)) { if (pockets.length > 1) pockets = pockets.filter(q => q !== p); }
        else pockets = [...pockets, p].slice(-room);          // the one picked longest ago makes way
        keep();
        [...row.children].forEach((c, n) => c.classList.toggle('on', pockets.includes(known[n])));
      }, 'pocket' + (pockets.includes(p) ? ' on' : ''))));
      parts.push(html('hint', `Pick ${room} powers`), row);
    }
    screen('', ...parts);
  }

  // Two switches: does the hero come along, and does the robot dog?
  function helperSwitches() {
    return ['hero', 'dog'].map(who => {
      const label = () => `${pic(who === 'dog' ? 'dog' : Save.now.hero)}${Save.now.helpers[who] ? 'On' : 'Off'}`;
      const paint = b => {
        const on = Save.now.helpers[who];
        b.innerHTML = pic(who === 'dog' ? 'dog' : Save.now.hero) + (on ? 'On' : 'Off'); b.classList.toggle('green', on); b.classList.toggle('off', !on);
        b.setAttribute('aria-label', `${who === 'dog' ? 'Robot dog' : 'Inventor'} ${on ? 'on' : 'off'}`);
      };
      const b = button('', () => {
        Save.change(g => { g.helpers = { ...g.helpers, [who]: !g.helpers[who] }; });
        if (Game.state) Game.setHelpers(Save.now.helpers);
        paint(b);
      }, 'pill helper');
      paint(b);
      return b;
    });
  }

  // ---------- the star shop ----------
  function showShop() {
    const me = Save.now, grid = el('grid shop');
    for (const [name, b] of Object.entries(Data.boosts)) {
      const have = me.boosts[name] || 0, cost = b.costs[have], resting = me.helpers[b.needs] === false;
      const item = button(`${pic(name)}<span>${b.name}</span><em>${b.costs.map((_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('')}</em><small>${resting ? 'Off' : cost === undefined ? '✔' : pic('star') + cost}</small>`,
        () => { if (Save.buy(name)) { Sound.play('surprise'); showShop(); } else Sound.play('no'); }, 'item' + (cost === undefined ? ' full' : ''));
      item.disabled = resting || cost === undefined || cost > Save.toSpend();
      grid.append(item);
    }
    screen('big', bar(showMap, 'Star shop', html('pill gold', `${pic('star')}<b>${Save.toSpend()}</b>`)), grid);
  }

  // ---------- settings: helpers, sound and saved games ----------
  function showGames() {
    const me = Save.now, mine = Save.of(me.player), full = mine.length >= Save.MOST;
    const list = el('saves', ...mine.map(g => {
      const row = el('save' + (g.id === me.id ? ' on' : ''));
      const when = new Date(g.played).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      const copy = button('Copy', () => { Save.copy(g.id); showGames(); }), bin = button('Delete', () => askDelete(g));
      copy.disabled = full;
      row.append(button(`${pic(g.hero)}<b>${pic('star')}${Save.starsIn(g)}</b><span>${when}</span>`, () => { worldShown = null; Save.open(g.id); showMap(); }, 'open'), copy, bin);
      return row;
    }));
    const fresh = button('New game', () => { worldShown = null; showHeroes(me.player); }, 'pill green');
    fresh.disabled = full;
    const more = el('choices', fresh, button(Save.sound ? '🔊 Sound on' : '🔇 Sound off', () => { Save.sound = !Save.sound; showGames(); }, 'pill'));
    const version = el('about'); version.id = 'version'; version.textContent = Update.about();
    if (!framed) more.append(button('Save to a file', saveFile, 'pill'), button('Open a file', openFile, 'pill'));
    screen('', bar(showMap, 'Settings'), html('hint', 'Helpers'), el('choices', ...helperSwitches()), html('hint', 'Saved games'), list, more, version);
  }
  function askDelete(g) {
    screen('', title('Delete this game?'), html('hint', `${pic('star')} ${Save.starsIn(g)} stars will be gone for good.`),
      el('choices', button('Keep it', showGames, 'pill green'), button('Delete', () => { Save.erase(g.id); worldShown = null; if (Save.now) showGames(); else showPlayers(); }, 'pill red')));
  }
  function saveFile() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Save.toText(Save.now.id)], { type: 'application/json' }));
    a.download = `sparks-vs-spooks-${Save.now.player}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function openFile() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.addEventListener('change', async () => {
      const g = input.files[0] && Save.fromText(await input.files[0].text());
      if (g) { worldShown = null; showMap(); } else banner(`That file didn't work, or this player already has ${Save.MOST} games.`);
    });
    input.click();
  }

  // ---------- playing a level ----------
  async function play(level, difficulty, going = null) {
    chosen = difficulty;
    const me = Save.now;
    screen('', title(Data.levels[level].name), html('hint', 'Here they come…'));
    if (!going) Save.change(g => { g.going = null; });
    await Game.start({ level, difficulty, hero: me.hero, helpers: me.helpers, boosts: me.boosts, pockets: me.pockets, towers: Save.unlocked(Data.towers), going });
    $('veil').hidden = true; $('hud').hidden = false;
    drawPowers(); Sound.music(Save.sound);
  }

  function showPause() {
    const s = Game.state;
    if (!s || s.over) return;
    s.paused = true; Sound.music(false);
    screen('', title('Paused'), el('choices',
      button(`<b>▶</b><span>Carry on</span>`, () => { s.paused = false; $('veil').hidden = true; Sound.music(Save.sound); }, 'choice easy'),
      button(`<b>↻</b><span>Start again</span>`, () => play(s.level, s.difficulty), 'choice'),
      button(`<b>◀</b><span>Leave</span>`, showMap, 'choice')),
      el('choices', ...helperSwitches(), button(Save.sound ? '🔊 Sound on' : '🔇 Sound off', b => { Save.sound = !Save.sound; b.textContent = Save.sound ? '🔊 Sound on' : '🔇 Sound off'; }, 'pill')));
  }

  function showEnd({ won, stars }) {
    const s = Game.state, i = s.level, before = Save.reached(), had = [Data.towers, Data.powers].map(Save.unlocked);
    Sound.music(false);
    Save.change(g => { g.going = null; });
    if (won) Save.won(i, s.difficulty, stars);
    const news = [Data.towers, Data.powers].flatMap((set, n) => Save.unlocked(set).filter(k => !had[n].includes(k)).map(k => ({ art: set[k].art || k, name: set[k].name })));
    if (Save.reached() > before) worldShown = null;
    const buttons = [button(`<b>↻</b><span>Again</span>`, () => play(i, s.difficulty), 'choice'), button(`<b>◀</b><span>Levels</span>`, showMap, 'choice')];
    if (won && i < Data.levels.length - 1) buttons.push(button(`<b>▶</b><span>Next</span>`, () => play(i + 1, s.difficulty), 'choice easy'));
    const cheer = i === Data.levels.length - 1 ? 'You beat Granny Gloom!' : (i % 6 === 5 ? `You saved the ${Data.worlds[Math.floor(i / 6)].name}!` : 'You did it!');
    // a moment to watch the last spook go
    setTimeout(() => {
      if (Game.state !== s) return;
      screen('', title(won ? cheer : 'The spooks got through!'), html('prize', won ? starRow(stars) : pic('wisp')),
        ...news.map(n => html('news', `${pic(n.art)}<span>New: ${n.name}!</span>`)), el('choices', ...buttons));
      if (won) for (let n = 0; n < stars; n++) setTimeout(() => Sound.play('star'), 900 + n * 250);
    }, 700);
  }

  // ---------- the bar of numbers and buttons ----------
  function drawPowers() {
    $('powers').replaceChildren(...Object.keys(Game.state.powers).map(name => {
      const b = document.createElement('button');
      b.className = 'power'; b.innerHTML = pic(Data.powers[name].art); b.dataset.power = name; b.setAttribute('aria-label', Data.powers[name].name);
      b.addEventListener('pointerdown', () => Game.usePower(name));     // at once, not when the finger lifts
      return b;
    }));
  }
  // a picture with a number beside it; only touches the page when the number changes
  function show(box, art, value) {
    if (box.dataset.value === String(value)) return;
    box.dataset.value = value;
    box.innerHTML = pic(art) + value;
  }
  function refresh() {
    requestAnimationFrame(refresh);
    const s = Game.state;
    if (!s || $('hud').hidden) return;
    show($('hearts'), 'heart', s.hearts);
    $('hearts').classList.toggle('safe', s.shield > 0);
    show($('coins'), 'coin', s.coins);
    show($('wave'), 'wisp', `${s.wave}/${s.waves.length}`);
    $('speed').textContent = s.speed === 1 ? '▶' : '▶▶';
    for (const b of $('powers').children) {
      const left = s.powers[b.dataset.power] / Game.waitFor(b.dataset.power);
      b.classList.toggle('ready', left <= 0);
      b.style.setProperty('--wait', left * 360 + 'deg');
    }
    const next = $('next');
    next.hidden = !Game.waiting();
    if (!next.hidden) show(next, 'wisp', '▶ ' + Math.ceil(s.nextWaveIn));
    if (openPad) for (const b of $('ring').children) if (b.dataset.cost) b.disabled = s.coins < +b.dataset.cost;
  }

  // ---------- the choices around a build spot ----------
  function openRing(pad) {
    closeRing();
    openPad = pad;
    const ring = $('ring'), at = Game.toScreen(pad);
    const choice = (art, name, stats, onTap) => {
      const stage = pad.tower ? pad.tower.step + 2 : 1, pips = '<em>' + [1, 2, 3, 4, 5].map(i => `<i class="${i <= stage ? 'on' : ''}"></i>`).join('') + '</em>';
      const cost = Game.price(stats), b = button(`${pic(art)}${name ? `<span>${name}</span>${pips}` : ''}<small>${pic('coin')}${cost}</small>`, () => { if (onTap()) closeRing(); }, 'pick');
      b.dataset.cost = cost;
      b.addEventListener('pointerenter', () => Game.showRange(pad, stats.range));
      return b;
    };
    if (!pad.tower) {
      for (const kind of Game.state.towers) ring.append(choice(kind, '', Data.towers[kind].steps[0], () => Game.build(pad, kind)));
      Game.showRange(pad, Data.towers.zap.steps[0].range);
    } else {
      Game.upgrades(pad).forEach((stats, i) => ring.append(choice(Art.look(pad.tower.kind, pad.tower.step + 1, pad.tower.step === 1 ? i : pad.tower.pick), stats.name, stats, () => Game.upgrade(pad, i))));
      ring.append(button(`${pic('coin')}<span>Sell</span><small>+${Game.sellValue(pad)}</small>`, () => { Game.sell(pad); closeRing(); }, 'pick sell'));
      Game.showRange(pad, pad.tower.stats.range);
    }
    ring.className = ring.children.length > 3 ? 'many' : pad.tower ? 'grow' : '';
    ring.hidden = false;
    // above the spot if there is room, otherwise below it, and always on the screen
    const w = ring.offsetWidth, h = ring.offsetHeight, above = at.y - h - (pad.tower ? 205 : 60) * at.k;
    ring.style.left = Math.max(8, Math.min(innerWidth - w - 8, at.x - w / 2)) + 'px';
    ring.style.top = Math.max(8, Math.min(innerHeight - h - 8, above > 8 ? above : at.y + 60 * at.k)) + 'px';
  }
  function closeRing() {
    openPad = null;
    $('ring').hidden = true; $('ring').replaceChildren();
    Game.showRange(null);
  }

  function banner(kind) {
    const box = $('banner');
    box.innerHTML = words[kind] ? words[kind](Game.state) : Data.powers[kind] ? `${pic(Data.powers[kind].art)} ${Data.powers[kind].name}!` : kind;
    box.hidden = false;
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { box.hidden = true; }, 1700);
  }
  // a tower uses its super move, or has just been given it
  const superMove = (stats, fresh) => banner(`${pic(stats.art)} ${stats.name}!${fresh ? ' <small>Tap it!</small>' : ''}`);
  // the first time ever that this player meets a kind of spook, say its name
  function newGhost(kind) {
    if (Save.now.seen.includes(kind) || Data.ghosts[kind].boss) return;
    Save.change(g => { g.seen.push(kind); });
    banner(`${pic(looks(kind))} ${Data.ghosts[kind].name}!`);
  }

  async function begin() {
    await Update.prepare(Art.needed, (n, of) => { $('panel').querySelector('p').textContent = `Waking the spooks… ${n} of ${of}`; });
    await Game.boot($('stage'));
    Object.assign(Game.hooks, { pad: openRing, tapped: closeRing, turned: closeRing, end: showEnd, banner, superMove, newGhost, saved: going => Save.change(g => { g.going = going; }) });
    $('speed').addEventListener('click', () => { const s = Game.state; s.speed = s.speed === 1 ? 2 : 1; });
    $('pause').addEventListener('click', showPause);
    $('next').addEventListener('click', Game.nextWave);
    window.addEventListener('resize', closeRing);
    document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state && !Game.state.paused) showPause(); });
    showPlayers();
    refresh();
    Update.start();
  }
  begin();
})();
