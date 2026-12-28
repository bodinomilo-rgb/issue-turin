// Private editor. It reads and writes the site's files through the GitHub API.
// The key stays in this browser and is only sent to api.github.com.
const OWNER = 'bodinomilo-rgb', REPO = 'issue-turin', BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const $ = s => document.querySelector(s), KEY = 'issue-turin-key', DRAFT = 'issue-turin-draft';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const store = (box, k, v) => { try { return v === undefined ? box.getItem(k) : v === null ? box.removeItem(k) : box.setItem(k, v); } catch { return null; } };

/* ---------- what can be edited ---------- */
const T = (k, label, hint) => ({ k, label, hint, type: 'text' });
const A = (k, label, hint) => ({ k, label, hint, type: 'area' });
const pairs = (k, label, add) => ({ k, label, type: 'list', add, blank: { label: '', text: '' }, name: 'label', fields: [T('label', 'Titolo'), A('text', 'Testo')] });
const TOKENS = '{due} diventa la data di consegna, {release} la data di uscita. Una riga vuota separa i paragrafi.';
const TABS = [
  ['Rivista', [
    { k: 'issues.list', label: 'Numeri', type: 'list', add: 'Aggiungi un numero', name: 'title', blank: { number: '', title: '', line: '', release: '', due: '' }, issue: true, fields: [
      T('title', 'Titolo'), T('line', 'Frase'), { k: 'due', label: 'Consegna pagine degli autori', type: 'date' }, { k: 'release', label: 'Data di uscita', type: 'date' }, { type: 'pdf', label: 'PDF della rivista' }] },
    { k: 'issues.sample', label: 'Mostra il libro di prova finché non c\'è un PDF vero', type: 'check' }]],
  ['Home', [
    A('home.headline', 'Titolo grande', 'Ogni riga viene allargata per riempire lo spazio. Meglio 2 o 3 righe corte.'),
    A('home.bio', 'Bio'), T('home.themeTitle', 'Titolo del tema'), A('home.themeText', 'Testo del tema', TOKENS),
    T('home.joinTitle', 'Titolo invito'), A('home.joinText', 'Testo invito', TOKENS)]],
  ['Partners', [
    { k: 'partners.list', label: 'Partner', hint: 'Compaiono solo quando ne aggiungi almeno uno. Chiedi il permesso prima di usare nome e logo.', type: 'list', add: 'Aggiungi un partner', name: 'name', blank: { name: '', text: '', link: '', logo: '' }, fields: [
      T('name', 'Nome'), A('text', 'Cosa fanno o cosa offrono'), { k: 'link', label: 'Sito o Instagram', type: 'url' }, { k: 'logo', label: 'Logo', type: 'image' }] },
    T('partners.listTitle', 'Titolo della lista'), T('partners.title', 'Titolo della pagina'),
    T('partners.helpTitle', 'Titolo degli aiuti'), pairs('partners.help', 'Aiuti che cerchi', 'Aggiungi un aiuto'), A('partners.helpNote', 'Nota sotto gli aiuti'),
    T('partners.contactTitle', 'Titolo contatti'), A('partners.contact', 'Testo contatti')]],
  ['Join', [
    T('join.title', 'Titolo della pagina'), T('join.rulesTitle', 'Titolo delle regole'),
    { ...pairs('join.rules', 'Regole', 'Aggiungi una regola'), hint: TOKENS }, T('join.formTitle', 'Titolo del modulo')]],
  ['About', [
    A('about.title', 'Titolo della pagina'), T('about.ideaTitle', 'Titolo idea'), A('about.idea', 'Testo idea'),
    T('about.curatorTitle', 'Titolo curatore'), A('about.curator', 'Testo curatore')]],
  ['Contatti', [
    { k: 'site.email', label: 'Email', type: 'email', hint: 'È pubblica. Finché manca, il modulo Join non funziona.' },
    { k: 'site.instagram', label: 'Link Instagram', type: 'url' }, { k: 'site.tiktok', label: 'Link TikTok', type: 'url' },
    { k: 'site.formEndpoint', label: 'Indirizzo del modulo (Formspree)', type: 'url', hint: 'Facoltativo. Se è vuoto, il modulo Join apre l\'app email di chi si candida.' }]],
  ['Aspetto', [
    T('site.name', 'Nome del sito'), A('site.description', 'Descrizione per Google'),
    { k: 'site.colors.red', label: 'Colore principale', type: 'color' }, { k: 'site.colors.cream', label: 'Colore chiaro', type: 'color' }, { k: 'site.colors.black', label: 'Colore scuro', type: 'color' },
    T('site.menu.join', 'Menu: Join'), T('site.menu.issues', 'Menu: Issues'), T('site.menu.about', 'Menu: About'), T('site.menu.partners', 'Menu: Partners')]],
  ['Privacy', [
    T('privacy.title', 'Titolo della pagina'), T('privacy.privacyTitle', 'Titolo privacy'),
    A('privacy.text', 'Nota privacy', '{email} diventa la tua email, {form} dice come arrivano le candidature. Il testo tra [parentesi quadre] appare come segnaposto.'),
    T('privacy.creditsTitle', 'Titolo crediti'), A('privacy.credits', 'Crediti')]]
];

/* ---------- GitHub ---------- */
let key = '', D, base = '', files = {}, tree = [], tab = 0, busy = false;
const ERR = { 401: 'Chiave non valida o scaduta.', 403: 'La chiave non ha il permesso. Serve Contents: Read and write su issue-turin.', 404: 'La chiave non vede il repository issue-turin.', 409: 'Il sito è cambiato nel frattempo. Ricarica la pagina.', 422: 'GitHub ha rifiutato il salvataggio. Ricarica la pagina e riprova.' };
const fail = (status, body) => Object.assign(new Error(ERR[status] || (status ? `Errore di GitHub (${status}).` : 'Connessione assente.')), { status, body });
async function gh(path, method = 'GET', body) {
  let r;
  try { r = await fetch(API + path, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) }); }
  catch { throw fail(0); }
  if (!r.ok) throw fail(r.status, await r.text());
  return r.json();
}
// Uploads one file and reports the progress
const blob = (content, onStep) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(); x.open('POST', API + '/git/blobs');
  x.setRequestHeader('Authorization', 'Bearer ' + key); x.setRequestHeader('Accept', 'application/vnd.github+json');
  x.upload.onprogress = e => e.lengthComputable && onStep?.(Math.round(e.loaded / e.total * 100));
  x.onload = () => x.status < 300 ? ok(JSON.parse(x.responseText).sha) : no(fail(x.status)); x.onerror = () => no(fail(0));
  x.send(JSON.stringify({ content, encoding: 'base64' }));
});
const b64 = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(file); });
async function head() {
  const ref = await gh(`/git/ref/heads/${BRANCH}`), commit = await gh(`/git/commits/${ref.object.sha}`);
  const t = await gh(`/git/trees/${commit.tree.sha}?recursive=1`);
  return { commit: ref.object.sha, tree: commit.tree.sha, list: t.tree };
}
const shaOf = (list, p) => list.find(f => f.path === p)?.sha;
async function open() {
  const h = await head(), sha = shaOf(h.list, 'content.json');
  const raw = await gh('/git/blobs/' + sha);
  D = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.content.replace(/\s/g, '')), c => c.charCodeAt(0))));
  base = sha; tree = h.list; files = {};
  const d = JSON.parse(store(localStorage, DRAFT) || 'null');
  if (d && d.base === base) { D = d.data; D.partners.list.forEach(p => { if (p.logo && !shaOf(tree, p.logo)) p.logo = ''; }); dirty(true, 'Ho ritrovato i testi non salvati. PDF e immagini nuove vanno scelti di nuovo.'); } else { store(localStorage, DRAFT, null); dirty(false, ''); }
}

/* ---------- state ---------- */
const say = t => { $('#state').textContent = t; };
let changed = false;
function dirty(v, t) { changed = v; $('#save').disabled = !v || busy; say(t ?? (v ? 'Modifiche non salvate' : '')); }
function touch() { store(localStorage, DRAFT, JSON.stringify({ base, data: D })); if (!busy) dirty(true); }
addEventListener('beforeunload', e => { if (changed) e.preventDefault(); });
const get = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
const set = (o, p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((x, n) => x[n] ??= {}, o)[last] = v; };
const has = p => files[p] ? files[p].file !== null : !!shaOf(tree, p);

/* ---------- form ---------- */
let uid = 0;
function field(f, obj) {
  const id = 'f' + ++uid, box = el('div'), v = f.k ? get(obj, f.k) : null;
  if (f.type === 'list') return listField(f, obj);
  if (f.type === 'pdf') return pdfField(f, obj);
  if (f.type === 'image') return imageField(f, obj);
  if (f.type === 'check') {
    const i = el('input', { type: 'checkbox', id, checked: !!v }); i.onchange = () => { set(obj, f.k, i.checked); touch(); };
    return el('label', { className: 'check' }, i, el('span', { textContent: f.label }));
  }
  box.append(el('label', { htmlFor: id, textContent: f.label }));
  if (f.hint) box.append(el('p', { className: 'hint', textContent: f.hint }));
  const i = f.type === 'area' ? el('textarea', { id, value: v ?? '', rows: 3 }) : el('input', { id, type: f.type, value: v ?? '' });
  if (f.type === 'url') i.placeholder = 'https://';
  i.oninput = () => { set(obj, f.k, i.value); touch(); };
  i.onchange = () => {
    if (f.type === 'url' && i.value.trim() && !/^https?:\/\//i.test(i.value)) i.value = 'https://' + i.value.trim().replace(/^\/+/, '');
    if (['url', 'email', 'text'].includes(f.type)) i.value = i.value.trim();
    set(obj, f.k, i.value); touch();
  };
  box.append(i);
  return box;
}
// Two taps to delete, because there is no undo for unsaved work
function twice(text, sure, run) {
  const b = el('button', { type: 'button', textContent: text }); let armed;
  b.onclick = () => { if (armed) return run(); armed = true; b.textContent = sure; setTimeout(() => { armed = false; b.textContent = text; }, 4000); };
  return b;
}
function listField(f, obj) {
  const box = el('div'), items = get(obj, f.k) || (set(obj, f.k, []), get(obj, f.k));
  const draw = () => {
    box.replaceChildren(el('h2', { textContent: f.label }));
    if (f.hint) box.append(el('p', { className: 'hint', textContent: f.hint }));
    items.forEach((it, n) => {
      const move = d => { items.splice(n + d, 0, items.splice(n, 1)[0]); touch(); draw(); };
      const row = el('div', { className: 'row' });
      if (!f.issue) row.append(el('button', { type: 'button', textContent: 'Su', disabled: !n, onclick: () => move(-1) }), el('button', { type: 'button', textContent: 'Giù', disabled: n === items.length - 1, onclick: () => move(1) }));
      row.append(twice(f.issue ? 'Elimina questo numero' : 'Elimina', 'Tocca ancora per eliminare', () => {
        if (f.issue) drop(`issues/issue-${it.number}.pdf`); if (it.logo) drop(it.logo);
        items.splice(n, 1); touch(); draw();
      }));
      const card = el('div', { className: 'item' });
      if (f.issue) card.append(el('h2', { textContent: 'Issue ' + it.number, style: 'margin:.7em 0 0' }));
      card.append(...f.fields.map(x => field(x, it)), row); box.append(card);
    });
    box.append(el('button', { type: 'button', textContent: f.add, onclick: () => {
      const it = structuredClone(f.blank);
      if (f.issue) it.number = String(Math.max(0, ...items.map(i => +i.number || 0)) + 1).padStart(2, '0');
      items.push(it); touch(); draw(); box.querySelector('.item:last-of-type input,.item:last-of-type textarea')?.focus();
    } }));
  };
  draw(); return box;
}
const drop = p => { if (shaOf(tree, p)) files[p] = { file: null }; else delete files[p]; };
function picker(text, accept, onFile) {
  const id = 'f' + ++uid, i = el('input', { type: 'file', accept, id }); i.onchange = () => { if (i.files[0]) onFile(i.files[0]); i.value = ''; };
  return el('span', {}, i, el('label', { className: 'file', htmlFor: id, textContent: text }));
}
const mb = n => (n / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' MB';

function pdfField(f, it) {
  const box = el('div'), path = () => `issues/issue-${it.number}.pdf`;
  const draw = (note, warn) => {
    const p = files[path()], here = has(path());
    box.replaceChildren(el('label', { textContent: f.label, style: 'cursor:default' }),
      el('p', { className: 'hint', textContent: 'Pagine singole, prima la copertina, ultimo il retro. Appena salvi, chiunque può leggerlo: carica solo il giorno dell\'uscita.' }),
      el('p', { className: 'info', textContent: note || (p?.file ? `${p.file.name}, ${mb(p.file.size)}. Da salvare.` : here ? 'PDF online.' : p ? 'PDF tolto. Da salvare.' : 'Nessun PDF.') }));
    if (warn) box.append(el('p', { className: 'warn', textContent: warn }));
    const row = el('div', { className: 'row', style: 'margin-top:0' }, picker(here ? 'Sostituisci PDF' : 'Scegli PDF', 'application/pdf,.pdf', take));
    if (here) row.append(twice('Togli PDF', 'Tocca ancora per togliere', () => { drop(path()); touch(); draw(); }));
    box.append(row);
  };
  async function take(file) {
    const magic = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
    if (!magic.includes('%PDF')) return draw(null, 'Questo file non è un PDF.');
    if (file.size > 70 * 1048576) return draw(null, `Il PDF pesa ${mb(file.size)}. Il massimo qui è 70 MB: esportalo più leggero, per esempio a 150 dpi.`);
    files[path()] = { file }; it.v = Date.now().toString(36); touch(); draw();
    const url = URL.createObjectURL(file);
    try {
      const { openPdf } = await import('../js/pdf.js'), doc = await openPdf(url), n = doc.count, wide = doc.ratio > 1.15; doc.close();
      if (files[path()]?.file !== file) return;
      draw(`${file.name}, ${mb(file.size)}, ${n} pagine. Da salvare.`,
        wide ? 'Le pagine sono orizzontali. Se sono doppie pagine affiancate, esporta di nuovo il PDF a pagine singole.' : n % 2 ? 'Le pagine sono dispari: il sito aggiunge una pagina bianca prima del retro.' : file.size > 25 * 1048576 ? 'File pesante: su telefono può essere lento.' : '');
    } catch { drop(path()); draw(null, 'Non riesco ad aprire questo PDF. Forse è protetto da password o rovinato.'); }
    URL.revokeObjectURL(url);
  }
  draw(); return box;
}
function imageField(f, it) {
  const box = el('div');
  const draw = warn => {
    const p = files[it[f.k]], src = it[f.k] && (p?.file ? p.url ??= URL.createObjectURL(p.file) : '../' + it[f.k]);
    const info = el('div', { className: 'info' }); if (src) info.append(el('img', { src, alt: 'Logo attuale' }));
    box.replaceChildren(el('label', { textContent: f.label, style: 'cursor:default' }), info);
    if (warn) box.append(el('p', { className: 'warn', textContent: warn }));
    const row = el('div', { className: 'row', style: 'margin-top:0' }, picker(src ? 'Cambia immagine' : 'Scegli immagine', 'image/png,image/jpeg,image/webp', take));
    if (src) row.append(el('button', { type: 'button', textContent: 'Togli immagine', onclick: () => { drop(it[f.k]); it[f.k] = ''; touch(); draw(); } }));
    box.append(row);
  };
  async function take(file) {
    try {
      const b = await createImageBitmap(file), s = Math.min(1, 800 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.round(b.width * s), height: Math.round(b.height * s) });
      c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
      const png = await new Promise(r => c.toBlob(r, 'image/png'));
      if (it[f.k]) drop(it[f.k]);
      it[f.k] = `images/partner-${Date.now().toString(36)}.png`; files[it[f.k]] = { file: png }; touch(); draw();
    } catch { draw('Immagine non leggibile. Usa PNG o JPG.'); }
  }
  draw(); return box;
}
function draw() {
  $('#tabs').replaceChildren(...TABS.map(([name], n) => { const b = el('button', { textContent: name, onclick: () => { tab = n; draw(); scrollTo(0, 0); } }); b.setAttribute('aria-current', n === tab); return b; }));
  $('#tabs').children[tab].scrollIntoView({ inline: 'nearest', block: 'nearest' });
  $('#panel').replaceChildren(el('h1', { textContent: TABS[tab][0] }), ...TABS[tab][1].map(f => field(f, D)));
}

/* ---------- save: all changes in one commit ---------- */
$('#save').onclick = async () => {
  if (busy) return;
  const empty = D.partners.list.findIndex(p => !p.name.trim());
  if (empty >= 0) { tab = 2; draw(); return say('Un partner non ha il nome: scrivilo o eliminalo.'); }
  busy = true; $('#save').disabled = true; $('#panel').inert = true; say('Salvo');
  try {
    const h = await head();
    if (shaOf(h.list, 'content.json') !== base) throw fail(409);
    const entry = (path, sha) => ({ path, mode: '100644', type: 'blob', sha }), entries = [];
    for (const [path, { file }] of Object.entries(files)) {
      if (!file) { if (shaOf(h.list, path)) entries.push(entry(path, null)); continue; }
      const big = path.endsWith('.pdf'); if (big) say('Carico il PDF');
      entries.push(entry(path, await blob(await b64(file), big ? p => say(p < 100 ? `Carico il PDF: ${p}%` : 'PDF caricato, attendo GitHub') : null)));
    }
    D.saved = new Date().toISOString();
    const sha = await blob(await b64(new Blob([JSON.stringify(D, null, 2) + '\n']))); entries.push(entry('content.json', sha));
    const t = await gh('/git/trees', 'POST', { base_tree: h.tree, tree: entries });
    const c = await gh('/git/commits', 'POST', { message: 'Update from the editor', tree: t.sha, parents: [h.commit] });
    await gh(`/git/refs/heads/${BRANCH}`, 'PATCH', { sha: c.sha });
    base = sha;
    tree = tree.filter(f => !(f.path in files) && f.path !== 'content.json').concat(entries.filter(e => e.sha));
    files = {}; store(localStorage, DRAFT, null);
    busy = false; dirty(false, 'Salvato. Va online tra un minuto circa.'); draw(); live(D.saved);
  } catch (e) {
    console.error(e); busy = false; dirty(true, `Non salvato. ${e.message || ''}`);
  }
  $('#panel').inert = false;
};
// Watches the public site until the new version is there
async function live(stamp) {
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 8000));
    if (D.saved !== stamp || changed) return;
    try { if ((await (await fetch('../content.json?' + Date.now(), { cache: 'no-store' })).json()).saved === stamp) return say('Online.'); } catch {}
  }
  say('Salvato, ma non ancora online. Riprova tra qualche minuto.');
}

/* ---------- preview, sign in, sign out ---------- */
$('#look').onclick = () => {
  const copy = structuredClone(D);
  copy.partners.list.forEach(p => { if (files[p.logo]?.file) p.logo = files[p.logo].url ??= URL.createObjectURL(files[p.logo].file); });
  copy.pdfs = {};                                         // PDFs chosen but not saved yet, and the removed ones
  for (const [p, f] of Object.entries(files)) { const n = p.match(/issue-(\d+)\.pdf$/)?.[1]; if (n) copy.pdfs[n] = f.file ? f.url ??= URL.createObjectURL(f.file) : ''; }
  store(sessionStorage, DRAFT, JSON.stringify(copy));
  $('#preview').hidden = false; $('#preview iframe').src = `../index.html?draft=1&${Date.now()}#${['issues', 'home', 'partners', 'join', 'about', 'partners', 'home', 'privacy'][tab]}`; $('#close').focus();
};
$('#close').onclick = () => { $('#preview').hidden = true; $('#preview iframe').src = 'about:blank'; $('#look').focus(); };

const enter = async () => {
  await open();
  $('#login').hidden = true; $('#app').hidden = $('#tools').hidden = false; draw();
};
$('#make-key').href = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Issue Turin editor', description: 'Modifica il sito issue-turin', target_name: OWNER, expires_in: 365, contents: 'write' });
$('#history').href = `https://github.com/${OWNER}/${REPO}/commits/${BRANCH}`;
$('#login-form').onsubmit = async e => {
  e.preventDefault(); key = $('#key').value.trim(); $('#login-msg').textContent = 'Controllo la chiave';
  try {
    if (!/^[\x21-\x7e]+$/.test(key)) throw fail(401);
    await enter();
    store($('#keep').checked ? localStorage : sessionStorage, KEY, key); $('#key').value = ''; $('#login-msg').textContent = '';
  } catch (x) { key = ''; $('#login-msg').textContent = x.message; }
};
$('#out').onclick = () => {
  if (changed && !confirm('Hai modifiche non salvate. Esci lo stesso?')) return;
  store(localStorage, KEY, null); store(sessionStorage, KEY, null); store(sessionStorage, DRAFT, null);
  store(localStorage, DRAFT, null); changed = false; location.reload();
};
key = store(sessionStorage, KEY) || store(localStorage, KEY) || '';
if (key) { say('Apro'); try { await enter(); } catch (e) { say(''); $('#login').hidden = false; $('#login-msg').textContent = e.message; if (e.status === 401) { store(localStorage, KEY, null); store(sessionStorage, KEY, null); } } }
else $('#login').hidden = false;
