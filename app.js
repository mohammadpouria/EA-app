{
const { strip, bare, fix, PERSONS, TENSES, VERBS, LESSONS } = window.EGY;
const $ = s => document.querySelector(s), view = $('#view'), sheet = $('#sheet'), toastEl = $('#toast');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = p => { try { return window.claude?.use ? window.claude.use(p).catch(() => null) : Promise.resolve(null); } catch { return Promise.resolve(null); } };

// ---------- saved data: works from this phone's copy, syncs to the account when it can ----------
const SOLO = 'solo' in document.documentElement.dataset; // the GitHub Pages build: no Claude features
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('masri.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('masri.' + k, JSON.stringify(v)); } catch {} } };
let docs = mem.get('docs', {}), pending = mem.get('pending', {}), col = null, sync = 'connecting';
const busy = {};
const keep = () => { mem.set('docs', docs); mem.set('pending', pending); };
async function push(id) {
  if (!col || busy[id] || !pending[id]) return;
  busy[id] = true;
  try {
    while (pending[id]) {
      const stamp = pending[id];
      if (docs[id]) await col.doc(id).set(docs[id]); else await col.doc(id).delete();
      if (pending[id] === stamp) { delete pending[id]; keep(); }
    }
    sync = 'synced';
  } catch (e) { sync = e?.code === 'quota_exceeded' ? 'full' : 'local'; }
  busy[id] = false;
}
let tick = Date.now();
function save(id, data) {
  if (data) docs[id] = JSON.parse(JSON.stringify(data)); else delete docs[id];
  pending[id] = ++tick; keep(); push(id); drawNav();
}
async function connect() {
  const [db, user] = await Promise.all([cap('db'), cap('user')]);
  const uid = db && user ? await user.id() : null;
  if (!uid) { sync = 'local'; return; }
  col = db.collection('data/users/' + uid);
  const late = setTimeout(() => { if (sync === 'connecting') sync = 'local'; }, 10000);
  col.onSnapshot(snap => {
    if (snap.metadata.fromCache) return;
    clearTimeout(late); sync = 'synced';
    const next = {};
    for (const d of snap.docs) next[d.id] = d.data();
    for (const id in pending) if (docs[id]) next[id] = docs[id]; else delete next[id];
    const changed = JSON.stringify(next) !== JSON.stringify(docs);
    docs = next; keep();
    Object.keys(pending).forEach(push);
    if (changed) { drawNav(); if (!review && !view.contains(document.activeElement?.closest('input')) && !sheet.open && ['lessons', 'cards'].includes(route.tab)) render(true); }
  }, () => { clearTimeout(late); sync = 'local'; col = null; });
}

// ---------- settings ----------
const set = Object.assign({ vowels: true, english: false, slow: false, voice: 'auto', dir: 'ar', level: 'A2' }, mem.get('settings', {}));
const saveSet = () => mem.set('settings', set);
const A = s => esc(set.vowels ? s : strip(s));

// ---------- speech ----------
let tts = null, sample = null, playing = 0;
cap('tts').then(t => { tts = t; });
cap('sample').then(s => { sample = s; if (route.tab !== 'lesson' && !review && !view.contains(document.activeElement?.closest('input'))) render(true); });
const phoneVoice = () => { const v = window.speechSynthesis?.getVoices().filter(x => /^ar/i.test(x.lang)) || []; return v.find(x => /EG/i.test(x.lang)) || v[0]; };
window.speechSynthesis?.getVoices();
let utter;
function phoneSay(text, voice) {
  return new Promise((ok, no) => {
    utter = new SpeechSynthesisUtterance(text);
    utter.voice = voice; utter.lang = voice.lang; utter.rate = set.slow ? .6 : .9;
    const guard = setTimeout(ok, 3000 + text.length * 250);
    utter.onend = () => { clearTimeout(guard); ok(); };
    utter.onerror = e => { clearTimeout(guard); /interrupt|cancel/.test(e.error) ? ok() : no(e); };
    speechSynthesis.speak(utter);
  });
}
function hush() { playing++; window.speechSynthesis?.cancel(); try { tts?.stop(); } catch {} document.querySelectorAll('.line.on').forEach(e => e.classList.remove('on')); const b = $('#playall'); if (b) b.textContent = 'Play all'; }
async function say(list) {  // [{text, el}]
  hush(); const run = playing;
  const voice = set.voice === 'claude' && tts ? null : phoneVoice();
  if (!voice && !tts) return toast('This device has no Arabic voice. On iPhone, add one in Settings, Accessibility, Spoken Content, Voices.');
  for (const { text, el } of list) {
    if (run !== playing) return;
    document.querySelectorAll('.line.on').forEach(e => e.classList.remove('on'));
    if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'nearest' }); }
    try { voice ? await phoneSay(text, voice) : await tts.speak(text, { rate: set.slow ? .7 : 1 }); }
    catch (e) { if (run === playing) { hush(); if (e?.code !== 'viewer_stopped') toast('The audio could not play. Try again.'); } return; }
  }
  if (run === playing) hush();
}

// ---------- icons and small parts ----------
const ico = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  lessons: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h11v8H9l-4 3v-3H4zM18 9h2v8h-1v3l-4-3h-4"/></svg>',
  cards: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="13" height="13" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/></svg>',
  verbs: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M12 10v10"/></svg>',
  bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/></svg>'
};
const speaker = (text, label = 'Listen') => `<button class="icon" data-say="${esc(text)}" aria-label="${label}">${ico.play}</button>`;
let undoFn, toastT;
function toast(msg, undo) {
  undoFn = undo; toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button id="undo">Undo</button>' : ''}`;
  toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, undo ? 7000 : 4500);
  if (sheet.open) sheet.append(toastEl); else document.body.append(toastEl);
}
// Tentmakers' appliqué: eight-point stars on a red field.
function cloth() {
  const petal = (n, r, d, f) => Array.from({ length: n }, (_, i) => `<path d="M0 ${-r}Q${d} ${-r * .55} 0 ${-r * .15}Q${-d} ${-r * .55} 0 ${-r}Z" fill="${f}" transform="rotate(${i * 360 / n})"/>`).join('');
  return `<svg class="cloth" viewBox="0 0 390 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
  <g id="st"><g fill="#174a9c"><rect x="-54" y="-54" width="108" height="108"/><rect x="-54" y="-54" width="108" height="108" transform="rotate(45)"/></g>
  <g fill="none" stroke="#fff" stroke-width="3"><rect x="-47" y="-47" width="94" height="94"/><rect x="-47" y="-47" width="94" height="94" transform="rotate(45)"/></g>
  <circle r="43" fill="#fff"/>${petal(8, 40, 15, '#b3202e')}<g transform="rotate(22.500)">${petal(8, 38, 7, '#174a9c')}</g><circle r="9" fill="#f3b229"/></g>
  <g id="lo">${petal(4, 40, 17, '#fff')}<g transform="rotate(45)">${petal(4, 32, 13, '#f3b229')}</g><circle r="6" fill="#174a9c"/></g>
  <pattern id="kh" width="190" height="190" patternUnits="userSpaceOnUse" x="100"><rect width="190" height="190" fill="#a81c2a"/>
  <path d="M95 0L190 95 95 190 0 95Z" fill="#8d1420"/><use href="#st" x="95" y="95"/>${[[0, 0], [190, 0], [0, 190], [190, 190]].map(p => `<use href="#lo" x="${p[0]}" y="${p[1]}"/>`).join('')}</pattern></defs>
  <rect x="-1200" width="2800" height="190" fill="url(#kh)"/><path d="M-1200 187H1600" stroke="#f3b229" stroke-width="6"/></svg>`;
}

// ---------- conjugation tables ----------
const IMP = [['إِنْتَ', 'you (m)'], ['إِنْتِ', 'you (f)'], ['إِنْتُوا', 'you (pl)']], PART = [['', 'masculine'], ['', 'feminine'], ['', 'plural']];
let tense = 'pres';
function conjHTML(c) {
  const [k, , hint, neg] = TENSES.find(t => t[0] === tense);
  const who = k === 'imp' ? IMP : k === 'part' ? PART : PERSONS;
  return `<div class="conj" data-conj="${esc(JSON.stringify(c))}"><div class="tabs" role="group" aria-label="Tense">${TENSES.map(t => `<button data-tense="${t[0]}" aria-pressed="${t[0] === k}">${t[1].replace(/[ء-ي\u064B-\u0652]+/g, m => `<span lang="ar">${m}</span>`)}</button>`).join('')}</div>
  <p class="small soft">${hint}</p><table><thead><tr><th>Who</th><th>Form</th>${neg ? '<th>Not</th>' : ''}</tr></thead><tbody>${who.map((p, i) => `<tr><td>${p[0] ? `<span class="ar">${A(fix(p[0]))}</span>` : ''}${p[1]}</td>
  <td><button class="f ar" data-say="${esc(c[k][i])}">${A(c[k][i])}</button></td>${neg ? `<td><button class="f n ar" data-say="${esc(c[neg][i])}">${A(c[neg][i])}</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}

// ---------- cards ----------
const hash = s => { let a = 5381, b = 52711; for (const ch of s) { const n = ch.codePointAt(0); a = (a * 33 ^ n) >>> 0; b = (b * 31 ^ n) >>> 0; } return a.toString(36) + b.toString(36); };
const cardId = (ar, vk) => vk ? 'card-v-' + vk : 'card-' + hash(bare(ar));
const cards = () => Object.entries(docs).filter(([i, d]) => i.startsWith('card-') && d?.ar).map(([id, d]) => ({ id, ...d }));
const isDue = c => c.due <= Date.now();
const conjOf = c => c.vk && VERBS[c.vk] ? VERBS[c.vk].c : c.conj ? JSON.parse(c.conj) : null;
const verbByForm = w => Object.values(VERBS).find(v => strip(v.ar) === strip(bare(w)));
const DAY = 864e5;
function grade(c, g) {
  let { ivl = 0, ease = 2.4 } = c, due;
  if (g === 0) { ivl = 0; ease = Math.max(1.4, ease - .2); due = Date.now() + 6e5; }
  else {
    if (g === 1) { ivl = Math.max(1, ivl * 1.2); ease = Math.max(1.4, ease - .15); }
    if (g === 2) ivl = ivl ? ivl * ease : 1;
    if (g === 3) { ivl = ivl ? ivl * ease * 1.4 : 3; ease += .1; }
    ivl = Math.min(365, Math.round(ivl)); due = new Date().setHours(4, 0, 0, 0) + ivl * DAY;
  }
  return { ivl, ease, due, reps: (c.reps || 0) + 1 };
}
const span = d => d < 1 ? '10 min' : d < 30 ? d + (d === 1 ? ' day' : ' days') : Math.round(d / 30) + ' mo';

// The word the learner tapped, resolved to what the card should hold.
function resolve(w, line) {
  const v = w.v ? VERBS[w.v] : w.verb ? verbByForm(w.base || w.ar) : null;
  const ex = line ? { ex: line.words.map(x => x.ar).join(' '), exEn: line.en } : {};
  if (v) return { ar: v.ar, en: v.en, vk: v.key, seen: bare(w.ar), seenEn: w.en, ...ex };
  return { ar: w.base || bare(w.ar), en: w.baseEn || w.en, verb: !!w.verb, seen: bare(w.ar), seenEn: w.en, ...ex };
}
async function addCard(x) {
  const id = cardId(x.ar, x.vk);
  save(id, { ...x, due: Date.now(), ivl: 0, ease: 2.4, reps: 0, at: Date.now() });
  if (x.verb && !x.conj) await fillVerb(id);
  return id;
}
async function fillVerb(id) {
  if (!sample || !docs[id]) return;
  try {
    const r = await askVerb(`${docs[id].ar} (${docs[id].en})`);
    if (docs[id] && r.conj) save(id, { ...docs[id], ar: r.ar, conj: r.conj });
  } catch (e) { toast(aiError(e)); }
}

// ---------- asking Claude ----------
const STYLE = () => `You write Cairene Egyptian colloquial Arabic (العامية المصرية), never Modern Standard Arabic, for a learner at CEFR level ${set.level} who reads Arabic script. Add full tashkeel: fatha, damma, kasra, sukun and shadda as pronounced in Cairo. Mark long i as ـِي and long u as ـُو, but leave ē and ō unmarked (بيت، يوم). No case endings. No Latin transliteration.`;
const aiError = e => e?.code === 'rate_limited' ? 'Claude is busy right now. Try again in a minute.' : e?.code === 'not_granted' ? 'Claude access is turned off for this page.' : 'Claude could not finish that. Try again.';
const strs = (a, n) => Array.isArray(a) && a.length === n && a.every(x => typeof x === 'string' && x);
async function askVerb(word) {
  const r = await sample.json(`${STYLE()}
The learner wants a flashcard for this word, given in Arabic or English: ${JSON.stringify(word)}
Reply with JSON only: {"ar": dictionary form with tashkeel (verbs: past tense "he"; nouns: singular followed by (ج. plural)), "en": short English meaning, "ex": a short everyday Egyptian sentence using it, "exEn": its English, "isVerb": boolean, "conj": null or the object below}
If it is a verb, conj is {"past":[8],"negPast":[8],"pres":[8],"negPres":[8],"fut":[8],"sub":[8],"imp":[3],"negImp":[3],"part":[3]}.
Lists of 8 are in this order: أنا، إنتَ، إنتِ، هو، هي، إحنا، إنتوا، هم. imp and negImp: إنتَ، إنتِ، إنتوا. part (active participle): masculine, feminine, plural.
pres has the بـ prefix, fut the هـ prefix, sub is the bare form used after عايز. Negatives use مـ…ش (example for كتب: مَكَتَبْتِش، مَبَكْتِبْش، مَتِكْتِبْش). Give verb forms only, without pronouns.`);
  const c = r?.conj, ok = c && ['past', 'negPast', 'pres', 'negPres', 'fut', 'sub'].every(k => strs(c[k], 8)) && ['imp', 'negImp', 'part'].every(k => strs(c[k], 3));
  if (!r?.ar || !r?.en || (r.isVerb && !ok)) throw {};
  if (ok) c.negFut = c.fut.map(f => 'مِش ' + f);
  return { ar: String(r.ar), en: String(r.en), ex: String(r.ex || ''), exEn: String(r.exEn || ''), conj: r.isVerb ? JSON.stringify(c) : undefined };
}
async function askLesson(topic) {
  const known = cards().slice(-25).map(c => strip(c.ar)).join('، ');
  const r = await sample.json(`${STYLE()}
Write a natural everyday conversation of 8 to 10 ${set.level === 'A2' ? 'short ' : ''}lines between two people about: ${JSON.stringify(topic)}
${known ? 'Where it fits naturally, reuse some words the learner is studying: ' + known : ''}
Reply with JSON only: {"ar": short Arabic title, "en": short English title, "where": the setting in a few English words, "notes": [[Arabic pattern, one-sentence English explanation], two of these], "lines": [{"who": speaker's first name in Latin letters, "en": natural English translation, "words": [{"ar": word as it appears with tashkeel and any punctuation attached, "en": meaning in this sentence, "base": dictionary form (verbs: past "he"; nouns: singular, with plural in brackets), "baseEn": meaning of the base form, "verb": true only for conjugated verbs, imperatives}]}]}
Split every line into single words, in order, keeping fixed expressions together. Make gender agree with the speakers.`);
  const lines = (r?.lines || []).filter(l => l?.words?.length).map(l => ({ who: String(l.who || ''), en: String(l.en || ''), words: l.words.filter(w => w?.ar && w.en).map(w => ({ ar: String(w.ar), en: String(w.en), base: w.base ? String(w.base) : undefined, baseEn: w.baseEn ? String(w.baseEn) : undefined, verb: w.verb === true })) }));
  if (lines.length < 4) throw {};
  return { ar: String(r.ar || topic), en: String(r.en || topic), where: String(r.where || ''), lines, at: Date.now(),
    notes: (Array.isArray(r.notes) ? r.notes : []).filter(n => Array.isArray(n)).map(n => ({ a: String(n[0]), b: String(n[1]) })) };
}

// ---------- screens ----------
const drafts = { topic: '', word: '', gloss: '', find: '' };
let route = { tab: 'lessons' }, review = null, quiz = null, making = '';
const made = () => Object.entries(docs).filter(([i, d]) => i.startsWith('lesson-') && d?.lines).sort((a, b) => b[1].at - a[1].at)
  .map(([i, d]) => ({ id: i.slice(7), mine: true, ...d, notes: (d.notes || []).map(n => [n.a, n.b]) }));
const lessonBy = id => LESSONS.find(l => l.id === id) || made().find(l => l.id === id);
const doneMap = () => docs.progress?.done || {};

function drawNav() {
  const due = cards().filter(isDue).length, t = route.tab === 'lesson' ? 'lessons' : route.tab === 'verb' ? 'verbs' : route.tab;
  $('#nav').innerHTML = [['lessons', 'Lessons'], ['cards', 'Flashcards'], ['verbs', 'Verbs']].map(([k, n]) => `<button data-go="${k}" ${t === k ? 'aria-current="page"' : ''}>${ico[k]}<b>${n}${k === 'cards' && due ? `<em aria-label="${due} due">${due}</em>` : ''}</b></button>`).join('');
}
const lessonRow = l => `<li><button class="item" data-go="lesson-${esc(l.id)}"><b>${esc(l.en)}</b><span class="small soft">${doneMap()[l.id] ? '<span class="done">Done</span>, ' : ''}${esc(l.where)}</span><span class="ar">${A(l.ar)}</span></button>${l.mine ? `<button class="icon plain" data-dellesson="${esc(l.id)}" aria-label="Delete ${esc(l.en)}">${ico.bin}</button>` : ''}</li>`;

const LEVELS = [...new Set(LESSONS.map(l => l.level))];
const screens = {
  lessons() {
    if (!LEVELS.includes(set.level)) set.level = LEVELS[0];
    const inLevel = LESSONS.filter(l => l.level === set.level), undone = l => !doneMap()[l.id], left = inLevel.filter(undone).length;
    const next = inLevel.find(undone) || LESSONS.find(undone), mine = made(), due = cards().filter(isDue).length;
    return `<section class="hero">${cloth()}<div class="in"><div class="top"><h1>Everyday Egyptian Arabic</h1><button class="icon" data-settings aria-label="Settings and spelling guide">${ico.gear}</button></div>
    <div class="row">${next ? `<button class="main" data-go="lesson-${next.id}">${Object.keys(doneMap()).length ? 'Next' : 'Start'}: ${esc(next.en)}</button>` : ''}${due ? `<button class="main" data-review>Review ${due} card${due > 1 ? 's' : ''}</button>` : ''}</div></div></section>
    <div class="wrap"><h2>Conversations</h2><div class="row levels" role="group" aria-label="Level">${LEVELS.map(v => `<button data-level="${v}" aria-pressed="${v === set.level}">${v}</button>`).join('')}<span class="small soft">${inLevel.length - left} of ${inLevel.length} done</span></div><ul class="list">${inLevel.map(lessonRow).join('')}</ul>
    ${SOLO ? '' : `<section class="stack gap"><h2>A conversation about anything</h2>${sample ? `<form id="topicform" class="stack"><label for="topic">What do you want to talk about?</label><div class="row"><input id="topic" autocomplete="off" maxlength="200" placeholder="Returning a shirt that doesn't fit" value="${esc(drafts.topic)}"><button class="main" ${making === 'lesson' ? 'disabled' : ''}>${making === 'lesson' ? 'Writing…' : 'Write it'}</button></div></form>` : '<p class="soft">Claude can write new conversations here when you open this page signed in to your Claude account.</p>'}</section>`}
    ${mine.length ? `<h2 class="gap">Written for you</h2><ul class="list">${mine.map(lessonRow).join('')}</ul>` : ''}</div>`;
  },
  lesson() {
    const l = lessonBy(route.id);
    if (!l) return `<div class="wrap stack"><p>This conversation is not on this device yet.</p><button data-go="lessons">All lessons</button></div>`;
    const first = l.lines[0].who;
    return `<div class="wrap"><div class="row"><button class="icon" data-go="lessons" aria-label="Back to lessons">${ico.back}</button><span class="soft">${esc(l.where)}</span></div>
    <h1 style="margin-top:10px">${esc(l.en)}</h1><p class="ar mid" style="text-align:left">${A(l.ar)}</p>
    <div class="bar"><button id="playall">Play all</button><button data-flag="slow" aria-pressed="${set.slow}">Slow</button><button data-flag="english" aria-pressed="${set.english}">English</button><button data-flag="vowels" aria-pressed="${set.vowels}">Vowels</button></div>
    <p class="small soft" style="margin:12px 0">Tap any word for its meaning and to save it.</p>
    <div class="stack">${l.lines.map((x, i) => `<article class="line ${x.who === first ? '' : 'b'}" data-line="${i}"><header><span>${esc(x.who)}</span><span>${set.english ? '' : `<button data-en="${i}">English</button>`}<button class="icon" data-playline="${i}" aria-label="Listen to this line">${ico.play}</button></span></header>
    <div class="words ar" lang="ar">${x.words.map((w, j) => `<button class="w ${docs[idOf(w)] ? 'saved' : ''}" data-w="${i}.${j}">${A(w.ar)}</button>`).join(' ')}</div><p class="en" ${set.english ? '' : 'hidden'}>${esc(x.en)}</p></article>`).join('')}</div>
    ${l.notes.length ? `<h2 class="gap" style="margin-bottom:10px">Worth noticing</h2>${l.notes.map(n => `<div class="note"><p class="ar">${A(n[0])}</p><p>${esc(n[1]).replace(/[ء-ي\u064B-\u0652ـ؟،]+(?: [ء-ي\u064B-\u0652ـ؟،]+)*/g, m => `<bdi lang="ar">${m}</bdi>`)}</p></div>`).join('')}` : ''}
    <div class="gap" id="quiz">${quizHTML(l)}</div></div>`;
  },
  cards() {
    if (review) return reviewHTML();
    const all = cards().sort((a, b) => b.at - a.at), due = all.filter(isDue).length;
    return `<div class="wrap"><div class="row" style="justify-content:space-between"><h1>Flashcards</h1><button class="icon" data-settings aria-label="Settings and spelling guide">${ico.gear}</button></div>
    ${all.length ? `<div class="stack" style="margin-top:16px"><div class="row"><span>Show first:</span><button data-dir="ar" aria-pressed="${set.dir === 'ar'}">Arabic</button><button data-dir="en" aria-pressed="${set.dir === 'en'}">English</button></div>
    ${due ? `<button class="main wide" data-review>Review ${due} card${due > 1 ? 's' : ''}</button>` : `<p>Nothing due now. <button class="plain" data-review="all">Practise all ${all.length} anyway</button></p>`}</div>`
      : `<div class="empty" style="margin-top:16px"><h2>No cards yet</h2><p>Open a conversation, tap a word, then “Add flashcard”. Verbs arrive with their full conjugation.</p><button class="main" data-go="lesson-${LESSONS[0].id}">Open the first conversation</button></div>`}
    ${SOLO ? `<form id="wordform" class="stack gap"><h2>Add your own word</h2><label for="word">Arabic<input id="word" autocomplete="off" maxlength="120" placeholder="نِضِيف" dir="auto" value="${esc(drafts.word)}"></label><label for="gloss">English<input id="gloss" autocomplete="off" maxlength="200" placeholder="clean" value="${esc(drafts.gloss)}"></label><button class="main">Make card</button><p class="small soft">For the ${Object.keys(VERBS).length} built-in verbs, either box is enough and the conjugation is added for you.</p></form>` : `<form id="wordform" class="stack gap"><label for="word">Add any word, in Arabic or English</label><div class="row"><input id="word" autocomplete="off" maxlength="80" placeholder="to clean, or نضّف" value="${esc(drafts.word)}"><button class="main" ${making === 'word' ? 'disabled' : ''}>${making === 'word' ? 'Making…' : 'Make card'}</button></div></form>`}
    ${all.length ? `<h2 class="gap">All cards</h2>${all.length > 8 ? `<input id="find" aria-label="Search cards" placeholder="Search cards" value="${esc(drafts.find)}" style="margin-top:12px">` : ''}<ul class="list" id="cardlist">${cardRows(all)}</ul>` : ''}</div>`;
  },
  verbs() {
    return `<div class="wrap"><h1>Verbs</h1><p class="soft" style="margin:6px 0 14px">${Object.keys(VERBS).length} everyday verbs in every form, positive and negative.</p><input id="find" aria-label="Search verbs" placeholder="Search in Arabic or English" value="${esc(drafts.find)}"><ul class="list" id="verblist">${verbRows()}</ul></div>`;
  },
  verb() {
    const v = VERBS[route.id]; if (!v) { route = { tab: 'verbs' }; return screens.verbs(); }
    return `<div class="wrap stack"><div class="row" style="justify-content:space-between"><button class="icon" data-go="verbs" aria-label="Back to verbs">${ico.back}</button>${speaker(v.ar)}</div>
    <div><h1 class="ar big" style="text-align:left">${A(v.ar)}</h1><p>${esc(v.en)}</p></div>${docs['card-v-' + v.key] ? '<p class="done">In your flashcards</p>' : `<button class="main" data-addverb="${v.key}">Add flashcard</button>`}${conjHTML(v.c)}</div>`;
  }
};
const idOf = w => { const r = resolve(w); return cardId(r.ar, r.vk); };
const match = (...f) => { const q = strip(drafts.find.trim().toLowerCase()); return !q || f.some(x => strip(x || '').toLowerCase().includes(q)); };
const verbRows = () => Object.values(VERBS).filter(v => match(v.en, v.ar, ...v.c.pres, ...v.c.past)).sort((a, b) => a.en.localeCompare(b.en)).map(v => `<li><button class="item" data-go="verb-${v.key}"><b>${esc(v.en)}</b><span class="ar">${A(v.ar)}</span></button></li>`).join('') || `<li style="padding:14px 0">No verb matches.${SOLO ? '' : ' You can add any other verb under Flashcards.'}</li>`;
const cardRows = all => all.filter(c => match(c.ar, c.en)).slice(0, 300).map(c => `<li><button class="item" data-card="${c.id}"><b>${esc(c.en)}</b><span class="small soft">${isDue(c) ? 'Due now' : 'Due in ' + span(Math.max(1, Math.ceil((c.due - Date.now()) / DAY)))}${conjOf(c) ? ', verb' : ''}</span><span class="ar">${A(c.ar)}</span></button></li>`).join('') || '<li style="padding:14px 0">No card matches.</li>';

function render(stay) {
  const y = view.scrollTop;
  view.innerHTML = screens[route.tab](); drawNav();
  view.style.scrollBehavior = 'auto'; view.scrollTop = stay ? y : 0; view.style.scrollBehavior = '';
}
function go(to) {
  const m = to.match(/^(lesson|verb)-(.+)$/);
  hush(); review = null; quiz = null; drafts.find = '';
  route = m ? { tab: m[1], id: m[2] } : { tab: screens[to] && to !== 'lesson' && to !== 'verb' ? to : 'lessons' };
  if (location.hash.slice(1) !== to) location.hash = to;
  render();
}

// ---------- quiz ----------
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
function startQuiz(l) {
  const seen = new Map();
  l.lines.forEach(x => x.words.forEach(w => { const k = strip(bare(w.ar)); if (k.length > 2 && ![...seen.values()].some(s => s.en === w.en)) seen.set(k, w); }));
  const pool = [...seen.values()];
  quiz = { i: 0, right: 0, picked: null, qs: shuffle(pool).slice(0, l.level === 'B1' || l.level === 'B2' ? 8 : 6).map(w => ({ w, opts: shuffle([w, ...shuffle(pool.filter(x => x !== w)).slice(0, 3)]) })) };
}
function quizHTML(l) {
  if (!quiz) return `<button class="main wide" data-quiz="start">Check yourself on this conversation</button>`;
  if (quiz.i >= quiz.qs.length) return `<div class="quiz"><h2>${quiz.right} of ${quiz.qs.length} right</h2><p>This conversation is marked as done.</p><div class="opts"><button data-quiz="start">Try again</button><button data-go="lessons">All lessons</button></div></div>`;
  const q = quiz.qs[quiz.i];
  return `<div class="quiz"><p>What does this mean?</p><p class="ar">${A(bare(q.w.ar))}</p><div class="opts">${q.opts.map((o, i) => `<button data-opt="${i}" ${quiz.picked != null ? 'disabled style="opacity:1"' : ''} class="${quiz.picked == null ? '' : o === q.w ? 'yes' : i === quiz.picked ? 'no' : ''}">${esc(o.en)}</button>`).join('')}</div>${quiz.picked != null ? '<button data-quiz="next">Continue</button>' : `<p class="small">${quiz.i + 1} of ${quiz.qs.length}</p>`}</div>`;
}
const drawQuiz = () => { $('#quiz').innerHTML = quizHTML(lessonBy(route.id)); $('#quiz').scrollIntoView({ block: 'nearest' }); };

// ---------- review ----------
function startReview(all) {
  const q = shuffle(cards().filter(c => all || isDue(c))).map(c => c.id);
  if (!q.length) return;
  hush(); review = { q, n: q.length, done: 0, open: false }; route = { tab: 'cards' };
  if (location.hash !== '#cards') location.hash = 'cards';
  render();
}
function reviewHTML() {
  review.q = review.q.filter(id => docs[id]);
  const id = review.q[0];
  if (!id) return `<div class="wrap"><div class="empty"><h2>Review finished</h2><p>You went through ${review.n} card${review.n > 1 ? 's' : ''}.</p><button class="main" data-endreview>Back to flashcards</button></div></div>`;
  const c = docs[id], conj = conjOf(c), en = set.dir === 'en';
  const arabic = `<p class="ar big">${A(c.ar)}</p>`, english = `<p style="font-size:24px;font-weight:700;line-height:1.3">${esc(c.en)}</p>`;
  return `<div class="wrap"><div class="row" style="flex-wrap:nowrap"><button class="icon" data-endreview aria-label="End review">${ico.back}</button><progress max="${review.done + review.q.length}" value="${review.done}" aria-label="Review progress"></progress></div>
  <div class="card" style="margin-top:14px">${en ? english : arabic}${review.open ? `${en ? arabic : english}<div>${speaker(c.ar)}</div>${c.ex ? `<p class="ar mid">${A(c.ex)}</p><p class="soft">${esc(c.exEn)}</p>` : ''}` : ''}</div>
  ${review.open ? `<div class="grades">${['Again', 'Hard', 'Good', 'Easy'].map((n, g) => `<button class="${g === 2 ? 'main' : ''}" data-grade="${g}">${n}<span>${span(grade(c, g).ivl)}</span></button>`).join('')}</div>${conj ? `<h2 class="gap" style="margin-bottom:12px">Conjugation</h2>${conjHTML(conj)}` : ''}` : '<button class="main wide" style="margin-top:14px" data-flip>Show answer</button>'}</div>`;
}

// ---------- sheets ----------
let current = null;
function openSheet(html) { sheet.innerHTML = html + '<button class="wide" data-close style="margin-top:16px">Close</button>'; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function wordSheet(w, line) {
  const r = resolve(w, line), id = cardId(r.ar, r.vk), card = docs[id], conj = r.vk ? VERBS[r.vk].c : card && conjOf(card);
  current = { w, line };
  openSheet(`<div class="stack"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><p class="ar big">${A(bare(w.ar))}</p>${speaker(bare(w.ar))}</div><p style="font-size:20px;font-weight:700">${esc(w.en)}</p>
  ${strip(r.ar) !== strip(bare(w.ar)) ? `<p>From <span class="ar mid">${A(r.ar)}</span>, ${esc(r.en)}</p>` : ''}
  ${card ? `<div class="row"><span class="done">In your flashcards</span><button class="plain" data-remove="${id}">Remove</button></div>` : `<button class="main wide" data-addword>Add flashcard</button>`}
  ${conj ? conjHTML(conj) : r.verb ? `<p class="soft">${sample ? card ? 'Claude is writing its conjugation, or tap below to try again.' : 'Its full conjugation is written when you add it.' : 'The conjugation needs Claude, which is not available here.'}</p>${card && sample ? `<button data-fill="${id}">Get conjugation</button>` : ''}` : ''}</div>`);
}
function cardSheet(id) {
  const c = docs[id]; if (!c) return; const conj = conjOf(c); current = { card: id };
  openSheet(`<div class="stack"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><p class="ar big">${A(c.ar)}</p>${speaker(c.ar)}</div>
  <label for="meaning">Meaning<input id="meaning" data-meaning="${id}" value="${esc(c.en)}" maxlength="200"></label>
  ${c.ex ? `<div><p class="ar mid" style="text-align:left">${A(c.ex)}</p><p class="soft">${esc(c.exEn)}</p></div>` : ''}
  ${conj ? conjHTML(conj) : c.verb && sample ? `<button data-fill="${id}">Get conjugation</button>` : ''}<button class="plain" data-remove="${id}">Delete card</button></div>`);
}
function settingsSheet() {
  current = null;
  const where = { synced: 'Your cards are saved to your Claude account, so they follow you between devices.', connecting: 'Connecting to your saved cards…', local: SOLO ? 'Your cards are saved on this device only. Save a backup now and then, and keep it in Files or email it to yourself.' : 'Your cards are saved on this device only for now.', full: 'Storage is full. Delete some conversations or cards to save more.' }[sync];
  const ex = [['بيت، يوم', 'No mark before ي or و: long ē and ō, “bēt”, “yōm”.'], ['كِبِير، شُوف', 'Marked: long ī and ū, “kibīr”, “shūf”.'], ['قَهْوَة', 'ق is usually just a catch in the throat, “ʼahwa”.'], ['جَنْب', 'ج is a hard g, as in “go”.'], ['شُفْت / مَشُفْتِش', 'مَـ … ش around a verb means “not”.']];
  openSheet(`<div class="stack"><h2>Settings</h2><div class="row"><button data-flag="vowels" aria-pressed="${set.vowels}">Show vowels</button><button data-flag="slow" aria-pressed="${set.slow}">Slow audio</button></div>
  <label for="voice">Voice<select id="voice"><option value="auto">Automatic</option>${tts ? '<option value="claude">Claude voice</option>' : ''}</select></label>
  <p class="small soft">Automatic uses this device's Arabic voice${tts ? ', or Claude\'s if there is none' : ''}. Most Arabic voices lean formal, so trust the vowels on screen over the accent.</p>
  <h2>How words are written here</h2><div>${ex.map(e => `<div class="note"><p class="ar">${esc(fix(e[0]))}</p><p>${esc(e[1])}</p></div>`).join('')}</div><h2>Your cards</h2><p>${where}</p>${SOLO ? '<div class="row"><button data-backup>Save a backup</button><button data-restore>Restore a backup</button><input type="file" id="backupfile" accept=".json,application/json" hidden aria-label="Backup file"></div>' : ''}</div>`);
  $('#voice').value = tts ? set.voice : 'auto';
}
async function saveBackup() {
  const out = Object.fromEntries(Object.entries(docs).filter(([i]) => i === 'progress' || i.startsWith('card-')));
  const d = new Date(), name = `egyptian-arabic-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const file = new File([JSON.stringify({ app: 'egyptian-arabic', docs: out })], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// A backup is a file from outside, so only well-formed cards and quiz results are taken from it.
function readBackup(text) {
  const src = JSON.parse(text)?.docs, num = (x, d) => Number.isFinite(x) ? x : d; let n = 0;
  if (!src || typeof src !== 'object') throw 0;
  for (const [id, c] of Object.entries(src)) {
    if (id === 'progress') { const done = {}; for (const l of LESSONS) if (Number.isFinite(c?.done?.[l.id])) done[l.id] = c.done[l.id]; save('progress', { done: { ...done, ...doneMap() } }); continue; }
    if (!/^card-[a-z0-9-]+$/.test(id) || typeof c?.ar !== 'string' || typeof c.en !== 'string') continue;
    if (docs[id] && (docs[id].reps || 0) >= num(c.reps, 0)) continue;
    const s = k => typeof c[k] === 'string' ? c[k].slice(0, 500) : undefined;
    save(id, { ar: s('ar'), en: s('en'), ex: s('ex'), exEn: s('exEn'), vk: Object.hasOwn(VERBS, c.vk) ? c.vk : undefined, due: num(c.due, 0), ivl: num(c.ivl, 0), ease: num(c.ease, 2.4), reps: num(c.reps, 0), at: num(c.at, 0) }); n++;
  }
  return n;
}
function removeDoc(id, msg) { const old = docs[id]; save(id, null); if (sheet.open) sheet.close(); render(true); toast(msg, () => { save(id, old); render(true); }); }

// ---------- events ----------
document.addEventListener('click', async e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'undo') { toastEl.hidden = true; return undoFn?.(); }
  if ('close' in d) return sheet.close();
  if (d.go) return go(d.go);
  if (d.say) return say([{ text: bare(d.say.replace(/ \(ج\..*\)/, '')) }]);
  if ('settings' in d) return settingsSheet();
  if ('backup' in d) return saveBackup();
  if ('restore' in d) return $('#backupfile').click();
  if (d.flag) { set[d.flag] = !set[d.flag]; saveSet(); hush(); render(true); if (sheet.open) settingsSheet(); return; }
  if (d.level) { set.level = d.level; saveSet(); return render(true); }
  if (d.dir) { set.dir = d.dir; saveSet(); return render(true); }
  if (d.tense) { tense = d.tense; const box = b.closest('.conj'), t = document.createElement('div'); t.innerHTML = conjHTML(JSON.parse(box.dataset.conj)); box.replaceWith(t.firstChild); return; }
  const l = route.tab === 'lesson' && lessonBy(route.id);
  if (d.w) { const [i, j] = d.w.split('.'); return wordSheet(l.lines[i].words[j], l.lines[i]); }
  if (d.en) { const p = b.closest('.line').querySelector('.en'); p.hidden = !p.hidden; return; }
  if (d.playline || b.id === 'playall') {
    if (b.id === 'playall' && b.textContent === 'Stop') return hush();
    const pick = d.playline ? [l.lines[d.playline]] : l.lines;
    const p = say(pick.map(x => ({ text: x.words.map(w => w.ar).join(' '), el: $(`[data-line="${l.lines.indexOf(x)}"]`) })));
    if (b.id === 'playall' && $('.line.on')) b.textContent = 'Stop';
    return p;
  }
  if ('addword' in d) {
    const { w, line } = current, r = resolve(w, line), p = addCard(r);
    wordSheet(w, line); render(true); toast(r.verb && sample ? 'Card added. Claude is writing the conjugation.' : 'Card added');
    await p; if (sheet.open && current?.w === w) wordSheet(w, line); return;
  }
  if (d.addverb) { const v = VERBS[d.addverb]; addCard({ ar: v.ar, en: v.en, vk: v.key }); render(true); return toast('Card added'); }
  if (d.fill) { b.disabled = true; b.textContent = 'Writing…'; const cur = current; await fillVerb(d.fill); if (sheet.open && current === cur) cur.w ? wordSheet(cur.w, cur.line) : cardSheet(cur.card); return; }
  if (d.remove) return removeDoc(d.remove, 'Card deleted');
  if (d.dellesson) return removeDoc('lesson-' + d.dellesson, 'Conversation deleted');
  if (d.card) return cardSheet(d.card);
  if (d.quiz === 'start') { startQuiz(l); return drawQuiz(); }
  if (d.quiz === 'next') { quiz.i++; quiz.picked = null; if (quiz.i >= quiz.qs.length) save('progress', { done: { ...doneMap(), [l.id]: Date.now() } }); return drawQuiz(); }
  if (d.opt) { quiz.picked = +d.opt; const q = quiz.qs[quiz.i]; if (q.opts[quiz.picked] === q.w) quiz.right++; return drawQuiz(); }
  if ('review' in d) return startReview(d.review === 'all');
  if ('endreview' in d) { review = null; return render(); }
  if ('flip' in d) { review.open = true; return render(); }
  if (d.grade) {
    const id = review.q.shift(), g = +d.grade; save(id, { ...docs[id], ...grade(docs[id], g) });
    if (g === 0) review.q.splice(Math.min(3, review.q.length), 0, id); else review.done++;
    review.open = false; return render();
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id in drafts) drafts[t.id] = t.value;
  if (t.id === 'find') { if (route.tab === 'verbs') $('#verblist').innerHTML = verbRows(); else $('#cardlist').innerHTML = cardRows(cards().sort((a, b) => b.at - a.at)); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'backupfile' && t.files[0]) {
    t.files[0].text().then(x => { const n = readBackup(x); sheet.close(); render(true); toast(n ? `${n} card${n > 1 ? 's' : ''} restored` : 'Nothing new in that backup'); }).catch(() => toast('That file is not a backup from this app.'));
  }
  if (t.id === 'voice') { set.voice = t.value; saveSet(); }
  if (t.dataset.meaning && docs[t.dataset.meaning] && t.value.trim()) { save(t.dataset.meaning, { ...docs[t.dataset.meaning], en: t.value.trim() }); render(true); toast('Meaning saved'); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'topicform' && drafts.topic.trim() && !making) {
    making = 'lesson'; render(true); toast('Claude is writing your conversation. This can take a minute.');
    try { const l = await askLesson(drafts.topic.trim()), id = Date.now().toString(36); save('lesson-' + id, l); drafts.topic = ''; making = '';
      if (route.tab === 'lessons') go('lesson-' + id); else toast('Your conversation is ready under Lessons.'); }
    catch (x) { making = ''; if (route.tab === 'lessons') render(true); toast(aiError(x)); }
  }
  if (e.target.id === 'wordform' && (drafts.word.trim() || drafts.gloss.trim()) && !making) {
    const q = drafts.word.trim() || drafts.gloss.trim(), low = q.toLowerCase().replace(/^to /, '');
    const v = verbByForm(q) || Object.values(VERBS).find(x => x.en.replace(/\(.*?\)/g, '').split(',').some(p => p.trim().replace(/^to /, '') === low));
    if (v) { drafts.word = drafts.gloss = ''; if (!docs['card-v-' + v.key]) addCard({ ar: v.ar, en: v.en, vk: v.key }); render(true); return cardSheet('card-v-' + v.key); }
    if (SOLO) {
      const ar = /[ء-ي]/.test(q) ? q : '', en = drafts.gloss.trim();
      if (!ar || !en) return toast(ar ? 'Add the English meaning too.' : 'Write the word in Arabic letters.');
      const id = cardId(ar); if (!docs[id]) addCard({ ar, en }); drafts.word = drafts.gloss = ''; render(true); return toast('Card added');
    }
    if (!sample) return toast('New words need Claude. Open this page signed in to your Claude account.');
    making = 'word'; render(true);
    try { const r = await askVerb(q); drafts.word = ''; making = ''; const known = verbByForm(r.ar);
      const x = known && r.conj ? { ar: known.ar, en: known.en, vk: known.key, ex: r.ex, exEn: r.exEn } : r, id = cardId(x.ar, x.vk);
      if (!docs[id]) addCard(x); if (route.tab === 'cards' && !review) render(true); cardSheet(id); }
    catch (x) { making = ''; if (route.tab === 'cards' && !review) render(true); toast(aiError(x)); }
  }
});
sheet.addEventListener('close', () => { document.body.append(toastEl); hush(); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); const now = route.id ? route.tab + '-' + route.id : route.tab; if (h && h !== now) go(h); });

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ drafts, review, at: route }));
const start = s => {
  Object.assign(drafts, s?.drafts || {});
  const f = drafts.find; go(location.hash.slice(1) || (s?.at ? (s.at.id ? s.at.tab + '-' + s.at.id : s.at.tab) : 'lessons')); drafts.find = f;
  if (s?.review) review = s.review;
  if (f || review) render(true);
  connect().catch(() => { sync = 'local'; });
};
hot?.ready ? hot.ready(start) : start(hot?.data);
if (SOLO) {
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
}
