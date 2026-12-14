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

// Travel is measured from the petal's centre, in the flower's rotated frame.
// Integrating drag analytically keeps the same path on the way back.
function drawPetal(ctx, sheet, p, size, angle, px, py, scale) {
  const t = smooth(p.flight);
  const drift = (1 - Math.exp(-2.2 * t)) / .89;
  const flutter = Math.sin(t * 5 + p.phase) * Math.sin(t * Math.PI);
  const wind = scale * (.55 + p.force * .88) * (.65 + p.size * .4);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const ox = p.pivot.x * size, oy = p.pivot.y * size;
  const dx = (cos * ox - sin * oy), dy = (sin * ox + cos * oy);
  const x = px + dx * (1 + drift * 3) + wind * (p.vx * drift + flutter * 26);
  const y = py + dy * (1 + drift * 3) - wind * (p.liftSpeed * drift - 54 * t * t);
  const rotation = angle + p.spin * t + flutter * .32;
  const a = Math.cos(rotation), b = Math.sin(rotation);
  const tilt = 1 - .52 * Math.sin(t * (3 + p.size)) ** 2;
  ctx.globalAlpha *= 1 - smooth((t - .33) / .67);
  ctx.setTransform(a * tilt, b * tilt, -b, a, x, y);
  ctx.drawImage(sheet, p.sx, p.sy + 2 * band, 96, 96, -size / 2 - ox, -size / 2 - oy, size, size);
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
  let frame = 0, last = 0, time = 0, panX = 0, panY = 0, progress = 0;
  let dirty = true;
  let travel = 0, speed = 0;

  const range = 7;

  function resize() {
    width = scene.clientWidth;
    height = scene.clientHeight;
    portrait = width / height < .94;
    const budget = lowPower || portrait ? 1300000 : 2800000;
    ratio = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (width * height)));
    canvas.width = sky.width = Math.round(width * ratio);
    canvas.height = sky.height = Math.round(height * ratio);
    unit = Math.min(width / (portrait ? 505 : 1110), height / 560);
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
    const count = (portrait ? 1290 : 2860) * density;
    const wind = randomSequence(897);
    // At most one detachable petal per flower. No particles or timers are
    // allocated during scroll, even when the user repeatedly changes direction.
    points = Array.from({ length: count }, (_, i) => ({
      u: rand() * 1.18 - .59, z: rand() * range, phase: rand() * turn,
      size: .54 + rand() * .74, lift: rand() - .5,
      opacity: .48 + rand() * .5, sx: i % 8 * 144, sy: Math.floor(i % 48 / 8) * 96,
      dx: 0, dy: 0, pivot: offsets[i % offsets.length],
      release: .012 + wind() ** 1.3 * .71, resistance: wind(),
      vx: (wind() - .5) * 235, liftSpeed: 90 + wind() * 165,
      spin: (wind() - .5) * 6.4, duration: .85 + wind() * .78,
      force: 0, flight: 0
    }));
    dirty = true;
    schedule();
  }

  function paint(dt, previous) {
    ctx.resetTransform();
    ctx.globalAlpha = 1;
    const disperse = motion.matches ? 0 : smooth(travel);
    const stretch = .12 * disperse;
    ctx.drawImage(sky, -canvas.width * stretch, -canvas.height * stretch,
      canvas.width * (1 + stretch * 2), canvas.height * (1 + stretch));
    const ease = 1 - Math.exp(-dt * 5);
    panX += ((pointer.active ? pointer.x / width - .5 : 0) - panX) * ease;
    panY += ((pointer.active ? pointer.y / height - .5 : 0) - panY) * ease;
    const reach = Math.min(165, width * .16);
    const depthOffset = (time * .108 + disperse * .36) % range;
    const horizon = portrait ? .51 : .465;
    const interaction = pointer.active && !motion.matches;
    const scale = unit * ratio;
    for (const p of points) {
      // Project a recirculating strip of flowers through a rolling valley.
      const distance = p.z - depthOffset + (p.z < depthOffset ? range : 0);
      const near = 1 / (distance + .74);
      if (p.force && (motion.matches || near < .24 || progress === 1)) {
        p.flight = p.force = 0;
      }
      if (p.force) {
        if (travel < p.release) {
          p.flight = Math.max(0, p.flight - dt * 2.25 / p.duration);
          if (!p.flight) p.force = 0;
        } else {
          p.flight = Math.min(1, p.flight + dt * (.88 + p.force * .48) / p.duration);
        }
      }
      const u = p.u * (1 + near * .28 + disperse * near * .65);
      if (Math.abs(u) > .64) continue;
      const bank = Math.pow(Math.abs(u + .055), 1.65) * (portrait ? .41 : .67);
      const wave = .019 * Math.sin(u * 10 + distance * .25 + time * .035);
      const v = horizon - bank * (1 - near * .68) + wave
        + near * (.54 + p.lift * .26) + p.lift * .085;
      let y = v * height - panY * 26 * near - disperse * height * (.05 + p.size * near * .4);
      if (y < -90 || y > height + 110) continue;
      let x = width * (.5 + u) - panX * 50 * near;
      const sway = Math.sin(time * .62 + p.phase + u * 4);
      x += unit * near * sway * 7;
      y += unit * near * Math.cos(time * .5 + p.phase) * 3;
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
      const alpha = light * Math.min(shade, clearance) * fade;
      if (alpha < .018) continue;
      const px = x * ratio, py = y * ratio;
      if (!motion.matches && progress < 1 && p.flight === 0 && previous < p.release && travel >= p.release &&
          near > .32 && size > 12 * scale && alpha > .23 && p.resistance < .23 + speed * .4) {
        p.force = .08 + speed;
      }
      const tile = size < 7 ? 6 : size < 14 ? 12 : size < 27 ? 24 : size < 55 ? 48 : 96;
      const sx = tile === 96 ? p.sx : p.sx + 96;
      const sy = tile === 96 ? p.sy : p.sy + 96 - 2 * tile;
      ctx.globalAlpha = alpha;
      if (near < .21) {
        ctx.drawImage(flowers, sx, sy, tile, tile, px - size / 2, py - size / 2, size, size);
        continue;
      }
      const angle = sway * .26 + time * .035 * Math.sin(p.phase) + p.dx * .009;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      ctx.setTransform(cos, sin, -sin, cos, px, py);
      if (near > .25) {
        ctx.fillStyle = p.phase < 3 ? '#223630' : '#30372b';
        ctx.beginPath();
        ctx.ellipse(Math.sin(p.phase) * size * .5, size * .8, size * .078, size * .29, p.phase, 0, turn);
        ctx.fill();
      }
      if (p.flight > 0) {
        ctx.drawImage(flowers, p.sx, p.sy + band, 96, 96, -size / 2, -size / 2, size, size);
        if (p.flight < 1) drawPetal(ctx, flowers, p, size, angle, px, py, scale);
      } else {
        ctx.drawImage(flowers, sx, sy, tile, tile, -size / 2, -size / 2, size, size);
      }
      ctx.resetTransform();
    }
    dirty = false;
  }

  function render(now) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    const next = clamp(scrollY / height);
    const previous = travel;
    // Filter wheel ticks and touch deltas in viewport heights per second.
    // Only the canvas lags slightly behind the browser's native scrolling.
    const velocity = dt ? Math.max(0, next - progress) / (dt * 1.65) : 0;
    speed += (velocity - speed) * (1 - Math.exp(-dt * (velocity > speed ? 24 : 5)));
    speed = dt ? clamp(speed) : 0;
    travel = !dt || motion.matches || next === 1 ? next : travel + (next - travel) * (1 - Math.exp(-dt * 11));
    if (Math.abs(travel - next) < .0001) travel = next;
    if (next !== progress) {
      if (next === 1) dirty = true;
      progress = next;
      scene.style.opacity = 1 - .935 * smooth(progress / .93);
      // Fade just behind the incoming title, including in the static motion mode.
      const veil = smooth(progress / .18) * (1 - smooth((progress - .68) / .32));
      scene.style.setProperty('--veil', veil);
      scene.style.setProperty('--edge', (Math.max(0, .735 - progress) * 100) + '%');
      if (!motion.matches) {
        hero.style.setProperty('--shift', (progress * height * .31) + 'px');
        hero.style.setProperty('--fade', 1 - smooth((progress - .065) / .33));
      }
    }
    const moving = !motion.matches && progress < 1;
    if (moving) time += dt;
    if (dirty || moving) paint(dt, previous);
    if (moving) schedule();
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
    dirty = true;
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
