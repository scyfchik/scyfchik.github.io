const turn = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

function randomSequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Paint each silhouette once. Petal widths, tilt and colour vary across the atlas.
function makeFlowers() {
  const rand = randomSequence(363);
  const whites = ['#fffefa', '#f4f3ef', '#ececed', '#f6f5f2'];
  const pastels = ['#c5e1dc', '#efcbd1', '#d6ccea', '#f3dac0'];
  const offsets = [];
  // Pack all resolutions together so adjacent draws can share a texture.
  const sheet = document.createElement('canvas');
  sheet.width = 8 * 144;
  // Three bands: full flowers, the same flowers missing one petal, and that petal.
  sheet.height = 3 * band;
  const atlas = sheet.getContext('2d');
  for (let i = 0; i < 48; i++) {
    const sprite = document.createElement('canvas');
    const size = sprite.width = sprite.height = 96;
    const c = sprite.getContext('2d');
    c.translate(size / 2, size / 2);
    c.rotate(rand() * turn);
    c.scale(1, .67 + .33 * rand());
    const petals = i % 7 === 0 ? 6 : 5;
    const width = .185 + rand() * .1;
    const tint = i % 7 === 0 ? pastels[i % 4] : whites[i % 4];
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 46);
    shade.addColorStop(0, '#d5d3cf');
    shade.addColorStop(.31, tint);
    shade.addColorStop(.8, tint);
    shade.addColorStop(1, '#fffaf6');
    c.fillStyle = shade;
    const x = i % 8 * 144, y = Math.floor(i / 8) * 96;
    for (let j = 0; j < petals; j++) {
      const w = width * (40 + 7 * rand());
      const h = 38 + 9 * rand();
      c.rotate(turn / petals + (rand() - .5) * .1);
      const petal = new Path2D();
      petal.moveTo(-3, 2);
      petal.bezierCurveTo(-w * .9, -9, -1.65 * w, -h, -1, -h);
      petal.bezierCurveTo(w * 1.4, -h, w, -12, 3, 2);
      if (j === petals - 1) {
        atlas.drawImage(sprite, x, y + band);
        const transform = c.getTransform();
        offsets.push({ x: -transform.c * h / 192, y: -transform.d * h / 192 });
        atlas.setTransform(transform.a, transform.b, transform.c, transform.d,
          x + 48, y + 48 + 2 * band);
        atlas.fillStyle = shade;
        // Reuse the exact curve, including its original tilt and width.
        atlas.fill(petal);
        atlas.resetTransform();
      }
      c.fill(petal);
    }
    // Downsample in steps to keep distant petals smooth on 1x screens.
    const levels = [sprite];
    while (levels.at(-1).width > 6) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = levels.at(-1).width / 2;
      tile.getContext('2d').drawImage(levels.at(-1), 0, 0, tile.width, tile.height);
      levels.push(tile);
    }
    atlas.drawImage(sprite, x, y);
    for (const tile of levels.slice(1)) {
      atlas.drawImage(tile, x + 96, y + 96 - 2 * tile.width);
    }
  }
  return { sheet, offsets };
}

const band = 6 * 96;

// A flight is a snapshot in screen space. Only its birth depends on scroll.
function launch(f, p, x, y, size, angle, alpha, speed, unit, now, rand) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const dx = cos * p.pivot.x - sin * p.pivot.y;
  const dy = sin * p.pivot.x + cos * p.pivot.y;
  f.x = x + dx * size;
  f.y = y + dy * size;
  f.sx = p.sx;
  f.sy = p.sy;
  f.pivot = p.pivot;
  f.angle = angle;
  f.alpha = alpha;
  f.light = .42 + .48 * p.opacity;
  f.size = size;
  f.fullSize = Math.max(size * (1.55 + rand() * .45), (29 + rand() * 9) * unit);
  f.born = now;
  f.life = 1.65 + rand() * .94;
  f.phase = rand() * turn;
  f.spin = (rand() < .5 ? -1 : 1) * (.7 + rand() * 2.15);
  f.glide = (56 + rand() * 48) * unit;
  const impulse = unit * (.8 + speed * .87);
  f.vx = (dx * 325 + (rand() - .5) * 124) * impulse;
  f.vy = (110 + rand() * 135 - dy * 145) * impulse;
  f.flutter = (6 + rand() * 11) * unit;
}

function drawPetal(ctx, sheet, sprite, x, y, size, angle, tilt, alpha) {
  const a = Math.cos(angle), b = Math.sin(angle);
  ctx.globalAlpha = alpha;
  ctx.setTransform(a * tilt, b * tilt, -b, a, x, y);
  ctx.drawImage(sheet, sprite.sx, sprite.sy + 2 * band, 96, 96,
    -size * (.5 + sprite.pivot.x), -size * (.5 + sprite.pivot.y), size, size);
}

function paintFlights(ctx, sheet, flights, now, ratio, workTop) {
  for (const f of flights) {
    if (!f.life) continue;
    const age = now - f.born;
    if (age >= f.life) {
      f.life = 0;
      continue;
    }
    // Closed-form drag and a steady updraft, sampled at the actual elapsed time.
    const drift = -Math.expm1(-1.65 * age) / 1.65;
    const flutter = Math.sin(f.phase + age * 3) - Math.sin(f.phase);
    const x = f.x + f.vx * drift + flutter * f.flutter;
    const y = f.y - f.vy * drift - f.glide * age;
    const open = smooth(age / .26);
    const size = f.size + (f.fullSize - f.size) * open;
    const tilt = 1 - .32 * Math.sin(age * (3 + f.phase * .3)) ** 2;
    // Softer light through the central column keeps type clear on the way up.
    const edge = smooth((Math.abs(x * ratio / ctx.canvas.width - .5) - .22) / .24);
    const light = f.light * (.42 + .58 * Math.max(edge, smooth((y * ratio / ctx.canvas.height - .44) * 3)));
    const alpha = (f.alpha + (light - f.alpha) * open) * (1 - smooth((age / f.life - .22) / .78));
    // Composite behind the incoming project copy without altering the trajectory.
    const mask = 1 - .76 * smooth((y * ratio / ctx.canvas.height - workTop + .2) / .3);
    drawPetal(ctx, sheet, f, x * ratio, y * ratio, size * ratio,
      f.angle + f.spin * age + flutter * .26, tilt, alpha * mask);
  }
}

export function initFlowerField(motion) {
  const canvas = document.querySelector('#flowerField');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const hero = document.querySelector('.hero');
  const scene = canvas.parentElement;
  const { sheet: flowers, offsets } = makeFlowers();
  const lowPower = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const sky = document.createElement('canvas');
  const pointer = { x: 0, y: 0, active: false };
  let width, height, ratio, unit, points, portrait;
  let frame = 0, last = 0, advance = 0, panX = 0, panY = 0, progress = 0;
  let travel = 0, speed = 0, depth = 0, clock = 0;
  let flights = [], credits = 0, veil;
  const randFlight = randomSequence(551);
  const breeze = [7, 24, 35, 18].map(i => ({
    sx: i % 8 * 144, sy: Math.floor(i / 8) * 96, pivot: offsets[i]
  }));

  const range = 7;

  function resize() {
    const oldWidth = width, wasPortrait = portrait;
    width = scene.clientWidth;
    height = scene.clientHeight;
    portrait = width / height < .94;
    const budget = lowPower || portrait ? 1300000 : 2800000;
    ratio = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (width * height)));
    canvas.width = sky.width = Math.round(width * ratio);
    canvas.height = sky.height = Math.round(height * ratio);
    unit = Math.min(width / (portrait ? 505 : 1110), height / 560);
    veil = ctx.createLinearGradient(0, 0, 0, canvas.height * .32);
    veil.addColorStop(0, '#08080900');
    veil.addColorStop(1, '#080809f0');
    const rand = randomSequence(10988);
    const bg = sky.getContext('2d');
    bg.scale(ratio, ratio);
    const light = bg.createRadialGradient(width * .46, height * .48, 0, width * .46, height * .48, width * .62);
    light.addColorStop(0, '#101015');
    light.addColorStop(.62, '#060609');
    light.addColorStop(1, '#030305');
    bg.fillStyle = light;
    bg.fillRect(0, 0, width, height);
    bg.fillStyle = '#f7f6f4';
    for (let i = 0; i < (portrait ? 185 : 490); i++) {
      bg.globalAlpha = .1 + rand() ** 3 * .7;
      bg.beginPath();
      bg.arc(rand() * width, rand() * height * .55, (.28 + rand() ** 5 * .82) * unit, 0, turn);
      bg.fill();
    }
    // Cache the receding ridge. The nearer flowers move independently in front.
    const horizon = portrait ? .51 : .465;
    const density = .78 * (lowPower ? .7 : 1);
    for (let i = 0; i < (portrait ? 2800 : 8600) * density; i++) {
      const u = rand() - .5;
      const bank = Math.pow(Math.abs(u + .055), 1.65) * (portrait ? .41 : .67);
      const depth = rand();
      const v = horizon - bank + .01 * Math.sin(u * 15) + .125 * depth + (rand() - .5) * .075;
      const center = u / (portrait ? .53 : .38);
      const shade = .24 + .76 * smooth(center * center);
      const size = (1 + depth * 4) * unit * (.65 + rand() * .8);
      bg.globalAlpha = shade * smooth(depth * 2.8) * smooth((1 - depth) * 2.5) * (.44 + .55 * rand());
      bg.drawImage(flowers, i % 8 * 144 + 96, 84, 6, 6, (u + .5) * width, v * height, size, size);
    }
    // A soft band of scattered light behind the moving layers.
    const haze = bg.createLinearGradient(0, height * .21, 0, height * .63);
    haze.addColorStop(0, '#aea2ce00');
    haze.addColorStop(.58, '#b7b1d610');
    haze.addColorStop(1, '#eed8cb00');
    bg.globalAlpha = 1;
    bg.fillStyle = haze;
    bg.fillRect(0, 0, width, height);

    // Keep active flights and the missing petals when the mobile toolbar resizes.
    if (oldWidth === width && wasPortrait === portrait && points) {
      schedule();
      return;
    }
    const count = (portrait ? 1290 : 2860) * density;
    flights = Array.from({ length: lowPower ? 64 : portrait ? 92 : 196 }, () => ({ life: 0 }));
    const wind = randomSequence(897);
    // At most one detachable petal per flower. No particles or timers are
    // allocated during scroll, even when the user repeatedly changes direction.
    points = Array.from({ length: count }, (_, i) => ({
      u: rand() * 1.18 - .59, z: rand() * range, phase: rand() * turn,
      size: .54 + rand() * .74, lift: rand() - .5,
      opacity: .48 + rand() * .5, sx: i % 8 * 144, sy: Math.floor(i % 48 / 8) * 96,
      dx: 0, dy: 0, pivot: offsets[i % offsets.length],
      release: .006 + wind() ** 1.22 * .64, resistance: wind(),
      growth: 1, ready: 0
    }));
    schedule();
  }

  function paint(dt, previous) {
    ctx.resetTransform();
    ctx.globalAlpha = 1;
    const disperse = motion.matches ? 0 : smooth(travel);
    const passage = motion.matches ? 0 : Math.max(0, depth - 1);
    const tide = Math.sin(passage * 1.65 + clock * .13);
    const stretch = (.11 + tide * .025) * disperse;
    ctx.drawImage(sky, -canvas.width * stretch, -canvas.height * stretch,
      canvas.width * (1 + stretch * 2), canvas.height * (1 + stretch));
    const ease = 1 - Math.exp(-dt * 5);
    panX += ((pointer.active ? pointer.x / width - .5 : 0) - panX) * ease;
    panY += ((pointer.active ? pointer.y / height - .5 : 0) - panY) * ease;
    const reach = Math.min(165, width * .16);
    const depthOffset = (advance + disperse * .36 + passage * .13) % range;
    const horizon = portrait ? .51 : .465;
    const interaction = pointer.active && !motion.matches;
    const scale = unit * ratio;
    const lifting = dt > 0 && travel > previous && progress >= travel && !motion.matches;
    const burst = lowPower || portrait ? 5 : 10;
    credits = lifting ? Math.min(burst, credits + dt * burst * 31) : 0;
    let slot = 0;
    for (const p of points) {
      // Project a recirculating strip of flowers through a rolling valley.
      const distance = p.z - depthOffset + (p.z < depthOffset ? range : 0);
      const near = 1 / (distance + .74);
      if (p.growth < 1 && (p.growth > 0 || travel < p.release)) {
        p.growth = Math.min(1, p.growth + dt * (1.7 + p.size));
      }
      const u = p.u * (1 + near * .28 + disperse * near * (.65 + tide * .14));
      if (Math.abs(u) > .64) continue;
      const bank = Math.pow(Math.abs(u + .055), 1.65) * (portrait ? .41 : .67);
      const gust = Math.sin(u * 8 + distance * .9 - clock * .73);
      const wave = .019 * Math.sin(u * 10 + distance * .25 + clock * .035)
        + gust * (.005 + .018 * disperse) * near;
      const v = horizon - bank * (1 - near * .68) + wave
        + near * (.54 + p.lift * .26) + p.lift * .085;
      let y = v * height - panY * 26 * near - disperse * height * (.065 + p.size * near * (.14 + tide * .04));
      if (y < -90 || y > height + 110) continue;
      let x = width * (.5 + u) - panX * 50 * near;
      const sway = Math.sin(clock * .62 + p.phase + u * 4);
      x += unit * near * (sway * 7 + gust * (5 + 13 * disperse));
      y += unit * near * Math.cos(clock * .5 + p.phase) * 3;
      const dx = x - pointer.x, dy = y - pointer.y;
      const force = interaction ? clamp(1 - (dx * dx + dy * dy) / (reach * reach)) ** 2 * (1 + near * 2.8) : 0;
      p.dx += (dx * force - p.dx) * ease;
      p.dy += (dy * force - p.dy) * ease;
      x += p.dx;
      y += p.dy;
      const size = near * p.size * (35 + 9 * smooth(1 - near * 2)) * scale;
      const center = (x / width - .5) / (portrait ? .53 : .38);
      const line = (y / height - .55) / (portrait ? .2 : .17);
      const underText = (y / height - (portrait ? .55 : .535)) / (portrait ? .11 : .125);
      const shade = .14 + .86 * smooth(center * center + underText * underText);
      const sizeFade = smooth((y / height - .21) / .16);
      const rim = smooth((Math.abs(center) - .82) * 2.4);
      const clearance = .25 + .75 * smooth(line * line * .36 + rim + Math.max(0, y / height - .5) * 5);
      const light = Math.min(1, p.opacity * (1.07 + .45 * smooth((.5 - near) * 4)));
      const fade = sizeFade * smooth((range - distance) / 2.4) * smooth(distance * 5);
      const edge = smooth((Math.abs(x / width - .5) - .22) / .27);
      const thinning = smooth((p.resistance - .62 + .14 * tide) * 3);
      const density = 1 - disperse * (1 - (.1 + .9 * edge) * (1 - .78 * thinning));
      const alpha = light * Math.min(shade, clearance) * fade * density;
      if (alpha < .018) continue;
      const px = x * ratio, py = y * ratio;
      const tile = size < 7 ? 6 : size < 14 ? 12 : size < 27 ? 24 : size < 55 ? 48 : 96;
      const sx = tile === 96 ? p.sx : p.sx + 96;
      const sy = tile === 96 ? p.sy : p.sy + 96 - 2 * tile;
      ctx.globalAlpha = alpha;
      if (near < .21) {
        ctx.drawImage(flowers, sx, sy, tile, tile, px - size / 2, py - size / 2, size, size);
        continue;
      }
      const angle = sway * .26 + gust * .15 + clock * .035 * Math.sin(p.phase) + p.dx * .009;
      if (credits >= 1 && p.growth === 1 && clock >= p.ready && previous < p.release &&
          travel >= p.release && size > 11 * scale && alpha > .21 && p.resistance < .41 + speed * .44) {
        while (slot < flights.length && flights[slot].life) slot++;
        if (slot < flights.length) {
          launch(flights[slot++], p, x, y, size / ratio, angle, alpha, speed, unit, clock, randFlight);
          p.growth = 0;
          p.ready = clock + 1.15;
          credits--;
        }
      }
      const cos = Math.cos(angle), sin = Math.sin(angle);
      ctx.setTransform(cos, sin, -sin, cos, px, py);
      if (near > .25) {
        ctx.fillStyle = p.phase < 3 ? '#223630' : '#30372b';
        ctx.beginPath();
        ctx.ellipse(Math.sin(p.phase) * size * .5, size * .8, size * .078, size * .29, p.phase, 0, turn);
        ctx.fill();
      }
      if (p.growth < 1) {
        ctx.drawImage(flowers, p.sx, p.sy + band, 96, 96, -size / 2, -size / 2, size, size);
        if (p.growth > 0) {
          const grow = smooth(p.growth);
          const length = size * grow;
          ctx.globalAlpha = alpha * grow;
          ctx.drawImage(flowers, p.sx, p.sy + 2 * band, 96, 96, -length / 2, -length / 2, length, length);
        }
      } else {
        ctx.drawImage(flowers, sx, sy, tile, tile, -size / 2, -size / 2, size, size);
      }
      ctx.resetTransform();
    }
    // Keep the incoming section readable without moving or rewinding flights.
    const dim = smooth(travel / .93);
    if (dim) {
      ctx.fillStyle = '#080809';
      ctx.globalAlpha = dim * (motion.matches ? .935 : .77 - tide * .035);
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const transition = smooth(travel / .18) * (1 - smooth((travel - .68) / .32));
    if (transition) {
      ctx.globalAlpha = transition;
      ctx.translate(0, canvas.height * Math.max(0, .735 - travel));
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (!motion.matches) {
      // Stagger a few close silhouettes at the margins, behind the content.
      const count = portrait || lowPower ? 2 : breeze.length;
      for (let i = 0; i < count && disperse; i++) {
        const t = (clock / (15 + i * 1.8) + .21 + i * .38) % 1;
        const inset = width * (.057 + .042 * Math.sin(t * turn + i * 4));
        const alpha = smooth(t * 5) * smooth((1 - t) * 5) * .23 * disperse;
        drawPetal(ctx, flowers, breeze[i], (i % 2 ? width - inset : inset) * ratio,
          (1 - t * .96) * canvas.height, (73 + 12 * i) * scale, t * 5 + i,
          .82 + .18 * Math.sin(t * 9), alpha);
      }
      paintFlights(ctx, flowers, flights, clock, ratio, 1.06 - travel);
    }
  }

  function render(now) {
    frame = 0;
    const scroll = Math.max(0, scrollY / height);
    const next = clamp(scroll);
    const ambient = next > .85 && next === travel && Math.abs(scroll - depth) < .001;
    if (last && ambient && now - last < (lowPower ? 49 : 32) && !flights.some(f => f.life)) {
      schedule();
      return;
    }
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    const previous = travel;
    // Filter wheel ticks and touch deltas in viewport heights per second.
    // Only the canvas lags slightly behind the browser's native scrolling.
    const velocity = dt ? Math.max(0, next - progress) / (dt * 1.65) : 0;
    speed += (clamp(velocity) - speed) * (1 - Math.exp(-dt * (velocity > speed ? 24 : 5)));
    if (!dt || next < progress) speed = 0;
    const follow = !dt || motion.matches ? 1 : 1 - Math.exp(-dt * 11);
    travel += (next - travel) * follow;
    depth += (scroll - depth) * follow;
    if (Math.abs(travel - next) < .0001) travel = next;
    if (next !== progress) {
      progress = next;
      if (!motion.matches) {
        hero.style.setProperty('--shift', (progress * height * .31) + 'px');
        hero.style.setProperty('--fade', 1 - smooth((progress - .065) / .33));
      }
    }
    if (!motion.matches) {
      clock += dt;
      advance = (advance + dt * (.108 - .067 * smooth(travel))) % range;
    }
    paint(dt, previous);
    if (!motion.matches) schedule();
    else last = 0;
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render);
  }
  hero.addEventListener('pointermove', e => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = e.pointerType !== 'touch';
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.active = false; });
  motion.addEventListener('change', () => {
    last = 0;
    progress = -1;
    for (const f of flights) f.life = 0;
    for (const p of points) {
      p.growth = 1;
      p.dx = p.dy = 0;
    }
    panX = panY = 0;
    pointer.active = false;
    hero.style.removeProperty('--shift');
    hero.style.removeProperty('--fade');
    schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = last = 0;
    } else schedule();
  });
  canvas.addEventListener('contextrestored', resize);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  resize();
}
