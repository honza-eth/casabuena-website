const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (x) => Math.max(0, Math.min(1, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;


/* ---------- Posun stránky ----------
   Každý [data-scrub] dostává průběh 0 až 1 ve vlastnosti --p, vzhled řeší CSS.
   exit: sekce odjíždí nahoru, stick: připíchnutá sekce, line: čtecí linka v seznamu, pass: průlet obrazovkou. */
const header = $('.top');
const zones = $$('main > [data-tone], .close');
const links = $$('.nav a').map((link) => [link, $(link.hash)]);
const stops = $$('.path li');
const pinned = matchMedia('(min-width: 820px) and (min-height: 560px) and (orientation: landscape)'); // stejná podmínka jako v CSS
const scrubs = calm ? [] : $$('[data-scrub]').map((el) => ({ el, mode: el.dataset.scrub, now: null, goal: 0 }));

const progress = {
  exit: (r) => -r.top / r.height,
  stick: (r, vh) => (pinned.matches ? -r.top / (r.height - vh) : 1),
  line: (r, vh) => (vh * .62 - r.top) / r.height,
  pass: (r, vh) => (vh - r.top) / (vh + r.height),
};

let frame = 0;
let stale = true;
let before = 0;

function tick(time) {
  let moving = false;
  if (stale) {
    stale = false;
    // Nejdřív se jen čte rozvržení, teprve potom zapisuje.
    const vh = innerHeight;
    const top = (el) => el.getBoundingClientRect().top;
    for (const s of scrubs) s.goal = clamp(progress[s.mode](s.el.getBoundingClientRect(), vh));
    const zone = zones.findLast((el) => top(el) <= 32) ?? zones[0];
    const current = links.findLast(([, section]) => top(section) <= vh * .4)?.[0];
    const lit = stops.map((li) => top(li) < vh * .6);
    const read = scrollY / Math.max(1, document.documentElement.scrollHeight - vh);

    // Připíchnutý rám stojí zpočátku na papíru, záhlaví ztmavne až s ním.
    const opening = scrubs.find((s) => s.el === zone && s.mode === 'stick');
    header.dataset.tone = opening && opening.goal < .54 ? 'light' : zone.dataset.tone;
    header.classList.toggle('solid', scrollY > 40);
    header.style.setProperty('--scroll-progress', clamp(read).toFixed(4));
    links.forEach(([link]) => link.setAttribute('aria-current', link === current));
    stops.forEach((li, i) => li.classList.toggle('lit', lit[i]));
  }
  const ease = 1 - Math.exp(-Math.min(64, time - before) / 85);
  before = time;
  for (const s of scrubs) {
    if (s.now === s.goal) continue;
    s.now = s.now === null ? s.goal : s.now + (s.goal - s.now) * ease;
    if (Math.abs(s.goal - s.now) < .0006) s.now = s.goal; else moving = true;
    s.el.style.setProperty('--p', s.now.toFixed(4));
  }
  frame = moving || stale ? requestAnimationFrame(tick) : 0;
}

function wake() {
  stale = true;
  if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); }
}
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', wake);
new ResizeObserver(wake).observe(document.body);

// Nadpisy a rámy se odhalí jednou, výkresy běží jen na obrazovce.
const reveal = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
  if (!isIntersecting) return;
  target.classList.add('in');
  reveal.unobserve(target);
}), { threshold: .15 });
$$('.rise, .open').forEach((el) => reveal.observe(el));

const drawings = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
  target.classList.toggle('play', isIntersecting);
}), { threshold: .3 });
$$('.fx').forEach((el) => drawings.observe(el));

const menu = $('.nav');
menu.addEventListener('click', ({ target }) => {
  if (target.closest('a') && menu.matches(':popover-open')) menu.hidePopover();
});


/* ---------- Smyčka v úvodu ---------- */
const loop = $('.hero-film');
const toggle = $('.hero-toggle');
let loopWanted = !calm;

const labelToggle = () => {
  toggle.classList.toggle('is-paused', loop.paused);
  toggle.setAttribute('aria-label', loop.paused ? 'Spustit video na pozadí' : 'Pozastavit video na pozadí');
};
loop.addEventListener('play', labelToggle);
loop.addEventListener('pause', labelToggle);

const playLoop = () => loop.play().catch(() => {});
new IntersectionObserver(([{ isIntersecting }]) => {
  if (isIntersecting && loopWanted) playLoop(); else loop.pause();
  labelToggle();
}).observe($('.hero'));

toggle.addEventListener('click', () => {
  loopWanted = loop.paused;
  if (loopWanted) playLoop(); else loop.pause();
});


/* ---------- Dva filmy ----------
   Bez JS jsou oba filmy pod sebou s nativním ovládáním. */
const films = $$('.film').map((panel) => {
  const video = $('video', panel);
  const cover = $('.cover', panel);
  const chapters = $$('.chapters button', panel);
  const starts = chapters.map((chapter) => Number(chapter.dataset.t));
  video.controls = false;

  const play = (from) => {
    cover.hidden = true;
    video.controls = true;
    if (from !== undefined) {
      const seek = () => { video.currentTime = from; };
      if (video.readyState) seek(); else video.addEventListener('loadedmetadata', seek, { once: true });
    }
    video.play().catch(() => {});
  };
  cover.addEventListener('click', () => { play(); video.focus({ preventScroll: true }); });
  chapters.forEach((chapter, i) => chapter.addEventListener('click', () => {
    play(starts[i]);
    video.scrollIntoView({ block: 'nearest' });
  }));

  video.addEventListener('timeupdate', () => {
    const time = video.currentTime;
    const now = starts.findLastIndex((start) => time >= start - .05);
    chapters.forEach((chapter, i) => {
      chapter.setAttribute('aria-current', i === now);
      const end = starts[i + 1] ?? video.duration;
      chapter.style.setProperty('--c', i === now ? clamp((time - starts[i]) / (end - starts[i])).toFixed(3) : 0);
    });
  });
  return { panel, video, play };
});

const tabs = $$('.tab');
function selectFilm(id) {
  films.forEach(({ panel, video }) => {
    panel.hidden = panel.id !== id;
    if (panel.hidden) video.pause();
  });
  tabs.forEach((tab) => {
    const on = tab.getAttribute('aria-controls') === id;
    tab.setAttribute('aria-selected', on);
    tab.tabIndex = on ? 0 : -1;
  });
  return films.find(({ panel }) => panel.id === id);
}
selectFilm(films[0].panel.id);

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectFilm(tab.getAttribute('aria-controls')));
  tab.addEventListener('keydown', ({ key }) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    selectFilm(next.getAttribute('aria-controls'));
    next.focus();
  });
});

$$('[data-film]').forEach((link) => link.addEventListener('click', (event) => {
  event.preventDefault();
  const { video, play } = selectFilm(link.dataset.film);
  play(0);
  video.scrollIntoView({ block: 'center' });
  video.focus({ preventScroll: true });
}));


/* ---------- Důkaz vozu ----------
   Špendlík na fotografii a bod v seznamu sdílejí data-pin. Najetí nebo fokus zvýrazní oba, klepnutí výběr podrží.
   Vůz bez reálné fotografie sekci nemá, proto $$. */
$$('.proof').forEach((proof) => {
  const stage = $('.proof-stage', proof);
  let held;

  const mark = (pin) => {
    $$('[data-pin]', proof).forEach((el) => el.classList.toggle('on', el.dataset.pin === pin));
    stage.classList.toggle('is-lit', Boolean(pin));
    if (!pin) return;
    const { left, top } = $(`.pin[data-pin="${pin}"]`, proof).style;
    stage.style.setProperty('--x', left);
    stage.style.setProperty('--y', top);
  };
  const pinAt = ({ target }) => target.closest('[data-pin]')?.dataset.pin;

  proof.addEventListener('pointerover', (event) => mark(pinAt(event) ?? held));
  proof.addEventListener('pointerleave', () => mark(held));
  proof.addEventListener('focusin', (event) => mark(pinAt(event) ?? held));
  proof.addEventListener('focusout', () => mark(held));
  proof.addEventListener('click', (event) => {
    const pin = pinAt(event);
    if (!pin) return;
    held = held === pin ? undefined : pin;
    mark(held);
    if (held && event.target.matches('.pin')) $(`.points [data-pin="${pin}"]`, proof).scrollIntoView({ block: 'nearest' });
  });
});


/* ---------- Prohlížeč fotografií ----------
   <dialog> řeší Esc, fokus i překrytí stránky. */
const box = $('.lightbox');
const boxImage = $('img', box);
let plates = [];
let index = 0;

const show = (next) => {
  index = (next + plates.length) % plates.length;
  const plate = plates[index];
  const caption = $('figcaption', plate.closest('figure'));
  const two = (n) => String(n).padStart(2, '0');
  boxImage.src = plate.href;
  boxImage.alt = $('img', plate).alt;
  $('.lightbox-text').textContent = (caption.lastElementChild ?? caption).textContent;
  $('.lightbox-count').textContent = `${two(index + 1)} / ${two(plates.length)}`;
};

$$('a[data-plate]').forEach((plate) => plate.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  plates = $$('a[data-plate]', plate.closest('section'));
  box.classList.toggle('is-single', plates.length === 1);
  show(plates.indexOf(plate));
  box.showModal();
}));

box.addEventListener('click', ({ target }) => {
  if (target.dataset.step) show(index + Number(target.dataset.step));
  else if (target.matches('.lightbox, .lightbox-close')) box.close();
});
box.addEventListener('keydown', ({ key }) => {
  if (key === 'ArrowLeft') show(index - 1);
  if (key === 'ArrowRight') show(index + 1);
});

let touchX = null;
box.addEventListener('touchstart', ({ touches }) => {
  touchX = touches.length === 1 ? touches[0].clientX : null;
}, { passive: true });
box.addEventListener('touchend', ({ changedTouches }) => {
  if (touchX === null || visualViewport.scale > 1.05) return;
  const distance = changedTouches[0].clientX - touchX;
  if (Math.abs(distance) > 48) show(index - Math.sign(distance));
}, { passive: true });
