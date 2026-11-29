import { initShowcase } from './showcase.js?v=7';
import { initFlowerField } from './flowerField.js?v=4';
import { initSidePetals } from './sidePetals.js?v=5';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function createFallbackFlowers() {
  const field = document.querySelector('#flowerFallback');
  if (!field) return;
  const mobile = window.innerWidth < 620;
  const rows = mobile ? 8 : 10;
  const flowers = [];
  let seed = 93715;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  for (let row = 0; row < rows; row++) {
    const depth = row / (rows - 1);
    const count = Math.round((mobile ? 25 : 43) * (1 - depth * .78));
    for (let col = 0; col < count; col++) {
      const flower = document.createElement('span');
      flower.className = 'fallback-flower';
      flower.style.setProperty('--x', `${(col + random() * .8) / count * 108 - 4}%`);
      flower.style.setProperty('--y', `${39 + Math.pow(depth, 1.5) * 55 + random() * (2 + depth * 4)}%`);
      flower.style.setProperty('--size', `${(5 + depth * (mobile ? 43 : 85)) * (.8 + random() * .4)}px`);
      flower.style.setProperty('--stem', `${16 + depth * 120}px`);
      flower.style.setProperty('--opacity', `${.21 + depth * .70}`);
      flower.style.setProperty('--blur', `${depth < .12 ? .8 : 0}px`);
      flower.style.setProperty('--rotate', `${-24 + random() * 48}deg`);
      flowers.push(flower);
    }
  }
  field.replaceChildren(...flowers);
}

const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const smooth = (n) => { n = clamp(n); return n * n * (3 - 2 * n); };

function initHeroTransition() {
  const hero = document.querySelector('.hero');
  const stage = hero?.querySelector('.hero-stage');
  const copy = stage?.querySelector('.hero-copy');
  const canvas = stage?.querySelector('#flowerField');
  const fallback = stage?.querySelector('#flowerFallback');
  if (!hero || !stage || !copy) return;
  if (reducedMotion) { hero.dataset.progress = '0'; return; }

  let current = 0;
  let frame = 0;
  let lastTime = 0;
  let startY = 0;
  let travel = 1;
  let fieldVisible = true;
  const targetProgress = () => clamp((window.scrollY - startY) / travel);

  function measure() {
    startY = hero.getBoundingClientRect().top + window.scrollY;
    travel = Math.max(1, hero.offsetHeight - stage.offsetHeight);
  }
  function paint(progress) {
    current = progress;
    hero.dataset.progress = progress.toFixed(5);
    // Update only the animated elements; do not invalidate the entire hero subtree.
    const copyOpacity = 1 - smooth((progress - .14) / .64);
    copy.style.setProperty('--hero-copy-opacity', copyOpacity.toFixed(4));
    copy.style.visibility = copyOpacity < .001 ? 'hidden' : 'visible';
    const opacity = (.98 * (1 - smooth((progress - .68) / .32))).toFixed(4);
    canvas?.style.setProperty('--hero-field-opacity', opacity);
    fallback?.style.setProperty('--hero-field-opacity', opacity);
    const visible = progress < .999;
    if (visible !== fieldVisible) {
      fieldVisible = visible;
      stage.dispatchEvent(new Event('fieldvisibilitychange'));
    }
  }
  function tick(time) {
    frame = 0;
    const target = targetProgress();
    const dt = lastTime ? Math.min(.05, (time - lastTime) * .001) : 1 / 60;
    lastTime = time;
    // Dampen the scene, never the user's actual scroll position.
    const next = current + (target - current) * (1 - Math.exp(-dt * 13));
    paint(Math.abs(next - target) < .0005 ? target : next);
    if (current !== target) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  }
  function schedule() {
    if (!frame && Math.abs(targetProgress() - current) > .00001) frame = requestAnimationFrame(tick);
  }
  function resize() { measure(); schedule(); }
  measure();
  paint(targetProgress());
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pageshow', resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
  // Wheel, trackpad, touch, keyboard and scrollbar all remain browser-native.
  // Only an explicit click on a navigation anchor invokes CSS smooth scrolling.
}

function initReveals() {
  const sections = document.querySelectorAll('.reveal, .reveal-item');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    sections.forEach((section) => section.classList.add('visible'));
    return;
  }
  sections.forEach((section) => section.classList.add('reveal-enabled'));
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0, rootMargin: '0px 0px -5% 0px' });
  sections.forEach((section) => observer.observe(section));
}

function initDiscordCopy() {
  const button = document.querySelector('#discordButton');
  const status = document.querySelector('#discordStatus');
  if (!button || !status) return;
  let resetTimer;
  button.addEventListener('click', async () => {
    const username = button.dataset.value;
    try {
      await navigator.clipboard.writeText(username);
      button.querySelector('span').textContent = `Copied: ${username}`;
      button.classList.add('copied');
      status.textContent = 'Discord username copied to clipboard.';
      clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        button.querySelector('span').textContent = 'Discord';
        button.classList.remove('copied');
      }, 1800);
    } catch {
      status.textContent = `Discord username: ${username}`;
      window.prompt('Copy my Discord username:', username);
    }
  });
}

createFallbackFlowers();
initHeroTransition();
initSidePetals();
initReveals();
initDiscordCopy();
initShowcase();
document.querySelector('#currentYear').textContent = new Date().getFullYear();
initFlowerField({ reducedMotion }).catch((error) => {
  console.warn('3D flower field unavailable; using static fallback.', error);
  document.querySelector('#flowerField')?.remove();
});
