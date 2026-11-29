// Decorative continuation of the hero, independent of WebGL.
export function initSidePetals() {
  const work = document.querySelector('.page-shell');
  if (!work || !('IntersectionObserver' in window)) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'side-petals';
  layer.setAttribute('aria-hidden', 'true');
  const rand = (min, max) => min + Math.random() * (max - min);
  for (const side of ['left', 'right']) {
    const rail = document.createElement('div');
    rail.className = `petal-rail petal-rail--${side}`;
    for (let i = 0; i < 9; i++) {
      const petal = document.createElement('span');
      const duration = rand(12, 22);
      petal.className = 'side-petal';
      const vars = {
        x: `${rand(15, 80).toFixed(1)}%`,
        size: `${rand(7, 17).toFixed(1)}px`,
        duration: `${duration.toFixed(2)}s`,
        delay: `${(-rand(0, duration)).toFixed(2)}s`,
        drift: `${(rand(5, 23) * (side === 'left' ? -1 : 1)).toFixed(1)}px`,
        turn: `${rand(280, 400).toFixed(1)}deg`,
        alpha: rand(.22, .58).toFixed(2),
        hue: `${rand(340, 359).toFixed(1)}deg`,
      };
      Object.entries(vars).forEach(([key, value]) => petal.style.setProperty(`--${key}`, value));
      rail.append(petal);
    }
    layer.append(rail);
  }
  document.body.append(layer);
  let inView = false;
  const sync = () => layer.classList.toggle('active', inView && !document.hidden && !motion.matches);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }, { rootMargin: '0px 0px -35% 0px', threshold: 0 });
  observer.observe(work);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
}
