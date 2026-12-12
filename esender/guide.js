// Return to the same instruction after switching apps or languages.
const guide = document.querySelector('.walk');
const key = 'esender-open';
const alternate = document.querySelector('nav [hreflang]:not([aria-current])');
const steps = [...guide.querySelectorAll('.frame')];
function followLink() {
  const match = steps.find(step => '#' + step.id === location.hash);
  if (match || location.hash === '#esender') {
    guide.open = true;
    (match || guide).scrollIntoView();
  }
}
try {
  guide.open = sessionStorage.getItem(key) === '1';
} catch {}
guide.addEventListener('toggle', () => {
  try { sessionStorage.setItem(key, guide.open ? '1' : '0'); } catch {}
  if (!guide.open && /^(#step-\d+|#esender)$/.test(location.hash)) {
    history.replaceState(null, '', location.pathname + location.search);
  }
});
alternate.addEventListener('click', () => {
  const current = steps.find(step => step.getBoundingClientRect().bottom > 40);
  alternate.hash = guide.open && current && current.getBoundingClientRect().top < innerHeight ? current.id : '';
});
document.querySelector('a[href="#esender"]').addEventListener('click', () => {
  guide.open = true;
});
addEventListener('hashchange', followLink);
followLink();
let wasOpen;
addEventListener('beforeprint', () => { wasOpen = guide.open; guide.open = true; });
addEventListener('afterprint', () => { guide.open = wasOpen; });
