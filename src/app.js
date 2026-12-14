import { initShowcase } from './showcase.js?v=13';
import { initFlowerField } from './flowerField.js?v=15';

const motion = matchMedia('(prefers-reduced-motion: reduce)');

function initNavigation() {
  const header = document.querySelector('.site-header');
  const menu = header.querySelector('.menu');
  const links = [...header.querySelectorAll('nav a')];
  const sections = links.map(a => document.querySelector(a.hash));
  menu.hidden = false;
  header.classList.add('enhanced');
  function expand(open) {
    menu.setAttribute('aria-expanded', String(open));
    header.classList.toggle('expanded', open);
  }
  menu.addEventListener('click', () => expand(!header.classList.contains('expanded')));
  let lastJump = -Infinity;
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) expand(false);
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // Overlapping native smooth scrolls can finish on the previous anchor in Chromium.
    // Let the browser update focus and history, then confirm the final destination.
    if (!motion.matches && e.timeStamp - lastJump < 1000) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (location.hash === link.hash) document.getElementById(link.hash.slice(1))?.scrollIntoView();
      }));
    }
    lastJump = e.timeStamp;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('expanded')) {
      expand(false);
      menu.focus();
    }
  });
  header.addEventListener('focusout', e => {
    if (!header.contains(e.relatedTarget)) expand(false);
  });
  matchMedia('(max-width:760px)').addEventListener('change', () => expand(false));
  let active;
  function refresh() {
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const index = bottom ? links.length - 1 :
      sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .42);
    header.classList.toggle('scrolled', scrollY > 40);
    if (index === active) return;
    active = index;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', refresh, { passive: true });
  addEventListener('resize', refresh);
  document.querySelectorAll('details').forEach(index => index.addEventListener('toggle', refresh));
  refresh();
}

function initReveals() {
  if (motion.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('waiting');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -3% 0px' });
  for (const element of document.querySelectorAll('.reveal,.reveal-item')) {
    element.classList.add('waiting');
    observer.observe(element);
  }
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

initNavigation();
initDiscordCopy();
initShowcase();
initReveals();
document.querySelector('#currentYear').textContent = new Date().getFullYear();
initFlowerField(motion);
