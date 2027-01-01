// The slipper on Home. Scrolling pulls it off the foot, and it lands as the P of the name.
// Everything is measured in the units of the logo: the P is 700 tall and starts at 0, 0.
const WIDTH = 4394, TOP = -100;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const part = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; };

export function slipper(pin) {
  const act = pin.querySelector('.act'), svg = pin.querySelector('svg'), shoe = svg.querySelector('.shoe'), leg = svg.querySelector('.leg');
  let at = null, frame = 0;

  // The foot as points, so that it can bend at the ankle
  const lines = [...leg.children].map(path => {
    const long = path.getTotalLength(), n = Math.ceil(Math.max(24, long / 14));
    return { path, points: Array.from({ length: n + 1 }, (_, i) => path.getPointAtLength(long * i / n)) };
  });
  function bend(angle) {
    for (const { path, points } of lines) path.setAttribute('d', 'M' + points.map(({ x, y }) => {
      const t = clamp((y + 900) / 580), a = -angle * t * t * (3 - 2 * t), dx = x - 625, dy = y + 450;   // the leg stays straight, the toes turn the most
      return (625 + dx * Math.cos(a) - dy * Math.sin(a)).toFixed(1) + ' ' + (dx * Math.sin(a) + dy * Math.cos(a) - 450).toFixed(1);
    }).join('L'));
  }

  function draw(p) {
    const unit = svg.clientWidth / WIDTH;
    const room = (svg.getBoundingClientRect().top - act.getBoundingClientRect().top) / unit;   // free height above the name
    const size = Math.max(.3, Math.min(room * .9 / 1000, WIDTH * .94 / 1180));
    const x = Math.max(WIDTH * .02, (WIDTH - 1180 * size) / 2), y = TOP - 70 * size;           // where the sole rests at the start

    // The foot slides back out of the slipper, points its toes, then goes up a little
    const out = part(p, .04, .46), up = part(p, .4, .95);
    const lean = -5 * Math.sin(Math.PI * (out + up) / 2), hop = 70 * Math.sin(Math.PI * out / 2) + 110 * up;
    bend(.45 * part(p, .22, .62));
    leg.setAttribute('transform', `translate(${x} ${y}) scale(${size}) translate(${450 * out} ${-hop}) rotate(${lean} 200 -190)`);

    // The slipper stands up on its heel and shrinks to the size of a letter
    const go = part(p, .36, .94), aside = part(p, .36, .8), down = part(p, .5, .94), s = size + (1 - size) * go;   // aside first, so it clears the letters
    const x0 = x + 350 * size, y0 = y - 268 * size;
    const turn = -90 * (1 - go), a = turn * Math.PI / 180;
    const cx = Math.max(x0 + (268 - x0) * aside, s * (268 * Math.cos(a) - 350 * Math.sin(a)));   // never past the left edge of the name
    const cy = y0 + (350 - y0) * down - Math.sin(Math.PI * go) * room * .1;
    shoe.setAttribute('transform', `translate(${cx} ${cy}) rotate(${turn}) scale(${s}) translate(-268 -350)`);
  }

  function step() {
    frame = 0;
    if (!svg.clientWidth) return;
    const to = clamp((parseFloat(getComputedStyle(act).top) - pin.getBoundingClientRect().top) / (pin.offsetHeight - act.offsetHeight));
    at = at === null || Math.abs(to - at) < .001 ? to : at + (to - at) * .2;                    // softens the steps of a mouse wheel
    draw(at);
    if (at !== to) wake();
  }
  const wake = () => { frame ||= requestAnimationFrame(step); };

  pin.classList.add('live');
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(() => { at = null; wake(); }).observe(act);
}
