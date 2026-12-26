// The rules of one level: spooks follow the path, towers and the hero stop them.
// This file knows nothing about buttons or menus; ui.js listens through Game.hooks.
const Game = (() => {
  const hooks = { pad() {}, end() {}, banner() {}, tapped() {}, newGhost() {}, saved() {}, turned() {}, superMove() {} };
  let app, world, ground, things, effects, rangeRing, hint;
  let level, diff, way = 'wide', size = Data.size.wide, path, s = null, hurry = 1, fronts = [], boosts = {};

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rand = (a, b) => a + Math.random() * (b - a);
  const remove = (list, item) => { const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); };
  const boost = name => (boosts[name] || 0) * Data.boosts[name].each;      // what the player's star-shop buys add up to

  // ---------- the screen ----------
  async function boot(holder) {
    app = new PIXI.Application();
    await Promise.all([Art.load(), app.init({ resizeTo: window, background: 0x140c24, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true })]);
    holder.appendChild(app.canvas);
    world = new PIXI.Container();
    app.stage.addChild(world);
    window.addEventListener('resize', () => requestAnimationFrame(turn));
    app.canvas.addEventListener('pointerup', e => { if (s && !s.over && !s.paused) { hooks.tapped(); tap(toWorld(e.clientX, e.clientY)); } });
    app.ticker.add(t => {
      if (!s || s.paused || s.over) return;
      const dt = Math.min(t.deltaMS / 1000, 0.05);
      for (let i = 0; i < s.speed && !s.over; i++) step(dt);
      things.children.sort((a, b) => a.y - b.y);
      keepSmooth(t.deltaMS);
    });
  }

  // On a slower tablet, draw fewer pixels rather than let the game stutter.
  let slowFrames = 0, frames = 0;
  function keepSmooth(ms) {
    frames++; if (ms > 28) slowFrames++;
    if (frames < 150) return;
    if (slowFrames > 75 && app.renderer.resolution > 1) app.renderer.resize(app.screen.width, app.screen.height, Math.max(1, app.renderer.resolution - 0.5));
    frames = slowFrames = 0;
  }

  function fit() {
    const W = app.screen.width, H = app.screen.height, k = Math.min(W / size.w, H / size.h);
    world.scale.set(k);
    world.position.set((W - size.w * k) / 2, (H - size.h * k) / 2);
  }
  const wayNow = () => window.innerHeight > window.innerWidth ? 'tall' : 'wide';
  const toWorld = (cx, cy) => ({ x: (cx - world.x) / world.scale.x, y: (cy - world.y) / world.scale.y });
  const toScreen = p => ({ x: world.x + p.x * world.scale.x, y: world.y + p.y * world.scale.y, k: world.scale.x });

  // The screen was turned or resized. Sideways and upright are different paintings of the same
  // place, so everyone moves to the matching spot on the other one.
  async function turn() {
    if (!s) return;
    const next = wayNow();
    if (next !== way) {
      const mine = s;
      await Art.loadMap(level.map, next);
      if (s !== mine || next === way) return;
      const was = path.length;
      lay(next);
      for (const g of s.ghosts) g.d *= path.length / was;
      s.pads.forEach((pad, i) => {
        [pad.x, pad.y] = Maps[level.map][way].pads[i] || [-999, -999];       // a spare spot the other painting lacks
        if (!pad.tower) return;
        if (pad.x > 0) { pad.tower.extra = extraReach(pad); return place(pad.tower.view, pad); }
        s.coins += pad.tower.spent; pad.tower.view.destroy({ children: true }); pad.tower = null;   // all its coins back
      });
      for (const o of [s.hero, s.dog, ...s.drops]) { [o.x, o.y] = [o.y, o.x]; place(o.view, o); }
      [s.hero.tx, s.hero.ty] = [s.hero.ty, s.hero.tx];
      for (const shot of s.shots) shot.view.destroy();
      s.shots = [];
      hooks.turned();
    }
    fit();
  }

  function lay(nextWay) {
    way = nextWay; size = Data.size[way];
    const points = Maps[level.map][way].path;
    path = buildPath(level.back ? points.slice().reverse() : points);
    ground.removeChildren().forEach(c => c.destroy());
    ground.addChild(Art.map(level.map, way));
    for (const f of fronts) f.destroy();
    fronts = (Maps[level.map][way].fronts || []).map(f => things.addChild(Art.front(f)));
    hurry = Math.max(0.7, Math.min(1.15, path.length / Data.usualPath));
  }

  // ---------- the path ----------
  // Joins the level's points with a smooth curve and measures the distance along it.
  function buildPath(points) {
    const out = [], P = i => points[Math.max(0, Math.min(points.length - 1, i))];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      for (let t = 0; t < 1; t += 0.05) {
        const t2 = t * t, t3 = t2 * t;
        const f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
        out.push({ x: f(0), y: f(1), d: 0 });
      }
    }
    const end = points[points.length - 1];
    out.push({ x: end[0], y: end[1], d: 0 });
    for (let i = 1; i < out.length; i++) out[i].d = out[i - 1].d + dist(out[i], out[i - 1]);
    return { points: out, length: out[out.length - 1].d };
  }
  function along(d) {
    const p = path.points;
    let lo = 0, hi = p.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid].d <= d) lo = mid; else hi = mid; }
    const a = p[lo], b = p[hi], t = b.d > a.d ? Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d))) : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x };
  }

  // ---------- starting a level ----------
  // options: { level, difficulty, hero, helpers, boosts, pockets, towers, going }
  // going is a half-finished level kept by snapshot(), if the player is carrying on with one.
  async function start(options) {
    stop();
    level = Data.levels[options.level]; diff = Data.difficulty[options.difficulty]; boosts = options.boosts;
    const first = wayNow();
    await Art.loadMap(level.map, first);
    ground = new PIXI.Container(); things = new PIXI.Container(); effects = new PIXI.Container();
    rangeRing = new PIXI.Graphics(); hint = new PIXI.Graphics();
    world.addChild(ground, hint, rangeRing, things, effects);
    lay(first);

    const hearts = diff.hearts + boost('potion');
    s = {
      level: options.level, difficulty: options.difficulty, hearts, heartsAtStart: hearts, coins: diff.coins + boost('piggy') + (options.helpers.hero ? 0 : Data.noHero.coins),
      waves: Data.waves(options.level, diff.waves), wave: 0, queue: [], spawnIn: 0, nextWaveIn: 12, clock: 0,
      ghosts: [], shots: [], fades: [], drops: [], towers: options.towers, met: new Set(),
      pads: Array.from({ length: Math.max(Maps[level.map].wide.pads.length, Maps[level.map].tall.pads.length) }, (_, i) => {
        const [x, y] = Maps[level.map][way].pads[i] || [-999, -999];
        return { x, y, tower: null };
      }),
      // seconds left of each passing effect
      frozen: 0, wrench: 0, rave: 0, shake: 0, bone: 0, magnet: 0, shoes: 0, shield: 0, rewind: 0,
      speed: 1, paused: false, over: false,
      powers: Object.fromEntries(options.pockets.map(k => [k, 0])),        // seconds until each is ready again
    };
    const mid = along(path.length * 0.5);
    s.hero = { x: mid.x, y: mid.y, tx: mid.x, ty: mid.y, wait: 0, idle: 0, view: Art.hero(options.hero) };
    s.dog = { x: mid.x - 60, y: mid.y + 20, bark: Data.dog.barkEvery, view: Art.dog() };
    for (const o of [s.hero, s.dog]) { things.addChild(o.view); place(o.view, o); face(o.view, -1); }
    setHelpers(options.helpers);
    if (options.going) restore(options.going);
    fit();
  }
  // Switches the hero and the dog on or off, also in the middle of a level.
  function setHelpers(on) {
    s.helpers = { ...on };
    s.hero.view.visible = on.hero; s.dog.view.visible = on.dog;
  }
  function stop() {
    s = null; fronts = [];
    if (world) world.pivot.set(0);
    if (world) world.removeChildren().forEach(c => c.destroy({ children: true }));
  }

  // What is needed to carry on from the start of the next wave after closing the game.
  const snapshot = () => ({
    level: s.level, difficulty: s.difficulty, wave: s.wave, hearts: s.hearts, coins: s.coins,
    pads: s.pads.map(p => p.tower && [p.tower.kind, p.tower.step, p.tower.pick, p.tower.spent]),
  });
  function restore(going) {
    s.wave = going.wave; s.hearts = going.hearts; s.coins = going.coins;
    going.pads.forEach((t, i) => {
      if (!t || !s.pads[i] || !Data.towers[t[0]]) return;
      if (s.pads[i].x < 0) { s.coins += t[3]; return; }
      s.pads[i].tower = { kind: t[0], step: t[1], pick: t[2], spent: t[3], wait: 0, asleep: 0, view: null };
      redraw(s.pads[i]);
    });
  }

  const place = (view, at) => view.position.set(at.x, at.y);
  // turn a puppet to look right (1) or left (-1), whichever way it was painted
  const face = (view, dir, scale = 1) => view.scale.set(dir * view.native * scale, scale);

  // ---------- one moment of game time ----------
  function step(dt) {
    s.clock += dt;
    for (const k of ['frozen', 'wrench', 'rave', 'shake', 'bone', 'magnet', 'shoes', 'shield', 'rewind']) s[k] = Math.max(0, s[k] - dt);
    for (const k in s.powers) s.powers[k] = Math.max(0, s.powers[k] - dt);
    const wobble = Math.min(1, s.shake * 3) * 9;
    world.pivot.set(rand(-wobble, wobble), rand(-wobble, wobble));
    stepWaves(dt); if (s.over) return;
    stepGhosts(dt); if (s.over) return;
    stepTowers(dt); if (s.helpers.hero) stepHero(dt); stepShots(dt); stepDrops(dt); if (s.helpers.dog) stepDog(dt); stepFades(dt); stepHint();
  }

  function stepWaves(dt) {
    if (s.queue.length) {
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) { const [kind, gap] = s.queue.shift(); spawn(kind, 0); s.spawnIn = gap; }
    } else if (!s.ghosts.length) {
      if (s.wave >= s.waves.length) return finish(true);
      if (!s.kept) { s.kept = true; if (s.wave) hooks.saved(snapshot()); }
      s.nextWaveIn -= dt;
      if (s.nextWaveIn <= 0) nextWave();
    }
  }
  // Sends the next wave now. Calling it early earns a few coins.
  function nextWave() {
    if (!waiting()) return;
    if (s.nextWaveIn > 0.5 && s.wave > 0) s.coins += 10;
    s.queue = s.waves[s.wave].slice();
    s.wave++; s.spawnIn = 0; s.nextWaveIn = 8; s.kept = false;
    const boss = s.wave === s.waves.length;
    Sound.play(boss ? 'boss' : 'wave');
    hooks.banner(boss ? 'last' : 'wave');
  }
  const waiting = () => !!s && !s.over && !s.queue.length && !s.ghosts.length && s.wave < s.waves.length;

  // ---------- spooks ----------
  function spawn(kind, d) {
    const what = Data.ghosts[kind], view = Art.ghost(what.looks || kind), bar = new PIXI.Graphics();
    view.addChild(bar);
    const hp = what.hp * diff.ghostHp * (s.helpers.hero ? 1 : Data.noHero.ghostHp[s.difficulty]) * (1 + Data.tougherEachWave * (s.wave - 1)) * (1 + Data.tougherEachLevel * s.level);
    const g = { kind, what, d, hp, max: hp, slow: 1, slowFor: 0, still: 0, blown: 0, fizz: 0, fizzFor: 0, guard: what.guard || 0, timer: 0, hidden: false,
      dir: 1, bob: rand(0, 6), view, bar, x: 0, y: 0 };
    s.ghosts.push(g); things.addChild(view);
    moveGhost(g, 0);
    if (!s.met.has(kind)) { s.met.add(kind); hooks.newGhost(kind); }
    return g;
  }

  function moveGhost(g, dt) {
    if (g.slowFor > 0 && (g.slowFor -= dt) <= 0) g.slow = 1;
    let pace = s.bone ? Math.min(g.slow, Data.pickups.kinds.bone.slow) : g.slow;
    for (const boss of s.ghosts) if (boss.what.hurries && boss !== g && dist(boss, g) < 260) pace *= boss.what.hurries;
    const held = s.frozen || g.still > 0;
    g.still = Math.max(0, g.still - dt);
    if (s.rewind && !g.what.boss) g.d = Math.max(0, g.d - Data.powers.rewind.speed * dt);
    else if (g.blown > 0) { g.blown -= dt; g.d = Math.max(0, g.d - Data.blowSpeed * (g.what.boss ? 0.2 : 1) * dt); }
    else if (!held) g.d += g.what.speed * diff.ghostSpeed * hurry * pace * dt;
    if (!held) { g.bob += dt * 4; g.view.animate(dt); }
    const p = along(g.d);
    g.x = p.x; g.y = p.y;
    if (Math.abs(p.dx) > 0.5) g.dir = p.dx > 0 ? 1 : -1;       // keep facing the same way on straight-down stretches
    g.view.position.set(p.x, p.y - 10 + Math.sin(g.bob) * 5);
    face(g.view, g.dir, g.what.size || 1);
    g.view.tint = held ? 0x8fd0ff : g.fizzFor > 0 ? 0xc8ff9a : pace < 1 ? 0xffb3d9 : 0xffffff;
  }

  function stepGhosts(dt) {
    for (const g of s.ghosts.slice()) {
      if (g.hp <= 0) continue;
      moveGhost(g, dt);
      if (g.fizzFor > 0) { g.fizzFor -= dt; hurt(g, g.fizz * dt, 'fizz'); if (g.hp <= 0) continue; }
      if (!s.frozen) special(g, dt);
      if (g.d < path.length) continue;
      remove(s.ghosts, g); g.view.destroy({ children: true });
      if (s.shield) { Sound.play('clang'); continue; }
      s.hearts = Math.max(0, s.hearts - g.what.hurts);
      Sound.play('ouch'); hooks.banner('ouch');
      if (s.hearts <= 0) return finish(false);
    }
  }

  // The tricks that some spooks do every few seconds.
  function special(g, dt) {
    const what = g.what;
    g.timer += dt;
    if (what.hides) {
      const seen = s.helpers.hero && dist(g, s.hero) < Data.hero.range || s.pads.some(p => p.tower && p.tower.kind === 'disco' && dist(p, g) < reach(p.tower));
      g.hidden = !seen && g.timer % 6 > 3;
      g.view.alpha = g.hidden ? 0.35 : 1;
    }
    if (what.heals && g.timer > 3) {
      g.timer = 0;
      const near = s.ghosts.filter(o => o !== g && o.hp < o.max && dist(o, g) < 170);
      for (const o of near) { o.hp = Math.min(o.max, o.hp + o.max * what.heals); drawBar(o); }
      if (near.length) burst({ x: g.x, y: g.y - 40 }, 170, 0x9dffb0);
    }
    if (what.calls && g.timer > 7) {
      g.timer = 0; Sound.play('pop');
      for (let i = 0; i < 3; i++) spawn(what.calls, Math.max(0, g.d - 30 - i * 40));
    }
    if (what.sleeps && g.timer > 8) {
      g.timer = 0;
      const awake = s.pads.filter(p => p.tower && !p.tower.asleep).sort((a, b) => dist(a, g) - dist(b, g))[0];
      if (awake) { awake.tower.asleep = what.sleeps; hooks.banner('asleep'); beam(g, { x: awake.x, y: awake.y - 30 }, 0xb08aff); }
    }
  }

  function drawBar(g) {
    const y = -g.view.tall - 12 - (g.what.flies ? 34 : 0);
    g.bar.clear();
    if (g.hp < g.max) g.bar.roundRect(-24, y, 48, 9, 4).fill(0x2a1a45).roundRect(-22, y + 2, 44 * g.hp / g.max, 5, 2).fill(g.what.boss ? 0xffb347 : 0x7dff8a);
  }

  function hurt(g, amount, by) {
    if (g.hp <= 0) return;
    if (g.guard > 0 && by !== 'fizz') { g.guard--; g.view.mood.hit = 1; Sound.play('clang'); return; }
    amount *= (g.what.armour && g.what.armour[by]) || 1;
    if (g.what.plate && by !== 'fizz') amount = Math.max(amount * 0.3, amount - g.what.plate);
    g.hp -= amount;
    if (by !== 'fizz') g.view.mood.hit = 1;
    if (g.hp > 0) return drawBar(g);
    beaten(g);
  }
  function beaten(g) {
    g.hp = 0; g.bar.clear();
    remove(s.ghosts, g);
    s.fades.push({ view: g.view, left: 0.4, total: 0.4, rise: 60 });
    Sound.play('pop');
    if (g.what.splits) for (let i = 0; i < g.what.splits; i++) spawn('jellet', Math.max(0, g.d - i * 26));
    drop('coin', g.x, g.y, Math.round(g.what.coins * diff.reward));
    if (g.what.boss || (g.kind !== 'jellet' && Math.random() < Data.pickups.chance + boost('present'))) surprise(g.x + rand(-30, 30), g.y + rand(-20, 20));
  }

  // The spook furthest along the path that is within reach of a point.
  function targets(from, range, count = 1) {
    return s.ghosts.filter(g => !g.hidden && dist(from, g) <= range).sort((a, b) => b.d - a.d).slice(0, count);
  }

  // ---------- towers ----------
  const reach = t => t.stats.range * (1 + boost('telescope')) + (t.extra || 0);
  const extraReach = pad => Math.max(0, Math.min(...path.points.map(p => dist(p, pad))) - Data.easyReach);
  const slowDown = (g, stats) => { if (stats.slow && !g.what.boss) { g.slow = Math.min(g.slow, stats.slow); g.slowFor = stats.slowFor; } else if (stats.slow) { g.slow = 0.75; g.slowFor = stats.slowFor; } };

  function stepTowers(dt) {
    const discos = s.pads.filter(p => p.tower && p.tower.kind === 'disco' && !p.tower.asleep);
    for (const pad of s.pads) {
      const t = pad.tower;
      if (!t) continue;
      if (t.asleep > 0) { t.asleep = Math.max(0, t.asleep - dt); t.view.tint = t.asleep ? 0x8a7fc0 : 0xffffff; continue; }
      const move = t.stats.super;
      t.view.animate(dt, move && { charged: 1 - t.charge / move.charge });
      if (move) stepSuper(pad, t, dt);
      const cheer = Math.max(0, ...discos.filter(p => p !== pad && dist(p, pad) < reach(p.tower)).map(p => p.tower.stats.cheer));
      t.wait -= dt * (s.wrench || s.rave ? 2 : 1) * (1 + cheer) * (1 + boost('toolbox'));
      if (t.wait > 0) continue;
      if (work[t.kind](pad, t, t.stats)) { t.wait = t.stats.every; t.view.mood.kick = 1; }
    }
  }

  // What each tower does when it is ready. Returns false if there was nothing to do.
  const muzzle = (pad, t) => ({ x: pad.x + t.view.muzzle.x, y: pad.y + t.view.muzzle.y });
  const work = {
    zap(pad, t, stats) {
      const [g] = targets(pad, reach(t));
      if (!g) return false;
      let from = g; const hit = [g];
      const colour = t.step < 2 ? 0xfff27a : Data.towers.zap.glow, wide = 1 + t.step * 0.3;
      bolt(muzzle(pad, t), g, colour, wide); hurt(g, stats.damage, 'zap');
      for (let i = 0; i < (stats.chain || 0); i++) {
        const next = s.ghosts.find(o => !hit.includes(o) && !o.hidden && dist(o, from) < 140);
        if (!next) break;
        bolt({ x: from.x, y: from.y - 30 }, next, colour, wide); hit.push(next); from = next;
        hurt(next, stats.damage * 0.6, 'zap');
      }
      Sound.play('zap');
      return true;
    },
    gum: (pad, t, stats) => shoot(pad, t, stats),
    rocket: (pad, t, stats) => shoot(pad, t, stats),
    fridge(pad, t, stats) {
      const near = targets(pad, reach(t), 99);
      if (!near.length) return false;
      burst({ x: pad.x, y: pad.y - 20 }, reach(t), 0xbfeaff, 0.18);
      for (const g of near) {
        slowDown(g, stats);
        if (stats.solid && !g.what.boss && Math.random() < stats.solid) g.still = 1.4;
        hurt(g, stats.damage, 'fridge');
      }
      Sound.play('fridge');
      return true;
    },
    hoover(pad, t, stats) {
      const near = targets(pad, reach(t), stats.volley || 1);
      if (!near.length) return false;
      for (const g of near) {
        beam(muzzle(pad, t), { x: g.x, y: g.y - 30 }, 0xe9d7ff);
        g.d = Math.max(0, g.d - stats.pull * (g.what.boss ? 0.2 : 1));
        if (stats.swallow && !g.what.boss && g.hp / g.max < stats.swallow) beaten(g); else hurt(g, stats.damage, 'hoover');
      }
      Sound.play('hoover');
      return true;
    },
    disco(pad, t, stats) {
      if (!stats.dance) return true;
      const near = targets(pad, reach(t), 99);
      if (!near.length) return false;
      burst({ x: pad.x, y: pad.y - 20 }, reach(t), 0xffd84a, 0.2);
      for (const g of near) g.still = stats.dance * (g.what.boss ? 0.4 : 1);
      Sound.play('star');
      return true;
    },
  };
  function shoot(pad, t, stats) {
    const near = targets(pad, reach(t), stats.volley || 1);
    if (!near.length) return false;
    for (const g of near) {
      const from = muzzle(pad, t), view = Art.shot(t.kind, 1 + t.step * 0.18);
      place(view, from); effects.addChild(view);
      s.shots.push({ kind: t.kind, stats, ...from, aim: g, to: { x: g.x, y: g.y - 30 }, view });
    }
    Sound.play(t.kind);
    return true;
  }

  // ---------- super moves: what a tower at its last stage can do ----------
  const ready = pad => !!pad.tower && !!pad.tower.stats.super && pad.tower.charge <= 0 && !pad.tower.asleep;
  function stepSuper(pad, t, dt) {
    if (t.charge > 0) { t.charge -= dt; t.waited = 0; if (t.charge <= 0) { t.charge = 0; Sound.play('star'); } return; }
    if (!diff.autoSuper || s.ghosts.length < 3) return;
    t.waited += dt;
    if (t.waited > 6) superMove(pad);
  }
  function superMove(pad) {
    if (!ready(pad) || !s.ghosts.length || s.over) return false;
    const t = pad.tower, move = t.stats.super, glow = Data.towers[t.kind].glow;
    t.charge = move.charge; t.waited = 0; t.view.mood.kick = 2;
    burst({ x: pad.x, y: pad.y - 60 }, 200, glow, 0.35);
    confetti({ x: pad.x, y: pad.y - 100 }, 18, [glow, 0xffffff, 0xffd84a]);
    Sound.play('power');
    moves[move.move](move, pad, muzzle(pad, t));
    hooks.superMove(t.stats);
    return true;
  }
  const leaders = count => targets({ x: 0, y: 0 }, Infinity, count);
  const moves = {
    // lightning on the spooks that are furthest along, wherever they are
    strike: m => { for (const g of leaders(m.count)) { bolt({ x: g.x + rand(-60, 60), y: -20 }, g, 0x7ae8ff, 2.2); burst({ x: g.x, y: g.y - 20 }, 70, 0x7ae8ff); hurt(g, m.damage * stronger(), 'super'); } s.shake = 0.3; },
    // one gigantic zap for the toughest spook
    smash: (m, pad, from) => {
      const g = toughest();
      for (let i = 0; i < 3; i++) bolt(from, g, [0xb78aff, 0x7ae8ff, 0xffffff][i], 4 - i);
      burst({ x: g.x, y: g.y - 30 }, 170, 0xb78aff); s.shake = 0.4; Sound.play('boom');
      hurt(g, m.damage * stronger(), 'super');
    },
    // every spook nearby floats in a gum bubble, stuck
    trap: (m, pad) => {
      for (const g of s.ghosts.filter(g => dist(g, pad) < m.radius)) {
        g.still = m.lasts * (g.what.boss ? 0.4 : 1);
        const bubble = new PIXI.Graphics().circle(0, 0, 52).fill({ color: 0xff8ac8, alpha: 0.4 }).stroke({ width: 5, color: 0xffd3ea }).circle(-18, -20, 9).fill({ color: 0xffffff, alpha: 0.8 });
        place(bubble, { x: g.x, y: g.y - 40 }); flash(bubble, g.still);
        hurt(g, m.damage * stronger(), 'super');
      }
    },
    // blobs of fizzy gum rain all along the path
    erupt: m => {
      for (const at of spread(m.count)) blast(at, m.blast, 0x9dff7a, g => { g.fizz = m.fizz * stronger(); g.fizzFor = m.fizzFor; hurt(g, m.damage * stronger(), 'super'); });
      s.shake = 0.3; Sound.play('boom');
    },
    finale: m => {
      spread(m.count).forEach((at, i) => { const c = [0xff5a5a, 0xffd84a, 0x5ad1ff, 0x9dff7a, 0xff8ae0][i % 5]; confetti(at, 8, [c, 0xffffff]); blast(at, m.blast, c, g => hurt(g, m.damage * stronger(), 'super')); });
      s.shake = 0.3; Sound.play('boom');
    },
    // one enormous bang where the crowd is thickest
    meteor: m => {
      const crowd = g => s.ghosts.filter(o => dist(o, g) < m.blast).length;
      const g = s.ghosts.slice().sort((a, b) => crowd(b) - crowd(a))[0], at = { x: g.x, y: g.y - 20 };
      burst(at, m.blast * 0.6, 0xffffff, 0.7); confetti(at, 30, [0xff7a3a, 0xffd84a, 0xffffff]);
      blast(at, m.blast, 0xff7a3a, o => hurt(o, m.damage * stronger(), 'super'));
      s.shake = 0.6; Sound.play('boom');
    },
    iceage: m => { s.frozen = Math.max(s.frozen, m.lasts); for (const g of s.ghosts) burst({ x: g.x, y: g.y - 20 }, 80, 0xbfeaff); Sound.play('fridge'); },
    icicles: (m, pad, from) => { for (const g of leaders(m.count)) { beam(from, { x: g.x, y: g.y - 30 }, 0xbfeaff); burst({ x: g.x, y: g.y - 20 }, 60, 0xffffff); slowDown(g, { slow: 0.4, slowFor: 3 }); hurt(g, m.damage * stronger(), 'super'); } Sound.play('fridge'); },
    // a whirlwind that blows every spook back along the path
    tornado: m => { for (const g of s.ghosts.slice()) { g.blown = m.pull / Data.blowSpeed; burst({ x: g.x, y: g.y - 20 }, 70, 0xd9b8ff); hurt(g, m.damage * stronger(), 'super'); } Sound.play('hoover'); },
    // swallows the toughest spooks whole; bosses only lose a bite
    gobble: (m, pad, from) => {
      for (const g of s.ghosts.slice().sort((a, b) => b.hp - a.hp).slice(0, m.count)) { beam(from, { x: g.x, y: g.y - 30 }, 0xd9b8ff); if (g.what.boss) hurt(g, g.max * m.bossShare, 'super'); else beaten(g); }
      Sound.play('hoover');
    },
    rave: m => { s.rave = m.lasts; for (const p of s.pads) if (p.tower) { p.tower.asleep = 0; p.tower.view.tint = 0xffffff; confetti({ x: p.x, y: p.y - 80 }, 8, [0xff5a5a, 0xffd84a, 0x5ad1ff]); } },
    boogie: m => { for (const g of s.ghosts.slice()) { g.still = m.lasts * (g.what.boss ? 0.4 : 1); confetti({ x: g.x, y: g.y - 40 }, 5, [0xff8ae0, 0xffd84a, 0x5ad1ff]); hurt(g, m.damage * stronger(), 'super'); } },
  };
  const toughest = () => s.ghosts.slice().sort((a, b) => b.hp - a.hp)[0];
  // so many places among the spooks, shared out from the first in line to the last
  const spread = count => { const g = leaders(99); return g.length ? Array.from({ length: count }, (_, i) => { const o = g[Math.floor(i * g.length / count)]; return { x: o.x + rand(-30, 30), y: o.y - 20 + rand(-15, 15) }; }) : []; };

  function stepShots(dt) {
    for (const shot of s.shots.slice()) {
      if (shot.aim.hp > 0) shot.to = { x: shot.aim.x, y: shot.aim.y - 30 };
      const d = dist(shot, shot.to), move = 620 * dt;
      if (d > move) {
        if (shot.view.spin !== null) shot.view.rotation = Math.atan2(shot.to.y - shot.y, shot.to.x - shot.x) + shot.view.spin;
        shot.x += (shot.to.x - shot.x) / d * move; shot.y += (shot.to.y - shot.y) / d * move; place(shot.view, shot);
        continue;
      }
      remove(s.shots, shot); shot.view.destroy();
      if (shot.kind === 'rocket') Sound.play('boom');
      blast(shot.to, shot.stats.splash, shot.kind === 'gum' ? 0xff7fb8 : 0xffa53a, g => {
        if (shot.stats.slow && !g.what.flies) slowDown(g, shot.stats);
        if (shot.stats.fizz) { g.fizz = shot.stats.fizz; g.fizzFor = shot.stats.fizzFor; }
        hurt(g, shot.stats.damage, shot.kind);
      });
    }
  }
  function blast(at, radius, colour, how) {
    const r = radius * (1 + boost('bomb'));
    burst(at, r, colour);
    for (const g of s.ghosts.slice()) if (dist(g, at) <= r + 20) how(g);
  }

  // ---------- the hero and the robot dog ----------
  function stepHero(dt) {
    const h = s.hero, quick = s.shoes ? 2 : 1, move = Data.hero.speed * (1 + boost('shoes')) * quick * dt;
    const [near] = targets(h, Data.hero.range);
    // on Easy the hero looks for spooks when left alone for a moment
    h.idle = near || s.ghosts.length === 0 ? 0 : h.idle + dt;
    if (diff.heroHunts && h.idle > 1.2) {
      const [g] = targets(h, Infinity);
      if (g) { const p = along(Math.min(path.length, g.d + 60)); h.tx = p.x; h.ty = p.y; }
    }
    const d = Math.hypot(h.tx - h.x, h.ty - h.y);
    if (d > 2) {
      const k = Math.min(1, move / d);
      if (Math.abs(h.tx - h.x) > 4) face(h.view, h.dir = h.tx >= h.x ? 1 : -1);
      h.x += (h.tx - h.x) * k; h.y += (h.ty - h.y) * k; place(h.view, h);
    }
    h.view.animate(dt, { walking: d > 2 });
    h.wait -= dt * quick;
    if (h.wait > 0 || !near) return;
    h.wait = Data.hero.every;
    face(h.view, h.dir = near.x >= h.x ? 1 : -1);
    h.view.mood.kick = 1;
    bolt({ x: h.x + h.view.zapper.x * h.dir, y: h.y + h.view.zapper.y }, near, 0x8affea);
    Sound.play('hero');
    hurt(near, Data.hero.damage * diff.heroPower * (1 + boost('mallet')) * (1 + s.level * 0.03), 'hero');
  }

  // The dog fetches whatever has been lying about longest, then trots back to the hero.
  function stepDog(dt) {
    const dog = s.dog, goal = s.drops[0] || { x: s.hero.x - 60, y: s.hero.y + 20 };
    const d = dist(dog, goal), move = Data.dog.speed * dt;
    if (d > 6) {
      const k = Math.min(1, move / d);
      if (Math.abs(goal.x - dog.x) > 4) face(dog.view, goal.x >= dog.x ? 1 : -1);
      dog.x += (goal.x - dog.x) * k; dog.y += (goal.y - dog.y) * k; place(dog.view, dog);
    }
    dog.view.animate(dt, { walking: d > 6 });
    if (s.drops[0] && d < 30) collect(s.drops[0]);
    if (!boosts.megaphone || (dog.bark -= dt * boosts.megaphone) > 0) return;
    const near = targets(dog, Data.dog.barkRange, 99);
    if (!near.length) return;
    dog.bark = Data.dog.barkEvery;
    burst({ x: dog.x, y: dog.y - 30 }, Data.dog.barkRange, 0xffe27a, 0.2);
    Sound.play('woof');
    for (const g of near) slowDown(g, { slow: Data.dog.barkSlow, slowFor: 2.5 });
  }

  // ---------- coins and surprises on the ground ----------
  function drop(kind, x, y, coins) {
    const view = kind === 'coin' ? Art.coin() : Art.pickup(kind);
    const o = { kind, x: Math.max(40, Math.min(size.w - 40, x)), y: Math.max(60, Math.min(size.h - 40, y)), coins, age: 0, view };
    place(view, o); effects.addChild(view); s.drops.push(o);      // on top, so nothing painted can hide it
  }
  function surprise(x, y, not) {
    const kinds = Object.keys(Data.pickups.kinds).filter(k => k !== not && s.helpers[Data.pickups.kinds[k].needs] !== false);
    drop(kinds[Math.floor(Math.random() * kinds.length)], x, y);
  }
  function collect(o) {
    remove(s.drops, o);
    s.fades.push({ view: o.view, left: 0.35, total: 0.35, rise: 90 });
    if (o.kind === 'coin') { s.coins += o.coins * (s.magnet ? 2 : 1); Sound.play('coin'); return; }
    const what = Data.pickups.kinds[o.kind];
    if (what.coins) s.coins += what.coins;
    if (what.hearts) s.hearts += what.hearts;
    if (what.lasts) s[o.kind] = what.lasts;
    if (what.blast) { blast(o, what.blast, 0xffa53a, g => hurt(g, what.damage * (1 + s.level * 0.1), 'bang')); Sound.play('boom'); }
    if (o.kind === 'present') for (const dx of [-45, 45]) surprise(o.x + dx, o.y, 'present');
    Sound.play(o.kind === 'bone' ? 'woof' : 'surprise');
    hooks.banner(o.kind);
  }
  function stepDrops(dt) {
    for (const o of s.drops.slice()) {
      o.age += dt;
      o.view.y = o.y - 14 - Math.abs(Math.sin(o.age * 4)) * 10;
      if (o.kind === 'coin' && o.age > 5) collect(o);
    }
  }

  // ---------- flashes that fade away ----------
  function flash(view, seconds, more = {}) { effects.addChild(view); s.fades.push({ view, left: seconds, total: seconds, rise: 0, ...more }); }
  function bolt(a, ghost, colour = 0xfff27a, wide = 1) {
    const g = new PIXI.Graphics(), to = { x: ghost.x, y: ghost.y - 30 };
    g.moveTo(a.x, a.y);
    for (let i = 1; i < 5; i++) g.lineTo(a.x + (to.x - a.x) * i / 5 + rand(-12, 12), a.y + (to.y - a.y) * i / 5 + rand(-12, 12));
    g.lineTo(to.x, to.y).stroke({ width: 10 * wide, color: colour, alpha: 0.45, join: 'round' }).stroke({ width: 4 * wide, color: 0xffffff, join: 'round' });
    flash(g, 0.09 + 0.03 * wide);
  }
  function beam(a, b, colour) {
    flash(new PIXI.Graphics().moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 26, color: colour, alpha: 0.5, cap: 'round' }), 0.35);
  }
  function burst(at, r, colour, alpha = 0.45) {
    const g = new PIXI.Graphics().circle(0, 0, r).fill({ color: colour, alpha }).stroke({ width: 5, color: colour, alpha: Math.min(1, alpha * 2) });
    place(g, at);
    flash(g, 0.3, { grow: true });
  }
  // little coloured squares that fly up and fall
  function confetti(at, count, colours) {
    for (let i = 0; i < count; i++) {
      const g = new PIXI.Graphics().rect(-6, -4, 12, 8).fill(colours[i % colours.length]);
      place(g, at); g.rotation = rand(0, 6);
      flash(g, rand(0.6, 1.1), { vx: rand(-260, 260), vy: rand(-480, -160) });
    }
  }
  function stepFades(dt) {
    for (const f of s.fades.slice()) {
      f.left -= dt;
      if (f.left <= 0) { remove(s.fades, f); f.view.destroy({ children: true }); continue; }
      f.view.alpha = f.left / f.total;
      f.view.y -= f.rise * dt;
      if (f.vx) { f.view.x += f.vx * dt; f.view.y += f.vy * dt; f.vy += 900 * dt; f.view.rotation += 9 * dt; }
      if (f.grow) f.view.scale.set(0.5 + 0.5 * (1 - f.left / f.total));
    }
  }
  // Until the first tower is built, the build spots glow so a child can see where to tap.
  function stepHint() {
    hint.clear();
    if (s.wave > 1 || s.pads.some(p => p.tower)) return;
    const pulse = 0.5 + 0.5 * Math.sin(s.clock * 5);
    for (const p of s.pads) if (p.x > 0) hint.ellipse(p.x, p.y, 72 + pulse * 10, 46 + pulse * 7).stroke({ width: 7, color: 0xffe27a, alpha: 0.4 + 0.6 * pulse });
  }

  // ---------- what the player does ----------
  function tap(p) {
    const nearest = (list, far, at = o => o) => list.filter(o => dist(at(o), p) < far(o)).sort((a, b) => dist(at(a), p) - dist(at(b), p))[0];
    const found = nearest(s.drops, () => 60);
    if (found) return collect(found);
    const move = s.pads.find(q => ready(q) && dist({ x: q.x, y: q.y - q.tower.view.badgeAt }, p) < 62);
    if (move && superMove(move)) return;
    const pad = nearest(s.pads, q => q.tower ? 95 : 72, q => ({ x: q.x, y: q.y - (q.tower ? 55 : 0) }));
    if (pad && pad.tower && pad.tower.asleep) { pad.tower.asleep = 0; pad.tower.view.tint = 0xffffff; pad.tower.view.mood.kick = 1.5; Sound.play('build'); return; }
    if (pad && superMove(pad)) return;
    if (pad) { Sound.play('tap'); return hooks.pad(pad); }
    if (!s.helpers.hero) return;
    s.hero.tx = Math.max(30, Math.min(size.w - 30, p.x));
    s.hero.ty = Math.max(90, Math.min(size.h - 20, p.y));
    s.hero.idle = -4;          // on Easy, stay where the player asked for a while
    flash(new PIXI.Graphics().ellipse(s.hero.tx, s.hero.ty, 24, 14).stroke({ width: 5, color: 0x8affea }), 0.5);
  }

  const price = stats => Math.round(stats.cost * (1 - boost('blueprint')) / 5) * 5;
  function build(pad, kind) {
    const stats = Data.towers[kind].steps[0], cost = price(stats);
    if (pad.tower || s.coins < cost) return false;
    s.coins -= cost;
    pad.tower = { kind, step: 0, pick: null, spent: cost, wait: 0, asleep: 0, view: null };
    redraw(pad);
    return true;
  }
  // The upgrades a tower can have next: one, two to choose from, or none.
  function upgrades(pad) {
    const { kind, step, pick } = pad.tower;
    if (step === 1) return [0, 1].map(p => Data.stage(kind, 2, p));
    return step < 4 ? [Data.stage(kind, step + 1, pick)] : [];
  }
  function upgrade(pad, choice = 0) {
    const stats = upgrades(pad)[choice];
    if (!stats || s.coins < price(stats)) return false;
    s.coins -= price(stats);
    pad.tower.step++; pad.tower.spent += price(stats);
    if (pad.tower.step === 2) pad.tower.pick = choice;
    redraw(pad);
    if (pad.tower.step > 1) confetti({ x: pad.x, y: pad.y - 90 }, pad.tower.step * 8, [Data.towers[pad.tower.kind].glow, 0xffffff, 0xffd84a]);
    if (pad.tower.step === 4) { Sound.play('win'); hooks.superMove(stats, true); }
    return true;
  }
  const sellValue = pad => Math.round(pad.tower.spent * Data.sellBack);
  function sell(pad) {
    s.coins += sellValue(pad);
    pad.tower.view.destroy({ children: true });
    pad.tower = null;
    Sound.play('coin');
  }
  function redraw(pad) {
    const t = pad.tower;
    t.stats = Data.stage(t.kind, t.step, t.pick);
    t.extra = extraReach(pad);
    t.charge = 0; t.waited = 0;                        // a super move is ready as soon as the tower is
    if (t.view) t.view.destroy({ children: true });
    t.view = Art.tower(t.kind, t.step, t.pick, t.stats.art);
    place(t.view, pad); things.addChild(t.view);
    t.view.badgeAt = Math.min(t.view.badgeAt, pad.y - 45);     // keep the badge on the map
    t.view.mood.kick = 1.5;
    burst({ x: pad.x, y: pad.y - 40 }, 80, 0xffffff);
    Sound.play('build');
  }
  function showRange(pad, range) {
    if (!s) return;
    rangeRing.clear();
    if (pad) rangeRing.circle(pad.x, pad.y, range * (1 + boost('telescope')) + extraReach(pad)).fill({ color: 0x8affea, alpha: 0.12 }).stroke({ width: 4, color: 0x8affea, alpha: 0.7 });
  }

  // ---------- powers ----------
  const waitFor = name => Data.powers[name].wait * (1 - boost('clock'));
  const stronger = () => 1 + s.level * 0.1;      // damage powers keep up with tougher spooks
  const powers = {
    freeze: p => { s.frozen = p.lasts; },
    shield: p => { s.shield = p.lasts; },
    rewind: p => { s.rewind = p.lasts; },
    storm: p => { for (const g of s.ghosts.slice()) { bolt({ x: g.x + rand(-40, 40), y: -20 }, g); hurt(g, p.damage * stronger(), 'storm'); } },
    fireworks: p => {
      const aims = targets({ x: 0, y: 0 }, Infinity, 99);
      for (let i = 0; i < p.count; i++) {
        const g = aims[Math.floor(i * aims.length / p.count)];
        blast({ x: g.x + rand(-20, 20), y: g.y - 30 }, p.blast, [0xff5a5a, 0xffd84a, 0x5ad1ff, 0x9dff7a, 0xff8ae0][i % 5], o => hurt(o, p.damage * stronger(), 'fireworks'));
      }
      Sound.play('boom');
    },
    jar: p => {
      const g = s.ghosts.slice().sort((a, b) => b.hp - a.hp)[0];
      const jar = Art.icon('jar', 90); place(jar, { x: g.x, y: g.y - 40 }); flash(jar, 0.9, { rise: 60 });
      if (g.what.boss) hurt(g, g.max * p.bossShare, 'jar'); else beaten(g);
    },
  };
  function usePower(name) {
    if (!s || s.over || s.paused || s.powers[name] > 0) return false;
    if (!s.ghosts.length) { Sound.play('no'); return false; }     // don't waste it on an empty map
    s.powers[name] = waitFor(name);
    Sound.play('power');
    powers[name](Data.powers[name]);
    hooks.banner(name);
    return true;
  }

  function finish(won) {
    s.over = true;
    const left = s.hearts / s.heartsAtStart;
    Sound.play(won ? 'win' : 'lose');
    hooks.end({ won, stars: !won ? 0 : left >= 0.9 ? 3 : left >= 0.5 ? 2 : 1 });
  }

  return {
    hooks, boot, start, stop, setHelpers, step, toScreen, build, upgrades, upgrade, superMove, price, sell, sellValue, showRange, usePower, waitFor, nextWave, waiting,
    get state() { return s; },
  };
})();
