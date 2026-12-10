/* MOG Ministries — online courses player.
   Accounts and progress are saved by the MOG courses API (Render). */
(() => {
  'use strict';
  const root = document.getElementById('course-app');
  if (!root) return;

  const localApi = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('api');
  const API = localApi || (document.querySelector('meta[name="mog-courses-api"]') || {}).content || 'https://mog-courses-api-nbse.onrender.com';
  const TOKEN_KEY = 'mog_courses_token';
  const COURSES = window.MOG_COURSES || {};
  const LIST = Object.values(COURSES);

  const state = { token: null, user: null, progress: {}, booted: false };
  try { state.token = localStorage.getItem(TOKEN_KEY); } catch (e) { /* storage blocked */ }

  // ---------------------------------------------------------------- utils
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '');
  const $ = (sel, el = root) => el.querySelector(sel);
  const $$ = (sel, el = root) => Array.from(el.querySelectorAll(sel));

  async function api(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    let res;
    try {
      res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch (e) {
      throw Object.assign(new Error('We could not reach the course server. Check your connection and try again.'), { network: true });
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && state.token && !path.startsWith('/api/login') && !path.startsWith('/api/password')) {
      setToken(null); state.user = null; state.progress = {};
    }
    if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status });
    return data;
  }
  function setToken(t) {
    state.token = t;
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------ progress
  const cp = (courseId) => (state.progress[courseId] ||= {});
  const sec = (courseId, sid) => (cp(courseId)[sid] ||= { completed: false, data: {} });
  const isDone = (courseId, sid) => Boolean(cp(courseId)[sid] && cp(courseId)[sid].completed);
  const doneCount = (course) => course.sections.filter((s) => isDone(course.id, s.id)).length;
  const pct = (course) => Math.round((doneCount(course) / course.sections.length) * 100);
  // While a closed-book assessment is underway, every other section stays locked until it is submitted.
  const closedBookActive = (course) => course.sections.find((s) => s.activity.closedBook && !isDone(course.id, s.id) && sec(course.id, s.id).data.startedAt);
  const unlocked = (course, idx) => {
    const cb = closedBookActive(course);
    if (cb) return course.sections[idx] === cb;
    return idx === 0 || isDone(course.id, course.sections[idx - 1].id) || isDone(course.id, course.sections[idx].id);
  };
  const nextIndex = (course) => {
    const i = course.sections.findIndex((s) => !isDone(course.id, s.id));
    return i === -1 ? course.sections.length - 1 : i;
  };
  const courseComplete = (course) => doneCount(course) === course.sections.length;
  const completedOn = (course) => {
    const dates = course.sections.map((s) => cp(course.id)[s.id] && cp(course.id)[s.id].completedAt).filter(Boolean);
    return dates.length ? dates.sort().slice(-1)[0] : null;
  };

  let saveTimer = null;
  let pendingSave = null;
  function setSaveStatus(kind, text) {
    const el = $('[data-save-status]');
    if (!el) return;
    el.dataset.kind = kind;
    el.textContent = text;
  }
  async function saveSection(courseId, sid, completed) {
    const s = sec(courseId, sid);
    if (completed) s.completed = true;
    setSaveStatus('saving', 'Saving…');
    try {
      const r = await api('PUT', `/api/progress/${courseId}/${sid}`, { completed: s.completed, data: s.data });
      s.completed = r.completed; s.completedAt = r.completedAt; s.updatedAt = r.updatedAt;
      setSaveStatus('saved', 'Saved');
      return true;
    } catch (e) {
      setSaveStatus('error', e.status === 401 ? 'Signed out — sign in to save' : 'Not saved — will retry');
      if (e.status !== 401) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => saveSection(courseId, sid, false), 5000);
      }
      return false;
    }
  }
  function queueSave(courseId, sid) {
    setSaveStatus('saving', 'Typing…');
    clearTimeout(saveTimer);
    pendingSave = () => saveSection(courseId, sid, false);
    saveTimer = setTimeout(() => { pendingSave = null; saveSection(courseId, sid, false); }, 900);
  }
  async function flushSave() {
    if (pendingSave) { clearTimeout(saveTimer); const f = pendingSave; pendingSave = null; await f(); }
  }

  // ---------------------------------------------------------------- router
  function parse() {
    const h = (location.hash || '#/').replace(/^#/, '');
    const [path, query] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = new URLSearchParams(query || '');
    return { parts, params };
  }
  const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };

  async function render() {
    await flushSave();
    const { parts, params } = parse();
    const [a, b, c] = parts;
    let view;
    if (!a) view = viewCatalog();
    else if (a === 'signin' || a === 'signup') view = viewAuth(a, params.get('next') || '#/my');
    else if (a === 'confirm' && b) view = viewConfirm(b);
    else if (a === 'forgot') view = viewForgot();
    else if (a === 'reset' && b) view = viewReset(b);
    else if (a === 'my') view = requireAuth(viewMy);
    else if (a === 'account') view = requireAuth(viewAccount);
    else if (a === 'c' && COURSES[b]) {
      const course = COURSES[b];
      if (!c) view = viewOverview(course);
      else if (c === 'work') view = requireAuth(() => viewWork(course));
      else if (c === 'complete') view = requireAuth(() => viewComplete(course));
      else view = requireAuth(() => viewSection(course, parseInt(c, 10) - 1));
    } else view = viewCatalog();
    root.innerHTML = shell(view.html, view.wide);
    root.setAttribute('aria-busy', 'false');
    if (view.bind) view.bind();
    bindShell();
    if (!view.keepScroll) window.scrollTo(0, 0);
    const h1 = $('h1, h2');
    if (h1 && document.activeElement === document.body) { h1.setAttribute('tabindex', '-1'); }
  }
  function requireAuth(fn) {
    if (!state.user) {
      const next = location.hash || '#/my';
      location.replace('#/signin?next=' + encodeURIComponent(next));
      return { html: '' };
    }
    return fn();
  }

  // ----------------------------------------------------------------- shell
  function shell(inner, wide) {
    const who = state.user
      ? `<a href="#/my" class="cx-bar__link">My coursework</a><a href="#/account" class="cx-bar__link cx-bar__user" aria-label="Account settings"><span class="cx-avatar" aria-hidden="true">${esc(state.user.name.trim()[0] || 'M').toUpperCase()}</span><span class="cx-bar__name">${esc(state.user.name.split(' ')[0])}</span></a>`
      : `<a href="#/signin" class="cx-bar__link">Sign in</a><a href="#/signup" class="btn btn--gold cx-bar__cta">Create account</a>`;
    return `
      <div class="cx-bar"><div class="shell cx-bar__inner">
        <a href="#/" class="cx-bar__home"><span class="cx-bar__mark" aria-hidden="true"></span>MOG Courses</a>
        <nav class="cx-bar__nav" aria-label="Courses">${who}</nav>
      </div></div>
      ${state.user && !state.user.emailVerified ? `<div class="cx-verify" role="status"><div class="shell cx-verify__inner">
        <p><strong>Confirm your email.</strong> We sent a link to ${esc(state.user.email)}. Check your inbox and spam folder.</p>
        <button type="button" class="cx-verify__btn" data-resend>Resend email</button></div></div>` : ''}
      <div class="cx-view ${wide ? 'cx-view--wide' : ''}">${inner}</div>`;
  }
  function bindShell() {
    const b = $('[data-resend]'); if (!b) return;
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Sending…';
      try { const r = await api('POST', '/api/confirm/resend'); if (r.already) { state.user.emailVerified = true; render(); return; } b.textContent = 'Sent. Check your inbox'; }
      catch (e) { b.textContent = e.message; setTimeout(() => { b.disabled = false; b.textContent = 'Resend email'; }, 6000); }
    });
  }

  // --------------------------------------------------------------- catalog
  function courseCard(course) {
    const started = state.user && doneCount(course) > 0;
    const p = pct(course);
    const cta = !state.user
      ? `<a class="btn btn--gold" href="#/c/${course.id}">View course</a>`
      : courseComplete(course)
        ? `<a class="btn btn--outline" href="#/c/${course.id}/work">View my coursework</a>`
        : `<a class="btn btn--gold" href="#/c/${course.id}/${nextIndex(course) + 1}">${started ? 'Continue' : 'Start course'}</a>`;
    return `
      <article class="cx-card">
        <a class="cx-card__media" href="#/c/${course.id}" tabindex="-1" aria-hidden="true"><img src="${course.image}" alt="" loading="lazy" width="1600" height="2133" /></a>
        <div class="cx-card__body">
          <p class="eyebrow">${esc(course.series)}</p>
          <h3 class="cx-card__title"><a href="#/c/${course.id}">${esc(course.title)}</a></h3>
          <p class="cx-card__sub">${esc(course.subtitle)}</p>
          <p class="cx-meta">${esc(course.length)} · Taught by ${esc(course.instructor)}</p>
          ${state.user ? progressBar(p, `${doneCount(course)} of ${course.sections.length} sections`) : ''}
          <div class="btn-row">${cta}</div>
        </div>
      </article>`;
  }
  function progressBar(p, label) {
    return `<div class="cx-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="Course progress">
      <div class="cx-progress__track"><span style="width:${p}%"></span></div><span class="cx-progress__label">${esc(label)} · ${p}%</span></div>`;
  }
  function viewCatalog() {
    return {
      html: `
      <section class="cx-hero">
        <div class="shell">
          <p class="eyebrow">MOG Ministries · Online courses</p>
          <h1 class="cx-hero__title">Go deeper, <span class="gold-text">one section at a time.</span></h1>
          <p class="cx-hero__sub">The same teaching we bring behind the walls, built so you can work through it at your own pace. Create a free account to save your place, your answers, and your coursework.</p>
          ${state.user ? '' : '<div class="btn-row"><a class="btn btn--gold btn--lg" href="#/signup">Create a free account</a><a class="btn btn--ghost btn--lg" href="#/signin">I already have one</a></div>'}
        </div>
      </section>
      <section class="section section--tight"><div class="shell">
        <h2 class="cx-h2">Available courses</h2>
        <div class="cx-grid">${LIST.map(courseCard).join('')}</div>
      </div></section>`,
    };
  }

  // -------------------------------------------------------------- overview
  function viewOverview(course) {
    const rows = course.sections.map((s, i) => {
      const done = state.user && isDone(course.id, s.id);
      const open = state.user && unlocked(course, i);
      const status = done ? '<span class="cx-tag cx-tag--done">Done</span>' : open ? '<span class="cx-tag">Open</span>' : '<span class="cx-tag cx-tag--lock">Locked</span>';
      const inner = `<span class="cx-outline__no">${String(i + 1).padStart(2, '0')}</span><span class="cx-outline__t"><span class="cx-outline__k">${esc(s.kicker)}</span>${esc(s.title)}</span><span class="cx-outline__m">${s.minutes} min</span>${state.user ? status : ''}`;
      return `<li>${open ? `<a class="cx-outline__row" href="#/c/${course.id}/${i + 1}">${inner}</a>` : `<div class="cx-outline__row is-locked">${inner}</div>`}</li>`;
    }).join('');
    const cta = !state.user
      ? `<a class="btn btn--gold btn--lg" href="#/signup?next=${encodeURIComponent('#/c/' + course.id + '/1')}">Create an account to start</a><a class="btn btn--ghost btn--lg" href="#/signin?next=${encodeURIComponent('#/c/' + course.id)}">Sign in</a>`
      : courseComplete(course)
        ? `<a class="btn btn--gold btn--lg" href="#/c/${course.id}/complete">View certificate</a><a class="btn btn--ghost btn--lg" href="#/c/${course.id}/work">My coursework</a>`
        : `<a class="btn btn--gold btn--lg" href="#/c/${course.id}/${nextIndex(course) + 1}">${doneCount(course) ? 'Continue where you left off' : 'Start section 1'}</a>`;
    return {
      html: `
      <section class="cx-hero cx-hero--course">
        <div class="cx-hero__media" aria-hidden="true"><img src="${course.image}" alt="" width="1600" height="2133" /></div>
        <div class="shell">
          <p class="eyebrow">${esc(course.series)}</p>
          <h1 class="cx-hero__title">${esc(course.title)}</h1>
          <p class="cx-hero__lede">${esc(course.subtitle)}</p>
          <p class="cx-meta">${esc(course.length)} · Text: ${esc(course.text)} · Taught by ${esc(course.instructor)}</p>
          ${state.user ? progressBar(pct(course), `${doneCount(course)} of ${course.sections.length} sections`) : ''}
          <div class="btn-row">${cta}</div>
        </div>
      </section>
      <section class="section section--tight"><div class="shell cx-two">
        <div>
          <h2 class="cx-h2">What this course is about</h2>
          <p class="cx-lede">${esc(course.summary)}</p>
          <ul class="cx-ticks" role="list">
            <li>Read each section, then pass a short check to unlock the next one. The lesson is hidden while you answer.</li>
            <li>Quizzes, matching, word cards, reflections, and a closing prayer.</li>
            <li>Your answers save as you go. Pick it up on any device.</li>
            <li>Finish the final assessment to earn your certificate.</li>
          </ul>
        </div>
        <div>
          <h2 class="cx-h2">Sections</h2>
          <ol class="cx-outline" role="list">${rows}</ol>
        </div>
      </div></section>`,
    };
  }

  // --------------------------------------------------------------- section
  function blockHtml(b) {
    switch (b.t) {
      case 'h': return `<h3 class="cx-h3">${b.html}</h3>`;
      case 'callout': return `<p class="cx-callout">${b.html}</p>`;
      case 'scripture': return `<figure class="cx-scripture"><blockquote>${b.html}</blockquote><figcaption>${esc(b.ref)}</figcaption></figure>`;
      case 'list': return `<ul class="cx-list" role="list">${b.items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
      case 'prayer': return `<div class="cx-prayer"><p>${b.html}</p></div>`;
      default: return `<p>${b.html}</p>`;
    }
  }
  function seededOrder(n, seed) {
    const idx = Array.from({ length: n }, (_, i) => i);
    let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
    for (let i = n - 1; i > 0; i--) { x = (x * 1103515245 + 12345) >>> 0; const j = x % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    if (idx.every((v, i) => v === i) && n > 1) idx.push(idx.shift());
    return idx;
  }

  function activityHtml(course, s) {
    const a = s.activity; const d = sec(course.id, s.id).data;
    if (a.type === 'quiz' || a.type === 'match') return reflectBlock(a, d) + checkCardHtml(course, s);
    if (a.closedBook && !d.startedAt) return closedBookIntro(a);
    let out = `<div class="cx-activity" data-activity><div class="cx-activity__head"><p class="eyebrow">${a.closedBook ? 'Closed book' : 'Your turn'}</p><h2 class="cx-activity__title">${esc(a.title)}</h2></div>`;
    if (a.closedBook) out += `<p class="cx-hint">The lesson sections are locked until you submit. Answer from what you have learned. Your answers save as you type.</p>`;
    if (a.type === 'quiz') {
      d.quiz ||= {};
      out += a.questions.map((q, qi) => {
        const chosen = d.quiz[qi];
        const solved = chosen === q.answer;
        return `<fieldset class="cx-q ${solved ? 'is-solved' : ''}" data-q="${qi}">
          <legend><span class="cx-q__no">${qi + 1}</span>${esc(q.q)}</legend>
          <div class="cx-q__opts">${q.options.map((o, oi) => `<button type="button" class="cx-opt ${solved && oi === q.answer ? 'is-right' : ''}" data-opt="${oi}" ${solved ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
          <p class="cx-q__fb" aria-live="polite">${solved ? `<strong>Correct.</strong> ${esc(q.explain)}` : ''}</p>
        </fieldset>`;
      }).join('');
    }
    if (a.type === 'match') {
      d.matched ||= [];
      const order = seededOrder(a.pairs.length, s.id + course.id);
      out += `<p class="cx-hint">${esc(a.prompt)}</p><div class="cx-match" data-match>
        <div class="cx-match__col">${a.pairs.map((p, i) => `<button type="button" class="cx-chip ${d.matched.includes(i) ? 'is-matched' : ''}" data-left="${i}" ${d.matched.includes(i) ? 'disabled' : ''}>${esc(p.a)}</button>`).join('')}</div>
        <div class="cx-match__col">${order.map((i) => `<button type="button" class="cx-chip cx-chip--b ${d.matched.includes(i) ? 'is-matched' : ''}" data-right="${i}" ${d.matched.includes(i) ? 'disabled' : ''}>${esc(a.pairs[i].b)}</button>`).join('')}</div>
      </div><p class="cx-q__fb" data-match-fb aria-live="polite">${d.matched.length === a.pairs.length ? '<strong>All matched.</strong> Every instruction produces a good outcome.' : `${d.matched.length} of ${a.pairs.length} matched`}</p>`;
    }
    if (a.type === 'cards') {
      d.flipped ||= [];
      out += `<div class="cx-cards">${a.cards.map((c, i) => `<button type="button" class="cx-flip ${d.flipped.includes(i) ? 'is-flipped' : ''}" data-card="${i}" aria-pressed="${d.flipped.includes(i)}">
        <span class="cx-flip__inner"><span class="cx-flip__face cx-flip__front"><span class="cx-flip__word">${esc(c.front)}</span><span class="cx-flip__tap">Tap to flip</span></span>
        <span class="cx-flip__face cx-flip__back"><span class="cx-flip__greek">${esc(c.greek)}</span><span class="cx-flip__def">${esc(c.back)}</span><span class="cx-flip__strongs">Strong’s ${esc(c.strongs)}</span></span></span></button>`).join('')}</div>
        <p class="cx-q__fb" data-cards-fb aria-live="polite">${d.flipped.length} of ${a.cards.length} flipped</p>`;
    }
    if (a.type === 'checklist') {
      d.checks ||= [];
      out += `<ul class="cx-checks" role="list">${a.items.map((it, i) => `<li><label class="cx-check"><input type="checkbox" data-check="${i}" ${d.checks.includes(i) ? 'checked' : ''}/><span>${esc(it)}</span></label></li>`).join('')}</ul>`;
    }
    if (a.type === 'prayer') {
      out += `<button type="button" class="btn ${d.prayed ? 'btn--outline' : 'btn--gold'} btn--lg cx-amen" data-amen ${d.prayed ? 'aria-pressed="true"' : ''}>${d.prayed ? 'Amen. Prayed ' + esc(fmtDate(d.prayedAt)) : esc(a.button)}</button>`;
    }
    if (a.reflect) {
      d.reflect ||= {};
      out += `<div class="cx-reflects">${a.reflect.map((r) => `<label class="cx-reflect"><span class="cx-reflect__label">${esc(r.label)}${r.required ? '' : ' <span class="cx-opt-tag">Optional</span>'}</span>
        <textarea rows="${a.type === 'reflect' ? 6 : 4}" data-reflect="${r.id}" placeholder="Write your answer here…">${esc(d.reflect[r.id] || '')}</textarea></label>`).join('')}</div>`;
    }
    return out + '</div>';
  }

  const passNeed = (a) => (a.type === 'match' ? a.pairs.length : Math.ceil(a.questions.length * 2 / 3));
  const MATCH_MISSES = 1; // wrong matches allowed before the check ends
  const checkTotal = (a) => (a.type === 'match' ? a.pairs.length : a.questions.length);
  function reflectBlock(a, d) {
    if (!a.reflect) return '';
    d.reflect ||= {};
    return `<div class="cx-activity" data-activity><div class="cx-activity__head"><p class="eyebrow">Reflect</p><h2 class="cx-activity__title">In your own words</h2></div>
      <div class="cx-reflects">${a.reflect.map((r) => `<label class="cx-reflect"><span class="cx-reflect__label">${esc(r.label)}${r.required ? '' : ' <span class="cx-opt-tag">Optional</span>'}</span>
      <textarea rows="4" data-reflect="${r.id}" placeholder="Write your answer here…">${esc(d.reflect[r.id] || '')}</textarea></label>`).join('')}</div></div>`;
  }
  function checkCardHtml(course, s) {
    const a = s.activity; const c = sec(course.id, s.id).data.check || {};
    const n = checkTotal(a); const last = (c.history || []).slice(-1)[0];
    let body;
    if (c.passed || isDone(course.id, s.id)) {
      body = c.passed
        ? `<p class="cx-exam__result is-pass"><span class="cx-tag cx-tag--done">Passed</span> ${a.type === 'match' ? `All ${n} matched${c.misses ? ` with ${c.misses} miss` : ''}` : `${c.score} of ${n} correct`} on attempt ${c.attempts}.</p>`
        : `<p class="cx-exam__result is-pass"><span class="cx-tag cx-tag--done">Passed</span></p>`;
    } else {
      const rules = a.type === 'match'
        ? [`Match ${n} pairs with no more than ${MATCH_MISSES} wrong match.`, 'The lesson is hidden while you match.', 'Both lists are shuffled every attempt.']
        : [`${n} questions, one at a time. Get at least ${passNeed(a)} right to pass.`, 'The lesson is hidden while you answer, and you can’t go back to a question.', 'Questions and answers are shuffled every attempt.'];
      body = `<ul class="cx-exam__rules" role="list">${rules.map((r) => `<li>${r}</li>`).join('')}</ul>
        ${last ? `<p class="cx-exam__result is-fail">Last attempt: ${last.abandoned ? 'left before finishing' : a.type === 'match' ? 'too many wrong matches' : `${last.score} of ${n}`}. Read the lesson again, then try once more.</p>` : ''}
        <button type="button" class="btn btn--gold btn--lg" data-start-check>${c.attempts ? 'Retake the check' : 'I’m ready. Start the check'}</button>
        <p class="cx-muted cx-exam__note">Read the whole lesson first. Once you start, the lesson goes away until you finish.</p>`;
    }
    return `<div class="cx-activity cx-exam" data-checkcard><div class="cx-activity__head"><p class="eyebrow">Check your understanding</p><h2 class="cx-activity__title">${esc(a.title)}</h2></div>${body}</div>`;
  }
  function closedBookIntro(a) {
    return `<div class="cx-activity cx-exam"><div class="cx-activity__head"><p class="eyebrow">Closed book</p><h2 class="cx-activity__title">${esc(a.title)}</h2></div>
      <ul class="cx-exam__rules" role="list"><li>${a.reflect.length} written questions about the whole course.</li><li>Once you start, every other section locks until you submit.</li><li>Your answers save as you type, so you can come back and finish later.</li></ul>
      <button type="button" class="btn btn--gold btn--lg" data-start-final>Start the final assessment</button></div>`;
  }
  const shuffle = (arr) => { const x = arr.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

  function activityDone(s, d) {
    const a = s.activity;
    if ((a.type === 'quiz' || a.type === 'match') && !(d.check && d.check.passed)) return false;
    if (a.closedBook && !d.startedAt) return false;
    if (a.type === 'cards' && (!d.flipped || d.flipped.length < a.cards.length)) return false;
    if (a.type === 'checklist' && (!d.checks || d.checks.length < a.items.length)) return false;
    if (a.type === 'prayer' && !d.prayed) return false;
    if (a.reflect) for (const r of a.reflect) if (r.required && ((d.reflect && d.reflect[r.id]) || '').trim().length < (r.min || 10)) return false;
    return true;
  }
  function remainingHint(s, d) {
    const a = s.activity;
    if (a.reflect) for (const r of a.reflect) if (r.required && !a.closedBook && ((d.reflect && d.reflect[r.id]) || '').trim().length < (r.min || 10)) return 'Write a short answer for each required question to continue.';
    if ((a.type === 'quiz' || a.type === 'match') && !(d.check && d.check.passed)) return 'Pass the check to continue.';
    if (a.closedBook && !d.startedAt) return 'Start the assessment to continue.';
    if (a.type === 'cards' && (!d.flipped || d.flipped.length < a.cards.length)) return 'Flip every card to continue.';
    if (a.type === 'checklist' && (!d.checks || d.checks.length < a.items.length)) return 'Check off each step to continue.';
    if (a.type === 'prayer' && !d.prayed) return 'Pray the prayer, then tap Amen to continue.';
    if (a.reflect) for (const r of a.reflect) if (r.required && ((d.reflect && d.reflect[r.id]) || '').trim().length < (r.min || 10)) return 'Write a short answer for each required question to continue.';
    return '';
  }

  function sidebar(course, idx) {
    return `<aside class="cx-side" aria-label="Course sections">
      <details class="cx-side__box" ${window.matchMedia('(min-width: 900px)').matches ? 'open' : ''}>
        <summary><span>Section ${idx + 1} of ${course.sections.length}</span><span class="cx-side__pct">${pct(course)}%</span></summary>
        <div class="cx-progress__track cx-side__track"><span style="width:${pct(course)}%"></span></div>
        <ol class="cx-side__list" role="list">${course.sections.map((s, i) => {
          const done = isDone(course.id, s.id); const open = unlocked(course, i);
          const cls = `${i === idx ? 'is-current' : ''} ${done ? 'is-done' : ''} ${open ? '' : 'is-locked'}`;
          const label = `<span class="cx-side__dot" aria-hidden="true"></span><span>${esc(s.title)}</span>`;
          return `<li>${open ? `<a class="${cls}" href="#/c/${course.id}/${i + 1}" ${i === idx ? 'aria-current="step"' : ''}>${label}<span class="sr-only">${done ? ' (done)' : ''}</span></a>` : `<span class="${cls}">${label}<span class="sr-only"> (locked)</span></span>`}</li>`;
        }).join('')}</ol>
        <a class="cx-side__work" href="#/c/${course.id}/work">View my coursework →</a>
      </details>
    </aside>`;
  }

  function runCheck(course, s, idx) {
    const a = s.activity; const st = sec(course.id, s.id); const d = st.data;
    const c = (d.check ||= { attempts: 0, history: [] });
    c.attempts = (c.attempts || 0) + 1;
    const attempt = { at: new Date().toISOString(), abandoned: true, score: 0 };
    c.history = (c.history || []).concat(attempt).slice(-20);
    saveSection(course.id, s.id, false);
    const main = $('.cx-main'); const player = $('.cx-player');
    player.classList.add('is-checking');
    window.scrollTo({ top: 0, behavior: 'instant' });
    const n = checkTotal(a);
    const head = (k) => `<header class="cx-main__head"><p class="eyebrow">${esc(s.title)} · Check · Attempt ${c.attempts}</p>
      <h1 class="cx-main__title">${k}</h1><p class="cx-meta">The lesson is hidden until you finish.<span class="cx-save" data-save-status data-kind="idle"></span></p></header>`;
    const leave = `<div class="cx-exam__leave"><button type="button" class="btn btn--ghost" data-leave>Leave the check</button></div>`;
    const bindLeave = () => { const l = $('[data-leave]'); if (l) l.addEventListener('click', () => { if (confirm('Leave the check? This attempt will not count, and you will start over next time.')) render(); }); };

    const finish = async (score, passed, extra) => {
      Object.assign(attempt, { abandoned: false, score, passed }, extra || {});
      if (passed) Object.assign(c, { passed: true, score, passedAt: attempt.at }, extra || {});
      await saveSection(course.id, s.id, false);
      const ok = passed && activityDone(s, d);
      const last = idx === course.sections.length - 1;
      main.innerHTML = head(passed ? 'You passed.' : 'Not this time.') + `<div class="cx-activity cx-exam">
        <p class="cx-exam__score">${a.type === 'match' ? (passed ? `All ${n} matched` : `Too many wrong matches`) : `${score} <span>of ${n}</span>`}</p>
        <p class="cx-lede">${passed
          ? (ok ? 'Well done. You can move on to the next section.' : 'Well done. Head back to the section to finish the rest of it.')
          : (a.type === 'match' ? `You can miss ${MATCH_MISSES} at most.` : `You need ${passNeed(a)} of ${n} to pass.`) + ' Read the lesson again, then take the check once more. The questions will be shuffled.'}</p>
        <div class="btn-row">${passed
          ? (ok ? `<button type="button" class="btn btn--gold btn--lg" data-continue>${last ? 'Finish course' : 'Complete & continue →'}</button>` : '') + `<button type="button" class="btn ${ok ? 'btn--ghost' : 'btn--gold'}" data-back>Back to the section</button>`
          : `<button type="button" class="btn btn--gold btn--lg" data-back>Review the lesson</button>`}</div></div>`;
      $('[data-back]').addEventListener('click', () => render());
      const cont = $('[data-continue]');
      if (cont) cont.addEventListener('click', async () => {
        cont.disabled = true; cont.textContent = 'Saving…';
        if (await saveSection(course.id, s.id, true)) go(last ? `#/c/${course.id}/complete` : `#/c/${course.id}/${idx + 2}`);
        else { cont.disabled = false; cont.textContent = 'Try again'; }
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
    };

    if (a.type === 'quiz') {
      const order = shuffle(a.questions.map((_, i) => i));
      let pos = 0; let score = 0;
      const ask = () => {
        const qi = order[pos]; const q = a.questions[qi];
        const opts = shuffle(q.options.map((_, i) => i));
        main.innerHTML = head(`Question ${pos + 1} <span class="cx-exam__of">of ${n}</span>`) + `
          <div class="cx-exam__track" aria-hidden="true">${order.map((_, i) => `<span class="${i < pos ? 'is-done' : i === pos ? 'is-now' : ''}"></span>`).join('')}</div>
          <div class="cx-activity cx-exam"><fieldset class="cx-q" data-q>
            <legend>${esc(q.q)}</legend>
            <div class="cx-q__opts">${opts.map((oi) => `<button type="button" class="cx-opt" data-opt="${oi}">${esc(q.options[oi])}</button>`).join('')}</div>
            <p class="cx-q__fb" aria-live="polite"></p>
          </fieldset><div class="cx-exam__next" data-next></div></div>${leave}`;
        bindLeave();
        const fs = $('[data-q]');
        fs.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-opt]'); if (!btn || btn.disabled) return;
          const oi = +btn.dataset.opt; const right = oi === q.answer;
          if (right) score++;
          $$('[data-opt]', fs).forEach((b) => { b.disabled = true; });
          btn.classList.add(right ? 'is-right' : 'is-wrong-pick');
          $('.cx-q__fb', fs).innerHTML = right ? `<strong>Correct.</strong> ${esc(q.explain)}` : '<strong>Not quite.</strong> That one is locked in. Keep going.';
          const lastQ = pos === n - 1;
          $('[data-next]').innerHTML = `<button type="button" class="btn btn--gold" data-go>${lastQ ? 'See my results' : 'Next question →'}</button>`;
          $('[data-go]').addEventListener('click', () => { if (lastQ) finish(score, score >= passNeed(a)); else { pos++; ask(); window.scrollTo({ top: 0, behavior: 'instant' }); } });
          $('[data-go]').focus();
        });
      };
      ask();
    } else {
      const left = shuffle(a.pairs.map((_, i) => i)); const right = shuffle(a.pairs.map((_, i) => i));
      if (right.every((v, i) => v === left[i]) && n > 1) right.push(right.shift());
      let misses = 0; const matched = [];
      main.innerHTML = head('Match the pairs') + `<div class="cx-activity cx-exam">
        <p class="cx-hint">${esc(a.prompt)}</p>
        <div class="cx-match" data-match>
          <div class="cx-match__col">${left.map((i) => `<button type="button" class="cx-chip" data-left="${i}">${esc(a.pairs[i].a)}</button>`).join('')}</div>
          <div class="cx-match__col">${right.map((i) => `<button type="button" class="cx-chip cx-chip--b" data-right="${i}">${esc(a.pairs[i].b)}</button>`).join('')}</div>
        </div><p class="cx-q__fb" data-match-fb aria-live="polite">0 of ${n} matched · ${MATCH_MISSES} miss allowed</p></div>${leave}`;
      bindLeave();
      const m = $('[data-match]'); let pick = null;
      m.addEventListener('click', (e) => {
        const btn = e.target.closest('button'); if (!btn || btn.disabled) return;
        if (btn.dataset.left != null) { $$('[data-left]', m).forEach((b) => b.classList.remove('is-picked')); pick = +btn.dataset.left; btn.classList.add('is-picked'); return; }
        const fb = $('[data-match-fb]');
        if (pick == null) { fb.textContent = 'Tap an instruction on the left first.'; return; }
        const r = +btn.dataset.right; const lb = $(`[data-left="${pick}"]`, m);
        if (r === pick) {
          matched.push(r); [lb, btn].forEach((b) => { b.classList.remove('is-picked'); b.classList.add('is-matched'); b.disabled = true; }); pick = null;
          fb.textContent = `${matched.length} of ${n} matched · ${MATCH_MISSES - misses} miss${MATCH_MISSES - misses === 1 ? '' : 'es'} left`;
          if (matched.length === n) setTimeout(() => finish(n, true, { misses }), 500);
        } else {
          misses++; btn.classList.add('is-wrong'); setTimeout(() => btn.classList.remove('is-wrong'), 600);
          if (misses > MATCH_MISSES) { $$('button', m).forEach((b) => { b.disabled = true; }); setTimeout(() => finish(matched.length, false, { misses }), 700); return; }
          fb.textContent = `Not a match. ${MATCH_MISSES - misses} miss${MATCH_MISSES - misses === 1 ? '' : 'es'} left.`;
        }
      });
    }
  }

  function viewSection(course, idx) {
    if (!(idx >= 0 && idx < course.sections.length)) { location.replace(`#/c/${course.id}`); return { html: '' }; }
    if (!unlocked(course, idx)) { location.replace(`#/c/${course.id}/${nextIndex(course) + 1}`); return { html: '' }; }
    const s = course.sections[idx];
    const st = sec(course.id, s.id);
    const last = idx === course.sections.length - 1;
    const footer = () => {
      const ok = activityDone(s, st.data);
      const prev = idx > 0 ? `<a class="btn btn--ghost" href="#/c/${course.id}/${idx}">← Previous</a>` : `<a class="btn btn--ghost" href="#/c/${course.id}">Course overview</a>`;
      let next;
      if (st.completed) next = last ? `<a class="btn btn--gold" href="#/c/${course.id}/complete">See your certificate →</a>` : `<a class="btn btn--gold" href="#/c/${course.id}/${idx + 2}">Next section →</a>`;
      else next = `<button type="button" class="btn btn--gold" data-complete ${ok ? '' : 'disabled aria-disabled="true"'}>${last ? 'Submit & finish course' : 'Complete & continue →'}</button>`;
      return `${prev}<div class="cx-foot__right"><p class="cx-foot__hint" aria-live="polite">${st.completed ? '<span class="cx-tag cx-tag--done">Completed</span>' : esc(remainingHint(s, st.data))}</p>${next}</div>`;
    };
    return {
      wide: true,
      html: `<div class="shell cx-player">
        ${sidebar(course, idx)}
        <article class="cx-main">
          <header class="cx-main__head">
            <p class="eyebrow">${esc(course.title)} · ${esc(s.kicker)}</p>
            <h1 class="cx-main__title">${esc(s.title)}</h1>
            <p class="cx-meta">${s.minutes} min read <span class="cx-save" data-save-status data-kind="idle"></span></p>
          </header>
          <div class="cx-prose">${s.blocks.map(blockHtml).join('')}</div>
          ${activityHtml(course, s)}
          ${last ? `<p class="cx-copy">${esc(course.copyright)}</p>` : ''}
          <footer class="cx-foot" data-foot>${footer()}</footer>
        </article>
      </div>`,
      bind() {
        const d = st.data; const a = s.activity;
        const refreshFoot = () => { $('[data-foot]').innerHTML = footer(); bindComplete(); };
        const changed = (immediate) => { if (immediate) saveSection(course.id, s.id, false); else queueSave(course.id, s.id); refreshFoot(); };
        // graded check: the lesson is removed from the page while it runs
        const startBtn = $('[data-start-check]');
        if (startBtn) startBtn.addEventListener('click', () => runCheck(course, s, idx));
        const startFinal = $('[data-start-final]');
        if (startFinal) startFinal.addEventListener('click', async () => {
          d.startedAt = new Date().toISOString(); startFinal.disabled = true;
          await saveSection(course.id, s.id, false); render();
        });
        // cards
        $$('[data-card]').forEach((btn) => btn.addEventListener('click', () => {
          const i = +btn.dataset.card; btn.classList.toggle('is-flipped'); btn.setAttribute('aria-pressed', btn.classList.contains('is-flipped'));
          if (!d.flipped.includes(i)) { d.flipped.push(i); changed(true); }
          $('[data-cards-fb]').textContent = `${d.flipped.length} of ${a.cards.length} flipped`;
        }));
        // checklist
        $$('[data-check]').forEach((cb) => cb.addEventListener('change', () => {
          const i = +cb.dataset.check; d.checks = d.checks.filter((x) => x !== i); if (cb.checked) d.checks.push(i); changed(true);
        }));
        // prayer
        const amen = $('[data-amen]');
        if (amen) amen.addEventListener('click', () => {
          if (d.prayed) return;
          d.prayed = true; d.prayedAt = new Date().toISOString();
          amen.textContent = 'Amen. Prayed ' + fmtDate(d.prayedAt); amen.classList.replace('btn--gold', 'btn--outline'); changed(true);
        });
        // reflections
        $$('[data-reflect]').forEach((ta) => ta.addEventListener('input', () => { d.reflect[ta.dataset.reflect] = ta.value; changed(false); }));
        function bindComplete() {
          const b = $('[data-complete]'); if (!b) return;
          b.addEventListener('click', async () => {
            if (!activityDone(s, d)) return;
            b.disabled = true; b.textContent = 'Saving…';
            clearTimeout(saveTimer); pendingSave = null;
            const ok = await saveSection(course.id, s.id, true);
            if (!ok) { b.disabled = false; b.textContent = 'Try again'; $('.cx-foot__hint').textContent = 'We couldn’t save that. Check your connection and try again.'; return; }
            go(last ? `#/c/${course.id}/complete` : `#/c/${course.id}/${idx + 2}`);
          });
        }
        bindComplete();
      },
    };
  }

  // -------------------------------------------------------------- complete
  // Formal date, e.g. "the tenth day of December in the year two thousand twenty-six"
  function formalDate(iso) {
    const d = iso ? new Date(iso) : new Date();
    const ord = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
    const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    const two = (n) => (n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : ''));
    const y = d.getFullYear(); const r = y % 100;
    const year = `two thousand${r ? ' ' + two(r) : ''}`;
    return `the ${ord[d.getDate()]} day of ${d.toLocaleDateString('en-US', { month: 'long' })} in the year ${year}`;
  }
  function sealSvg() {
    const pts = []; const n = 72;
    for (let i = 0; i < n * 2; i++) { const r = i % 2 ? 92 : 100; const t = (Math.PI * i) / n; pts.push(`${(100 + r * Math.cos(t)).toFixed(2)},${(100 + r * Math.sin(t)).toFixed(2)}`); }
    return `<svg class="cx-cert__seal" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="cxSealG" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#f6e3a1"/><stop offset=".45" stop-color="#d8b34a"/><stop offset=".8" stop-color="#a5801f"/><stop offset="1" stop-color="#7a5c12"/></radialGradient>
        <path id="cxSealArc" d="M100,100 m-66,0 a66,66 0 1,1 132,0 a66,66 0 1,1 -132,0"/>
      </defs>
      <polygon points="${pts.join(' ')}" fill="url(#cxSealG)"/>
      <circle cx="100" cy="100" r="84" fill="none" stroke="#7a5c12" stroke-width="1.2"/>
      <circle cx="100" cy="100" r="79" fill="none" stroke="#fbeec4" stroke-width=".8" opacity=".8"/>
      <circle cx="100" cy="100" r="53" fill="none" stroke="#7a5c12" stroke-width="1.2"/>
      <circle cx="100" cy="100" r="49" fill="none" stroke="#fbeec4" stroke-width=".6" opacity=".7"/>
      <text font-family="Cinzel, serif" font-size="13" font-weight="700" fill="#4a3706"><textPath href="#cxSealArc" startOffset="0" textLength="405" lengthAdjust="spacing">MOG MINISTRIES ✦ ONLINE COURSES ✦</textPath></text>
      <image href="./assets/img/mog-shield.png" x="76" y="69" width="48" height="62"/>
    </svg>`;
  }
  function certificate(course) {
    const name = state.user.name.trim();
    const nameSize = name.length > 30 ? 'is-xl' : name.length > 22 ? 'is-lg' : '';
    const done = completedOn(course);
    const year = new Date(done || Date.now()).getFullYear();
    const certNo = `MOG-${(course.code || course.id.slice(0, 2)).toUpperCase()}-${year}-${String(state.user.id).padStart(5, '0')}`;
    return `<div class="cx-cert" id="cx-cert" role="img" aria-label="Certificate of completion for ${esc(name)}, ${esc(course.title)}">
      <svg class="cx-cert__border" viewBox="0 0 1100 850" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="cxGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6a17"/><stop offset=".5" stop-color="#d8b34a"/><stop offset="1" stop-color="#8a6a17"/></linearGradient>
          <pattern id="cxGuil" width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="9" cy="9" r="8.2" fill="none" stroke="#b08d2e" stroke-width=".55" opacity=".75"/>
            <circle cx="0" cy="0" r="8.2" fill="none" stroke="#b08d2e" stroke-width=".55" opacity=".75"/>
            <circle cx="18" cy="0" r="8.2" fill="none" stroke="#b08d2e" stroke-width=".55" opacity=".75"/>
            <circle cx="0" cy="18" r="8.2" fill="none" stroke="#b08d2e" stroke-width=".55" opacity=".75"/>
            <circle cx="18" cy="18" r="8.2" fill="none" stroke="#b08d2e" stroke-width=".55" opacity=".75"/>
          </pattern>
          <mask id="cxBand"><rect x="0" y="0" width="1100" height="850" fill="#000"/><rect x="30" y="30" width="1040" height="790" fill="#fff"/><rect x="52" y="52" width="996" height="746" fill="#000"/></mask>
        </defs>
        <rect x="16" y="16" width="1068" height="818" fill="none" stroke="url(#cxGold)" stroke-width="4"/>
        <rect x="24" y="24" width="1052" height="802" fill="none" stroke="url(#cxGold)" stroke-width="1"/>
        <rect x="0" y="0" width="1100" height="850" fill="url(#cxGuil)" mask="url(#cxBand)"/>
        <rect x="30" y="30" width="1040" height="790" fill="none" stroke="#b08d2e" stroke-width="1"/>
        <rect x="52" y="52" width="996" height="746" fill="none" stroke="#b08d2e" stroke-width="1"/>
        <rect x="60" y="60" width="980" height="730" fill="none" stroke="url(#cxGold)" stroke-width="2.2"/>
        ${[[41, 41], [1059, 41], [41, 809], [1059, 809]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-17" y="-17" width="34" height="34" fill="#f8f3e6" stroke="url(#cxGold)" stroke-width="1.5"/><path d="M0-12 L12 0 L0 12 L-12 0Z" fill="url(#cxGold)"/><path d="M0-6 L6 0 L0 6 L-6 0Z" fill="#f8f3e6"/></g>`).join('')}
      </svg>
      <img class="cx-cert__water" src="./assets/img/mog-shield.png" alt="" aria-hidden="true" />
      <div class="cx-cert__body">
        <img class="cx-cert__crest" src="./assets/img/mog-shield.png" alt="" width="320" height="411" />
        <p class="cx-cert__inst">MOG Ministries</p>
        <p class="cx-cert__dept">Online Courses</p>
        <p class="cx-cert__title"><span></span>Certificate of Completion<span></span></p>
        <p class="cx-cert__text">This is to certify that</p>
        <p class="cx-cert__name ${nameSize}">${esc(name)}</p>
        <p class="cx-cert__text">having faithfully completed every requirement of the course of study</p>
        <p class="cx-cert__course">${esc(course.title)}</p>
        <p class="cx-cert__sub">${esc(course.subtitle)}</p>
        <p class="cx-cert__text">is awarded this certificate on ${esc(formalDate(done))}.</p>
        <div class="cx-cert__foot">
          <div class="cx-cert__sig">
            <span class="cx-cert__sign">${esc(course.instructor)}</span>
            <span class="cx-cert__rule"></span>
            <span class="cx-cert__who">${esc(course.instructor)}</span>
            <span class="cx-cert__role">Instructor, MOG Ministries</span>
          </div>
          <div class="cx-cert__center">${sealSvg()}<p class="cx-cert__no">Certificate No. ${esc(certNo)}</p></div>
          <div class="cx-cert__sig">
            <span class="cx-cert__datev">${esc(fmtDate(done))}</span>
            <span class="cx-cert__rule"></span>
            <span class="cx-cert__who">Date of Completion</span>
            <span class="cx-cert__role">All ${course.sections.length} sections completed</span>
          </div>
        </div>
      </div>
    </div>`;
  }
  function viewComplete(course) {
    if (!courseComplete(course)) { location.replace(`#/c/${course.id}/${nextIndex(course) + 1}`); return { html: '' }; }
    return {
      html: `<section class="section section--tight"><div class="shell shell--narrow cx-done">
        <p class="eyebrow">Course complete</p>
        <h1 class="cx-hero__title">Well done, ${esc(state.user.name.split(' ')[0])}.</h1>
        <p class="cx-lede">You finished <strong>${esc(course.title)}</strong>. Go back to the picture of God you wrote down in section 3 and see how it has changed. Then keep seeking Him. He rewards it.</p>
        ${certificate(course)}
        <div class="btn-row cx-noprint"><button type="button" class="btn btn--gold" data-print>Print or save certificate</button><a class="btn btn--outline" href="#/c/${course.id}/work">View my coursework</a><a class="btn btn--ghost" href="#/">Back to courses</a></div>
      </div></section>`,
      bind() {
        $('[data-print]').addEventListener('click', () => {
          const pg = document.createElement('style'); pg.textContent = '@page { size: 11in 8.5in; margin: 0; }'; document.head.appendChild(pg);
          document.body.classList.add('cx-printing-cert'); window.print();
          setTimeout(() => { document.body.classList.remove('cx-printing-cert'); pg.remove(); }, 500);
        });
      },
    };
  }

  // ------------------------------------------------------------ coursework
  function viewWork(course) {
    const items = course.sections.map((s, i) => {
      const st = cp(course.id)[s.id]; const d = (st && st.data) || {}; const a = s.activity;
      const open = unlocked(course, i);
      let body = '';
      if ((a.type === 'quiz' || a.type === 'match') && d.check && d.check.attempts) {
        const c = d.check;
        body += c.passed
          ? `<p class="cx-work__stat">Check passed: ${a.type === 'match' ? `all ${a.pairs.length} pairs matched` : `${c.score} of ${a.questions.length} correct`} on attempt ${c.attempts}</p>`
          : `<p class="cx-work__stat">Check not passed yet · ${c.attempts} attempt${c.attempts === 1 ? '' : 's'}</p>`;
      }
      if (a.type === 'cards' && d.flipped) body += `<p class="cx-work__stat">Studied ${d.flipped.length} of ${a.cards.length} key terms</p>`;
      if (a.type === 'checklist') body += `<ul class="cx-work__checks" role="list">${a.items.map((it, k) => `<li class="${(d.checks || []).includes(k) ? 'is-on' : ''}">${esc(it)}</li>`).join('')}</ul>`;
      if (a.type === 'prayer' && d.prayed) body += `<p class="cx-work__stat">Prayed the closing prayer on ${esc(fmtDate(d.prayedAt))}</p>`;
      if (a.reflect) body += a.reflect.map((r) => { const v = ((d.reflect || {})[r.id] || '').trim(); return v ? `<div class="cx-work__answer"><p class="cx-work__q">${esc(r.label)}</p><p class="cx-work__a">${esc(v).replace(/\n/g, '<br>')}</p></div>` : ''; }).join('');
      const status = st && st.completed ? `<span class="cx-tag cx-tag--done">Completed ${esc(fmtDate(st.completedAt))}</span>` : open ? '<span class="cx-tag">In progress</span>' : '<span class="cx-tag cx-tag--lock">Not started</span>';
      return `<li class="cx-work__item"><div class="cx-work__head"><span class="cx-outline__no">${String(i + 1).padStart(2, '0')}</span><h3>${open ? `<a href="#/c/${course.id}/${i + 1}">${esc(s.title)}</a>` : esc(s.title)}</h3>${status}</div>${body || (open ? '<p class="cx-muted">Nothing saved yet.</p>' : '')}</li>`;
    }).join('');
    return {
      html: `<section class="section section--tight"><div class="shell shell--default">
        <p class="eyebrow">My coursework</p>
        <h1 class="cx-hero__title cx-hero__title--sm">${esc(course.title)}</h1>
        ${progressBar(pct(course), `${doneCount(course)} of ${course.sections.length} sections`)}
        <div class="btn-row cx-noprint">${courseComplete(course) ? `<a class="btn btn--gold" href="#/c/${course.id}/complete">View certificate</a>` : `<a class="btn btn--gold" href="#/c/${course.id}/${nextIndex(course) + 1}">Continue course</a>`}<button type="button" class="btn btn--ghost" data-print>Print my coursework</button></div>
        <ol class="cx-work" role="list">${items}</ol>
      </div></section>`,
      bind() { $('[data-print]').addEventListener('click', () => window.print()); },
    };
  }

  // -------------------------------------------------------------- dashboard
  function viewMy() {
    return {
      html: `<section class="section section--tight"><div class="shell">
        <p class="eyebrow">My coursework</p>
        <h1 class="cx-hero__title cx-hero__title--sm">Welcome back, ${esc(state.user.name.split(' ')[0])}.</h1>
        <p class="cx-lede">Pick up where you left off, or look back over what you have written.</p>
        <div class="cx-grid">${LIST.map((course) => `
          <article class="cx-card cx-card--row">
            <div class="cx-card__body">
              <p class="eyebrow">${esc(course.series)}</p>
              <h3 class="cx-card__title"><a href="#/c/${course.id}">${esc(course.title)}</a></h3>
              ${progressBar(pct(course), `${doneCount(course)} of ${course.sections.length} sections`)}
              <p class="cx-meta">${courseComplete(course) ? 'Completed ' + esc(fmtDate(completedOn(course))) : doneCount(course) ? 'Up next: ' + esc(course.sections[nextIndex(course)].title) : 'Not started yet'}</p>
              <div class="btn-row">
                ${courseComplete(course) ? `<a class="btn btn--gold" href="#/c/${course.id}/complete">View certificate</a>` : `<a class="btn btn--gold" href="#/c/${course.id}/${nextIndex(course) + 1}">${doneCount(course) ? 'Continue' : 'Start course'}</a>`}
                <a class="btn btn--outline" href="#/c/${course.id}/work">View coursework</a>
              </div>
            </div>
          </article>`).join('')}</div>
      </div></section>`,
    };
  }

  // ------------------------------------------------------------------ auth
  function viewAuth(mode, next) {
    if (state.user) { location.replace(next); return { html: '' }; }
    const up = mode === 'signup';
    const other = up ? `Already have an account? <a href="#/signin?next=${encodeURIComponent(next)}">Sign in</a>` : `New here? <a href="#/signup?next=${encodeURIComponent(next)}">Create a free account</a>`;
    return {
      html: `<section class="section section--tight"><div class="shell cx-auth">
        <div class="cx-auth__intro">
          <p class="eyebrow">${up ? 'Create your account' : 'Welcome back'}</p>
          <h1 class="cx-hero__title cx-hero__title--sm">${up ? 'Save your place. <span class="gold-text">Keep your work.</span>' : 'Sign in to <span class="gold-text">your courses.</span>'}</h1>
          <p class="cx-lede">${up ? 'Your account keeps track of every section you finish, every answer you write, and the certificate you earn. It is free.' : 'Pick up right where you left off.'}</p>
        </div>
        <form class="cx-form" data-auth novalidate>
          ${up ? '<label class="cx-field"><span>Your name</span><input name="name" autocomplete="name" required maxlength="80" /></label>' : ''}
          <label class="cx-field"><span>Email</span><input name="email" type="email" autocomplete="email" required inputmode="email" /></label>
          <label class="cx-field"><span>Password${up ? ' <em>(at least 8 characters)</em>' : ''}</span><input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="${up ? 8 : 1}" /></label>
          <p class="cx-form__err" role="alert" data-err></p>
          <button class="btn btn--gold btn--lg btn--block" type="submit">${up ? 'Create account' : 'Sign in'}</button>
          <p class="cx-form__alt">${other}</p>
          ${up ? '<p class="cx-form__alt cx-muted">We will email you a link to confirm your account.</p>' : '<p class="cx-form__alt"><a href="#/forgot">Forgot your password?</a></p>'}
        </form>
      </div></section>`,
      bind() {
        const f = $('[data-auth]');
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const err = $('[data-err]'); const btn = $('button[type=submit]', f);
          const body = Object.fromEntries(new FormData(f).entries());
          err.textContent = '';
          if (up && !String(body.name || '').trim()) { err.textContent = 'Please enter your name.'; return; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(body.email || '').trim())) { err.textContent = 'Please enter a valid email address.'; return; }
          if (up && String(body.password || '').length < 8) { err.textContent = 'Your password needs at least 8 characters.'; return; }
          btn.disabled = true; btn.textContent = up ? 'Creating account…' : 'Signing in…';
          try {
            const r = await api('POST', up ? '/api/register' : '/api/login', body);
            setToken(r.token); state.user = r.user;
            await loadMe();
            location.hash = next;
          } catch (ex) {
            err.textContent = ex.message; btn.disabled = false; btn.textContent = up ? 'Create account' : 'Sign in';
          }
        });
      },
    };
  }

  const tokenFromHash = (t) => decodeURIComponent(t || '').replace(/[^A-Za-z0-9_-]/g, '');
  function viewConfirm(raw) {
    const token = tokenFromHash(raw);
    return {
      html: `<section class="section section--tight"><div class="shell shell--narrow cx-msg" data-confirm>
        <p class="eyebrow">Confirm email</p><h1 class="cx-hero__title cx-hero__title--sm">Confirming your email…</h1></div></section>`,
      async bind() {
        const box = $('[data-confirm]');
        try {
          const r = await api('POST', '/api/confirm', { token });
          if (state.user && state.user.id === r.user.id) state.user.emailVerified = true;
          box.innerHTML = `<p class="eyebrow">Confirm email</p><h1 class="cx-hero__title cx-hero__title--sm">You’re confirmed, ${esc(r.user.name.split(' ')[0])}.</h1>
            <p class="cx-lede">Your email is confirmed and your account is all set.</p>
            <div class="btn-row">${state.user ? '<a class="btn btn--gold btn--lg" href="#/my">Go to my courses</a>' : '<a class="btn btn--gold btn--lg" href="#/signin">Sign in</a>'}</div>`;
          const v = document.querySelector('.cx-verify'); if (v && state.user && state.user.emailVerified) v.remove();
        } catch (e) {
          const done = state.user && state.user.emailVerified;
          box.innerHTML = `<p class="eyebrow">Confirm email</p><h1 class="cx-hero__title cx-hero__title--sm">${done ? 'You’re already confirmed.' : 'That link didn’t work.'}</h1>
            <p class="cx-lede">${done ? 'Your email is confirmed. You’re good to go.' : esc(e.message) + (state.user ? ' Use the Resend email button at the top for a new link.' : ' Sign in and we can send you a new one.')}</p>
            <div class="btn-row"><a class="btn btn--gold" href="${state.user ? '#/my' : '#/signin'}">${state.user ? 'Go to my courses' : 'Sign in'}</a></div>`;
        }
      },
    };
  }
  function viewForgot() {
    return {
      html: `<section class="section section--tight"><div class="shell cx-auth">
        <div class="cx-auth__intro"><p class="eyebrow">Password help</p>
          <h1 class="cx-hero__title cx-hero__title--sm">Forgot your <span class="gold-text">password?</span></h1>
          <p class="cx-lede">Enter the email you signed up with. We will send you a link to choose a new password. Your progress stays saved.</p></div>
        <form class="cx-form" data-forgot novalidate>
          <label class="cx-field"><span>Email</span><input name="email" type="email" autocomplete="email" required inputmode="email" /></label>
          <p class="cx-form__err" role="alert" data-err></p>
          <button class="btn btn--gold btn--lg btn--block" type="submit">Send reset link</button>
          <p class="cx-form__alt"><a href="#/signin">Back to sign in</a></p>
        </form></div></section>`,
      bind() {
        const f = $('[data-forgot]');
        f.addEventListener('submit', async (e) => {
          e.preventDefault(); const err = $('[data-err]'); const btn = $('button[type=submit]', f);
          const email = f.email.value.trim(); err.textContent = '';
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Please enter a valid email address.'; return; }
          btn.disabled = true; btn.textContent = 'Sending…';
          try {
            await api('POST', '/api/forgot', { email });
            f.innerHTML = `<h2 class="cx-h3">Check your email</h2><p class="cx-lede">If there is an account for <strong>${esc(email)}</strong>, a reset link is on its way. It works for 1 hour. Check your spam folder too.</p><p class="cx-form__alt"><a href="#/signin">Back to sign in</a></p>`;
          } catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = 'Send reset link'; }
        });
      },
    };
  }
  function viewReset(raw) {
    const token = tokenFromHash(raw);
    return {
      html: `<section class="section section--tight"><div class="shell cx-auth">
        <div class="cx-auth__intro"><p class="eyebrow">Password help</p>
          <h1 class="cx-hero__title cx-hero__title--sm">Choose a <span class="gold-text">new password.</span></h1>
          <p class="cx-lede">Pick something at least 8 characters long. Your progress and coursework stay just as they are.</p></div>
        <form class="cx-form" data-reset novalidate>
          <label class="cx-field"><span>New password <em>(at least 8 characters)</em></span><input name="password" type="password" autocomplete="new-password" minlength="8" required /></label>
          <label class="cx-field"><span>Type it again</span><input name="password2" type="password" autocomplete="new-password" minlength="8" required /></label>
          <p class="cx-form__err" role="alert" data-err></p>
          <button class="btn btn--gold btn--lg btn--block" type="submit">Save new password</button>
        </form></div></section>`,
      bind() {
        const f = $('[data-reset]');
        f.addEventListener('submit', async (e) => {
          e.preventDefault(); const err = $('[data-err]'); const btn = $('button[type=submit]', f); err.textContent = '';
          if (f.password.value.length < 8) { err.textContent = 'Your new password needs at least 8 characters.'; return; }
          if (f.password.value !== f.password2.value) { err.textContent = 'Those two passwords don’t match.'; return; }
          btn.disabled = true; btn.textContent = 'Saving…';
          try {
            const r = await api('POST', '/api/reset', { token, password: f.password.value });
            setToken(r.token); state.user = r.user; await loadMe(); location.hash = '#/my';
          } catch (ex) {
            err.innerHTML = esc(ex.message) + ' <a href="#/forgot">Send a new link</a>'; btn.disabled = false; btn.textContent = 'Save new password';
          }
        });
      },
    };
  }

  function viewAccount() {
    return {
      html: `<section class="section section--tight"><div class="shell shell--narrow">
        <p class="eyebrow">Account</p>
        <h1 class="cx-hero__title cx-hero__title--sm">Your account</h1>
        <p class="cx-lede">Signed in as <strong>${esc(state.user.email)}</strong>.</p>
        <form class="cx-form" data-name>
          <h2 class="cx-h3">Your name</h2>
          <p class="cx-muted">This is the name printed on your certificate.</p>
          <label class="cx-field"><span>Name</span><input name="name" value="${esc(state.user.name)}" maxlength="80" required autocomplete="name" /></label>
          <p class="cx-form__err" role="status" data-msg></p>
          <button class="btn btn--gold" type="submit">Save name</button>
        </form>
        <form class="cx-form" data-pw>
          <h2 class="cx-h3">Change password</h2>
          <label class="cx-field"><span>Current password</span><input name="currentPassword" type="password" autocomplete="current-password" required /></label>
          <label class="cx-field"><span>New password <em>(at least 8 characters)</em></span><input name="newPassword" type="password" autocomplete="new-password" minlength="8" required /></label>
          <p class="cx-form__err" role="status" data-msg></p>
          <button class="btn btn--outline" type="submit">Update password</button>
        </form>
        <div class="btn-row"><button type="button" class="btn btn--ghost" data-signout>Sign out</button></div>
      </div></section>`,
      bind() {
        const nf = $('[data-name]');
        nf.addEventListener('submit', async (e) => {
          e.preventDefault(); const msg = $('[data-msg]', nf);
          try { const r = await api('PUT', '/api/account', { name: nf.name.value }); state.user = r.user; msg.textContent = 'Saved.'; msg.dataset.ok = '1'; }
          catch (ex) { msg.textContent = ex.message; msg.dataset.ok = ''; }
        });
        const pf = $('[data-pw]');
        pf.addEventListener('submit', async (e) => {
          e.preventDefault(); const msg = $('[data-msg]', pf);
          if (pf.newPassword.value.length < 8) { msg.textContent = 'Your new password needs at least 8 characters.'; msg.dataset.ok = ''; return; }
          try { await api('POST', '/api/password', { currentPassword: pf.currentPassword.value, newPassword: pf.newPassword.value }); pf.reset(); msg.textContent = 'Password updated.'; msg.dataset.ok = '1'; }
          catch (ex) { msg.textContent = ex.message; msg.dataset.ok = ''; }
        });
        $('[data-signout]').addEventListener('click', async () => {
          try { await api('POST', '/api/logout'); } catch (e) { /* ignore */ }
          setToken(null); state.user = null; state.progress = {}; go('#/');
        });
      },
    };
  }

  // ------------------------------------------------------------------ boot
  async function loadMe() {
    const r = await api('GET', '/api/me');
    state.user = r.user; state.progress = r.progress || {};
  }
  function syncHeader() {
    const h = document.querySelector('.site-header');
    if (h) document.documentElement.style.setProperty('--cx-header-h', Math.round(h.getBoundingClientRect().height) + 'px');
  }
  async function boot() {
    syncHeader(); window.addEventListener('resize', syncHeader);
    root.setAttribute('aria-busy', 'true');
    root.innerHTML = '<div class="shell cx-loading"><span class="cx-spinner" aria-hidden="true"></span><span>Loading your courses…</span></div>';
    if (state.token) {
      try { await loadMe(); } catch (e) {
        if (e.network) {
          root.innerHTML = `<div class="shell cx-loading"><p>${esc(e.message)}</p><button class="btn btn--gold" type="button" onclick="location.reload()">Try again</button></div>`;
          return;
        }
      }
    }
    state.booted = true;
    window.addEventListener('hashchange', render);
    window.addEventListener('beforeunload', (e) => { if (pendingSave) { flushSave(); e.preventDefault(); e.returnValue = ''; } });
    render();
  }
  boot();
})();
