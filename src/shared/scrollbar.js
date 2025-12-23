const SMALLEST = 16; // px, the snowball at the top of the page
const LARGEST = 40; // at the bottom

/**
 * A scrollbar where a snowball rolls down the page and grows. The native one is hidden only while this one works;
 * wheel, touch and keyboard scrolling stay native, so the ball is hidden from assistive technology.
 */
export function createScrollbar() {
  const scroller = document.documentElement;
  const rail = document.createElement('div');
  rail.className = 'roll';
  rail.setAttribute('aria-hidden', 'true');
  const ball = document.createElement('span');
  ball.className = 'roll__ball';
  rail.append(ball);
  document.body.append(rail);
  scroller.classList.add('has-roll');
  let grabbedAt = 0;

  const range = () => scroller.scrollHeight - scroller.clientHeight;
  const way = () => rail.clientHeight - LARGEST;

  function update() {
    const length = range();
    rail.hidden = length < 2;
    if (rail.hidden) return;
    const share = Math.min(1, Math.max(0, scroller.scrollTop / length));
    const size = SMALLEST + (LARGEST - SMALLEST) * share;
    rail.style.setProperty('--roll-size', `${size}px`);
    rail.style.setProperty('--roll-place', `${share * way() + (LARGEST - size) / 2}px`);
    rail.style.setProperty('--roll-turn', `${(share * way() * 2) / size}rad`);
  }

  function follow({ clientY }) {
    const place = clientY - rail.getBoundingClientRect().top - LARGEST / 2 - grabbedAt;
    scroller.scrollTo({ top: (place / way()) * range(), behavior: 'instant' });
  }

  rail.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const box = ball.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    grabbedAt = Math.abs(event.clientY - middle) < LARGEST / 2 ? event.clientY - middle : 0;
    rail.setPointerCapture(event.pointerId);
    rail.classList.add('is-grabbed');
    follow(event);
  });
  rail.addEventListener('pointermove', (event) => rail.hasPointerCapture(event.pointerId) && follow(event));
  rail.addEventListener('lostpointercapture', () => rail.classList.remove('is-grabbed'));
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  new ResizeObserver(update).observe(document.body);
  update();
}
