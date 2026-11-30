const slides = [...document.querySelectorAll('.slide')];
const nav = document.querySelector('nav');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const position = document.querySelector('#position');
let current = 0;

function show(index) {
  current = Math.max(0, Math.min(index, slides.length - 1));
  slides.forEach((slide, number) => { slide.hidden = number !== current; });
  position.value = `${current + 1} / ${slides.length}`;
  previous.disabled = current === 0;
  next.disabled = current === slides.length - 1;
  window.scrollTo(0, 0);
}

previous.addEventListener('click', () => show(current - 1));
next.addEventListener('click', () => show(current + 1));
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const targets = { ArrowLeft: current - 1, ArrowRight: current + 1, PageUp: current - 1,
    PageDown: current + 1, Home: 0, End: slides.length - 1 };
  if (!Object.hasOwn(targets, event.key)) return;
  event.preventDefault();
  show(targets[event.key]);
});

nav.hidden = false;
show(Math.max(0, slides.findIndex(slide => '#' + slide.id === location.hash)));
