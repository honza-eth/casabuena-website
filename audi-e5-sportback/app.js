const $ = (selector) => document.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* Smyčka v úvodu: běží jen na obrazovce, respektuje omezení pohybu a dá se zastavit. */
const loop = $('.hero__film');
const toggle = $('.hero__toggle');
let loopWanted = !matchMedia('(prefers-reduced-motion: reduce)').matches;

const labelToggle = () => {
  toggle.classList.toggle('is-paused', loop.paused);
  toggle.setAttribute('aria-label', loop.paused ? 'Spustit video na pozadí' : 'Pozastavit video na pozadí');
};
loop.addEventListener('play', labelToggle);
loop.addEventListener('pause', labelToggle);
labelToggle();

const playLoop = () => loop.play().catch(() => {});
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && loopWanted) playLoop();
  else loop.pause();
}).observe(loop);

toggle.addEventListener('click', () => {
  loopWanted = loop.paused;
  if (loopWanted) playLoop();
  else loop.pause();
});


/* Walkaround: bez JS má nativní ovládání, s JS začíná vlastním tlačítkem. */
const film = $('.film video');
const cover = $('.film__play');
const chapters = $$('.chapters button');

film.controls = false;
cover.hidden = false;

$$('[data-play]').forEach((trigger) => trigger.addEventListener('click', () => {
  cover.hidden = true;
  film.controls = true;
  if (trigger.dataset.play) {
    film.currentTime = Number(trigger.dataset.play);
    film.scrollIntoView({ block: 'nearest' });
  }
  film.play().catch(() => {});
}));

film.addEventListener('timeupdate', () => {
  const current = chapters.findLast((chapter) => film.currentTime >= chapter.dataset.play);
  chapters.forEach((chapter) => chapter.setAttribute('aria-current', chapter === current));
});


/* Prohlížeč fotografií: <dialog> řeší Esc, fokus i překrytí stránky. */
const box = $('.lightbox');
const boxImage = $('.lightbox img');
let plates = [];
let index = 0;

const show = (next) => {
  index = (next + plates.length) % plates.length;
  const plate = plates[index];
  boxImage.src = plate.href;
  boxImage.alt = plate.querySelector('img').alt;
  $('.lightbox__text').textContent = plate.closest('figure').querySelector('figcaption').textContent;
  $('.lightbox__count').textContent = `${index + 1} / ${plates.length}`;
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
  else if (target.matches('.lightbox, .lightbox__close')) box.close();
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
