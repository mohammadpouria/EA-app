// Egyptian Arabic content and verb engine. Plain script: everything hangs off window.EGY.
(function (root) {
  const MARKS = /[\u064B-\u0652]/g;
  const strip = s => s.replace(MARKS, '');
  const bare = s => s.replace(/[.,!?؟،…:"«»]/g, '').trim();
  // Adds the fatha before long alif / alif maqsura / ta marbuta, so the source can leave it out.
  const fix = s => s
    .replace(/([ء-غف-هوي])(ّ?)(?=[اىة])/g, (m, c, sh, i, all) => {
      if ('اآىةأإ'.includes(c)) return m;
      const next = i + m.length;
      if (all[next + 1] === 'ً') return m;
      if (all[next] === 'ا' && all[next + 1] === 'ِ') return m; // الاِشْتِراك: that alef is not a long a
      if (c === 'و' && !sh && all[i - 1] === 'ُ' && all[next] === 'ا' && !/[ء-ي]/.test(all[next + 1] || '')) return m;
      return c + sh + 'َ';
    });

  // ---------- verbs ----------
  const PERSONS = [
    ['أَنا', 'I'], ['إِنْتَ', 'you (m)'], ['إِنْتِ', 'you (f)'], ['هُوَّ', 'he'],
    ['هِيَّ', 'she'], ['إِحْنا', 'we'], ['إِنْتُوا', 'you (pl)'], ['هُمَّ', 'they']];

  const negate = f =>
    /وا$/.test(f) ? f.slice(0, -1) + 'ش' :
    /ى$/.test(f) ? f.slice(0, -1) + 'اش' :
    /[يا]$/.test(f) ? f + 'ش' :
    /ّ[َُِ]?$/.test(f) ? f + 'ِش' : f + 'ْش';

  function conjugate(v) {
    // past
    const { A, B, V, I, J } = v;
    const long = /ي$/.test(A), tt = /ت$/.test(A), nn = /ن$/.test(A);
    const t = tt ? 'ّ' : long ? 'ت' : 'ْت';
    const past = [A + t, A + t, A + t + 'ِي', B, V + 'ِت',
      A + (nn ? 'ّا' : long ? 'نا' : 'ْنا'), A + t + 'ُوا', V + 'ُوا'];
    // "ma" drops an initial helping vowel, and a short i in an open first syllable
    const ma = f => 'مَ' + f.replace(/^اِ/, '').replace(/^(.)ِ(.)ِ/, '$1ْ$2ِ');
    const negPast = past.map((f, i) => i < 2 ? ma(f) + (long ? 'ْش' : 'ِش') : ma(negate(f)));
    // imperfect
    const cc = v.pv === '0' || /^.ْ/.test(I) || /^.[َُِ]?ّ/.test(I);
    const pv = { i: 'ِ', u: 'ُ', 0: '' }[v.pv];
    const P = [null, 'ت', 'ت', 'ي', 'ت', 'ن', 'ت', 'ي'];
    const body = [I, I, J + 'ِي', I, I, I, J + 'ُوا', J + 'ُوا'];
    const link = cc ? pv : 'ْ';
    const sub = body.map((b, i) => i ? P[i] + (pv) + b : v.w ? 'أَ' + b.slice(1) : v.pv === '0' ? 'آ' + b.slice(1) : 'أَ' + b);
    const pres = body.map((b, i) => i ? 'بِ' + P[i] + link + b : v.w ? 'بَ' + b.slice(1) : v.pv === '0' ? 'ب' + b : 'بَ' + b);
    const fut = body.map((b, i) => i ? 'هَ' + P[i] + link + b : v.w ? 'هَ' + b.slice(1) : v.pv === '0' ? 'ه' + b : 'هَ' + b);
    const negPres = body.map((b, i) => negate(i ? (cc ? 'مَبْ' : 'مَبِ') + P[i] + link + b : 'مَ' + pres[0]));
    const imp = v.imp || [body[1], body[2], body[6]].map(b => cc ? 'ا' + pv + b : b);
    const negImp = [1, 2, 6].map(i => negate('مَتْ'.slice(0, 3) + (cc ? pv : 'ْ') + body[i]));
    const part = [v.pm, v.pf + 'َة', v.pf + 'ِين'];
    return finish({ past, pres, fut, sub, imp, part, negPast, negPres, negFut: fut.map(f => 'مِش ' + f), negImp, ...(v.over || {}) });
  }
  // the prefix vowel for negative commands is written on the ت itself
  function finish(c) {
    const o = {};
    for (const k in c) o[k] = c[k].map(f => fix(f).normalize('NFC'));
    return o;
  }

  // key | meaning | past A (before -t/-na) | past "he" | past before vowel | prefix | present | present before vowel | participle m | participle f/pl stem | commands
  const VERB_ROWS = `
write|to write|كَتَب|كَتَب|كَتَب|i|كْتِب|كْتِب|كاتِب|كاتْب
drink|to drink|شِرِب|شِرِب|شِرْب|i|شْرَب|شْرَب|شارِب|شارْب
know|to know|عِرِف|عِرِف|عِرْف|i|عْرَف|عْرَف|عارِف|عارْف
understand|to understand|فِهِم|فِهِم|فِهْم|i|فْهَم|فْهَم|فاهِم|فاهْم
do|to do, to make|عَمَل|عَمَل|عَمَل|i|عْمِل|عْمِل|عامِل|عامْل
play|to play|لِعِب|لِعِب|لِعْب|i|لْعَب|لْعَب|لاعِب|لاعْب
hear|to hear, to listen|سِمِع|سِمِع|سِمْع|i|سْمَع|سْمَع|سامِع|سامْع
godown|to go down, get off, go out|نِزِل|نِزِل|نِزْل|i|نْزِل|نْزِل|نازِل|نازْل
ride|to ride, to get in (a vehicle)|رِكِب|رِكِب|رِكْب|i|رْكَب|رْكَب|راكِب|راكْب
return|to return, to go back|رِجِع|رِجِع|رِجْع|i|رْجَع|رْجَع|راجِع|راجْع
goout|to go out|خَرَج|خَرَج|خَرَج|u|خْرُج|خْرُج|خارِج|خارْج
enter|to enter, to go in|دَخَل|دَخَل|دَخَل|u|دْخُل|دْخُل|داخِل|داخْل
order|to order, to ask for|طَلَب|طَلَب|طَلَب|u|طْلُب|طْلُب|طالِب|طالْب
sit|to sit, to stay|قَعَد|قَعَد|قَعَد|u|قْعُد|قْعُد|قاعِد|قاعْد
cook|to cook|طَبَخ|طَبَخ|طَبَخ|u|طْبُخ|طْبُخ|طابِخ|طابْخ
live|to live (somewhere)|سَكَن|سَكَن|سَكَن|u|سْكُن|سْكُن|ساكِن|ساكْن
pay|to pay|دَفَع|دَفَع|دَفَع|i|دْفَع|دْفَع|دافِع|دافْع
open|to open|فَتَح|فَتَح|فَتَح|i|فْتَح|فْتَح|فاتِح|فاتْح
close|to close|قَفَل|قَفَل|قَفَل|i|قْفِل|قْفِل|قافِل|قافْل
ask|to ask|سَأَل|سَأَل|سَأَل|i|سْأَل|سْأَل|سائِل|سائْل
arrive|to arrive|وِصِل|وِصِل|وِصْل|i|وْصَل|وْصَل|واصِل|واصْل
wear|to wear, to get dressed|لِبِس|لِبِس|لِبْس|i|لْبِس|لْبِس|لابِس|لابْس
finish|to finish, to be over|خِلِص|خِلِص|خِلْص|i|خْلَص|خْلَص|خالِص|خالْص
beable|to be able to, can|قِدِر|قِدِر|قِدْر|i|قْدَر|قْدَر|قادِر|قادْر
book|to book, to reserve|حَجَز|حَجَز|حَجَز|i|حْجِز|حْجِز|حاجِز|حاجْز
send|to send|بَعَت|بَعَت|بَعَت|i|بْعَت|بْعَت|باعِت|باعْت
start|to start|بَدَأ|بَدَأ|بَدَأ|i|بْدَأ|بْدَأ|بادِئ|بادْئ
see|to see|شُف|شاف|شاف|i|شُوف|شُوف|شايِف|شايْف
say|to say, to tell|قُل|قال|قال|i|قُول|قُول|قايِل|قايْل
go|to go|رُح|راح|راح|i|رُوح|رُوح|رايِح|رايْح
getup|to get up|قُم|قام|قام|i|قُوم|قُوم|قايِم|قايْم
visit|to visit|زُر|زار|زار|i|زُور|زُور|زايِر|زايْر
be|to be|كُن|كان|كان|i|كُون|كُون|كايِن|كايْن
bring|to bring, to get|جِب|جاب|جاب|i|جِيب|جِيب|جايِب|جايْب
leave|to leave (something), to let go|سِب|ساب|ساب|i|سِيب|سِيب|سايِب|سايْب
sell|to sell|بِع|باع|باع|i|بِيع|بِيع|بايِع|بايْع
sleep|to sleep|نِم|نام|نام|i|نام|نام|نايِم|نايْم
fear|to be afraid|خُف|خاف|خاف|i|خاف|خاف|خايِف|خايْف
love|to love, to like|حَبّي|حَبّ|حَبّ|i|حِبّ|حِبّ|حابِب|حابّ
put|to put|حَطّي|حَطّ|حَطّ|i|حُطّ|حُطّ|حاطِط|حاطّ
turnround|to turn, to go around|لَفّي|لَفّ|لَفّ|i|لِفّ|لِفّ|لافِف|لافّ
take|to take|خَد|خَد|خَد|0|اخُد|اخْد|واخِد|واخْد|خُد,خُدِي,خُدُوا
eat|to eat|كَل|كَل|كَل|0|اكُل|اكْل|واكِل|واكْل|كُل,كُلِي,كُلُوا
walk|to walk, to leave|مِشِي|مِشِي|مِشْي|i|مْشِي|مْش|ماشِي|ماشْي
forget|to forget|نِسِي|نِسِي|نِسْي|i|نْسى|نْس|ناسِي|ناسْي
wakeup|to wake up|صِحِي|صِحِي|صِحْي|i|صْحى|صْح|صاحِي|صاحْي
become|to become, to be (from now on)|بَقي|بَقى|بَق|i|بْقى|بْق|باقِي|باقْي
find|to find|لَقي|لَقى|لَق|i|لاقِي|لاق|لاقِي|لاقْي
buy|to buy|اِشْتَري|اِشْتَرى|اِشْتَر|i|شْتِرِي|شْتِر|مِشْتِرِي|مِشْتِرْي
wait|to wait|اِسْتَنّي|اِسْتَنّى|اِسْتَنّ|i|سْتَنّى|سْتَنّ|مِسْتَنِّي|مِسْتَنِّيّ
give|to give|اِدّي|اِدّى|اِدّ|i|دِّي|دّ|مِدِّي|مِدِّيّ
talkto|to talk to, to call|كَلِّم|كَلِّم|كَلِّم|i|كَلِّم|كَلِّم|مِكَلِّم|مِكَلِّم
try|to try (something out)|جَرَّب|جَرَّب|جَرَّب|i|جَرَّب|جَرَّب|مِجَرَّب|مِجَرَّب
think|to think|فَكَّر|فَكَّر|فَكَّر|i|فَكَّر|فَكَّر|مِفَكَّر|مِفَكَّر
fix|to fix, to repair|صَلَّح|صَلَّح|صَلَّح|i|صَلَّح|صَلَّح|مِصَلَّح|مِصَلَّح
change|to change|غَيَّر|غَيَّر|غَيَّر|i|غَيَّر|غَيَّر|مِغَيَّر|مِغَيَّر
help|to help|ساعِد|ساعِد|ساعْد|i|ساعِد|ساعْد|مِساعِد|مِساعْد
travel|to travel|سافِر|سافِر|سافْر|i|سافِر|سافْر|مِسافِر|مِسافْر
study|to study|ذاكِر|ذاكِر|ذاكْر|i|ذاكِر|ذاكْر|مِذاكِر|مِذاكْر
speak|to speak|اِتْكَلِّم|اِتْكَلِّم|اِتْكَلِّم|i|تْكَلِّم|تْكَلِّم|مِتْكَلِّم|مِتْكَلِّم
learn|to learn|اِتْعَلِّم|اِتْعَلِّم|اِتْعَلِّم|i|تْعَلِّم|تْعَلِّم|مِتْعَلِّم|مِتْعَلِّم
belate|to be late|اِتْأَخَّر|اِتْأَخَّر|اِتْأَخَّر|i|تْأَخَّر|تْأَخَّر|مِتْأَخَّر|مِتْأَخَّر
work|to work|اِشْتَغَل|اِشْتَغَل|اِشْتَغَل|i|شْتَغَل|شْتَغَل|شَغّال|شَغّال
phone|to phone, to contact|اِتَّصَل|اِتَّصَل|اِتَّصَل|i|تِّصِل|تِّصْل|مِتِّصِل|مِتِّصْل
come|to come|جِي|جِه|جِه|i|يجِي|يج|جايّ|جايّ`;

  const come = {
    past: ['جِيت', 'جِيت', 'جِيتِي', 'جِه', 'جَت', 'جِينا', 'جِيتُوا', 'جُم'],
    negPast: ['مَجِيتْش', 'مَجِيتْش', 'مَجِيتِيش', 'مَجاش', 'مَجَتْش', 'مَجِيناش', 'مَجِيتُوش', 'مَجُوش'],
    sub: ['آجِي', 'تِيجِي', 'تِيجِي', 'يِيجِي', 'تِيجِي', 'نِيجِي', 'تِيجُوا', 'يِيجُوا'],
    pres: ['باجِي', 'بِتِيجِي', 'بِتِيجِي', 'بِيِيجِي', 'بِتِيجِي', 'بِنِيجِي', 'بِتِيجُوا', 'بِيِيجُوا'],
    negPres: ['مَباجِيش', 'مَبْتِيجِيش', 'مَبْتِيجِيش', 'مَبْيِيجِيش', 'مَبْتِيجِيش', 'مَبْنِيجِيش', 'مَبْتِيجُوش', 'مَبْيِيجُوش'],
    imp: ['تَعالى', 'تَعالِي', 'تَعالُوا'], negImp: ['مَتِيجِيش', 'مَتِيجِيش', 'مَتِيجُوش']
  };
  come.fut = ['هاجِي', 'هَتِيجِي', 'هَتِيجِي', 'هَيِيجِي', 'هَتِيجِي', 'هَنِيجِي', 'هَتِيجُوا', 'هَيِيجُوا'];
  come.negFut = come.fut.map(f => 'مِش ' + f);
  const work = { part: ['شَغّال', 'شَغّالَة', 'شَغّالِين'] };

  const VERBS = {}, FORMS = {};
  function addVerb([key, en, A, B, V, pv, I, J, pm, pf, imp], w) {
    const over = key === 'come' ? come : key === 'work' ? work : undefined;
    if (VERBS[key]) throw Error('verb twice: ' + key);
    const v = VERBS[key] = { key, en, ar: fix(B), c: conjugate({ A, B, V, pv, I, J, pm, pf, w, imp: imp && imp.split(','), over }) };
    for (const k in v.c) if (k !== 'negFut') for (const f of v.c[k]) FORMS[f] ??= key;
  }
  for (const row of VERB_ROWS.trim().split('\n')) addVerb(row.split('|'));

  // Most verbs follow a pattern, so a row gives only the pattern and the stem:
  // pattern | key | meaning | stem...
  const drop = s => s.replace(/ِ(.)$/, 'ْ$1');  // saafir -> saafr- before a vowel
  const PATTERNS = {
    // three consonants, past vowel, present vowel: k t b, a, i
    1: ([c, p, x]) => { const [a, b, d] = c.split(' '), m = { a: 'َ', i: 'ِ', u: 'ُ' }, past = a + m[p] + b + m[p] + d, pr = a + 'ْ' + b + m[x] + d;
      return [past, past, p === 'i' ? a + 'ِ' + b + 'ْ' + d : past, x === 'u' ? 'u' : 'i', pr, pr, a + 'ا' + b + 'ِ' + d, a + 'ا' + b + 'ْ' + d]; },
    // long vowel in the middle: sh f, short past vowel, present vowel letter
    h: ([c, p, x]) => { const [a, d] = c.split(' '), pr = a + { u: 'ُو', i: 'ِي', a: 'ا' }[x] + d;
      return [a + { u: 'ُ', i: 'ِ' }[p] + d, a + 'ا' + d, a + 'ا' + d, 'i', pr, pr, a + 'اي' + 'ِ' + d, a + 'اي' + 'ْ' + d]; },
    // doubled last consonant: r d, present vowel
    d: ([c, x]) => { const [a, d] = c.split(' '), pa = a + 'َ' + d + 'ّ', pr = a + { u: 'ُ', i: 'ِ' }[x] + d + 'ّ';
      return [pa + 'ي', pa, pa, 'i', pr, pr, a + 'ا' + d + 'ِ' + d, a + 'ا' + d + 'ّ']; },
    // weak last consonant: r m, past vowel, present vowel
    y: ([c, p, x]) => { const [a, b] = c.split(' '), I = a + 'ْ' + b, past = p === 'a' ? [a + 'َ' + b + 'ي', a + 'َ' + b + 'ى', a + 'َ' + b] : [a + 'ِ' + b + 'ِي', a + 'ِ' + b + 'ِي', a + 'ِ' + b + 'ْي'];
      return [...past, 'i', I + (x === 'a' ? 'ى' : 'ِي'), I, a + 'ا' + b + 'ِي', a + 'ا' + b + 'ْي']; },
    2: ([s]) => [s, s, s, 'i', s, s, 'مِ' + s, 'مِ' + s],
    '2y': ([s]) => [s + 'ي', s + 'ى', s, 'i', s + 'ِي', s, 'مِ' + s + 'ِي', 'مِ' + s + 'ِيّ'],
    3: ([s]) => [s, s, drop(s), 'i', s, drop(s), 'مِ' + s, 'مِ' + drop(s)],
    5: ([s]) => ['اِ' + s, 'اِ' + s, 'اِ' + s, 'i', s, s, 'مِ' + s, 'مِ' + s],
    '5y': ([s]) => ['اِ' + s + 'ي', 'اِ' + s + 'ى', 'اِ' + s, 'i', s + 'ى', s, 'مِ' + s + 'ِي', 'مِ' + s + 'ِيّ'],
    6: ([s]) => ['اِ' + s, 'اِ' + s, 'اِ' + drop(s), 'i', s, drop(s), 'مِ' + s, 'مِ' + drop(s)],
    8: ([s, p]) => ['اِ' + s, 'اِ' + s, 'اِ' + s, 'i', p, drop(p), 'مِ' + p, 'مِ' + drop(p)],
    w: r => r, x: r => r
  };
  const addVerbs = text => { for (const row of text.trim().split('\n')) { const [t, key, en, ...r] = row.split('|'); addVerb([key, en, ...PATTERNS[t](r)], t === 'w'); } };

  const TENSES = [
    ['past', 'Past', 'I did', 'negPast'], ['pres', 'Present', 'I do, I am doing', 'negPres'],
    ['fut', 'Future', 'I will do', 'negFut'], ['sub', 'After عايِز', 'the plain form, used after want, can, must', null],
    ['imp', 'Command', 'do it!', 'negImp'], ['part', 'Participle', 'doing, having done', null]];

  // ---------- lessons ----------
  // speaker | English | word~gloss~base form (or @verb)~base meaning / word~gloss ...
  const L = (id, ar, en, where, notes, text) => ({
    id, level: 'A2', ar: fix(ar), en, where, notes: notes.map(n => [fix(n[0]), n[1]]),
    lines: text.trim().split('\n').map(r => {
      const [who, tr, toks] = r.split('|');
      return { who, en: tr, words: toks.split(' / ').map(t => {
        const [w, g, ref, refEn] = t.trim().split('~');
        const o = { ar: fix(w), en: g };
        if (ref && ref[0] === '@') o.v = ref.slice(1);
        else if (ref) { o.base = fix(ref); o.baseEn = refEn || g; }
        return o;
      }) };
    })
  });

  const LESSONS = [
    L('neighbour', 'إِزَّيَّك؟', 'Meeting a neighbour', 'On the stairs', [
      ['إِزَّيَّك / إِزَّيِّك', 'How are you, to a man and to a woman. Only the last vowel changes.'],
      ['ساكِن، ساكْنَة، ساكْنِين', 'For “I live” Egyptians use the participle, not the verb: أَنا ساكِن هِنا.']], `
Karim|Good morning! How are you?|صَباح الخير!~good morning / إِزَّيِّك؟~how are you? (to a woman)
Mona|Good morning! I'm fine, thank God. And you?|صَباح النُّور!~good morning (reply) / الحَمْدُ لِلَّه،~thank God, I'm fine / كُوَيِّسَة.~good, fine (f)~كُوَيِّس~good, fine / وِإِنْتَ؟~and you?~إِنْتَ~you (m)
Karim|All good. Are you new here?|تَمام.~all good, perfect / إِنْتِ~you (f) / جِدِيدَة~new (f)~جِدِيد~new / هِنا؟~here
Mona|Yes, I live on the third floor.|أَيْوَه،~yes / أَنا~I / ساكْنَة~living (f)~@live / فِي~in / الدُّور~the floor~دُور (ج. أَدْوار)~floor, storey / التّالِت.~the third~تالِت~third
Karim|Welcome! My name is Karim. What's your name?|أَهْلاً وِسَهْلاً!~welcome / اِسْمِي~my name~اِسْم (ج. أَسامِي)~name / كَرِيم.~Karim / اِسْمِك~your name (f)~اِسْم (ج. أَسامِي)~name / إيه؟~what
Mona|My name is Mona. Nice to meet you.|اِسْمِي~my name~اِسْم (ج. أَسامِي)~name / مُنى.~Mona / اِتْشَرَّفْنا.~nice to meet you
Karim|If you need anything, tell me.|لَوْ~if / مِحْتاجَة~needing (f)~مِحْتاج~needing, in need of / حاجَة~something~حاجَة (ج. حاجات)~thing / قُولِي لِي.~tell me (to a woman)~@say
Mona|Thank you, that's kind of you. Bye!|شُكْراً،~thank you / دَه~this, that (m) / مِن ذوقَك.~that's kind of you (to a man)~ذوق~good manners, taste / مَعَ السَّلامَة!~goodbye`),

    L('cafe', 'فِي القَهْوَة', 'Ordering at a café', 'At a street café', [
      ['مُمْكِن', 'Can I / could I. Put it before a noun or a plain verb: مُمْكِن أَقْعُد هِنا؟'],
      ['سُكَّر زِيادَة، مَظْبُوط، سادَة', 'Coffee is ordered by its sugar: extra, medium, none.']], `
Waiter|Welcome! What would you like to drink?|أَهْلاً!~hello, welcome / تِشْرَبُوا~you drink (pl)~@drink / إيه؟~what
Salma|Can I have a tea with mint, please?|مُمْكِن~can I, possible / شاي~tea / بِالنِّعْناع~with mint~نِعْناع~mint / لَوْ سَمَحْت؟~please (to a man)
Waiter|How many sugars?|كام~how many / مَعْلَقَة~spoon~مَعْلَقَة (ج. مَعالِق)~spoon / سُكَّر؟~sugar
Salma|Two spoons. And you, Omar?|مَعْلَقْتين.~two spoons~مَعْلَقَة (ج. مَعالِق)~spoon / وِإِنْتَ~and you (m)~إِنْتَ~you (m) / يا~hey (used when calling someone) / عُمَر؟~Omar
Omar|I want a Turkish coffee, medium sugar.|أَنا~I / عايِز~wanting (m)~عايِز، عايْزَة، عايْزِين~want (m, f, pl) / قَهْوَة~coffee / تُرْكِي~Turkish / مَظْبُوط.~just right, medium sugar
Waiter|Sure. Anything else?|حاضِر.~sure, right away / حاجَة~thing~حاجَة (ج. حاجات)~thing / تانْيَة؟~other (f)~تانِي~other, second
Omar|Yes, bring us some cold water.|أَيْوَه،~yes / هات لِنا~bring us~هات~give me, bring (command only) / مَيَّه~water / ساقْعَة.~cold (f)~ساقِع~cold (for things)
Salma|The bill, please. I'm paying today!|الحِساب~the bill~حِساب~bill, account / لَوْ سَمَحْت.~please (to a man) / أَنا~I / هَدْفَع~I will pay~@pay / النَّهارْدَه!~today
Omar|No way! It's on me.|لا~no / وِاللَّه!~I swear, really / عَلَيَّ أَنا.~it's on me`),

    L('taxi', 'فِي التّاكْسِي', 'Taking a taxi', 'From Dokki to downtown', [
      ['عَلى جَنْب', 'To the side. This is how you ask any driver to stop.'],
      ['يِمِين، شِمال، عَلى طُول', 'Right, left, straight on.']], `
Nadia|Downtown, please?|وِسْط البَلَد~downtown / لَوْ سَمَحْت؟~please (to a man)
Driver|Get in. Where exactly downtown?|اِتْفَضَّلِي،~go ahead, here you are (to a woman) / اِرْكَبِي.~get in (to a woman)~@ride / فين~where / بِالظَّبْط؟~exactly
Nadia|Next to the Opera. How long will it take?|جَنْب~next to / الأُوبِرا.~the Opera / هَناخُد~we will take~@take / قَدّ إيه؟~how much, how long
Driver|Half an hour. The traffic is heavy today.|نُصّ~half / ساعَة.~hour~ساعَة (ج. ساعات)~hour, clock / الزَّحْمَة~the traffic, the crowd~زَحْمَة~traffic, crowded / جامْدَة~heavy, intense (f)~جامِد~solid, intense, great / النَّهارْدَه.~today
Nadia|Is there another way? I'm late.|فِيه~there is / طَرِيق~road~طَرِيق (ج. طُرُق)~road, way / تانِي؟~other / أَنا~I / مِتْأَخَّرَة.~late (f)~@belate
Driver|OK, we'll go along the Nile.|ماشِي،~OK~ماشِي~OK, fine / هَنْرُوح~we will go~@go / مِن~from, by way of / عَلى~on / النِّيل.~the Nile
Nadia|Turn right here, then go straight.|لِفّ~turn (to a man)~@turnround / يِمِين~right / هِنا،~here / وِبَعْدين~and then~بَعْدين~then, later / عَلى طُول.~straight on
Nadia|Pull over here, please. How much?|عَلى جَنْب~to the side, pull over / هِنا~here / لَوْ سَمَحْت.~please (to a man) / كام؟~how much, how many
Driver|Whatever you like. Get home safely!|اللِّي~that which, what / تِدْفَعِيه.~you pay (f, it)~@pay / بِالسَّلامَة!~get there safely`),

    L('market', 'فِي السُّوق', 'Buying vegetables', 'At the neighbourhood market', [
      ['بِكام؟', 'How much does it cost? Use it with anything: الطَّماطِم بِكام؟'],
      ['كِيلُو، نُصّ كِيلُو، رُبْع كِيلُو', 'A kilo, half a kilo, a quarter. No “of” is needed: كِيلُو طَماطِم.']], `
Hoda|Good evening. How much are the tomatoes?|مَساء الخير.~good evening / الطَّماطِم~the tomatoes~طَماطِم~tomatoes / بِكام؟~how much is it?
Seller|The kilo is twenty pounds. Fresh from today!|الكِيلُو~the kilo~كِيلُو~kilo / بِعِشْرِين~for twenty~عِشْرِين~twenty / جِنيه.~pound (money)~جِنيه (ج. جِنيهات)~Egyptian pound / طازَة!~fresh
Hoda|That's too expensive! I bought them for fifteen yesterday.|دَه~this, that (m) / غالِي~expensive / أَوِي!~very / اِشْتَريتْها~I bought them~@buy / اِمْبارِح~yesterday / بِخَمَسْتاشَر.~for fifteen~خَمَسْتاشَر~fifteen
Seller|OK, for you, eighteen.|خَلاص،~OK, done / عَشانِك~for you (f)~عَشان~for, because / إِنْتِ،~you (f) / تَمَنْتاشَر.~eighteen
Hoda|Give me two kilos, and half a kilo of cucumbers.|اِدِّينِي~give me~@give / اِتْنين~two / كِيلُو،~kilo / وِنُصّ~and half~نُصّ~half / كِيلُو~kilo / خِيار.~cucumbers
Seller|Do you want onions? The onions are very nice.|عايْزَة~wanting (f)~عايِز، عايْزَة، عايْزِين~want (m, f, pl) / بَصَل؟~onions / البَصَل~the onions~بَصَل~onions / حِلْو~nice, sweet~حِلْو، حِلْوَة، حِلْوِين~nice, sweet, pretty / أَوِي.~very
Hoda|No thanks, I have some at home.|لا~no / شُكْراً،~thank you / عَنْدِي~I have~عَنْد~at, to have (possession) / فِي~in / البيت.~the house~بيت (ج. بِيُوت)~house, home
Seller|Anything else, ma'am?|أَيّ~any / خِدْمَة~service~خِدْمَة (ج. خَدَمات)~service, favour / تانْيَة~other (f)~تانِي~other, second / يا~hey (used when calling someone) / مَدام؟~madam
Hoda|That's all. Do you have change for a hundred?|بَسّ كِدَه.~that's all / مَعاك~do you have (on you, m)~مَعَ~with, to have on you / فَكَّة~small change / مِيَّة؟~a hundred`),

    L('plans', 'هَنِعْمِل إيه بُكْرَة؟', 'Making plans by phone', 'On the phone', [
      ['هَـ', 'The future is one letter in front of the verb: هَرُوح I will go, هَنْشُوف we will see.'],
      ['يَلّا', 'Come on, let’s go, let’s do it. It works on its own or before “we”: يَلّا نِخْرُج.']], `
Youssef|Hello? Hi Dina, where are you?|أَلُو؟~hello (on the phone) / إِزَّيِّك~how are you (f) / يا~hey (used when calling someone) / دِينا؟~Dina / إِنْتِ~you (f) / فين؟~where
Dina|I'm at home. What's up?|أَنا~I / فِي~in / البيت.~the house~بيت (ج. بِيُوت)~house, home / فِيه~there is / إيه؟~what
Youssef|What are you doing tomorrow evening?|هَتِعْمِلِي~you will do (f)~@do / إيه~what / بُكْرَة~tomorrow / بِاللّيل؟~at night~ليل~night
Dina|Nothing. I want to go out!|وَلا حاجَة.~nothing / عايْزَة~wanting (f)~عايِز، عايْزَة، عايْزِين~want (m, f, pl) / أَخْرُج!~I go out~@goout
Youssef|Let's go to the cinema. There's a new film.|يَلّا~let's, come on / نِرُوح~we go~@go / السِّينِما.~the cinema~سِينِما~cinema / فِيه~there is / فِيلْم~film~فِيلْم (ج. أَفْلام)~film / جِدِيد.~new
Dina|Nice idea! What time?|فِكْرَة~idea~فِكْرَة (ج. أَفْكار)~idea / حِلْوَة!~nice (f)~حِلْو، حِلْوَة، حِلْوِين~nice, sweet, pretty / السّاعَة~the hour, o'clock~ساعَة (ج. ساعات)~hour, clock / كام؟~how many, what
Youssef|At seven. I'll book the tickets now.|السّاعَة~the hour, o'clock~ساعَة (ج. ساعات)~hour, clock / سَبْعَة.~seven / هَحْجِز~I will book~@book / التَّذاكِر~the tickets~تَذْكَرَة (ج. تَذاكِر)~ticket / دِلْوَقْتِي.~now
Dina|OK. Wait for me in front of the cinema, and don't be late!|ماشِي.~OK / اِسْتَنّانِي~wait for me (to a man)~@wait / قُدّام~in front of / السِّينِما،~the cinema~سِينِما~cinema / وِمَتِتْأَخَّرْش!~and don't be late (to a man)~@belate
Youssef|Don't worry. See you tomorrow!|مَتْقَلَقِيش.~don't worry (to a woman)~قَلَق~worry / أَشُوفِك~I see you (f)~@see / بُكْرَة!~tomorrow`),

    L('restaurant', 'أَنا جَعان!', 'Eating at a restaurant', 'At a koshari place', [
      ['مِن غير', 'Without. Handy when ordering: مِن غير شَطَّة without chilli.'],
      ['تِسْلَم إِيدَك', 'Said to whoever cooked or made something for you: bless your hands.']], `
Tarek|I'm so hungry! Shall we eat koshari?|أَنا~I / جَعان~hungry (m)~جَعان، جَعانَة، جَعانِين~hungry (m, f, pl) / أَوِي!~very / ناكُل~we eat~@eat / كُشَرِي؟~koshari
Laila|Let's go. I love koshari.|يَلّا.~let's go / أَنا~I / بَحِبّ~I love~@love / الكُشَرِي.~koshari~كُشَرِي~koshari
Waiter|Welcome. Small, medium or large?|أَهْلاً.~welcome / صُغَيَّر~small / وَلّا~or (in questions) / وَسَط~medium / وَلّا~or (in questions) / كِبِير؟~big
Tarek|One large, and one medium without onions.|واحِد~one / كِبِير،~big / وِواحِد~and one~واحِد~one / وَسَط~medium / مِن غير~without / بَصَل.~onions
Waiter|Do you want chilli?|عايْزِين~wanting (pl)~عايِز، عايْزَة، عايْزِين~want (m, f, pl) / شَطَّة؟~chilli sauce
Laila|A little, not too much.|شْوَيَّة~a little / صُغَيَّرِين،~small (pl), tiny~صُغَيَّر~small / مِش~not / كِتِير.~a lot
Tarek|How is the food?|الأَكْل~the food~أَكْل~food / عامِل إيه؟~how is it (how's it doing)?~عامِل إيه؟~how are you, how is it doing?
Laila|Delicious! I'm full, I can't finish it.|حِلْو~nice, tasty~حِلْو، حِلْوَة، حِلْوِين~nice, sweet, pretty / أَوِي!~very / شِبِعْت،~I'm full~شَبْعان~full (after eating) / مِش~not / قادْرَة~able (f)~@beable / أَخَلَّصُه.~I finish it~خَلَّص~he finished (something)
Tarek|Can we have the bill, please?|مُمْكِن~can we, possible / الحِساب~the bill~حِساب~bill, account / لَوْ سَمَحْت؟~please (to a man)`),

    L('family', 'عيلْتِي', 'Talking about family', 'Looking at photos', [
      ['عَنْدِي، عَنْدَك، عَنْدِك', 'I have, you have (m), you have (f). Egyptian has no verb “to have”.'],
      ['أَكْبَر مِنِّي', 'Older than me. The comparing form stays the same for men and women.']], `
Heba|Who is this in the photo?|مِين~who / دَه~this (m) / اللِّي~who, that / فِي~in / الصُّورَة؟~the picture~صُورَة (ج. صُوَر)~picture, photo
Adam|This is my brother Ali. He is older than me.|دَه~this (m) / أَخُويا~my brother~أَخّ (ج. إِخْوات)~brother / عَلِي.~Ali / هُوَّ~he / أَكْبَر~older, bigger~كِبِير~big, old / مِنِّي.~than me~مِن~from, than
Heba|Do you have sisters?|عَنْدَك~do you have (m)~عَنْد~at, to have (possession) / إِخْوات~brothers and sisters~أُخْت (ج. إِخْوات)~sister / بَنات؟~girls~بِنْت (ج. بَنات)~girl, daughter
Adam|One sister. She got married last year.|أُخْت~sister~أُخْت (ج. إِخْوات)~sister / واحْدَة.~one (f)~واحِد~one / اِتْجَوِّزِت~she got married~اِتْجَوِّز~he got married / السَّنَة~the year~سَنَة (ج. سِنِين)~year / اللِّي فاتِت.~last, that passed (f)~اللِّي فات~last (week, month)
Heba|Congratulations! And your parents, where do they live?|مَبْرُوك!~congratulations / وِأَهْلَك~and your family (m)~أَهْل~family, parents / ساكْنِين~living (pl)~@live / فين؟~where
Adam|In Alexandria. I visit them every month.|فِي~in / إِسْكِنْدِرِيَّة.~Alexandria / بَزُورْهُم~I visit them~@visit / كُلّ~every, all / شَهْر.~month~شَهْر (ج. شُهُور)~month
Heba|What does your father do?|باباك~your dad (m)~بابا~dad / بِيِشْتَغَل~he works~@work / إيه؟~what
Adam|He was a teacher, but now he's retired.|كان~he was~@be / مُدَرِّس،~teacher~مُدَرِّس (ج. مُدَرِّسِين)~teacher / بَسّ~but / دِلْوَقْتِي~now / عَلى المَعاش.~retired~مَعاش~pension`),

    L('directions', 'لَوْ سَمَحْت، فين…؟', 'Asking for directions', 'On the street', [
      ['أَرُوح إِزّاي؟', 'How do I get there? أَرُوح is the plain “I go”, with no بـ.'],
      ['قُرَيِّب مِن / بِعِيد عَن', 'Near to, far from.']], `
Sara|Excuse me, where is the metro station?|لَوْ سَمَحْت،~excuse me, please (to a man) / فين~where / مَحَطِّة~station (of)~مَحَطَّة (ج. مَحَطّات)~station / المِتْرُو؟~the metro~مِتْرُو~metro
Man|Go straight, and at the traffic light turn left.|اِمْشِي~walk, go~@walk / عَلى طُول،~straight on / وِعَنْد~and at~عَنْد~at, to have (possession) / الإِشارَة~the traffic light~إِشارَة (ج. إِشارات)~traffic light, sign / لِفِّي~turn (to a woman)~@turnround / شِمال.~left
Sara|Is it far from here?|هِيَّ~it, she / بِعِيدَة~far (f)~بِعِيد~far / عَن~from, about / هِنا؟~here
Man|No, it's near. Five minutes on foot.|لا،~no / قُرَيِّبَة.~near (f)~قُرَيِّب~near / خَمَس~five / دَقايِق~minutes~دِقِيقَة (ج. دَقايِق)~minute / مَشْي.~walking
Sara|Sorry, I didn't understand. Can you say it again, slowly?|مَعْلِشّ،~sorry, never mind / مَفْهِمْتِش.~I didn't understand~@understand / مُمْكِن~can you, possible / تِقُول~you say (m)~@say / تانِي~again~تانِي~again, other / بِالرّاحَة؟~slowly, gently
Man|See the pharmacy? The station is behind it.|شايْفَة~seeing (f)~@see / الصَّيْدَلِيَّة؟~the pharmacy~صَيْدَلِيَّة (ج. صَيْدَلِيّات)~pharmacy / المَحَطَّة~the station~مَحَطَّة (ج. مَحَطّات)~station / وَراها.~behind it~وَرا~behind
Sara|Ah, now I understand. Thank you very much!|آه،~ah, yes / فِهِمْت~I understood~@understand / دِلْوَقْتِي.~now / شُكْراً~thank you / جِدّاً!~very much
Man|You're welcome. Have a good day.|العَفْو.~you're welcome / يومِك~your day (f)~يوم (ج. أَيّام)~day / سَعِيد.~happy`),

    L('routine', 'يومِي العادِي', 'My daily routine', 'Chatting at work', [
      ['بَصْحى، بَرُوح، بَرْجَع', 'The بـ in front makes a habit, or something happening right now.'],
      ['لازِم', 'Must. It never changes and takes the plain verb: لازِم أَمْشِي I have to go.']], `
Rana|What time do you wake up?|بِتِصْحى~you wake up (m)~@wakeup / السّاعَة~the hour, o'clock~ساعَة (ج. ساعات)~hour, clock / كام؟~how many, what
Hany|At six. I have to leave early.|السّاعَة~the hour, o'clock~ساعَة (ج. ساعات)~hour, clock / سِتَّة.~six / لازِم~must, have to / أَنْزِل~I go out, go down~@godown / بَدْرِي.~early
Rana|Do you have breakfast at home?|بِتِفْطَر~you have breakfast (m)~فِطِر~he had breakfast / فِي~in / البيت؟~the house~بيت (ج. بِيُوت)~house, home
Hany|No, I eat a foul sandwich on the way.|لا،~no / باكُل~I eat~@eat / سَنْدِوِتْش~sandwich~سَنْدِوِتْش (ج. سَنْدِوِتْشات)~sandwich / فُول~fava beans / فِي~in / السِّكَّة.~the way, the road~سِكَّة (ج. سِكَك)~way, road
Rana|And when do you get home?|وِبِتِرْجَع~and you return (m)~@return / البيت~home~بيت (ج. بِيُوت)~house, home / إِمْتى؟~when
Hany|Around five. Then I sleep for an hour.|حَوالِي~around, about / خَمْسَة.~five / وِبَعْدين~and then~بَعْدين~then, later / بَنام~I sleep~@sleep / ساعَة.~hour~ساعَة (ج. ساعات)~hour, clock
Rana|And in the evening?|وِبِاللّيل؟~and at night~ليل~night
Hany|I cook, or I sit with my friends at the café.|بَطْبُخ،~I cook~@cook / أَوْ~or / بَقْعُد~I sit~@sit / مَعَ~with / أَصْحابِي~my friends~صاحِب (ج. أَصْحاب)~friend / عَلى~at, on / القَهْوَة.~the café~قَهْوَة (ج. قَهاوِي)~café, coffee
Rana|I don't sleep before one o'clock!|أَنا~I / مَبَنامْش~I don't sleep~@sleep / قَبْل~before / السّاعَة~the hour, o'clock~ساعَة (ج. ساعات)~hour, clock / واحْدَة!~one (f)~واحِد~one`),

    L('pharmacy', 'سَلامْتَك!', 'At the pharmacy', 'Feeling unwell', [
      ['عَنْدِي بَرْد / صُداع / مَغَص', 'I have a cold, a headache, stomach cramps. Same عَنْدِي as for having things.'],
      ['سَلامْتَك / سَلامْتِك', 'Get well soon, to a man and to a woman. The answer is اللَّه يِسَلِّمَك.']], `
Pharmacist|Hello, how can I help you?|أَهْلاً،~hello / أَقْدَر~I can~@beable / أَساعْدَك~I help you (m)~@help / إِزّاي؟~how
Sami|I'm tired and I have a headache.|أَنا~I / تَعْبان~tired, unwell (m)~تَعْبان، تَعْبانَة، تَعْبانِين~tired, unwell (m, f, pl) / وِعَنْدِي~and I have~عَنْد~at, to have (possession) / صُداع.~headache
Pharmacist|Since when?|مِن إِمْتى؟~since when~إِمْتى~when
Sami|Since yesterday. I didn't sleep well.|مِن~since, from / اِمْبارِح.~yesterday / مَنِمْتِش~I didn't sleep~@sleep / كُوَيِّس.~well, good
Pharmacist|Do you have a fever? A cough?|عَنْدَك~do you have (m)~عَنْد~at, to have (possession) / سُخُونِيَّة؟~fever / كُحَّة؟~cough
Sami|A light cough, but no fever.|كُحَّة~cough / خَفِيفَة،~light (f)~خَفِيف~light / بَسّ~but / مَفِيش~there isn't / سُخُونِيَّة.~fever
Pharmacist|Here is some medicine. Read the leaflet, and drink a lot of water.|اِتْفَضَّل~here you are (to a man) / الدَّوا.~the medicine~دَوا (ج. أَدْوِيَة)~medicine / اِقْرا~read (to a man)~قَرا~he read / الوَرَقَة،~the paper, the leaflet~وَرَقَة (ج. وَرَق)~paper / وِاشْرَب~and drink (to a man)~@drink / مَيَّه~water / كِتِير.~a lot
Pharmacist|If you don't get better, see a doctor. Get well soon!|لَوْ~if / مَبَقِيتْش~you didn't become (m)~@become / أَحْسَن~better~كُوَيِّس~good / رُوح~go (to a man)~@go / لِلدُّكْتُور.~to the doctor~دُكْتُور (ج. دَكاتْرَة)~doctor / سَلامْتَك!~get well soon (to a man)
Sami|Thank you.|اللَّه يِسَلِّمَك.~thank you (reply to get well soon, to a man)`),

    L('plumber', 'الحَنَفِيَّة خَرْبانَة', 'A repair at home', 'Calling a plumber', [
      ['مَفِيش', 'There isn’t, there is no. The opposite of فِيه.'],
      ['بِتاعِي، بِتاعْتِي', 'Mine: the first for masculine things, the second for feminine ones.']], `
Noha|Hello, is this Mr. Mahmoud the plumber?|أَلُو،~hello (on the phone) / أُسْطى~master (title for a craftsman or driver) / مَحْمُود~Mahmoud / السَّبّاك؟~the plumber~سَبّاك (ج. سَبّاكِين)~plumber
Mahmoud|Yes, that's me. What's the problem?|أَيْوَه،~yes / أَنا.~I, me / إيه~what / المُشْكِلَة؟~the problem~مُشْكِلَة (ج. مَشاكِل)~problem
Noha|The kitchen tap is broken, and there is water on the floor.|حَنَفِيِّة~tap (of)~حَنَفِيَّة (ج. حَنَفِيّات)~tap / المَطْبَخ~the kitchen~مَطْبَخ (ج. مَطابِخ)~kitchen / خَرْبانَة،~broken (f)~خَرْبان~broken, not working / وِفِيه~and there is~فِيه~there is / مَيَّه~water / عَلى~on / الأَرْض.~the floor~أَرْض~floor, ground
Mahmoud|Turn off the water first. Where do you live?|اِقْفِلِي~turn off, close (to a woman)~@close / المَيَّه~the water~مَيَّه~water / الأَوِّل.~first / ساكْنَة~living (f)~@live / فين؟~where
Noha|In Maadi, Street 9. Can you come today?|فِي~in / المَعادِي،~Maadi / شارِع~street~شارِع (ج. شَوارِع)~street / تِسْعَة.~nine / مُمْكِن~can you, possible / تِيجِي~you come~@come / النَّهارْدَه؟~today
Mahmoud|I'll come after two hours, God willing.|هاجِي~I will come~@come / بَعْد~after / ساعْتين،~two hours~ساعَة (ج. ساعات)~hour, clock / إِنْ شاءَ اللَّه.~God willing
Noha|How much will you charge?|هَتاخُد~you will take (m)~@take / كام؟~how much, how many
Mahmoud|I have to see it first. Don't worry, we won't disagree.|لازِم~must, have to / أَشُوفْها~I see it (f)~@see / الأَوِّل.~first / مَتْخافِيش،~don't be afraid (to a woman)~@fear / مِش~not / هَنِخْتِلِف.~we will disagree~اِخْتَلَف~he disagreed`),

    L('weekend', 'عَمَلْت إيه فِي الأَجازَة؟', 'Telling a story in the past', 'Back at work', [
      ['رُحْت، شُفْت، كُنْت', 'Verbs with a long ا in the middle shorten it: راح but رُحْت, شاف but شُفْت, كان but كُنْت.'],
      ['مَـ … ش', 'The two halves of “not” wrap the verb: رُحْت، مَرُحْتِش.']], `
Amr|What did you do on the holiday?|عَمَلْتِي~you did (f)~@do / إيه~what / فِي~in, on / الأَجازَة؟~the holiday~أَجازَة (ج. أَجازات)~holiday, day off
Yasmin|We travelled to Dahab. It was great!|سافِرْنا~we travelled~@travel / دَهَب.~Dahab / كانِت~it was (f)~@be / تُحْفَة!~great, a masterpiece
Amr|Lucky you! Who did you go with?|يا بَخْتِك!~lucky you (f)~بَخْت~luck / رُحْتِي~you went (f)~@go / مَعَ~with / مِين؟~who
Yasmin|With my friends. We took the bus at night.|مَعَ~with / أَصْحابِي.~my friends~صاحِب (ج. أَصْحاب)~friend / رِكِبْنا~we rode, we took~@ride / الأُوتُوبِيس~the bus~أُوتُوبِيس (ج. أُوتُوبِيسات)~bus / بِاللّيل.~at night~ليل~night
Amr|Did you swim?|عُمْتُوا؟~you swam (pl)~عام~he swam
Yasmin|Of course! And we saw many fish.|طَبْعاً!~of course / وِشُفْنا~and we saw~@see / سَمَك~fish~سَمَكَة (ج. سَمَك)~a fish / كِتِير.~a lot
Yasmin|But I forgot my phone in the hotel!|بَسّ~but / نِسِيت~I forgot~@forget / مُوبايْلِي~my mobile~مُوبايْل (ج. مُوبايْلات)~mobile phone / فِي~in / الفُنْدُق!~the hotel~فُنْدُق (ج. فَنادِق)~hotel
Amr|Oh no! Did you find it?|يا خَبَر!~oh no!~خَبَر (ج. أَخْبار)~piece of news / لَقيتِيه؟~did you find it (f)~@find
Yasmin|Yes, thank God. They sent it to me.|أَيْوَه،~yes / الحَمْدُ لِلَّه.~thank God / بَعَتُوه~they sent it~@send / لِي.~to me`)
  ];

  // ---------- higher levels ----------
  // A later lesson writes a gloss only the first time: word[meaning;base form or @verb;base meaning].
  // Known words are filled in from earlier lessons, with "and", "the" and "to the" worked out here.
  const LEX = {}, missing = [];
  const learn = w => {
    LEX[bare(w.ar)] ??= { en: w.en, v: w.v, base: w.base, baseEn: w.baseEn };
    if (w.base) LEX[w.base.replace(/ \(ج\..*\)/, '').split('،')[0]] ??= { en: w.baseEn, base: w.base, baseEn: w.baseEn };
  };
  LESSONS.forEach(l => l.lines.forEach(x => x.words.forEach(learn)));
  function known(k) {
    if (LEX[k]) return LEX[k];
    let m;
    const add = (r, pre) => { const g = r && known(r); return g && { ...g, en: pre + g.en.replace(/^the /, ''), base: g.v ? undefined : g.base || r, baseEn: g.v ? undefined : g.baseEn || g.en }; };
    if ((m = k.match(/^وِ(.+)$/))) { const g = known(m[1]); return g && { ...g, en: 'and ' + g.en, base: g.v ? undefined : g.base || m[1], baseEn: g.v ? undefined : g.baseEn || g.en }; }
    if ((m = k.match(/^ال(.)(ّ?)([َُِ]?)(ّ?)(.+)$/))) return add(m[1] + m[3] + m[5], 'the ');
    if ((m = k.match(/^لِل(.)(ّ?)([َُِ]?)(ّ?)(.+)$/))) return add(m[1] + m[3] + m[5], 'to the, for the ');
    if ((m = k.match(/^بِال(.)(ّ?)([َُِ]?)(ّ?)(.+)$/))) return add(m[1] + m[3] + m[5], 'with the ');
    return null;
  }
  function addLessons(level, text) {
    for (const part of text.trim().split(/^## /m).filter(Boolean)) {
      const [head, ...rows] = part.trim().split('\n'), [id, ar, en, where] = head.split('|');
      if (LESSONS.some(l => l.id === id)) throw Error('lesson twice: ' + id);
      const l = { id, level, ar: fix(ar), en, where, notes: [], lines: [] };
      for (const row of rows) {
        const f = row.split('|');
        if (row.startsWith('* ')) { l.notes.push([fix(f[0].slice(2)), f[1]]); continue; }
        l.lines.push({ who: f[0], en: f[1], words: [...f[2].matchAll(/([^\s\[]+)(?:\[([^\]]*)\])?/g)].map(([, a, g]) => {
          const w = { ar: fix(a.replace(/_/g, ' ')) }, k = bare(w.ar);
          if (g) {
            const [e, r, re] = g.split(';'); w.en = e;
            if (r?.[0] === '@') w.v = r.slice(1); else if (r) { w.base = fix(r); w.baseEn = re || e; } else if (r !== '' && FORMS[k]) w.v = FORMS[k];
            learn(w);
          } else { const n = known(k); if (n) Object.assign(w, n); else { w.en = '?'; missing.push(id + ': ' + k); } }
          return w;
        }) });
      }
      LESSONS.push(l);
    }
  }

  const EGY = { addVerbs, addLessons, missing, strip, bare, fix, PERSONS, TENSES, VERBS, LESSONS, conjugate };
  if (typeof module !== 'undefined') module.exports = EGY; else root.EGY = EGY;
})(typeof window !== 'undefined' ? window : globalThis);
