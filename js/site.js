const C = window.ISSUE_TURIN || {}, issues = C.issues || {};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nice = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const first = Object.keys(issues).sort()[0] || '01', next = issues[first] || {};

/* Details from config.js. An empty one shows a dashed placeholder. */
const missing = (el, text) => { el.classList.add('missing'); el.textContent = `[${text}]`; };
for (const el of $$('[data-link]')) {
  const k = el.dataset.link, v = (C[k] || '').trim(), name = { email: 'Email', instagram: 'Instagram', tiktok: 'TikTok' }[k];
  if (!v) { missing(el, `${name} ${k === 'email' ? 'address' : 'link'} to add`); continue; }
  el.href = k === 'email' ? 'mailto:' + v : v;
  if (k === 'email') el.textContent = v;
}
for (const el of $$('[data-text]')) { const v = C[el.dataset.text]; if (v) el.textContent = v; else el.innerHTML = '<span class="missing"></span>', missing(el.firstChild, el.dataset.missing); }
for (const el of $$('[data-date]')) { const v = next[el.dataset.date]; if (v) el.textContent = nice(v); else missing(el, 'Date to add'); }
$('[data-form-service]').textContent = C.formEndpoint
  ? `Applications reach us through a form service (${new URL(C.formEndpoint).hostname}).`
  : 'Applications reach us by email.';

/* Countdown */
let published = false;
function tick() {
  let text = 'Issue 01 is on its way.';
  if (next.release) {
    const left = new Date(next.release + 'T00:00:00+01:00') - Date.now();
    const m = Math.floor(left / 6e4), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
    const n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
    text = published ? `${next.title} is out.` : left > 0 ? `${n(d, 'day')}, ${n(h, 'hour')} and ${n(m % 60, 'minute')} to ${next.title}.` : `${next.title} is nearly here.`;
  }
  $$('[data-countdown]').forEach(e => { if (e.textContent !== text) e.textContent = text; });
}
tick(); setInterval(tick, 5000);

/* Headline: every line is stretched to the same width, using the font's own widths */
const h1 = $('.fit');
function fit(k = 1) {
  const room = h1.clientWidth; if (!room) return;
  for (const s of h1.children) {
    s.style.transform = '';
    let a = 50, b = 150;
    for (let i = 0; i < 9; i++) { const m = (a + b) / 2; s.style.fontStretch = m + '%'; s.offsetWidth > room ? b = m : a = m; }
    s.style.fontStretch = 50 + (a - 50) * k + '%';
    if (s.offsetWidth > room) s.style.transform = `scaleX(${room / s.offsetWidth})`;
  }
}
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.fonts.load('900 100px Anybody', 'Turin').finally(() => {
  if (still || !h1.clientWidth) fit(); else {
    const t0 = performance.now();
    (function grow(t) { const p = Math.min(1, Math.max(0, t - t0) / 900); fit(1 - (1 - p) ** 4); if (p < 1) requestAnimationFrame(grow); })(t0);
  }
  let w = h1.clientWidth;
  new ResizeObserver(() => { if (h1.clientWidth !== w) { w = h1.clientWidth; fit(); } }).observe(h1);
});

/* The reader */
document.body.append($('#book-ui').content.cloneNode(true));
const box = $('.book'), stage = $('.stage'), plain = $('.plain'), out = $('output', box), range = $('input', box);
const btn = n => $(`[data-do=${n}]`, box);
let book, source, pdf, isPlain = false;
const found = [];                                        // issues that have a PDF

const exists = async url => { try { const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' }); return r.ok && !/html/.test(r.headers.get('content-type') || ''); } catch { return false; } };
async function look() {
  for (let i = 1; i < 100; i++) {
    const n = String(i).padStart(2, '0'), url = `issues/issue-${n}.pdf`;
    if (!await exists(url)) break;
    found.push({ n, url, ...issues[n] });
  }
}
function status({ label, page, last, first, end, zoom }) {
  out.textContent = label; range.max = last; range.value = page;
  btn('prev').disabled = first; btn('next').disabled = end;
  btn('out').disabled = zoom <= 1; btn('in').disabled = zoom >= 4;
}
async function load(issue) {
  const title = `Issue ${issue.n}${issue.title ? ', ' + issue.title : ''}`;
  $('[data-issue-title]').textContent = title;
  $('[data-issue-line]').textContent = issue.line || '';
  $('[data-issue-note]').textContent = issue.sample
    ? `Sample pages, to try the book.${next.release ? ` The real issue is planned for ${nice(next.release)}.` : ''}`
    : issue.url ? 'Free to read and download.' : `Planned for ${next.release ? nice(next.release) : 'soon'}.`;
  const dl = btn('download'); dl.hidden = !issue.url; if (issue.url) dl.href = issue.url;
  $$('[data-picker] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === issue.n));
  try {
    pdf ||= await import('./pdf.js');
    source = issue.url ? await pdf.openPdf(issue.url) : pdf.blankMagazine(title);
  } catch (e) {
    console.error(e);
    $('.load').innerHTML = issue.url ? 'The reader could not open this file. <a>Open the PDF</a>' : 'The magazine could not be shown.';
    const a = $('.load a'); if (a) a.href = issue.url;
    return;
  }
  if (isPlain) return showPlain();
  try {
    if (!book) {
      const { Book } = await import('./book.js');
      book = new Book(stage, { onChange: status });
      book.onLost = () => showPlain(true);
      book.hero = box.closest('[data-slot]')?.dataset.slot === 'home';
    }
    await document.fonts.load('900 40px Anybody', 'Issue');
    book.spineText = `Issue Turin  ${issue.n}  ${issue.title || ''}`;
    await book.open(source);
    $('.load')?.remove();
  } catch (e) { console.warn('3D not available, using the simple view', e); showPlain(true); }
}

/* Simple view: flat pages side by side. Also used when 3D cannot start. */
let watch;
function showPlain(forced) {
  isPlain = true; stage.hidden = true; plain.hidden = false; plain.replaceChildren(); watch?.disconnect();
  btn('plain').textContent = '3D view'; btn('plain').hidden = !!forced;
  btn('in').hidden = btn('out').hidden = btn('one').hidden = true;
  plain.style.setProperty('--ar', source.ratio);
  const src = source;
  watch = new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting || e.target.done) return; e.target.done = true;
    e.target.append(await src.draw(+e.target.dataset.p, Math.min(1400, e.target.clientWidth * Math.min(2, devicePixelRatio))));
  }), { root: plain, rootMargin: '0px 100%' });
  for (let i = 1; i <= src.count; i++) { const d = document.createElement('div'); d.dataset.p = i; d.setAttribute('aria-label', 'Page ' + i); plain.append(d); watch.observe(d); }
  plain.scrollLeft = 0; plainStatus();
}
function plainAt() { const mid = plain.scrollLeft + plain.clientWidth / 2; let n = 1;
  for (const d of plain.children) if (d.offsetLeft - plain.offsetLeft <= mid) n = +d.dataset.p; return n; }
function plainStatus() { if (!isPlain) return; const p = plainAt(), last = source.count; status({ label: `${p} / ${last}`, page: p, last, first: p === 1, end: p === last, zoom: 1 }); }
const plainGo = n => plain.children[Math.min(source.count, Math.max(1, n)) - 1]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still ? 'auto' : 'smooth' });
plain.addEventListener('scroll', plainStatus, { passive: true });

const act = {
  prev: () => isPlain ? plainGo(plainAt() - 1) : book?.prev(),
  next: () => isPlain ? plainGo(plainAt() + 1) : book?.next(),
  in: () => book?.setZoom(book.zoomTo * 1.5), out: () => book?.setZoom(book.zoomTo / 1.5),
  async full() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (box.classList.contains('max')) return box.classList.remove('max');
    try { await box.requestFullscreen(); } catch { box.classList.add('max'); }   // iPhone has no real full screen
  },
  one() {
    if (!book) return;
    book.onePage = !book.onePage; box.classList.toggle('one', book.onePage);
    btn('one').textContent = book.onePage ? 'Two pages' : 'One page'; book.resize(); book.tell();
  },
  plain() {
    if (!source) return;
    if (!isPlain) return showPlain();
    isPlain = false; plain.hidden = true; stage.hidden = false; btn('plain').textContent = 'Simple view'; btn('in').hidden = btn('out').hidden = btn('one').hidden = false;
    if (book) { book.resize(); book.tell(); }
  }
};
box.addEventListener('click', e => { const b = e.target.closest('button[data-do]'); if (b) act[b.dataset.do](); });
range.addEventListener('input', () => isPlain ? plainGo(+range.value) : book?.go(+range.value));
addEventListener('keydown', e => {
  if (!box.closest('.on') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); act.next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); act.prev(); }
  else if (e.key === 'Escape') box.classList.remove('max');
});

/* Pages of the site: #home, #join, #issues, #about, #partners, #privacy */
document.documentElement.classList.add('js');
function route(e) {
  let v = location.hash.slice(1); if (v === 'main') return;
  if (!$(`[data-view="${CSS.escape(v)}"]`)) v = 'home';
  $$('.view').forEach(s => s.classList.toggle('on', s.dataset.view === v));
  $$('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = v === 'home' ? 'Issue Turin' : `${{ join: 'Join', issues: 'Issues', about: 'About', partners: 'Partners', privacy: 'Privacy and credits' }[v]} | Issue Turin`;
  const slot = $(`[data-slot="${v}"]`);
  if (slot && box.parentNode !== slot) { box.classList.remove('max'); slot.append(box); if (book) { book.hero = v === 'home'; book.setZoom(1); book.resize(); } }
  if (v === 'home') fit();
  if (e) { scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
}
addEventListener('hashchange', route); route();

/* Join form */
const form = $('#join-form'), say = $('.status', form);
form.addEventListener('submit', async e => {
  e.preventDefault();
  const bad = [...form.elements].filter(f => f.willValidate && !f.checkValidity());
  [...form.elements].forEach(f => f.name && f.setAttribute('aria-invalid', bad.includes(f)));
  if (bad.length) {
    say.textContent = { name: 'Add your name.', email: 'Add a complete email address.', portfolio: 'Add a link to your work.', discipline: 'Add your discipline.', privacy_consent: 'Tick the privacy box to send the application.' }[bad[0].name];
    return bad[0].focus();
  }
  const data = new FormData(form);
  if (C.formEndpoint) {
    say.textContent = 'Sending your application.';
    try {
      const r = await fetch(C.formEndpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!r.ok) throw r.status;
      form.reset(); say.textContent = 'Application sent. We will reply by email.';
    } catch { say.textContent = 'The application was not sent. Check your connection and try again' + (C.email ? `, or write to ${C.email}.` : '.'); }
  } else if (C.email) {
    const body = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\nPortfolio: ${data.get('portfolio')}\nDiscipline: ${data.get('discipline')}\nPrivacy consent: yes`;
    location.href = `mailto:${C.email}?subject=${encodeURIComponent('Join Issue Turin')}&body=${encodeURIComponent(body)}`;
    say.textContent = `Your email app opens with the application written. Press send there.\nIf nothing opens, write to ${C.email}.`;
  } else say.textContent = 'Not sent: this form is not connected yet. [Email address to add]';
});

/* Start */
await look();
published = found.some(f => f.n === first); tick();
if (found.length > 1) {
  const p = $('[data-picker]'); p.hidden = false;
  for (const f of [...found].reverse()) { const b = document.createElement('button'); b.className = 'btn'; b.dataset.n = f.n; b.textContent = `Issue ${f.n}${f.title ? ', ' + f.title : ''}`; b.onclick = () => load(f); p.append(b); }
}
load(found.at(-1) || { n: first, ...next, sample: !!C.samplePdf, url: C.samplePdf || '' });
window.issueTurinBook = () => book;
