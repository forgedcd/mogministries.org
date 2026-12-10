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
  const unlocked = (course, idx) => idx === 0 || isDone(course.id, course.sections[idx - 1].id) || isDone(course.id, course.sections[idx].id);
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
      <div class="cx-view ${wide ? 'cx-view--wide' : ''}">${inner}</div>`;
  }
  function bindShell() {}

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
            <li>Read each section, then finish a short activity to unlock the next one.</li>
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
    let out = `<div class="cx-activity" data-activity><div class="cx-activity__head"><p class="eyebrow">Your turn</p><h2 class="cx-activity__title">${esc(a.title)}</h2></div>`;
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

  function activityDone(s, d) {
    const a = s.activity;
    if (a.type === 'quiz' && !a.questions.every((q, qi) => d.quiz && d.quiz[qi] === q.answer)) return false;
    if (a.type === 'match' && (!d.matched || d.matched.length < a.pairs.length)) return false;
    if (a.type === 'cards' && (!d.flipped || d.flipped.length < a.cards.length)) return false;
    if (a.type === 'checklist' && (!d.checks || d.checks.length < a.items.length)) return false;
    if (a.type === 'prayer' && !d.prayed) return false;
    if (a.reflect) for (const r of a.reflect) if (r.required && ((d.reflect && d.reflect[r.id]) || '').trim().length < (r.min || 10)) return false;
    return true;
  }
  function remainingHint(s, d) {
    const a = s.activity;
    if (a.type === 'quiz' && !a.questions.every((q, qi) => d.quiz && d.quiz[qi] === q.answer)) return 'Answer every question correctly to continue.';
    if (a.type === 'match' && (!d.matched || d.matched.length < a.pairs.length)) return 'Match all the pairs to continue.';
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
        // quiz
        $$('[data-q]').forEach((fs) => {
          const qi = +fs.dataset.q; const q = a.questions[qi];
          fs.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-opt]'); if (!btn || btn.disabled) return;
            const oi = +btn.dataset.opt; const fb = $('.cx-q__fb', fs);
            d.quizFirst ||= {};
            if (!(qi in d.quizFirst)) d.quizFirst[qi] = oi === q.answer;
            if (oi === q.answer) {
              d.quiz[qi] = oi; fs.classList.add('is-solved');
              $$('[data-opt]', fs).forEach((b) => { b.disabled = true; b.classList.remove('is-wrong'); });
              btn.classList.add('is-right');
              fb.innerHTML = `<strong>Correct.</strong> ${esc(q.explain)}`;
              changed(true);
            } else {
              btn.classList.add('is-wrong'); btn.disabled = true;
              fb.innerHTML = 'Not quite. Read it again and try another answer.';
              changed(true);
            }
          });
        });
        // match
        const m = $('[data-match]');
        if (m) {
          let pick = null;
          m.addEventListener('click', (e) => {
            const btn = e.target.closest('button'); if (!btn || btn.disabled) return;
            if (btn.dataset.left != null) {
              $$('[data-left]', m).forEach((b) => b.classList.remove('is-picked'));
              pick = +btn.dataset.left; btn.classList.add('is-picked'); return;
            }
            if (pick == null) { $('[data-match-fb]').textContent = 'Tap an instruction on the left first.'; return; }
            const r = +btn.dataset.right; const left = $(`[data-left="${pick}"]`, m);
            if (r === pick) {
              d.matched.push(r); [left, btn].forEach((b) => { b.classList.remove('is-picked'); b.classList.add('is-matched'); b.disabled = true; });
              $('[data-match-fb]').innerHTML = d.matched.length === a.pairs.length ? '<strong>All matched.</strong> Every instruction produces a good outcome.' : `Yes. ${d.matched.length} of ${a.pairs.length} matched`;
              pick = null; changed(true);
            } else {
              btn.classList.add('is-wrong'); setTimeout(() => btn.classList.remove('is-wrong'), 600);
              $('[data-match-fb]').textContent = 'Not that one. Try another outcome.';
            }
          });
        }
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
  function certificate(course) {
    return `<div class="cx-cert" id="cx-cert">
      <div class="cx-cert__frame">
        <img class="cx-cert__logo" src="./assets/img/mog-logo.png" alt="MOG Ministries" width="1400" height="411" />
        <p class="cx-cert__kicker">Certificate of Completion</p>
        <p class="cx-cert__this">This certifies that</p>
        <p class="cx-cert__name">${esc(state.user.name)}</p>
        <p class="cx-cert__this">has completed the course</p>
        <p class="cx-cert__course">${esc(course.title)}</p>
        <p class="cx-cert__sub">${esc(course.subtitle)}</p>
        <div class="cx-cert__foot">
          <div><span class="cx-cert__line">${esc(course.instructor)}</span><span class="cx-cert__cap">Instructor, MOG Ministries</span></div>
          <div><span class="cx-cert__line">${esc(fmtDate(completedOn(course)))}</span><span class="cx-cert__cap">Date completed</span></div>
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
      bind() { $('[data-print]').addEventListener('click', () => { document.body.classList.add('cx-printing-cert'); window.print(); setTimeout(() => document.body.classList.remove('cx-printing-cert'), 500); }); },
    };
  }

  // ------------------------------------------------------------ coursework
  function viewWork(course) {
    const items = course.sections.map((s, i) => {
      const st = cp(course.id)[s.id]; const d = (st && st.data) || {}; const a = s.activity;
      const open = unlocked(course, i);
      let body = '';
      if (a.type === 'quiz') {
        const first = d.quizFirst || {}; const answered = Object.keys(first).length;
        const right = Object.values(first).filter(Boolean).length;
        body += answered ? `<p class="cx-work__stat">Quiz: ${right} of ${a.questions.length} right on the first try</p>` : '';
      }
      if (a.type === 'match' && d.matched) body += `<p class="cx-work__stat">Matched ${d.matched.length} of ${a.pairs.length} pairs</p>`;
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
          ${up ? '' : '<p class="cx-form__alt cx-muted">Forgot your password? Email <a href="mailto:Support@mogministries.org?subject=Course%20password%20help">Support@mogministries.org</a> and we will help you get back in.</p>'}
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
