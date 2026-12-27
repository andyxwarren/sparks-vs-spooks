// Every number that shapes the game lives here, so balance can change without touching the logic.
const Data = {
  size: { wide: { w: 1600, h: 900 }, tall: { w: 900, h: 1600 } },

  // Easy suits a young child who can't read yet; Hard is for older children.
  // heroHunts: the hero goes after spooks without being told to.  autoSuper: super moves go off by themselves if not tapped.
  difficulty: {
    easy:   { art: 'wisp',    label: 'Easy',   ghostHp: 0.7,  ghostSpeed: 0.8,  hearts: 20, coins: 240, waves: 7,  heroPower: 2.0, reward: 1.5, heroHunts: true, autoSuper: true },
    medium: { art: 'zoomer',  label: 'Medium', ghostHp: 1.15, ghostSpeed: 1.0,  hearts: 12, coins: 190, waves: 11,  heroPower: 1.0, reward: 1.3 },
    hard:   { art: 'clanker', label: 'Hard',   ghostHp: 1.6, ghostSpeed: 1.05, hearts: 10, coins: 210, waves: 14, heroPower: 1.0, reward: 1.1 },
  },

  // cost: how much of a wave's allowance one of these uses up.  armour: shots that do less to it.
  ghosts: {
    wisp:     { name: 'Wisp',      hp: 30,  speed: 70,  coins: 6,  cost: 1,   hurts: 1 },
    zoomer:   { name: 'Zoomer',    hp: 45,  speed: 135, coins: 8,  cost: 1.6, hurts: 1 },
    clanker:  { name: 'Clanker',   hp: 170, speed: 42,  coins: 18, cost: 4,   hurts: 2, armour: { zap: 0.6 } },
    jelly:    { name: 'Wobble',    hp: 90,  speed: 55,  coins: 9,  cost: 3,   hurts: 1, splits: 3 },
    jellet:   { name: 'Little Wobble', hp: 22, speed: 85, coins: 2, cost: 0.8, hurts: 1, looks: 'jelly', size: 0.55 },
    bat:      { name: 'Flapper',   hp: 55,  speed: 120, coins: 9,  cost: 2,   hurts: 1, flies: true },      // gum can't slow it
    peekaboo: { name: 'Peekaboo',  hp: 70,  speed: 65,  coins: 11, cost: 2.6, hurts: 1, hides: true },      // towers can't see it while it hides
    tealady:  { name: 'Mrs Pour',  hp: 120, speed: 52,  coins: 15, cost: 3.6, hurts: 1, heals: 0.12 },
    butler:   { name: 'Jeeves',    hp: 110, speed: 62,  coins: 15, cost: 3.6, hurts: 2, guard: 5 },         // blocks this many shots
    knight:   { name: 'Sir Rusty', hp: 210, speed: 40,  coins: 22, cost: 5,   hurts: 2, plate: 7 },         // takes this much off every shot
    bigclanker:  { name: 'Big Clanker', hp: 700, speed: 32, coins: 70, hurts: 5, looks: 'clanker', size: 1.6, boss: true, armour: { zap: 0.7 } },
    pumpkinking: { name: 'The Pumpkin King', hp: 1100, speed: 28, coins: 120, hurts: 8, size: 1.9, boss: true, calls: 'wisp' },
    conductor:   { name: 'The Bone Conductor', hp: 1500, speed: 28, coins: 140, hurts: 8, size: 1.9, boss: true, hurries: 1.45 },
    granny:      { name: 'Granny Gloom', hp: 1700, speed: 26, coins: 160, hurts: 8, size: 1.9, boss: true, sleeps: 5 },
  },
  tougherEachWave: 0.2,     // each wave's spooks have this much more health than the wave before
  tougherEachLevel: 0.055,  // and each level's this much more than the level before

  // A tower has five stages: built, stronger, one of two specials, then two bigger versions of that special.
  // From the special on, a stage lists only the numbers that change from the stage before.
  // The last stage has a super move (move: which one, in game.js), ready again every `charge` seconds.
  // unlock: the level (counting from 0) where the tower first appears.
  towers: {
    zap: { name: 'Zap Coil', unlock: 0, glow: 0x7ae8ff, steps: [
      { cost: 60, range: 190, every: 0.45, damage: 9 },
      { cost: 55, name: 'Stronger', range: 205, every: 0.40, damage: 15 } ], picks: [
      [ { cost: 95, name: 'Forked', art: 'storm', range: 225, every: 0.34, damage: 20, chain: 3 },
        { cost: 95, name: 'Lightning web', range: 240, damage: 32, chain: 5 },
        { cost: 145, name: 'Thunder King', range: 260, damage: 48, chain: 7, super: { move: 'strike', charge: 16, count: 10, damage: 190 } } ],
      [ { cost: 95, name: 'Mega zap', art: 'toolbox', range: 215, every: 0.75, damage: 72 },
        { cost: 95, name: 'Giga zap', range: 230, damage: 125 },
        { cost: 145, name: 'Zapzilla', range: 250, damage: 200, super: { move: 'smash', charge: 16, damage: 1500 } } ] ] },
    gum: { name: 'Gum Cannon', unlock: 0, glow: 0xff8ac8, steps: [
      { cost: 80, range: 170, every: 1.4, damage: 6, splash: 70, slow: 0.5, slowFor: 2.0 },
      { cost: 70, name: 'Stronger', range: 185, every: 1.2, damage: 10, splash: 80, slow: 0.4, slowFor: 2.5 } ], picks: [
      [ { cost: 110, name: 'Super sticky', art: 'magnet', range: 205, every: 1.0, damage: 14, splash: 105, slow: 0.25, slowFor: 3.2 },
        { cost: 95, name: 'Bubble trap', range: 220, every: 0.9, damage: 26, splash: 120, slow: 0.22, slowFor: 3.6 },
        { cost: 140, name: 'Gumzilla', range: 240, damage: 42, splash: 135, super: { move: 'trap', charge: 18, radius: 420, lasts: 3.5, damage: 60 } } ],
      [ { cost: 110, name: 'Fizzy gum', art: 'potion', range: 200, every: 1.1, damage: 10, splash: 90, slow: 0.4, slowFor: 2.5, fizz: 14, fizzFor: 4 },
        { cost: 95, name: 'Fizz bomb', range: 215, damage: 18, splash: 110, fizz: 28 },
        { cost: 140, name: 'Fizz volcano', range: 235, damage: 28, splash: 125, fizz: 46, super: { move: 'erupt', charge: 17, count: 9, damage: 60, blast: 130, fizz: 60, fizzFor: 5 } } ] ] },
    rocket: { name: 'Rocket Toaster', unlock: 0, glow: 0xffb054, steps: [
      { cost: 110, range: 260, every: 2.2, damage: 30, splash: 90 },
      { cost: 90, name: 'Stronger', range: 280, every: 2.0, damage: 48, splash: 100 } ], picks: [
      [ { cost: 140, name: 'Double toast', art: 'firework', range: 300, every: 1.9, damage: 46, splash: 100, volley: 2 },
        { cost: 110, name: 'Toast storm', range: 320, damage: 56, splash: 105, volley: 3 },
        { cost: 160, name: 'Grand finale', range: 345, damage: 66, splash: 115, volley: 5, super: { move: 'finale', charge: 17, count: 9, damage: 120, blast: 130 } } ],
      [ { cost: 140, name: 'Giant boom', art: 'bomb', range: 300, every: 2.5, damage: 105, splash: 160 },
        { cost: 110, name: 'Mega boom', range: 320, damage: 180, splash: 180 },
        { cost: 160, name: 'Toast meteor', range: 345, damage: 280, splash: 200, super: { move: 'meteor', charge: 18, damage: 600, blast: 300 } } ] ] },
    fridge: { name: 'Snow Fridge', unlock: 2, glow: 0xc8f2ff, steps: [
      { cost: 90, range: 165, every: 0.9, damage: 5, slow: 0.6, slowFor: 1.3 },
      { cost: 75, name: 'Stronger', range: 180, every: 0.8, damage: 9, slow: 0.5, slowFor: 1.4 } ], picks: [
      [ { cost: 120, name: 'Deep freeze', art: 'snowbomb', range: 195, every: 0.8, damage: 11, slow: 0.45, slowFor: 1.5, solid: 0.12 },
        { cost: 95, name: 'Blizzard', range: 215, damage: 19, slow: 0.4, solid: 0.15 },
        { cost: 140, name: 'Ice age', range: 235, damage: 30, slow: 0.35, solid: 0.18, super: { move: 'iceage', charge: 20, lasts: 4 } } ],
      [ { cost: 120, name: 'Icicles', art: 'clock', range: 190, every: 0.6, damage: 21, slow: 0.55, slowFor: 1.2 },
        { cost: 95, name: 'Icicle storm', range: 205, every: 0.55, damage: 33 },
        { cost: 140, name: 'Snow dragon', range: 225, every: 0.5, damage: 48, super: { move: 'icicles', charge: 16, count: 12, damage: 170 } } ] ] },
    hoover: { name: 'Ghost Hoover', unlock: 6, glow: 0xd9b8ff, steps: [
      { cost: 120, range: 180, every: 3.0, damage: 14, pull: 170 },
      { cost: 90, name: 'Stronger', range: 195, every: 2.6, damage: 24, pull: 200 } ], picks: [
      [ { cost: 140, name: 'Twin pipes', art: 'megaphone', range: 210, every: 2.5, damage: 26, pull: 210, volley: 3 },
        { cost: 100, name: 'Whirlwind', range: 230, every: 2.4, damage: 45, pull: 220, volley: 5 },
        { cost: 150, name: 'Tornado', range: 250, every: 2.3, damage: 70, pull: 230, volley: 8, super: { move: 'tornado', charge: 20, pull: 650, damage: 60 } } ],
      [ { cost: 140, name: 'Big bag', art: 'jar', range: 205, every: 2.3, damage: 40, pull: 200, swallow: 0.35 },
        { cost: 100, name: 'Bigger bag', range: 225, every: 2.0, damage: 70, swallow: 0.45 },
        { cost: 150, name: 'Spook gobbler', range: 245, every: 1.7, damage: 110, swallow: 0.55, super: { move: 'gobble', charge: 17, count: 3, bossShare: 0.12 } } ] ] },
    disco: { name: 'Disco Lamp', unlock: 9, glow: 0xffe05a, steps: [
      { cost: 130, range: 190, every: 1, cheer: 0.25 },
      { cost: 100, name: 'Stronger', range: 210, every: 1, cheer: 0.35 } ], picks: [
      [ { cost: 150, name: 'Party time', art: 'star', range: 230, every: 1, cheer: 0.55 },
        { cost: 105, name: 'Super party', range: 255, cheer: 0.75 },
        { cost: 155, name: 'Mega rave', range: 290, cheer: 1, super: { move: 'rave', charge: 20, lasts: 7 } } ],
      [ { cost: 150, name: 'Dance floor', art: 'present', range: 220, every: 5, cheer: 0.35, dance: 1.3 },
        { cost: 105, name: 'Dance fever', range: 245, every: 4.6, cheer: 0.45, dance: 1.6 },
        { cost: 155, name: 'Boogie night', range: 275, every: 4.2, cheer: 0.55, dance: 1.9, super: { move: 'boogie', charge: 20, lasts: 3.5, damage: 80 } } ] ] },
  },
  sellBack: 0.7,
  usualPath: 3400,           // on a shorter path spooks go slower, on a longer one faster, so every map gives about the same time
  easyReach: 125,            // a build spot further than this from the path gives its tower that much more reach
  blowSpeed: 700,            // how fast a tornado carries spooks backwards

  hero: { speed: 280, range: 165, every: 0.5, damage: 8 },
  // With the hero switched off, spooks have this much of their usual health and there are more coins to start,
  // so that towers alone can win.
  noHero: { ghostHp: { easy: 0.75, medium: 0.85, hard: 0.7 }, coins: 130 },
  dog: { speed: 330, barkEvery: 14, barkRange: 190, barkSlow: 0.5 },

  // Buttons the player taps; each refills over time. The player carries three into a level.
  pockets: 3,
  powers: {
    freeze:   { name: 'Freeze',      art: 'snowbomb',  unlock: 0, wait: 32, lasts: 4 },
    storm:    { name: 'Storm',       art: 'storm',     unlock: 0, wait: 45, damage: 45 },
    fireworks:{ name: 'Fireworks',   art: 'firework',  unlock: 1, wait: 40, damage: 55, blast: 120, count: 5 },
    shield:   { name: 'Shield',      art: 'shield',    unlock: 3, wait: 55, lasts: 10 },
    jar:      { name: 'Spook jar',   art: 'jar',       unlock: 5, wait: 50, bossShare: 0.15 },
    rewind:   { name: 'Rewind',      art: 'hourglass', unlock: 8, wait: 55, lasts: 1.2, speed: 420 },
  },

  // Surprises spooks sometimes drop. Tap one, or the robot dog fetches it.
  // needs: only dropped while that helper is switched on.
  pickups: {
    chance: 0.13,
    kinds: {
      gold:    { art: 'coin', coins: 40 },
      heart:   { art: 'heart', hearts: 1 },
      wrench:  { art: 'tools', lasts: 8 },              // every tower works twice as fast
      bone:    { art: 'bone', slow: 0.45, lasts: 6, needs: 'dog' },   // the robot dog barks and every spook slows down
      magnet:  { art: 'magnet', lasts: 10 },            // coins count double
      shoes:   { art: 'shoes', lasts: 10, needs: 'hero' }, // the hero runs and zaps twice as fast
      bang:    { art: 'bomb', damage: 60, blast: 170 }, // goes off where it lies
      present: { art: 'present' },                      // two surprises in one
    },
  },

  // Bought with stars between levels and kept for good. each: what one step adds.
  // needs: only useful while that helper is switched on.
  boosts: {
    mallet:    { name: 'Stronger zapper',      each: 0.25, costs: [2, 4, 7], needs: 'hero' },
    shoes:     { name: 'Faster hero',          each: 0.12, costs: [2, 4, 7], needs: 'hero' },
    telescope: { name: 'Towers reach further', each: 0.05, costs: [3, 5, 8] },
    toolbox:   { name: 'Faster towers',        each: 0.07, costs: [3, 6, 9] },
    piggy:     { name: 'More coins to start',  each: 35,   costs: [2, 4, 6] },
    potion:    { name: 'More hearts',          each: 2,    costs: [2, 4, 6] },
    blueprint: { name: 'Cheaper towers',       each: 0.06, costs: [3, 5, 8] },
    bomb:      { name: 'Bigger bangs',         each: 0.1,  costs: [3, 5, 8] },
    clock:     { name: 'Powers refill faster', each: 0.1,  costs: [2, 4, 7] },
    present:   { name: 'More surprises',       each: 0.05, costs: [2, 4, 6] },
    megaphone: { name: 'Louder dog',           each: 1,    costs: [3, 5, 8], needs: 'dog' },   // the dog barks now and then, slowing spooks near it
    key:       { name: 'Carry one more power', each: 1,    costs: [6] },
  },

  worlds: [
    { name: 'Village',   art: 'pumpkinking' },
    { name: 'Graveyard', art: 'conductor' },
    { name: 'Mansion',   art: 'granny' },
  ],

  // Six levels to a world. back: the spooks come from the other end of the map.
  // mix: which spooks turn up, and how often.  last: who arrives at the very end.
  levels: [
    { name: 'Pumpkin Lane',       map: 'pumpkin', mix: { wisp: 5, zoomer: 2 }, last: 'clanker' },
    { name: 'Market Square',      map: 'market',  mix: { wisp: 5, zoomer: 2, clanker: 1 }, last: 'bigclanker' },
    { name: 'Moonlit Farm',       map: 'farm',    mix: { wisp: 4, zoomer: 3, clanker: 1 }, last: 'bigclanker' },
    { name: 'Lantern Gate',       map: 'pumpkin', back: true, mix: { wisp: 3, zoomer: 3, clanker: 2 }, last: 'bigclanker' },
    { name: 'Late Market',        map: 'market',  back: true, mix: { wisp: 3, zoomer: 4, clanker: 2 }, last: 'bigclanker' },
    { name: 'The Pumpkin King',   map: 'farm',    back: true, mix: { wisp: 4, zoomer: 3, clanker: 2 }, last: 'pumpkinking' },
    { name: 'Creaky Gates',       map: 'gates',   mix: { wisp: 4, jelly: 3, zoomer: 1 }, last: 'bigclanker' },
    { name: 'Crooked Crypts',     map: 'crypts',  mix: { wisp: 3, jelly: 2, bat: 3 }, last: 'bigclanker' },
    { name: 'Weeping Willow',     map: 'willow',  mix: { wisp: 2, jelly: 2, bat: 2, clanker: 2 }, last: 'bigclanker' },
    { name: 'Midnight Gates',     map: 'gates',   back: true, mix: { wisp: 3, peekaboo: 3, jelly: 2 }, last: 'bigclanker' },
    { name: 'Flapper Alley',      map: 'crypts',  back: true, mix: { bat: 4, peekaboo: 2, clanker: 2 }, last: 'bigclanker' },
    { name: 'The Bone Conductor', map: 'willow',  back: true, mix: { zoomer: 2, jelly: 2, bat: 2, peekaboo: 2 }, last: 'conductor' },
    { name: 'Rose Garden',        map: 'garden',  mix: { wisp: 3, tealady: 1, zoomer: 3, jelly: 1 }, last: 'bigclanker' },
    { name: 'Grand Hall',         map: 'hall',    mix: { wisp: 3, butler: 3, tealady: 1, bat: 2 }, last: 'bigclanker' },
    { name: 'Dusty Attic',        map: 'attic',   mix: { bat: 3, knight: 1, peekaboo: 2, jelly: 2 }, last: 'bigclanker' },
    { name: 'Garden Party',       map: 'garden',  back: true, mix: { zoomer: 3, tealady: 2, butler: 2, knight: 1 }, last: 'bigclanker' },
    { name: 'Last Supper',        map: 'hall',    back: true, mix: { peekaboo: 2, butler: 3, knight: 2, tealady: 1 }, last: 'bigclanker' },
    { name: 'Granny Gloom',       map: 'attic',   back: true, mix: { bat: 2, knight: 2, butler: 2, tealady: 1, jelly: 2 }, last: 'granny' },
  ],

  // All the numbers of a tower at a stage (0 to 4); pick says which special it took.
  stage(kind, step, pick) {
    const t = this.towers[kind];
    return step < 2 ? t.steps[step] : Object.assign({}, ...t.picks[pick].slice(0, step - 1));
  },

  // Builds a level's waves: each is a list of [spook, seconds until the next one]. The same level
  // always gives the same waves, so a child who tries again can learn what is coming.
  waves(levelIndex, count) {
    const level = this.levels[levelIndex], waves = [];
    let seed = 101 + levelIndex * 977;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const kinds = Object.keys(level.mix), total = kinds.reduce((sum, k) => sum + level.mix[k], 0);
    for (let n = 0; n < count; n++) {
      const wave = [];
      let allowance = 4.5 + n * 2.4 + levelIndex * 0.25;
      while (allowance > 0) {
        let r = random() * total, kind = kinds[0];
        for (const k of kinds) { r -= level.mix[k]; if (r <= 0) { kind = k; break; } }
        if (n === 0 && this.ghosts[kind].cost > 3) kind = kinds[0];      // an easy first wave
        wave.push([kind, 0.45 + this.ghosts[kind].cost * 0.22 + random() * 0.4]);
        allowance -= this.ghosts[kind].cost;
      }
      if (n === count - 1) wave.push([level.last, 2]);
      waves.push(wave);
    }
    return waves;
  },
};
