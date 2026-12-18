/* KSFH Media Planner: front end. Data: window.MOH_LIBRARY (app/data/library.js). */
(() => {
'use strict';
const LIB = (window.MOH_LIBRARY || []).slice().sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduce) document.documentElement.classList.add('motion');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- Khmer helpers ---------- */
const KNUM = '០១២៣៤៥៦៧៨៩';
const kn = v => String(v).replace(/\d/g, d => KNUM[d]);
const KMON = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
const KDAY = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
const EMON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const khDate = dt => `ថ្ងៃ${KDAY[dt.getDay()]} ទី${kn(dt.getDate())} ខែ${KMON[dt.getMonth()]} ឆ្នាំ${kn(dt.getFullYear())}`;
const khShort = dt => `${kn(dt.getDate())} ${KMON[dt.getMonth()]}`;
const enDate = dt => `${EDAY[dt.getDay()]} ${dt.getDate()} ${EMON[dt.getMonth()]} ${dt.getFullYear()}`;
const iso = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
const shiftYear = (s, n) => `${+s.slice(0, 4) + n}${s.slice(4)}`;
const daysBetween = (a, b) => Math.round((b - a) / 864e5);

/* ---------- Types (brand blues; red is reserved for "today") ---------- */
const TYPES = {
  'Letter of wishes':          { kh: 'សារលិខិតជូនពរ', en: 'Letter of wishes', c: '#2E3092' },
  'Anniversary / celebration': { kh: 'អបអរសាទរ · ខួប', en: 'Anniversary', c: '#0768AF' },
  'Festival / greeting':       { kh: 'បុណ្យ · ជូនពរ', en: 'Festival greeting', c: '#056FA3' },
  'Observance day':            { kh: 'ទិវា', en: 'Observance day', c: '#45489C' },
  'Birthday':                  { kh: 'ចម្រើនជន្មាយុ', en: 'Birthday', c: '#8E90B5' },
  'Condolence':                { kh: 'រំលែកទុក្ខ', en: 'Condolence', c: '#1C1E3F' },
  'Thank you':                 { kh: 'អំណរគុណ', en: 'Thank you', c: '#5B5E7A' }
};
const T = c => TYPES[c] || { kh: c, en: c, c: '#5B5E7A' };
const LUNAR = /ភ្ជុំ|បិណ្ឌ|វិសាខ|មាឃ|អុំទូក|ចូលឆ្នាំថ្មី|ចូលឆ្នាំប្រពៃណី|នង្គ័ល|វស្សា|អកអំបុក|កឋិន/;
const isLunar = p => LUNAR.test(p.title + ' ' + p.occ);

/* ---------- Dates ---------- */
const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
const TODAY_ISO = iso(TODAY);
const byDate = {}; LIB.forEach(p => (byDate[p.d] = byDate[p.d] || []).push(p));
const years = [...new Set(LIB.map(p => +p.d.slice(0, 4)))].sort();

/* Group a day's posts into events: all letters of one day form one event */
function groupDay(posts) {
  const out = [], letters = posts.filter(p => p.c === 'Letter of wishes');
  posts.filter(p => p.c !== 'Letter of wishes').forEach(p => out.push({ c: p.c, posts: [p] }));
  if (letters.length) out.unshift({ c: 'Letter of wishes', posts: letters });
  return out;
}
const evTitle = ev => {
  if (ev.c === 'Letter of wishes' && ev.posts.length > 1) {
    const occ = ev.posts.map(p => p.occ).find(Boolean);
    return occ ? `សារលិខិតជូនពរ ${kn(ev.posts.length)} ច្បាប់ · ${occ}` : `សារលិខិតជូនពរ ${kn(ev.posts.length)} ច្បាប់`;
  }
  return ev.posts[0].title;
};
const recipient = p => (p.occ ? p.title.replace(p.occ, '').replace(/ក្នុង(ឱ|ឪ)កាស\S*\s*$/, '') : p.title).trim();

/* Similarity used to find this year's version of last year's post */
const words = s => new Set(String(s).replace(/[«»"“”()៖:,។!]/g, ' ').split(/\s+/).filter(w => w.length > 1));
const sim = (a, b) => { const A = words(a), B = words(b); let n = 0; A.forEach(w => B.has(w) && n++); return n / Math.max(1, Math.min(A.size, B.size)); };
function findThisYear(ev, targetIso) {
  const t = parse(targetIso), hits = [];
  for (let k = -3; k <= 3; k++) (byDate[iso(addDays(t, k))] || []).forEach(p => {
    if (p.c !== ev.c) return;
    const best = Math.max(...ev.posts.map(q => sim(q.title, p.title)));
    if (best >= .35) hits.push(p);
  });
  return hits;
}

/* ---------- Events (app/data/events.js, built from data/events.csv) ---------- */
const EVENTS = window.KSFH_EVENTS || null;
const byId = {}; LIB.forEach(p => byId[p.id] = p);
const idsToPosts = a => (a || []).map(id => byId[id]).filter(Boolean);
const TYPE_ORDER = { 'Royal birthday': 0, 'Anniversary poster': 1, 'Observance poster': 2, 'Festival greeting': 3, 'Letter of wishes': 4, 'Birthday letter': 5 };
const toEv = o => { const dt = parse(o.date); return { ...o, date: dt, key: o.date, inDays: daysBetween(TODAY, dt), posts: idsToPosts(o.ref), mine: idsToPosts(o.mine) }; };

/* Event types staff can pick, and the poster category (colour, Ministry matching) each belongs to */
const CATOF = {
  'Letter of wishes': 'Letter of wishes', 'Birthday letter': 'Letter of wishes', 'Royal birthday': 'Birthday',
  'Anniversary poster': 'Anniversary / celebration', 'Observance poster': 'Observance day', 'Festival greeting': 'Festival / greeting',
  'Thank-you note': 'Thank you', 'Condolence': 'Condolence', 'Hospital event': 'Anniversary / celebration'
};
const TYPE_KH = {
  'Letter of wishes': 'សារលិខិតជូនពរ', 'Birthday letter': 'លិខិតជូនពរជន្មាយុ', 'Royal birthday': 'ព្រះរាជពិធីបុណ្យចម្រើនព្រះជន្ម',
  'Anniversary poster': 'ផ្ទាំងអបអរសាទរខួប', 'Observance poster': 'ផ្ទាំងទិវា', 'Festival greeting': 'ជូនពរបុណ្យ',
  'Thank-you note': 'លិខិតអំណរគុណ', 'Condolence': 'សាររំលែកទុក្ខ', 'Hospital event': 'ព្រឹត្តិការណ៍មន្ទីរពេទ្យ'
};
const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/* Events staff added on the website (Supabase), turned into dated occurrences like events.js */
let CUSTOM = null;   // null = not loaded (offline, or no login configured): events.js copies are used instead
function customOcc(rows) {
  const out = [], from = iso(addDays(TODAY, -45)), y0 = TODAY.getFullYear();
  const cached = {}; (EVENTS || []).forEach(o => { if (String(o.id).startsWith('c-')) cached[o.id + '|' + o.date] = o; });
  rows.forEach(r => {
    const dates = r.repeats === 'yearly'
      ? [y0 - 1, y0, y0 + 1].map(y => { const md = r.event_date.slice(5); return `${y}-${md === '02-29' && !leap(y) ? '02-28' : md}`; })
      : [r.event_date];
    dates.filter(d => d >= from).forEach(date => {
      const id = 'c-' + r.id, c = cached[id + '|' + date] || {}, nth = r.since_year ? +date.slice(0, 4) - r.since_year : 0;
      out.push({ id, kh: r.name_kh, en: r.name_en || '', type: r.type, c: CATOF[r.type] || 'Anniversary / celebration', date,
        days: r.days || 1, nth: nth > 0 ? nth : null, lunar: c.lunar || '', ok: true, lead: r.lead_days ?? 5,
        person: r.person || '', notes: r.notes || '', mine: c.mine || [], ref: c.ref || [], refYear: c.refYear || null, row: r });
    });
  });
  return out;
}
let ALL_EV = [], evByDate = {};
function buildEvents() {
  const base = (EVENTS || []).filter(o => !(CUSTOM && String(o.id).startsWith('c-')));
  ALL_EV = base.concat(CUSTOM ? customOcc(CUSTOM) : []).map(toEv)
    .sort((a, b) => a.key.localeCompare(b.key) || (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9));
  evByDate = {}; ALL_EV.forEach(e => (evByDate[e.key] = evByDate[e.key] || []).push(e));
}
buildEvents();
const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const isLetter = e => e.type === 'Letter of wishes' || e.type === 'Birthday letter';
function nthTag(e) {
  if (!e.nth) return '';
  if (e.type === 'Birthday letter' || e.type === 'Royal birthday') return `<span class="tag nth">គម្រប់ ${kn(e.nth)} ឆ្នាំ · turns ${e.nth}</span>`;
  if (e.type === 'Letter of wishes') return `<span class="tag nth">${kn(e.nth)} ឆ្នាំ · ${e.nth} years</span>`;
  return `<span class="tag nth">ខួបលើកទី${kn(e.nth)} · ${ord(e.nth)}</span>`;
}
const typeTag = e => { const t = T(e.c); return `<span class="tag" style="--c:${t.c}"><i></i><span class="kh">${t.kh}</span>· ${esc(e.type || t.en)}</span>`; };
const extraTags = e => (e.days > 1 ? `<span class="tag">${kn(e.days)} ថ្ងៃ · ${e.days} days</span>` : '') + (e.ok === false ? '<span class="tag warn">◐ Date to confirm</span>' : '') +
  (String(e.id).startsWith('c-') ? '<span class="tag added" title="Added by KSFH staff on the website">Added by staff</span>' : '');

/* Without events.js, fall back to what the Ministry posted on the same dates last year */
function upcoming(days = 60) {
  if (EVENTS || ALL_EV.length) return ALL_EV.filter(e => e.inDays >= 0 && e.inDays <= days);
  const list = [];
  for (let i = 0; i <= days; i++) {
    const dt = addDays(TODAY, i), key = iso(dt), last = shiftYear(key, -1);
    groupDay(byDate[last] || []).forEach(g => {
      const p0 = g.posts[0];
      list.push({ c: g.c, type: T(g.c).en, posts: g.posts, kh: g.posts.length > 1 ? evTitle(g) : (recipient(p0) || p0.title), en: '',
        date: dt, key, inDays: i, refYear: +last.slice(0, 4), lead: 5, mine: findThisYear(g, key), ok: !g.posts.some(isLunar) });
    });
  }
  return list;
}

/* ---------- Toast ---------- */
let tt; const say = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); };

/* ---------- Views ---------- */
const views = { today: $('v-today'), cal: $('v-cal'), lib: $('v-lib') };
function show(v) {
  Object.entries(views).forEach(([k, el]) => el.classList.toggle('on', k === v));
  document.querySelectorAll('.rail-nav button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  if (v === 'cal') renderCal(true);
  if (v === 'lib') renderLib(true);
  if (location.hash !== '#' + v) history.pushState(null, '', '#' + v);
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
}
document.querySelectorAll('.rail-nav button').forEach(b => b.onclick = () => show(b.dataset.view));

/* ================= TODAY ================= */
let UP = upcoming();
let heroEv = UP[0];
$('todayKh').textContent = khDate(TODAY);
$('todayEn').textContent = enDate(TODAY);
function renderStats() {
  const wk = UP.filter(e => e.inDays <= 7).length, mo = UP.filter(e => e.inDays <= 30).length;
  $('todayStats').innerHTML = `<div class="stat"><b>${wk}</b><span>events in the next 7 days</span></div>
    <div class="stat"><b>${mo}</b><span>in the next 30 days</span></div>
    <div class="stat"><b>${LIB.length}</b><span>MoH references</span></div>`;
}
renderStats();

function countBadge(n) {
  if (n === 0) return `<span class="count now"><span><b>ថ្ងៃនេះ</b></span></span>`;
  return `<span class="count"><span><b>${kn(n)}</b><small>ថ្ងៃទៀត</small></span></span>`;
}
const PIN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
function prepLine(ev) {
  if (ev.inDays < 0) return '';
  const start = addDays(ev.date, -(ev.lead || 5));
  return ev.inDays <= (ev.lead || 5)
    ? `<p class="prep now"><b>ចាប់ផ្តើមរៀបចំឥឡូវ</b> · Start now: ${ev.lead} days' lead time${isLetter(ev) ? ' (the text needs approval)' : ''}</p>`
    : `<p class="prep"><b>ចាប់ផ្តើម ${khShort(start)}</b> · Start preparing ${enDate(start).slice(4, -5)} (${ev.lead} days before)</p>`;
}
function renderHero(animate) {
  const ev = heroEv, hero = $('hero');
  if (!ev) { hero.className = 'hero empty'; hero.innerHTML = `<p class="kh">មិនមានព្រឹត្តិការណ៍ក្នុង ៦០ ថ្ងៃខាងមុខ · No events in the next 60 days.</p>`; return; }
  const t = T(ev.c), posts = ev.posts, mine = ev.mine || [], p0 = posts[0] || mine[0];
  const group = posts.length > 1;
  hero.className = 'hero' + (animate ? ' enter' : '') + (p0 ? '' : ' no-ref');
  hero.innerHTML = `
    <div class="hero-text">
      <div class="eyebrow" style="--i:0">${countBadge(ev.inDays)}
        <span class="when"><span class="kh">${khDate(ev.date)}</span>${enDate(ev.date)}${ev.inDays === 1 ? ' · tomorrow' : ev.inDays > 1 ? ` · in ${ev.inDays} days` : ''}</span></div>
      <div class="hero-tags" style="--i:1">${typeTag(ev)}${nthTag(ev)}${extraTags(ev)}</div>
      <h1 class="hero-title" style="--i:2">${esc(ev.kh)}</h1>
      ${ev.en ? `<p class="hero-en" style="--i:2">${esc(ev.en)}</p>` : ''}
      ${ev.lunar ? `<p class="lunar-line kh" style="--i:3" title="Khmer lunar date for the letter">${esc(ev.lunar)}</p>` : ''}
      ${group ? `<div class="recips" style="--i:3"><em>Last year: ${posts.length} letters</em>${posts.map(p => `<span title="${esc(p.title)}">${esc(recipient(p))}</span>`).join('')}</div>`
        : ev.person ? `<p class="person kh" style="--i:3"><em>ផ្ញើជូន · To</em>${esc(ev.person)}</p>` : ''}
      ${prepLine(ev)}
      <div class="this-year ${mine.length ? 'found' : ''}" style="--i:4">
        ${mine.length ? `<img src="${mine[0].img[0]}" alt="">` : `<span class="ic">${PIN}</span>`}
        <div>${mine.length
          ? `<b>ក្រសួងបានផុសរួចហើយ</b><span>Ministry posted this year's version (${mine[0].d}). Compare it with yours.</span>`
          : `<b>ក្រសួងមិនទាន់ផុស</b><span>Ministry hasn't posted yet. ${ev.refYear ? `Design from the ${ev.refYear} reference →` : 'No Ministry reference: design from the brand template.'}</span>`}</div>
      </div>
      ${ev.notes ? `<p class="notes small muted" style="--i:5">${esc(ev.notes)}</p>` : ''}
      <div class="hero-actions" style="--i:5">
        ${posts.length ? `<button class="btn solid" id="heroOpen"><svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>View ${ev.refYear} ${isLetter(ev) ? 'letter' : 'poster'}${group ? 's' : ''}</button>` : ''}
        ${mine.length ? `<button class="btn${posts.length ? '' : ' solid'}" id="heroMine">${posts.length ? `Compare ${ev.refYear} ↔ ${mine[0].d.slice(0, 4)}` : `View ${mine[0].d.slice(0, 4)} post`}</button>` : ''}
        ${p0 ? `<a class="btn" href="${p0.url}" target="_blank" rel="noopener">Telegram ↗</a>` : ''}
        ${ev.row ? `<button class="btn ed-only" id="heroEdit">✎ កែប្រែ · Edit event</button>` : ''}
      </div>
    </div>
    ${p0 ? `<div class="hero-art" id="heroArt" title="Open full size">
      <div class="bd" style="background-image:url('${p0.img[0]}')"></div>
      <div class="stack"><img class="poster" id="heroPoster" src="${p0.img[0]}" alt="${esc(p0.title)}"></div>
      ${group ? `<div class="more">${posts.slice(0, 6).map((p, i) => `<img src="${p.img[0]}" data-i="${i}" class="${i ? '' : 'on'}" alt="">`).join('')}${posts.length > 6 ? `<span>+${posts.length - 6}</span>` : ''}</div>` : ''}
      <span class="cap">MoH · ${posts.length ? `${ev.refYear} reference` : `${mine[0].d.slice(0, 4)} post`}</span>
    </div>` : `<div class="hero-art ph"><div class="ph-in"><span class="kh">${t.kh}</span><b>${esc(ev.type || t.en)}</b><small>No Ministry reference yet: design from the KSFH brand template</small></div></div>`}`;
  let cur = 0;
  const shown = posts.length ? posts : mine;
  if ($('heroOpen')) $('heroOpen').onclick = () => openLB(posts, cur);
  if ($('heroEdit')) $('heroEdit').onclick = () => openEventForm(ev.row);
  if ($('heroMine')) $('heroMine').onclick = () => openLB([...mine, ...posts], 0);
  if ($('heroArt') && p0) $('heroArt').onclick = e => {
    const th = e.target.closest('.more img');
    if (th) { e.stopPropagation(); cur = +th.dataset.i; $('heroPoster').src = shown[cur].img[0]; hero.querySelector('.bd').style.backgroundImage = `url('${shown[cur].img[0]}')`; hero.querySelectorAll('.more img').forEach(x => x.classList.toggle('on', x === th)); return; }
    openLB(shown, cur);
  };
}
function evThumb(ev) {
  const p = ev.posts[0] || (ev.mine || [])[0], t = T(ev.c);
  const n = ev.posts.length > 1 ? `<span class="n">${ev.posts.length} ${isLetter(ev) ? 'letters' : 'posts'}</span>` : '';
  const done = (ev.mine || []).length ? '<span class="done" title="The Ministry has posted this year">✓ MoH</span>' : '';
  return p ? `<div class="th"><img loading="lazy" src="${p.img[0]}" alt="">${n}${done}<span class="bar"></span></div>`
    : `<div class="th ph"><span class="kh">${t.kh}</span><small>No reference yet</small>${done}<span class="bar"></span></div>`;
}
function evCard(ev, i) {
  const t = T(ev.c), soon = ev.inDays <= 2;
  return `<button class="ev" role="option" aria-selected="${ev === heroEv}" data-i="${i}" style="--c:${t.c}">
    ${evThumb(ev)}
    <div class="d"><b>${khShort(ev.date)}</b><span class="${soon ? 'soon' : ''}">${ev.inDays === 0 ? 'Today' : ev.inDays === 1 ? 'Tomorrow' : `in ${ev.inDays} d`}</span></div>
    <div class="tt">${esc(ev.kh)}</div>${ev.en ? `<div class="te">${esc(ev.en)}</div>` : ''}</button>`;
}
function postCard(p) {
  const t = T(p.c);
  return `<button class="ev" data-lib="${p.id}" style="--c:${t.c}">
    <div class="th"><img loading="lazy" src="${p.img[0]}" alt=""><span class="bar"></span></div>
    <div class="d"><b>${khShort(parse(p.d))}</b><span>${enDate(parse(p.d)).slice(4)}</span></div>
    <div class="tt">${esc(recipient(p) || p.title)}</div></button>`;
}
function renderUpcoming() {
  let html = '', lastWeek = null;
  UP.forEach((ev, i) => {
    const monday = addDays(ev.date, -((ev.date.getDay() + 6) % 7)), wk = iso(monday);
    if (wk !== lastWeek) html += `<span class="week-sep"><span>Week of ${monday.getDate()} ${EMON[monday.getMonth()].slice(0, 3)}</span></span>`;
    lastWeek = wk;
    html += evCard(ev, i);
  });
  $('upcoming').innerHTML = html || '<p class="muted">Nothing in the next 60 days.</p>';
}
let heroPicked = false;   // once someone picks a card, refreshes keep it
function selectHero(ev, scroll) {
  heroEv = ev; heroPicked = true;
  $('upcoming').querySelectorAll('.ev').forEach(x => x.setAttribute('aria-selected', UP[+x.dataset.i] === ev));
  renderHero(true);
  if (scroll) $('hero').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
$('upcoming').onclick = e => { const b = e.target.closest('.ev'); if (b) selectHero(UP[+b.dataset.i], true); };
function renderLatest() {
  const from = iso(addDays(TODAY, -14));
  const recent = LIB.filter(p => p.d >= from && p.d <= TODAY_ISO).reverse();
  $('latest').innerHTML = recent.length
    ? recent.map(postCard).join('')
    : '<p class="muted">No ceremonial posts in the last 14 days.</p>';
  $('latest').onclick = e => { const b = e.target.closest('.ev'); if (b) openLB(recent, recent.findIndex(p => p.id === b.dataset.lib)); };
}

/* ================= CALENDAR ================= */
let calY = TODAY.getFullYear(), calM = TODAY.getMonth();
const calTypes = new Set();            // empty = show every type
const calShow = c => !calTypes.size || calTypes.has(c);
function renderCalChips() {
  $('calChips').innerHTML = Object.entries(TYPES).map(([k, t]) =>
    `<button class="chip" style="--c:${t.c}" data-t="${esc(k)}" aria-pressed="false"><i></i>${t.en}</button>`).join('');
  $('calChips').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const k = b.dataset.t; calTypes.has(k) ? calTypes.delete(k) : calTypes.add(k); b.setAttribute('aria-pressed', calTypes.has(k)); renderCal(false); };
}
const dayEvents = key => (evByDate[key] || []).filter(e => calShow(e.c));
function dayPosts(key) {
  const actual = (byDate[key] || []).filter(p => calShow(p.c));
  if (actual.length || key <= TODAY_ISO) return { posts: actual, ghost: false };
  // future day: last year's Ministry versions of the events on it, else whatever was posted on that date
  const refs = [...new Set(dayEvents(key).flatMap(e => e.posts))];
  return { posts: refs.length ? refs : (byDate[shiftYear(key, -1)] || []).filter(p => calShow(p.c)), ghost: true };
}
function renderCal(animate) {
  $('calTitle').innerHTML = `<span class="kh">ខែ${KMON[calM]} ឆ្នាំ${kn(calY)}</span>${EMON[calM]} ${calY}`;
  const first = new Date(calY, calM, 1), lead = (first.getDay() + 6) % 7, n = new Date(calY, calM + 1, 0).getDate();
  let html = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="cal-dow"><span class="kh">${KDAY[d]}</span>${EDAY[d]}</div>`).join('');
  html += '<div class="day out"></div>'.repeat(lead);
  for (let d = 1; d <= n; d++) {
    const dt = new Date(calY, calM, d), key = iso(dt), { posts, ghost } = dayPosts(key), evs = dayEvents(key);
    const has = posts.length || evs.length;
    const cls = ['day', has ? 'has' : '', ghost && posts.length ? 'ghost' : '', key === TODAY_ISO ? 'today' : '', key < TODAY_ISO ? 'past' : ''].join(' ');
    const pile = posts.slice(0, 4).map((p, i) => `<img loading="lazy" src="${p.img[0]}" alt="" style="left:${i * 14}%;z-index:${10 - i}">`).join('');
    const types = [...new Set([...evs.map(e => e.c), ...posts.map(p => p.c)])];
    const lbl = posts.length === 1 ? (recipient(posts[0]) || posts[0].title) : posts.length ? `${posts.length} posts` : '';
    const names = evs.length ? `<div class="evn">${evs.slice(0, 2).map(e => `<span style="--c:${T(e.c).c}">${esc(e.kh)}</span>`).join('')}${evs.length > 2 ? `<small>+${evs.length - 2} more</small>` : ''}</div>` : '';
    html += `<div class="${cls}" data-key="${key}" style="--i:${lead + d}" ${has ? 'role="button" tabindex="0"' : ''}>
      <div class="num"><b>${d}</b><em>${kn(d)}</em></div>
      ${posts.length ? `<div class="pile">${pile}</div>` : ''}
      ${has ? `<div class="dots">${types.map(c => `<i style="--c:${T(c).c}" title="${T(c).en}"></i>`).join('')}</div>` : ''}
      ${names || (lbl ? `<div class="lbl">${esc(lbl)}</div>` : '')}
    </div>`;
  }
  const g = $('calGrid'); g.innerHTML = html;
  g.classList.remove('enter'); if (animate) { void g.offsetWidth; g.classList.add('enter'); }
  renderAgenda(n);
}
/* Phone layout: the month grid shrinks to dots, so list the month's days underneath */
function renderAgenda(n) {
  let html = '';
  for (let d = 1; d <= n; d++) {
    const dt = new Date(calY, calM, d), key = iso(dt), { posts, ghost } = dayPosts(key), evs = dayEvents(key);
    if (!posts.length && !evs.length) continue;
    const main = evs[0], p = (main && (main.mine[0] || main.posts[0])) || posts[0];
    const title = main ? main.kh : (recipient(posts[0]) || posts[0].title);
    const more = evs.length > 1 ? ` · +${evs.length - 1} more` : !main && posts.length > 1 ? ` · ${posts.length} posts` : '';
    const sub = main ? `${main.en || ''}${more}` : `Ministry post${more}`;
    html += `<button class="ag ${key < TODAY_ISO ? 'past' : ''}" data-key="${key}" style="--c:${T((main || posts[0]).c).c}">
      <span class="dd ${key === TODAY_ISO ? 'today' : ''}"><b>${d}</b><span>${EDAY[dt.getDay()]}</span></span>
      <span class="im ${ghost ? 'ghost' : ''}">${p ? `<img loading="lazy" src="${p.img[0]}" alt="">` : ''}</span>
      <span class="tx"><b>${esc(title)}</b><span>${esc(sub)}</span></span></button>`;
  }
  $('calAgenda').innerHTML = html ? `<h2>${EMON[calM]} · ${kn(html.split('class="ag').length - 1)} ថ្ងៃ</h2>${html}` : '';
}
const calMove = k => { calM += k; if (calM < 0) { calM = 11; calY--; } if (calM > 11) { calM = 0; calY++; } renderCal(true); };
$('calPrev').onclick = () => calMove(-1); $('calNext').onclick = () => calMove(1);
$('calToday').onclick = () => { calY = TODAY.getFullYear(); calM = TODAY.getMonth(); renderCal(true); };
const openDayFrom = el => { const c = el.closest(isEditor ? '.day[data-key]' : '.day.has'); if (c) openSheet(c.dataset.key); };
$('calGrid').onclick = e => openDayFrom(e.target);
$('calGrid').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDayFrom(e.target); } };
$('calAgenda').onclick = e => { const a = e.target.closest('.ag'); if (a) openSheet(a.dataset.key); };

/* ---------- Swipe (phones and tablets) ---------- */
function onSwipe(el, fn) {
  let x0 = null, y0 = 0;
  el.addEventListener('touchstart', e => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1);
  }, { passive: true });
}
onSwipe($('calGrid'), k => calMove(k));

/* ---------- Day sheet ---------- */
function openSheet(key) {
  const { posts, ghost } = dayPosts(key), dt = parse(key), evs = dayEvents(key);
  const count = [evs.length ? `${evs.length} event${evs.length > 1 ? 's' : ''}` : '', posts.length ? `${posts.length} post${posts.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  sheetKey = key;
  $('sheetTitle').innerHTML = `<span class="kh">${khDate(dt)}</span>${enDate(dt)}${count ? ` · ${count}` : ''}`;
  const evHtml = evs.map((e, i) => `<div class="sheet-ev" style="--c:${T(e.c).c}">
      <div class="row">${typeTag(e)}${nthTag(e)}${extraTags(e)}</div>
      <h3 class="kh">${esc(e.kh)}</h3>${e.en ? `<p class="muted">${esc(e.en)}</p>` : ''}
      ${e.lunar ? `<p class="lunar-line kh">${esc(e.lunar)}</p>` : ''}
      ${e.person ? `<p class="person kh"><em>ផ្ញើជូន · To</em>${esc(e.person)}</p>` : ''}
      ${e.row && e.notes ? `<p class="notes small muted">${esc(e.notes)}</p>` : ''}
      <div class="row">${e.inDays >= 0 ? `<button class="btn sm solid" data-ev="${i}">Open in Today →</button>` : ''}
        ${e.row ? `<button class="btn sm ed-only" data-edit="${i}">✎ Edit</button>` : ''}
        <span class="small ${e.mine.length ? 'ok' : 'muted'}">${e.mine.length ? '✓ Ministry has posted' : e.inDays >= 0 ? "Ministry hasn't posted yet" : 'No Ministry post found'}${e.refYear ? ` · reference: ${e.refYear}` : ''}</span></div>
    </div>`).join('');
  const addHtml = `<div class="sheet-add ed-only"><button class="btn solid" data-add="${key}"><span class="plus">+</span> បន្ថែមព្រឹត្តិការណ៍នៅថ្ងៃនេះ · Add an event on this day</button></div>`;
  $('sheetBody').innerHTML = addHtml + evHtml + (!evs.length && !posts.length ? '<p class="muted sheet-empty">Nothing on this day yet.</p>' : '') +
    (posts.length ? (ghost ? `<p class="sheet-sub">Last year's Ministry versions · what to expect</p>` : evs.length ? '<p class="sheet-sub">Ministry posts on this day</p>' : '') : '') +
    posts.map((p, i) => {
      const t = T(p.c);
      return `<div class="sheet-item"><img src="${p.img[0]}" data-i="${i}" alt="${esc(p.title)}">
        <div class="row"><span class="tag" style="--c:${t.c}"><i></i><span class="kh">${t.kh}</span>· ${t.en}</span>${isLunar(p) ? '<span class="tag lunar">◐ Lunar date</span>' : ''}<span class="muted small">${p.d} ${p.t}</span></div>
        <p class="tt">${esc(p.title)}</p>
        <div class="row"><a class="btn sm" href="${p.url}" target="_blank" rel="noopener">Telegram ↗</a>${p.img.length > 1 ? `<span class="muted small">+${p.img.length - 1} more image</span>` : ''}</div></div>`;
    }).join('');
  $('sheetBody').onclick = e => {
    const b = e.target.closest('[data-ev]');
    if (b) { closeSheet(); show('today'); selectHero(UP.find(x => x.id === evs[+b.dataset.ev].id && x.key === evs[+b.dataset.ev].key) || evs[+b.dataset.ev], false); return; }
    const ed = e.target.closest('[data-edit]'); if (ed) { openEventForm(evs[+ed.dataset.edit].row); return; }
    const im = e.target.closest('img[data-i]'); if (im) openLB(posts, +im.dataset.i);
  };
  $('sheet').classList.add('open'); $('sheet').setAttribute('aria-hidden', 'false'); $('sheetClose').focus();
}
let sheetKey = null;
const closeSheet = () => { $('sheet').classList.remove('open'); $('sheet').setAttribute('aria-hidden', 'true'); sheetKey = null; };
$('sheetClose').onclick = closeSheet;
$('sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };

/* ================= LIBRARY ================= */
const libTypes = new Set(), libYears = new Set();
let libList = [];
function renderLibChips() {
  const count = k => LIB.filter(p => p.c === k).length;
  $('libTypes').innerHTML = Object.entries(TYPES).filter(([k]) => count(k)).map(([k, t]) =>
    `<button class="chip" style="--c:${t.c}" data-t="${esc(k)}" aria-pressed="false"><i></i>${t.en} <span class="ct">${count(k)}</span></button>`).join('');
  $('libYears').innerHTML = years.map(y => `<button class="chip" data-y="${y}" aria-pressed="false">${y} <span class="ct">${LIB.filter(p => p.d.startsWith(y)).length}</span></button>`).join('');
  $('libTypes').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const k = b.dataset.t; libTypes.has(k) ? libTypes.delete(k) : libTypes.add(k); b.setAttribute('aria-pressed', libTypes.has(k)); renderLib(true); };
  $('libYears').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const y = b.dataset.y; libYears.has(y) ? libYears.delete(y) : libYears.add(y); b.setAttribute('aria-pressed', libYears.has(y)); renderLib(true); };
}
function renderLib(animate) {
  const q = $('libSearch').value.trim().toLowerCase();
  libList = LIB.filter(p => (!libTypes.size || libTypes.has(p.c)) && (!libYears.size || libYears.has(p.d.slice(0, 4))) &&
    (!q || (p.title + ' ' + p.occ + ' ' + p.d + ' ' + T(p.c).en).toLowerCase().includes(q))).reverse();
  $('libCount').textContent = `${libList.length} of ${LIB.length} posters and letters · newest first`;
  const g = $('libGrid');
  g.innerHTML = libList.length ? libList.map((p, i) => { const t = T(p.c); return `<button class="card" data-i="${i}" style="--c:${t.c};--i:${i}">
      <div class="th"><img loading="lazy" src="${p.img[0]}" alt=""><span class="bar"></span></div>
      <div class="m"><span>${p.d}</span><span style="color:${t.c}">${t.en}</span></div>
      <div class="tt">${esc(p.title)}</div></button>`; }).join('')
    : `<div class="empty-note"><p class="kh">រកមិនឃើញ</p>No posters match. Clear a filter or try another word.</div>`;
  g.classList.remove('enter'); if (animate) { void g.offsetWidth; g.classList.add('enter'); }
}
let searchT; $('libSearch').oninput = () => { clearTimeout(searchT); searchT = setTimeout(() => renderLib(false), 140); };
$('libGrid').onclick = e => { const c = e.target.closest('.card'); if (c) openLB(libList, +c.dataset.i); };

/* Wide (letter) images: contain instead of crop */
document.addEventListener('load', e => {
  const im = e.target;
  if (im.tagName === 'IMG' && im.closest('.th') && im.naturalWidth > im.naturalHeight * 1.15) im.classList.add('wide');
}, true);

/* ================= LIGHTBOX ================= */
let lbList = [], lbI = 0;
function openLB(list, i) {
  if (!list || !list.length) return;
  lbList = list; lbI = Math.max(0, i || 0); drawLB();
  $('lb').classList.add('open'); $('lb').setAttribute('aria-hidden', 'false');
}
function drawLB() {
  const p = lbList[lbI], t = T(p.c), img = $('lbImg');
  img.style.opacity = 0;
  img.onload = () => img.style.opacity = 1;
  img.src = p.img[0]; img.alt = p.title;
  $('lbInfo').innerHTML = `<span class="pos">${lbI + 1} / ${lbList.length}</span>
    <span class="tag" style="--c:${t.c}"><i></i><span class="kh">${t.kh}</span>· ${t.en}</span>
    <p class="meta"><b>${esc(khDate(parse(p.d)))}</b><br>${enDate(parse(p.d))} · posted ${p.t}</p>
    <p class="tt">${esc(p.title)}</p>
    ${p.img.length > 1 ? `<div class="row" style="display:flex;gap:8px">${p.img.map((s, k) => `<img src="${s}" data-k="${k}" style="width:64px;height:64px;object-fit:cover;border-radius:6px;cursor:pointer" alt="">`).join('')}</div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto"><a class="btn sm" href="${p.url}" target="_blank" rel="noopener">Telegram ↗</a>
    <a class="btn sm" href="${p.img[0]}" target="_blank" rel="noopener">Open image file</a></div>`;
  $('lbInfo').onclick = e => { const k = e.target.closest('img[data-k]'); if (k) $('lbImg').src = p.img[+k.dataset.k]; };
  $('lbPrev').style.visibility = lbList.length > 1 ? 'visible' : 'hidden';
  $('lbNext').style.visibility = lbList.length > 1 ? 'visible' : 'hidden';
}
const lbStep = k => { lbI = (lbI + k + lbList.length) % lbList.length; drawLB(); };
const closeLB = () => { $('lb').classList.remove('open'); $('lb').setAttribute('aria-hidden', 'true'); };
$('lbPrev').onclick = () => lbStep(-1); $('lbNext').onclick = () => lbStep(1); $('lbClose').onclick = closeLB;
$('lb').onclick = e => { if (e.target.id === 'lb' || e.target.classList.contains('lb-fig')) closeLB(); };
onSwipe($('lb'), k => { if (lbList.length > 1) lbStep(k); });

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;   // the dialog handles its own keys (Esc closes it)
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if ($('lb').classList.contains('open')) {
    if (e.key === 'Escape') closeLB(); else if (e.key === 'ArrowLeft') lbStep(-1); else if (e.key === 'ArrowRight') lbStep(1);
    return;
  }
  if ($('sheet').classList.contains('open')) { if (e.key === 'Escape') closeSheet(); return; }
  if (typing) { if (e.key === 'Escape') document.activeElement.blur(); return; }
  if (e.key === '1') show('today'); else if (e.key === '2') show('cal'); else if (e.key === '3') show('lib');
  else if (e.key === '/') { e.preventDefault(); show('lib'); $('libSearch').focus(); }
  else if (views.cal.classList.contains('on') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) calMove(e.key === 'ArrowLeft' ? -1 : 1);
  else if (views.today.classList.contains('on') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && UP.length) {
    const at = UP.indexOf(heroEv), i = at < 0 ? 0 : (at + (e.key === 'ArrowLeft' ? -1 : 1) + UP.length) % UP.length;
    selectHero(UP[i], false);
    $('upcoming').querySelector(`.ev[data-i="${i}"]`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'nearest', block: 'nearest' });
  }
});

/* ================= STAFF LOGIN + ADDED EVENTS (Supabase) ================= */
const CFG = window.KSFH_CONFIG || {};
let sb = null, user = null, isEditor = false, editing = null;

function refreshEvents(focusId, focusKey) {
  const prev = heroEv ? heroEv.id + '|' + heroEv.key : '';
  buildEvents(); UP = upcoming();
  const focus = focusId && UP.find(e => e.id === focusId && (!focusKey || e.key === focusKey));
  if (focus) heroPicked = true;
  heroEv = focus || (heroPicked && UP.find(e => e.id + '|' + e.key === prev)) || UP[0];
  renderStats(); renderHero(false); renderUpcoming(); renderSyncInfo();
  if (views.cal.classList.contains('on')) renderCal(false);
  if (sheetKey) openSheet(sheetKey);
}
function renderAuth() {
  document.body.classList.toggle('editor', isEditor);
  document.querySelectorAll('.auth-btn').forEach(b => {
    b.hidden = !sb;
    b.classList.toggle('in', !!user);
    b.innerHTML = user
      ? `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg><span><b>${esc(user.email)}</b><small>${isEditor ? 'Editor · ' : 'View only · '}ចេញ Log out</small></span>`
      : `<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><span><b>ចូលគណនីបុគ្គលិក</b><small>Staff login</small></span>`;
    b.title = user ? 'Log out' : 'Staff login: add and edit events';
  });
}
// Supabase re-announces the same login on token refresh and when the tab regains focus.
// Check the editors list once per login; never drop editor rights while a re-check is running.
let authSeq = 0, checkedFor = null, authDone = Promise.resolve();
const setUser = u => (authDone = applyUser(u, ++authSeq));
async function applyUser(u, seq) {
  user = u;
  if (!u) { isEditor = false; checkedFor = null; }
  else if (checkedFor !== u.id) {
    let ok = false;
    try { const { data, error } = await sb.rpc('ksfh_is_editor'); ok = !error && data === true; } catch { ok = false; }
    if (seq !== authSeq) return authDone; // a newer login event took over: wait for that one
    isEditor = ok; checkedFor = u.id;
  }
  renderAuth();
  renderHero(false);
  if (sheetKey) openSheet(sheetKey);
}
async function loadCustom() {
  const { data, error } = await sb.from('events_custom').select('*').order('event_date');
  if (error) { console.warn('Added events not loaded:', error.message); return false; }
  CUSTOM = data || []; refreshEvents(); return true;
}
function loadScript(src) {
  return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
}
async function initBackend() {
  if (!CFG.supabaseUrl || !CFG.supabaseKey) return;
  if (!(window.supabase && window.supabase.createClient)) {
    try { await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js'); }
    catch { console.warn('Login service unreachable (offline?): showing the events saved at the last sync.'); return; }
  }
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
  renderAuth();
  // do not await Supabase calls inside this callback (it runs inside the auth lock)
  sb.auth.onAuthStateChange((_ev, session) => setTimeout(() => setUser(session ? session.user : null), 0));
  await loadCustom();
}

/* ---------- dialogs ---------- */
const openDlg = d => { d.showModal(); d.querySelector('input,select')?.focus(); };
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
});

/* ---------- login ---------- */
document.querySelectorAll('.auth-btn').forEach(b => b.onclick = async () => {
  if (!sb) return;
  if (user) { await sb.auth.signOut(); say('Logged out'); return; }
  $('loginForm').reset(); $('loginErr').textContent = ''; openDlg($('loginDlg'));
});
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const f = new FormData(e.target), email = String(f.get('email')).trim(), password = String(f.get('password'));
  if (!email || !password) { $('loginErr').textContent = 'Enter your email and password.'; return; }
  $('loginGo').disabled = true; $('loginErr').textContent = '';
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  $('loginGo').disabled = false;
  if (error) { $('loginErr').textContent = /invalid/i.test(error.message) ? 'Wrong email or password.' : error.message; return; }
  $('loginDlg').close();
  await setUser(data.user);
  say(isEditor ? 'Logged in · you can add events' : 'Logged in, but this account is not on the editors list');
};

/* ---------- add / edit an event ---------- */
$('evType').innerHTML = Object.keys(CATOF).map(k => `<option value="${k}">${TYPE_KH[k]} · ${k}</option>`).join('');
let leadTouched = false;
$('evLead').oninput = () => leadTouched = true;
$('evType').onchange = () => { if (!leadTouched) $('evLead').value = /letter|note|Condolence/i.test($('evType').value) ? 10 : 5; };
function openEventForm(row, dateKey) {
  if (!isEditor) {
    if (!user) { $('loginForm').reset(); $('loginErr').textContent = ''; openDlg($('loginDlg')); }
    else say('This login is not on the editors list. Ask the media team to add your email in Supabase.');
    return;
  }
  editing = row || null; leadTouched = !!row;
  const f = $('evForm'); f.reset(); $('evErr').textContent = '';
  const v = row || { event_date: dateKey || TODAY_ISO, days: 1, type: 'Anniversary poster', repeats: 'once', lead_days: 5 };
  ['name_kh', 'name_en', 'event_date', 'days', 'type', 'repeats', 'lead_days', 'since_year', 'person', 'moh_keywords', 'notes']
    .forEach(k => { if (f.elements[k]) f.elements[k].value = v[k] ?? ''; });
  $('evDlgTitle').innerHTML = row ? '<span class="kh">កែប្រែព្រឹត្តិការណ៍</span>Edit event' : '<span class="kh">បន្ថែមព្រឹត្តិការណ៍</span>Add an event';
  $('evDelete').hidden = !row;
  $('evMeta').textContent = row ? `Added by ${row.created_by || 'staff'} · ${String(row.created_at).slice(0, 10)}${row.updated_by ? ` · last edited by ${row.updated_by}` : ''}` : 'Saved events show here at once, for everyone. The office PC sends reminders for them from its next sync (10:00 / 18:30).';
  openDlg($('evDlg'));
}
document.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) openEventForm(null, b.dataset.add || undefined); });
const writeError = err => /row-level security|permission|42501/i.test(err.message || '')
  ? 'This login is not on the editors list. Ask the media team to add your email in Supabase.' : (err.message || 'Could not save.');
$('evForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, g = k => String(f.elements[k].value || '').trim(), num = k => g(k) === '' ? null : Number(g(k));
  const row = { name_kh: g('name_kh'), name_en: g('name_en') || null, event_date: g('event_date'), days: num('days') || 1, type: g('type'),
    repeats: g('repeats'), lead_days: num('lead_days') ?? 5, since_year: num('since_year'), person: g('person') || null,
    moh_keywords: g('moh_keywords') || null, notes: g('notes') || null };
  if (!row.name_kh) { $('evErr').textContent = 'Enter the event name in Khmer.'; f.elements.name_kh.focus(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.event_date)) { $('evErr').textContent = 'Pick a date.'; f.elements.event_date.focus(); return; }
  if (row.since_year && row.since_year > +row.event_date.slice(0, 4)) { $('evErr').textContent = 'The first year must be before the event date.'; return; }
  $('evSave').disabled = true; $('evErr').textContent = '';
  const res = editing
    ? await sb.from('events_custom').update(row).eq('id', editing.id).select().single()
    : await sb.from('events_custom').insert(row).select().single();
  $('evSave').disabled = false;
  if (res.error) { $('evErr').textContent = writeError(res.error); return; }
  $('evDlg').close();
  CUSTOM = (CUSTOM || []).filter(r => r.id !== res.data.id).concat(res.data);
  const occ = customOcc([res.data]).map(o => o.date).find(d => d >= TODAY_ISO);
  refreshEvents('c-' + res.data.id, occ);
  if (views.cal.classList.contains('on') && occ) { calY = +occ.slice(0, 4); calM = +occ.slice(5, 7) - 1; renderCal(false); }
  say(editing ? 'Event updated' : 'Event added · everyone can see it now');
  loadCustom();
};
$('evDelete').onclick = async () => {
  if (!editing || !confirm(`Delete "${editing.name_kh}"? This cannot be undone.`)) return;
  const { error } = await sb.from('events_custom').delete().eq('id', editing.id);
  if (error) { $('evErr').textContent = writeError(error); return; }
  $('evDlg').close();
  CUSTOM = (CUSTOM || []).filter(r => r.id !== editing.id); refreshEvents();
  say('Event deleted');
};

/* ---------- Boot ---------- */
function renderSyncInfo() {
  $('syncInfo').innerHTML = `<b>MoH data</b> updated ${esc((window.MOH_SYNCED || '').replace('T', ' '))}<br>${LIB.length} posters · ${years.join(', ')}` +
    (ALL_EV.length ? `<br><b>Events</b> ${new Set(ALL_EV.map(e => e.id)).size} in the list${CUSTOM && CUSTOM.length ? ` (${CUSTOM.length} added by staff)` : ''}` : '<br><b>Events</b> list not built yet');
}
renderSyncInfo();
initBackend();
if (EVENTS) $('upNote').textContent = 'From the KSFH event list. Each card shows the Ministry of Health\'s version from last year; ✓ MoH means they have posted this year\'s.';
renderHero(true); renderUpcoming(); renderLatest(); renderCalChips(); renderLibChips(); renderLib(false);
const start = location.hash.slice(1); if (views[start]) show(start);
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (views[v] && !views[v].classList.contains('on')) show(v); });
})();
