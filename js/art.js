// Brings the painted pictures to life. Each picture is laid on a fine grid whose points
// move a little every frame, so the painting bends like a puppet: no frame-by-frame art needed.
// Every maker returns a PIXI container with its origin at the thing's feet, plus:
//   view.animate(dt, info)   move the puppet on by dt seconds
//   view.tall                height in world units (for health bars)
//   view.native              1 if the painting faces right, -1 if it faces left
const Art = (() => {
  const tex = {};
  // everything drawn on the map itself; pictures used only in menus are loaded by the page
  const names = ['boy', 'girl', 'dog',
    'wisp', 'zoomer', 'clanker', 'jelly', 'bat', 'peekaboo', 'tealady', 'butler', 'knight', 'pumpkinking', 'conductor', 'granny',
    'zap', 'gum', 'rocket', 'fridge', 'hoover', 'disco',
    'heart', 'coin', 'star', 'tools', 'bone', 'magnet', 'firework', 'jar', 'shoes', 'bomb', 'present'];
  // Paintings of upgraded towers: <tower>-2 is the second stage, <tower>-a and <tower>-b the two specials.
  const grown = ['zap', 'gum', 'rocket', 'fridge', 'hoover', 'disco'].flatMap(k => [`${k}-2`, `${k}-a`, `${k}-b`]);
  // the picture of a tower at a stage
  const look = (kind, step, pick) => { const own = `${kind}-${step === 1 ? 2 : pick ? 'b' : 'a'}`; return step && grown.includes(own) ? own : kind; };
  names.push(...grown, 'storm', 'toolbox', 'potion', 'snowbomb', 'clock', 'megaphone');     // the specials' badges
  const file = name => Update.url(`art/${name}.webp`);

  async function loadOne(name) {
    if (tex[name]) return tex[name];
    const img = new Image();                       // plain image elements load everywhere, including inside an artifact
    img.src = file(name);
    await img.decode();
    const t = PIXI.Texture.from(img);
    t.source.autoGenerateMipmaps = true;           // keeps big paintings smooth when drawn small
    t.source.scaleMode = 'linear';
    return tex[name] = t;
  }
  const load = () => Promise.all(names.map(loadOne));

  // Maps are big, so only the ones in use are kept.
  async function loadMap(map, way) {
    const name = `map-${map}-${way}`;
    await Promise.all([name, ...(Maps[map][way].fronts || []).map(f => f.art)].map(loadOne));
    for (const other of Object.keys(tex)) if (other.startsWith('map-') && !other.startsWith(`map-${map}-`)) { tex[other].destroy(true); delete tex[other]; }
  }

  // smooth 0-to-1 ramp between a and b
  const ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function turn(p, ox, oy, angle) {
    const s = Math.sin(angle), c = Math.cos(angle), x = p.x - ox, y = p.y - oy;
    p.x = ox + x * c - y * s; p.y = oy + x * s + y * c;
  }

  // How each kind of thing bends. u and v run 0 to 1 across and down the picture; p is the point
  // to move, measured in the same 0-to-1 units; t is the puppet's own clock; m holds its mood.
  const bends = {
    ghost(p, u, v, t, m) {
      const tail = ramp(0.5, 1, v);
      p.x += tail * 0.07 * Math.sin(t * 5 - v * 7);                 // tail ripples
      p.x += (u - 0.5) * 0.05 * Math.sin(t * 3) * (1 - tail);       // body breathes
      p.y -= ramp(0.3, 0, Math.min(u, 1 - u)) * 0.03 * Math.sin(t * 7 + u * 3); // arms wave
      p.x += m.hit * 0.05 * Math.sin(t * 40) * (1 - v);             // shudders when hit
    },
    child(p, u, v, t, m) {
      p.y += (1 - v) * -0.012 * Math.sin(t * 2.5);                  // breathing
      const head = 1 - ramp(0.36, 0.46, v);
      if (head) { const q = { x: p.x, y: p.y }; turn(q, 0.5, 0.44, 0.05 * Math.sin(t * 1.7)); p.x += (q.x - p.x) * head; p.y += (q.y - p.y) * head; }
      const legs = ramp(0.7, 0.9, v) * m.walk, left = 1 - ramp(0.44, 0.6, u), stride = Math.sin(t * 13);
      p.y -= legs * 0.05 * (left * Math.max(0, stride) + (1 - left) * Math.max(0, -stride));
      p.x += legs * 0.03 * (left * stride - (1 - left) * stride);
      p.y -= m.walk * 0.018 * Math.abs(stride) * (1 - ramp(0.7, 0.9, v));
      const arm = (1 - ramp(0.3, 0.42, u)) * (1 - ramp(0.5, 0.62, v));
      p.x += arm * m.kick * 0.05; p.y -= arm * m.kick * 0.03;       // zapper kicks back
    },
    dog(p, u, v, t, m) {
      const tail = (1 - ramp(0.16, 0.26, u)) * (1 - ramp(0.5, 0.62, v));
      if (tail) { const q = { x: p.x, y: p.y }; turn(q, 0.2, 0.58, (0.22 + m.walk * 0.2) * Math.sin(t * 11)); p.x += (q.x - p.x) * tail; p.y += (q.y - p.y) * tail; }
      const head = ramp(0.4, 0.52, u) * (1 - ramp(0.5, 0.6, v));
      if (head) { const q = { x: p.x, y: p.y }; turn(q, 0.6, 0.55, 0.06 * Math.sin(t * 2.2) + m.walk * 0.05 * Math.sin(t * 14)); p.x += (q.x - p.x) * head; p.y += (q.y - p.y) * head; }
      const legs = ramp(0.74, 0.92, v) * m.walk;
      p.y -= legs * 0.05 * Math.max(0, Math.sin(t * 14 + u * 9));
      p.x += legs * 0.03 * Math.sin(t * 14 + u * 9);
    },
    tower(p, u, v, t, m) {
      const top = 1 - ramp(0.6, 0.85, v);                           // everything above the stone base
      p.y += top * m.kick * 0.07 * (0.85 - v);                      // squashes as it fires
      p.x += top * (u - 0.5) * m.kick * 0.08;
      p.x += top * 0.004 * Math.sin(t * 3 + v * 8);                 // a gentle rattle
    },
  };

  // where each painting stands on the ground, and how tall it is in the world
  const kinds = {
    boy:     { bend: 'child', tall: 132, foot: [0.52, 0.98], native: -1, grid: 15 },
    girl:    { bend: 'child', tall: 132, foot: [0.52, 0.98], native: -1, grid: 15 },
    dog:     { bend: 'dog',   tall: 90,  foot: [0.5, 0.97],  native: 1,  grid: 13 },
    wisp:    { bend: 'ghost', tall: 80,  foot: [0.5, 1],     native: 1,  grid: 13 },
    zoomer:  { bend: 'ghost', tall: 88,  foot: [0.55, 1],    native: -1, grid: 13 },
    clanker: { bend: 'ghost', tall: 108, foot: [0.55, 1],    native: -1, grid: 13 },
    jelly:   { bend: 'ghost', tall: 98,  foot: [0.5, 1],     native: -1, grid: 13 },
    bat:     { bend: 'ghost', tall: 82,  foot: [0.5, 1],     native: -1, grid: 13, hover: 34 },
    peekaboo:{ bend: 'ghost', tall: 90,  foot: [0.5, 1],     native: -1, grid: 13 },
    tealady: { bend: 'ghost', tall: 98,  foot: [0.5, 1],     native: -1, grid: 13 },
    butler:  { bend: 'ghost', tall: 108, foot: [0.5, 1],     native: -1, grid: 13 },
    knight:  { bend: 'ghost', tall: 104, foot: [0.5, 1],     native: -1, grid: 13 },
    pumpkinking: { bend: 'ghost', tall: 112, foot: [0.5, 1], native: -1, grid: 15 },
    conductor:   { bend: 'ghost', tall: 112, foot: [0.5, 1], native: -1, grid: 15 },
    granny:      { bend: 'ghost', tall: 112, foot: [0.5, 1], native: -1, grid: 15 },
    // towers stand with the middle of their stone base on the build spot; muzzle is where shots leave from
    zap:     { bend: 'tower', wide: 138, foot: [0.5, 0.88], native: 1, grid: 9, muzzle: [0.42, 0.06] },
    gum:     { bend: 'tower', wide: 138, foot: [0.5, 0.88], native: 1, grid: 9, muzzle: [0.86, 0.18] },
    rocket:  { bend: 'tower', wide: 138, foot: [0.5, 0.88], native: 1, grid: 9, muzzle: [0.5, 0.1] },
    fridge:  { bend: 'tower', wide: 138, foot: [0.5, 0.88], native: 1, grid: 9, muzzle: [0.5, 0.12] },
    hoover:  { bend: 'tower', wide: 138, foot: [0.5, 0.88], native: 1, grid: 9, muzzle: [0.93, 0.1] },
    disco:   { bend: 'tower', wide: 138, foot: [0.5, 0.88], native: 1, grid: 9, muzzle: [0.5, 0.1] },
  };

  // Upgraded towers: where their shots leave from, and base, how much of the picture's width the stone base takes up.
  const forms = {
    'zap-2': { muzzle: [0.5, 0.08] }, 'zap-a': { muzzle: [0.43, 0.07] }, 'zap-b': { muzzle: [0.47, 0.1] },
    'gum-2': { muzzle: [0.87, 0.2] }, 'gum-a': { muzzle: [0.87, 0.16] }, 'gum-b': { muzzle: [0.8, 0.1] },
    'rocket-2': { muzzle: [0.5, 0.1] }, 'rocket-a': { muzzle: [0.5, 0.1] }, 'rocket-b': { muzzle: [0.5, 0.15] },
    'fridge-2': { muzzle: [0.6, 0.12] }, 'fridge-a': { muzzle: [0.45, 0.15] }, 'fridge-b': { muzzle: [0.28, 0.16], base: 0.87 },
    'hoover-2': { muzzle: [0.22, 0.1] }, 'hoover-a': { muzzle: [0.92, 0.42], base: 0.92 }, 'hoover-b': { muzzle: [0.25, 0.42], base: 0.92 },
  };
  for (const name of grown) { const f = forms[name] || {}, first = kinds[name.split('-')[0]]; kinds[name] = { ...first, foot: [0.5, 0.86], ...f, wide: first.wide / (f.base || 1) }; }

  function puppet(name, kind = kinds[name], size = 1) {
    const texture = tex[name], w = texture.width, h = texture.height, n = kind.grid;
    const view = new PIXI.Container();
    const mesh = new PIXI.MeshPlane({ texture, verticesX: n, verticesY: n });
    mesh.autoUpdate = false;
    const buffer = mesh.geometry.getBuffer('aPosition'), bend = bends[kind.bend], p = { x: 0, y: 0 };
    const k = size * (kind.tall ? kind.tall / h : kind.wide / w);
    mesh.scale.set(k); mesh.pivot.set(kind.foot[0] * w, kind.foot[1] * h);
    view.addChild(mesh);
    view.tall = h * k * kind.foot[1]; view.native = kind.native;
    if (kind.muzzle) view.muzzle = { x: (kind.muzzle[0] - kind.foot[0]) * w * k, y: (kind.muzzle[1] - kind.foot[1]) * h * k };
    const mood = { walk: 0, kick: 0, hit: 0 };
    let t = Math.random() * 9;
    view.mood = mood;
    view.animate = (dt, info = {}) => {
      t += dt;
      mood.walk += ((info.walking ? 1 : 0) - mood.walk) * Math.min(1, dt * 10);
      mood.kick *= Math.exp(-dt * 9); mood.hit *= Math.exp(-dt * 6);
      const out = buffer.data, aspect = w / h;
      for (let j = 0, i = 0; j < n; j++) for (let c = 0; c < n; c++, i += 2) {
        const u = c / (n - 1), v = j / (n - 1);
        p.x = u; p.y = v;
        bend(p, u, v, t, mood);
        // bends are measured against the height, so that sideways and up-down moves match
        out[i] = (u + (p.x - u) / aspect) * w; out[i + 1] = p.y * h;
      }
      buffer.update();
    };
    view.animate(0);
    return view;
  }

  function shadow(width) {
    return new PIXI.Graphics().ellipse(0, 0, width, width * 0.3).fill({ color: 0x0a0618, alpha: 0.35 });
  }

  // ---------- the things the game asks for ----------
  function ghost(kind) {
    const view = puppet(kind);
    view.children[0].y = -(kinds[kind].hover || 0);
    view.addChildAt(shadow(view.tall * 0.3), 0).y = 14;
    return view;
  }
  function hero(who) {
    const view = puppet(who);
    view.addChildAt(shadow(34), 0);
    view.zapper = { x: 43, y: -103 };      // the funnel of the zapper, when facing right
    return view;
  }
  function dog() {
    const view = puppet('dog');
    view.addChildAt(shadow(30), 0);
    return view;
  }
  // A tower changes shape when upgraded and gets a little bigger at every stage. From the special on it stands in a pool of coloured light, with
  // sparks circling it and a badge above; at the last stage the badge is the button for its super move.
  function tower(kind, step, pick, art) {
    const own = look(kind, step, pick), glow = Data.towers[kind].glow;
    const view = puppet(own, kinds[own], 1 + step * 0.04);
    const bend = view.animate, sparks = [];
    view.sortableChildren = true;
    for (let i = 0; i < step; i++) {
      const star = icon('star', 27);
      star.position.set((i - (step - 1) / 2) * 26, 32); star.zIndex = 3;
      view.addChild(star);
    }
    if (step < 2) return view;

    const light = new PIXI.Container(), rays = new PIXI.Graphics();
    for (const [r, a] of [[1, 0.16], [0.82, 0.2], [0.66, 0.26]]) light.addChild(new PIXI.Graphics().circle(0, 0, (84 + step * 12) * r).fill({ color: glow, alpha: a }));
    if (step === 4) {
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; rays.moveTo(0, 0).lineTo(Math.cos(a - 0.12) * 165, Math.sin(a - 0.12) * 165).lineTo(Math.cos(a + 0.12) * 165, Math.sin(a + 0.12) * 165).fill({ color: glow, alpha: 0.3 }); }
      light.addChild(rays);
    }
    light.scale.y = 0.6; light.zIndex = -2;
    view.addChild(light);
    for (let i = 0; i < step + (step === 4 ? 2 : 0); i++) {
      const spark = new PIXI.Graphics().circle(0, 0, 9).fill({ color: glow, alpha: 0.5 }).circle(0, 0, 4.5).fill(0xffffff);
      sparks.push(view.addChild(spark));
    }
    const badge = new PIXI.Container(), dial = new PIXI.Graphics(), picture = icon(art, 30 + step * 5);
    badge.addChild(dial, picture); badge.zIndex = 4;
    view.badgeAt = view.tall + 26;
    view.addChild(badge);

    let t = Math.random() * 9;
    view.animate = (dt, info = {}) => {
      bend(dt, info);
      t += dt;
      sparks.forEach((spark, i) => {
        const a = t * (1 + step * 0.25) + i * Math.PI * 2 / sparks.length;
        spark.position.set(Math.cos(a) * (62 + step * 7), Math.sin(a) * 30 - 34 - 16 * Math.sin(a * 2 + i));
        spark.zIndex = Math.sin(a) > 0 ? 2 : -1;
      });
      light.alpha = 0.8 + 0.2 * Math.sin(t * 4); rays.rotation = t * 0.6;
      badge.y = -view.badgeAt + Math.sin(t * 3) * 4;
      if (info.charged === undefined) return;
      const full = info.charged >= 1;
      dial.clear().circle(0, 0, 36).fill({ color: full ? 0xfff6e3 : 0x2a1a45, alpha: full ? 1 : 0.7 }).stroke({ width: 5, color: 0x2a1a45 });
      if (info.charged > 0) dial.arc(0, 0, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.999 * Math.min(1, info.charged)).stroke({ width: 7, color: full ? 0xffd84a : glow });
      picture.alpha = full ? 1 : 0.6;
      badge.scale.set(full ? 1.12 + 0.14 * Math.sin(t * 8) : 0.85);
    };
    view.animate(0);
    return view;
  }

  function icon(name, size) {
    const s = new PIXI.Sprite(tex[name]);
    s.anchor.set(0.5);
    s.scale.set(size / Math.max(s.texture.width, s.texture.height));
    return s;
  }

  function map(name, way) {
    const s = new PIXI.Sprite(tex[`map-${name}-${way}`]);
    s.width = Data.size[way].w; s.height = Data.size[way].h;
    return s;
  }

  // Something painted on the map that spooks go behind. Its y is its foot, so it takes its turn among the things standing on the map.
  function front(f) {
    const s = new PIXI.Sprite(tex[f.art]);
    s.width = f.w; s.height = f.h;
    s.pivot.y = (f.foot - f.y) / s.scale.y;
    s.position.set(f.x, f.foot);
    return s;
  }

  const pickup = kind => icon(Data.pickups.kinds[kind].art, 62);
  const coin = () => icon('coin', 36);
  // a shot in flight: a blob of gum or a firework (painted pointing up and to the right)
  function shot(kind, size = 1) {
    if (kind === 'rocket') { const s = icon('firework', 46 * size); s.spin = Math.PI / 4; return s; }
    const g = new PIXI.Graphics().circle(0, 0, 13).fill(0xff7fb8).stroke({ width: 3, color: 0x7a2a55 }).circle(-4, -4, 4).fill(0xffd3ea);
    g.scale.set(size);
    g.spin = null;
    return g;
  }

  const needed = names.map(n => `art/${n}.webp`);
  return { needed, load, loadMap, file, look, ghost, hero, dog, tower, map, front, pickup, coin, shot, icon };
})();
