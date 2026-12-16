var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

(function () {
  var dialogs = []; // open dialogs, top is last

  // Build a DOM element; strings become text nodes (never innerHTML)
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'style') n.setAttribute('style', v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    (function add(c) {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else if (c.nodeType) n.appendChild(c);
      else n.appendChild(document.createTextNode(String(c)));
    })(children);
    return n;
  }

  // True when the user asked for less motion
  function reduced() { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // Remove a node after its exit animation (immediately when motion is reduced)
  function leave(node, ms) {
    if (!node.parentNode) return;
    if (reduced()) { node.parentNode.removeChild(node); return; }
    node.classList.add('leaving');
    setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms || 180);
  }

  // Show a message for 3 seconds in the bottom corner (stacked, slides in and out)
  function toast(message) {
    var box = document.getElementById('toasts');
    if (!box) return;
    var item = el('div', { class: 'toast', role: 'status' }, [SB.icons.icon('check', 16), el('span', null, message)]);
    box.appendChild(item);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(function () { leave(item, 200); }, 3000);
  }

  // Open a modal dialog; Esc closes, Tab stays inside, focus returns to opener
  function dialog(title, body, opts) {
    var opener = document.activeElement, overlay, box;
    function close() {
      var i = dialogs.indexOf(api); if (i < 0) return; dialogs.splice(i, 1);
      leave(overlay, 180);
      if (opener && opener.focus && document.body.contains(opener)) opener.focus();
      if (opts && opts.onClose) opts.onClose();
    }
    var api = { close: close, box: null };
    box = el('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, [
      el('div', { class: 'dialog-head' }, [el('h2', { class: 'dialog-title' }, title),
        el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': SB.i18n.t('a11y.close'), onclick: close }, SB.icons.icon('x', 18))]),
      body
    ]);
    overlay = el('div', { class: 'overlay', onmousedown: function (e) { if (e.target === overlay) close(); } }, box);
    api.box = box; dialogs.push(api);
    document.body.appendChild(overlay);
    var first = box.querySelector('.dialog-actions button, input, select, textarea, button');
    (first || box).focus();
    return api;
  }

  // Confirm dialog with Yes/Cancel; calls onYes when confirmed
  function confirmDialog(message, yesText, noText, onYes) {
    var d;
    var body = el('div', null, [
      el('p', null, message),
      el('div', { class: 'dialog-actions' }, [
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { d.close(); } }, noText),
        el('button', { class: 'btn btn-danger', type: 'button', onclick: function () { d.close(); onYes(); } }, yesText)
      ])
    ]);
    d = dialog(message, body);
    return d;
  }

  // Global keys: Esc closes top dialog, Tab is trapped inside it
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', function (e) {
      var top = dialogs[dialogs.length - 1];
      if (!top) return;
      if (e.key === 'Escape') { e.preventDefault(); top.close(); return; }
      if (e.key !== 'Tab') return;
      var f = top.box.querySelectorAll('button, input, select, textarea, a[href]');
      if (!f.length) { e.preventDefault(); return; }
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
  }

  // Points text: half-points -> points (4.5)
  function pts(hp) { return String(hp / 2); }

  // Translation shortcuts
  function T(k, p) { return SB.i18n.t(k, p); }
  function L(kind, v) { return SB.i18n.label(kind, v); }

  // Keep numbers/formulas left-to-right inside Arabic text
  function ltr(text) { return el('bdi', { dir: 'ltr' }, text); }

  // Label + control wrapper
  function field(labelText, control, extra) {
    return el('label', { class: 'field' + (extra ? ' ' + extra : '') }, [el('span', { class: 'field-label' }, labelText), control]);
  }

  // Select built from [{value, text}] options
  function select(options, value, onchange, aria, cls, disabled) {
    return el('select', { class: 'select ' + (cls || ''), 'aria-label': aria, disabled: disabled, onchange: onchange },
      options.map(function (o) { return el('option', { value: o.value, selected: o.value === value }, o.text); }));
  }

  // Options for a levels select
  function levelOptions() { return SB.scoring.LEVELS.map(function (v) { return { value: v, text: T('level.' + v) }; }); }

  // Text input whose value lives in ctx.ui.fields[id] (survives re-render, no re-render on typing)
  function bound(ctx, id, attrs) {
    var f = ctx.ui.fields;
    return el('input', Object.assign({ class: 'input', type: 'text', value: f[id] || '', maxlength: '80',
      oninput: function (e) { f[id] = e.target.value; } }, attrs || {}));
  }

  // List of translated validation errors (role=alert)
  function errorList(errors) {
    if (!errors || !errors.length) return null;
    return el('ul', { class: 'errors', role: 'alert' }, errors.map(function (e) {
      return el('li', null, T('err.' + e.code, { row: e.row != null ? e.row + 1 : '' }) + (e.item ? ' (' + e.item + ')' : ''));
    }));
  }

  // Status chip: icon + text (never colour alone)
  function statusChip(status) {
    var icon = { met: '\u2713', below: '\u2191', missing: '\u2715' }[status];
    return el('span', { class: 'chip chip-' + status }, [el('span', { 'aria-hidden': 'true' }, icon + ' '), T('status.' + status)]);
  }

  // Datalist of skill suggestions
  function skillDatalist(ctx) {
    return el('datalist', { id: 'dl-skills' }, SB.scoring.skillOptions({ listings: ctx.state.listings, students: ctx.state.students }).map(function (n) { return el('option', { value: n }); }));
  }

  // Show math drawer content for one listing score
  function mathDrawer(score) {
    var rows = score.rows.map(function (r) {
      return el('tr', null, [
        el('td', null, L('skill', r.name)), el('td', null, T('need.' + r.need)), el('td', null, T('level.' + r.minLevel)),
        el('td', null, r.studentLevel ? T('level.' + r.studentLevel) : T('math.dash')),
        el('td', { class: 'num' }, ltr(pts(r.earnedHp) + ' / ' + pts(r.fullHp)))
      ]);
    });
    var half = SB.scoring.isHalfPct(score.earnedHp, score.totalHp);
    var formula = T('math.formula', { earned: pts(score.earnedHp), total: pts(score.totalHp), exact: SB.scoring.exactPctText(score.earnedHp, score.totalHp), pct: score.pct });
    var line = [T('math.total', { earned: pts(score.earnedHp), total: pts(score.totalHp) }) + ' ', ltr(formula), half ? ' ' + T('math.halfUp') : ''];
    return el('div', { class: 'drawer' }, [
      el('div', { class: 'table-wrap' }, el('table', { class: 'table' }, [
        el('thead', null, el('tr', null, ['math.skill', 'math.need', 'math.required', 'math.yours', 'math.points'].map(function (k) { return el('th', null, T(k)); }))),
        el('tbody', null, rows)
      ])),
      el('p', { class: 'math-total' }, line)
    ]);
  }

  // Gap report dialog: Met / Below level / Missing, each with a count, plus an expandable course list
  var GAP_ICON = { met: 'check', below: 'trendUp', missing: 'x' };
  function courseList(rows, id) {
    return el('div', { class: 'gap-courses', id: id || 'gap-courses' }, rows.map(function (r) {
      var found = SB.courses.forSkill(r.name, 2).filter(function (c) { return /^https:\/\//i.test(c.link); });
      return el('section', { class: 'gap-course-skill' }, [
        el('h4', null, L('skill', r.name)),
        found.length ? el('ul', { class: 'gap-course-list' }, found.map(function (f) {
          return el('li', { class: 'course-item' }, [
            el('a', { href: f.link, target: '_blank', rel: 'noopener', class: 'course-link' }, [f.title, el('span', { class: 'sr-only' }, ' ' + T('course.opensNew'))]),
            el('div', { class: 'muted small' }, T('course.by', { provider: f.provider })),
            el('span', { class: 'chip ' + (f.price === 'paid' ? 'chip-neutral' : 'chip-met') }, T('course.' + f.price))]);
        })) : el('p', { class: 'muted small gap-no-course' }, T('gap.noCourse'))]);
    }));
  }
  function gapDialog(item, opts) {
    var all = item.score.rows;
    var groups = ['met', 'below', 'missing'].map(function (st) {
      var rows = all.filter(function (r) { return r.status === st; });
      return el('section', { class: 'gap-group gap-' + st, 'data-status': st }, [
        el('h3', { class: 'gap-head' }, [el('span', { class: 'gap-icon', 'aria-hidden': 'true' }, SB.icons.icon(GAP_ICON[st], 16)), el('span', null, T('status.' + st)), el('span', { class: 'gap-count' }, String(rows.length))]),
        rows.length ? el('ul', { class: 'gap-list' }, rows.map(function (r) {
          var detail = st === 'below' ? T('gap.needs', { have: T('level.' + r.studentLevel), need: T('level.' + r.minLevel) })
            : st === 'missing' ? T('gap.needs', { have: T('gap.notHave'), need: T('level.' + r.minLevel) }) : T('gap.requiredLevel', { level: T('level.' + r.minLevel) }) + ' - ' + T('gap.yourLevel', { level: T('level.' + r.studentLevel) });
          return el('li', { class: 'gap-row' }, [el('div', { class: 'gap-row-top' }, [el('strong', null, L('skill', r.name)), el('span', { class: 'badge badge-' + r.need }, T('need.' + r.need))]), el('div', { class: 'small gap-detail' }, detail)]);
        })) : el('p', { class: 'muted small' }, T('gap.none'))
      ]);
    });
    var lacking = all.filter(function (r) { return r.status !== 'met'; }), noCourses = !!(opts && opts.noCourses);
    var d, shown = false, panel = null;
    var toggle = el('button', { class: 'btn', type: 'button', id: 'gap-courses-btn', 'aria-expanded': 'false', 'aria-controls': 'gap-courses', onclick: function () {
      shown = !shown;
      if (shown && !panel) { panel = courseList(lacking); toggle.parentNode.insertBefore(panel, toggle.nextSibling); }
      if (panel) panel.hidden = !shown;
      toggle.setAttribute('aria-expanded', String(shown)); toggle.firstChild.textContent = shown ? T('gap.hideCourses') : T('gap.showCourses');
    } }, [el('span', null, T('gap.showCourses'))]);
    var body = el('div', null, [groups,
      noCourses ? null : el('div', { class: 'gap-courses-wrap' }, lacking.length ? [toggle] : [el('p', { class: 'note' }, T('gap.allMet'))]),
      el('div', { class: 'dialog-actions' }, el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { d.close(); } }, T('gap.close')))]);
    d = dialog(T('gap.title', { title: SB.i18n.listingTitle(item.listing) }), body);
  }

  var shownPct = {}; // listing id -> last displayed percent

  // Count the percent up and fill the bar; skipped when motion is reduced
  function animateCard(pctNode, fillNode, id, value) {
    var prev = shownPct[id]; shownPct[id] = value;
    if (reduced() || prev === value) return;
    var from = prev === undefined ? 0 : prev, t0 = null;
    pctNode.textContent = from + '%'; fillNode.style.width = from + '%';
    requestAnimationFrame(function () {
      fillNode.style.width = value + '%';
      requestAnimationFrame(function step(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / 350);
        pctNode.textContent = Math.round(from + (value - from) * k) + '%';
        if (k < 1) requestAnimationFrame(step);
      });
    });
  }

  // Empty state with a small illustration
  function emptyState(text) { return el('div', { class: 'empty' }, [SB.icons.empty(), el('p', null, text)]); }

  // Loading placeholder cards
  function skeleton(n) {
    var cards = [];
    for (var i = 0; i < (n || 4); i++) cards.push(el('div', { class: 'card skeleton', 'aria-hidden': 'true' }, [el('div', { class: 'sk sk-line w60' }), el('div', { class: 'sk sk-line w40' }), el('div', { class: 'sk sk-bar' })]));
    return el('div', { class: 'grid', role: 'status', 'aria-label': T('loading') }, cards);
  }

  // Apply button, or the application status once applied (students only, own profile only)
  function applyControl(l, ctx) {
    if (ctx.readOnly || !ctx.S.me || ctx.S.me.role !== 'student') return null;
    var st = (ctx.S.apps || {})[l.id];
    if (st) return el('span', { class: 'chip app-status app-' + st, 'data-status': st, role: 'status' }, [el('span', { class: 'sr-only' }, T('app.status') + ': '), T('app.' + st)]);
    return el('button', { class: 'btn apply-btn', type: 'button', onclick: function () { ctx.act.applyTo(l.id); } }, [SB.icons.icon('check', 16), el('span', null, T('apply.button'))]);
  }

  // One job card with Gap report and Show math
  function jobCard(item, ctx) {
    var l = item.listing, s = item.score, open = !!ctx.ui.math[l.id];
    var pctNode = el('div', { class: 'pct', 'aria-label': s.pct + '%' }, s.pct + '%'), fillNode = el('div', { class: 'bar-fill', style: 'width:' + s.pct + '%' });
    animateCard(pctNode, fillNode, l.id, s.pct);
    return el('article', { class: 'card job' + (ctx.ui.highlightId === l.id ? ' highlight' : ''), 'data-id': l.id, 'data-level': s.pct >= 70 ? 'high' : s.pct >= 40 ? 'mid' : 'low' }, [
      el('div', { class: 'job-top' }, [
        el('span', { class: 'rank', title: T('matches.rank', { n: item.rank }) }, '#' + item.rank),
        el('div', { class: 'job-main' }, [
          el('h3', { class: 'job-title' }, SB.i18n.listingTitle(l)),
          el('p', { class: 'muted' }, L('sectors', l.sector) + ' - ' + L('locations', l.location)),
          el('div', { class: 'badges' }, [el('span', { class: 'badge' }, T('type.' + l.type)),
            l.omanisation === true ? el('span', { class: 'badge badge-oman', tabindex: '0', title: T('omanisation.tip'), 'aria-label': T('omanisation.badge') + ': ' + T('omanisation.tip') }, T('omanisation.badge')) : null])
        ]),
        pctNode
      ]),
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(s.pct) }, fillNode),
      el('p', { class: 'muted small' }, [ltr(pts(s.earnedHp) + ' / ' + pts(s.totalHp)), ' ' + T('matches.pts')]),
      el('div', { class: 'card-actions' }, [
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { gapDialog(item); } }, T('gap.button')),
        applyControl(l, ctx),
        el('button', { class: 'btn btn-outline', type: 'button', 'aria-expanded': String(open),
          onclick: function () { ctx.ui.math[l.id] = !open; ctx.act.render(); } }, open ? T('math.hide') : T('math.button'))
      ]),
      open ? mathDrawer(s) : null
    ]);
  }

  // Matches tab: filter bar + sorted cards for the active student
  function matches(ctx) {
    if (!ctx.student) return el('p', { class: 'muted' }, T('matches.noStudent'));
    var f = ctx.ui.filters, results = el('div', null), summary = el('p', { class: 'muted', role: 'status' });
    // Rebuild only the summary and cards (the search box keeps focus while typing)
    function fill() {
      var ranked = SB.scoring.rankListings(ctx.state.listings, ctx.student).filter(function (x) { return SB.scoring.matchesFilter(x.listing, f, SB.i18n.arLabel); });
      var over = ranked.filter(function (x) { return x.score.pct >= 70; }).length;
      summary.textContent = T('matches.summary', { n: ranked.length, k: over });
      while (results.firstChild) results.removeChild(results.firstChild);
      results.appendChild(ranked.length ? el('div', { class: 'grid' }, ranked.map(function (x) { return jobCard(x, ctx); })) : emptyState(T('matches.empty')));
    }
    var sectors = [];
    ctx.state.listings.forEach(function (l) { if (sectors.indexOf(l.sector) < 0) sectors.push(l.sector); });
    var sectorOpts = [{ value: '', text: T('filter.all') }].concat(sectors.map(function (v) { return { value: v, text: L('sectors', v) }; }));
    var typeOpts = [{ value: '', text: T('filter.all') }, { value: 'Job', text: T('type.Job') }, { value: 'Internship', text: T('type.Internship') }];
    var box = el('input', { class: 'input', type: 'search', maxlength: '80', value: f.q, placeholder: T('filter.placeholder'), 'aria-label': T('filter.search'),
      oninput: function (e) { f.q = e.target.value; fill(); } });
    fill();
    var all = SB.scoring.rankListings(ctx.state.listings, ctx.student), appsCount = Object.keys(ctx.S.apps || {}).length;
    function stat(v, label) { return el('div', { class: 'stat-card' }, [el('strong', { class: 'stat-value' }, ltr(String(v))), el('span', { class: 'muted small' }, label)]); }
    return el('section', null, [
      el('h2', { class: 'section-title' }, T('matches.title')),
      el('div', { class: 'stat-row' }, [stat(all.length ? all[0].score.pct + '%' : '0%', T('stat.best')), stat(all.filter(function (x) { return x.score.pct >= 70; }).length, T('stat.over70')), stat(appsCount, T('stat.applied'))]),
      el('div', { class: 'filters' }, [
        field(T('filter.search'), box, 'grow'),
        field(T('filter.sector'), select(sectorOpts, f.sector, function (e) { f.sector = e.target.value; fill(); }, T('filter.sector'))),
        field(T('filter.type'), select(typeOpts, f.type, function (e) { f.type = e.target.value; fill(); }, T('filter.type'))),
        el('label', { class: 'check' }, [el('input', { type: 'checkbox', id: 'f-oman', checked: f.omanisation ? true : null, onchange: function (e) { f.omanisation = e.target.checked; fill(); } }), T('filter.omanisation')]),
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { ctx.ui.filters = { q: '', sector: '', type: '' }; ctx.act.render(); } }, T('filter.clear'))
      ]),
      summary, results
    ]);
  }

  // Match readiness: how many of the skills asked by the student's best-matching listing they already meet. Display only; scoring never reads it.
  function strength(ctx) {
    var ranked = ctx.student ? SB.scoring.rankListings(ctx.state.listings, ctx.student) : [];
    if (!ranked.length || !ranked[0].score.rows.length) return null;
    var best = ranked[0], rows = best.score.rows, met = rows.filter(function (r) { return r.status === 'met'; }).length, pct = Math.round(met / rows.length * 100);
    return el('div', { class: 'strength', id: 'strength' }, [
      el('div', { class: 'strength-top' }, [el('strong', null, T('profile.strength')), el('span', { class: 'muted small' }, T('profile.strengthText', { met: met, n: rows.length, title: SB.i18n.listingTitle(best.listing) }) + ' - '), el('bdi', { dir: 'ltr', class: 'strength-pct' }, pct + '%')]),
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': T('profile.strength') }, el('span', { class: 'bar-fill', style: 'inline-size:' + pct + '%;width:' + pct + '%' })),
      el('p', { class: 'muted small' }, T('profile.strengthHint'))]);
  }

  // Profile tab: edit student, skills, add skill, add student
  function profile(ctx) {
    var st = ctx.student, ui = ctx.ui, act = ctx.act;
    var skillRows = st.skills.map(function (sk) {
      return el('li', { class: 'skill-row' }, [
        el('span', { class: 'skill-name' }, L('skill', sk.name)),
        select(levelOptions(), sk.level, function (e) { act.setSkillLevel(sk.name, e.target.value); }, sk.name + ' ' + T('profile.level'), '', ctx.readOnly),
        el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': T('profile.remove', { skill: sk.name }), disabled: ctx.readOnly,
          onclick: function () { act.removeSkill(sk.name); } }, SB.icons.icon('x', 18))
      ]);
    });
    function saveEdit() { act.saveStudent(document.getElementById('pf-name').value, document.getElementById('pf-major').value); }
    return el('section', { class: 'stack' }, [
      el('h2', { class: 'section-title' }, T('profile.title')),
      ctx.readOnly ? el('div', { class: 'note note-row' }, [el('span', null, T('readonly.note', { name: st.name })), el('button', { class: 'btn btn-outline', type: 'button', onclick: act.viewSelf }, T('readonly.back'))]) : null,
      el('div', { class: 'card stack' }, [
        el('h3', null, T('profile.edit')),
        el('div', { class: 'row' }, [
          field(T('profile.name'), el('input', { class: 'input', type: 'text', maxlength: '80', value: st.name, id: 'pf-name', disabled: ctx.readOnly, onchange: saveEdit })),
          field(T('profile.major'), el('input', { class: 'input', type: 'text', maxlength: '80', value: st.major, id: 'pf-major', disabled: ctx.readOnly, onchange: saveEdit }))
        ]),
        errorList(ui.errors.edit)
      ]),
      el('div', { class: 'card stack' }, [
        el('h3', null, T('profile.skills')),
        strength(ctx),
        el('div', null, el('button', { class: 'btn btn-outline', type: 'button', id: 'cv-import', disabled: ctx.readOnly, onclick: act.cvStart }, [SB.icons.icon('upload', 18), el('span', null, T('profile.import'))])),
        skillRows.length ? el('ul', { class: 'skill-list' }, skillRows) : el('p', { class: 'muted' }, T('profile.noSkills')),
        el('div', { class: 'row row-end' }, [
          field(T('profile.skillName'), bound(ctx, 'pf.skill', { list: 'dl-skills', maxlength: '60', id: 'pf-skill', disabled: ctx.readOnly })),
          field(T('profile.level'), select(levelOptions(), ui.fields['pf.level'] || 'Beginner', function (e) { ui.fields['pf.level'] = e.target.value; }, T('profile.level'), '', ctx.readOnly)),
          el('button', { class: 'btn', type: 'button', disabled: ctx.readOnly, onclick: function () { act.addSkill(ui.fields['pf.skill'], ui.fields['pf.level'] || 'Beginner'); } }, T('profile.addSkill'))
        ]),
        errorList(ui.errors.skill), skillDatalist(ctx)
      ]),
    ]);
  }

  // Employer tab: add a listing (draft lives in ctx.ui.employer)
  function employer(ctx) {
    var d = ctx.ui.employer, errs = d.errors || [], act = ctx.act;
    function bad(code) { return errs.some(function (e) { return e.code === code; }) ? ' invalid' : ''; }
    function badRow(i) { return errs.some(function (e) { return e.row === i; }) ? ' invalid' : ''; }
    var sectors = Object.keys(SB.data.labels.sectors), locations = Object.keys(SB.data.labels.locations);
    ctx.state.listings.forEach(function (l) { if (sectors.indexOf(l.sector) < 0) sectors.push(l.sector); if (locations.indexOf(l.location) < 0) locations.push(l.location); });
    var rows = d.skills.map(function (r, i) {
      return el('div', { class: 'skill-form-row' }, [
        el('input', { class: 'input' + badRow(i), type: 'text', list: 'dl-skills', maxlength: '60', value: r.name, 'aria-label': T('profile.skillName') + ' ' + (i + 1),
          oninput: function (e) { r.name = e.target.value; } }),
        select(SB.scoring.NEEDS.map(function (v) { return { value: v, text: T('need.' + v) }; }), r.need, function (e) { r.need = e.target.value; }, T('employer.need'), badRow(i)),
        select(levelOptions(), r.minLevel, function (e) { r.minLevel = e.target.value; }, T('employer.minLevel'), badRow(i)),
        el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': T('employer.removeRow'),
          onclick: function () { if (d.skills.length > 1) d.skills.splice(i, 1); else d.skills[0] = { name: '', need: 'Essential', minLevel: 'Beginner' }; act.render(); } }, '\u2715')
      ]);
    });
    return el('section', { class: 'card stack' }, [
      el('h2', { class: 'section-title' }, T('employer.title')),
      field(T('employer.listingTitle'), el('input', { class: 'input' + bad('title_required'), type: 'text', maxlength: '80', value: d.title, oninput: function (e) { d.title = e.target.value; } })),
      el('div', { class: 'row' }, [
        field(T('employer.sector'), el('input', { class: 'input' + bad('sector_required'), type: 'text', list: 'dl-sectors', maxlength: '80', value: d.sector, oninput: function (e) { d.sector = e.target.value; } })),
        field(T('employer.location'), el('input', { class: 'input' + bad('location_required'), type: 'text', list: 'dl-locations', maxlength: '80', value: d.location, oninput: function (e) { d.location = e.target.value; } })),
        field(T('employer.type'), select([{ value: '', text: T('employer.choose') }, { value: 'Job', text: T('type.Job') }, { value: 'Internship', text: T('type.Internship') }],
          d.type, function (e) { d.type = e.target.value; }, T('employer.type'), bad('type_required').trim()))
      ]),
      el('label', { class: 'check' }, [el('input', { type: 'checkbox', id: 'emp-oman', checked: d.omanisation ? true : null, onchange: function (e) { d.omanisation = e.target.checked; } }), T('omanisation.field')]),
      el('h3', null, T('employer.skills')),
      el('div', { class: 'stack-sm' }, rows),
      el('div', null, el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { d.skills.push({ name: '', need: 'Desirable', minLevel: 'Beginner' }); act.render(); } }, T('employer.addRow'))),
      errs.length ? el('div', null, [el('strong', null, T('employer.errors')), errorList(errs)]) : null,
      el('div', null, el('button', { class: 'btn', type: 'button', onclick: function () { act.submitListing(); } }, T('employer.submit'))),
      skillDatalist(ctx),
      el('datalist', { id: 'dl-sectors' }, sectors.map(function (v) { return el('option', { value: v }); })),
      el('datalist', { id: 'dl-locations' }, locations.map(function (v) { return el('option', { value: v }); }))
    ]);
  }

  // Top 3 tab: skills with the biggest point gain across ALL listings, with a course each
  function top3(ctx) {
    var top = ctx.student ? SB.scoring.topSkills(ctx.state.listings, ctx.student, 3) : [];
    return el('section', { class: 'stack' }, [
      el('h2', { class: 'section-title' }, T('top3.title')),
      el('p', { class: 'muted small' }, T('top3.note')),
      top.length ? el('div', { class: 'grid3' }, top.map(function (s, i) {
        var found = SB.courses.forSkill(s.name, 2), c = SB.data.courses[s.key];
        return el('article', { class: 'card stack-sm top-card', 'data-skill': s.key }, [
          el('div', { class: 'top-head' }, [el('span', { class: 'top-num' }, String(i + 1)), el('h3', null, L('skill', s.name))]),
          el('div', { class: 'badges' }, [el('span', { class: 'chip chip-below' }, T('top3.gain', { pts: pts(s.gainHp), n: s.listingCount }))]),
          el('p', null, T('top3.learnTo', { level: T('level.' + s.targetLevel) })),
          el('div', { class: 'course' }, found.length ? [el('span', { class: 'muted small' }, T('course.suggested'))].concat(found.map(function (f) {
            return el('div', { class: 'course-item' }, [
              el('a', { href: f.link, target: '_blank', rel: 'noopener', class: 'course-link' }, [f.title, el('span', { class: 'sr-only' }, ' ' + T('course.opensNew'))]),
              el('div', { class: 'muted small' }, T('course.by', { provider: f.provider })),
              el('span', { class: 'badge' }, T('course.' + f.price))]);
          })) : c ? [
            el('strong', null, c.course), el('div', { class: 'muted small' }, T('course.by', { provider: c.provider })),
            el('span', { class: 'badge' }, T('course.' + c.cost))
          ] : [el('span', { class: 'muted' }, T('course.fallback', { skill: L('skill', s.name) }))])
        ]);
      })) : emptyState(T('top3.empty'))
    ]);
  }

  // Draft skills = real skills with the what-if changes applied on a copy
  function draftSkills(ctx) {
    return ctx.ui.changes.reduce(function (sk, c) { return SB.scoring.applyDraft(sk, c.name, c.level); }, ctx.student.skills.map(function (x) { return { name: x.name, level: x.level }; }));
  }

  // What-If tab: preview changes on a copy, Save commits, Clear discards
  function whatif(ctx) {
    var ui = ctx.ui, act = ctx.act;
    var w = SB.scoring.whatIf(ctx.state.listings, ctx.student, draftSkills(ctx));
    var lvOpts = [{ value: '', text: T('whatif.none') }].concat(levelOptions());
    var changeItems = ui.changes.map(function (c, i) {
      return el('li', { class: 'skill-row' }, [
        el('span', { class: 'skill-name' }, T('whatif.change', { skill: L('skill', c.name), level: c.level ? T('level.' + c.level) : T('whatif.none') })),
        el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': T('whatif.removeChange', { skill: c.name }), onclick: function () { act.wiRemove(i); } }, '\u2715')
      ]);
    });
    var rows = w.next.map(function (x) {
      var m = w.moves[x.listing.id], dp = m.nextPct - m.basePct, dr = m.baseRank - m.nextRank;
      var rankTxt = dr > 0 ? '\u2191 ' + T('whatif.up', { n: dr }) : dr < 0 ? '\u2193 ' + T('whatif.down', { n: -dr }) : '= ' + T('whatif.same');
      return el('tr', { 'data-id': x.listing.id }, [
        el('td', null, SB.i18n.listingTitle(x.listing)),
        el('td', { class: 'num' }, [ltr(m.basePct + '% -> ' + m.nextPct + '%'), ' ', el('span', { class: 'chip ' + (dp > 0 ? 'chip-met' : dp < 0 ? 'chip-missing' : 'chip-neutral') }, ltr((dp > 0 ? '+' : '') + dp))]),
        el('td', { class: 'num rank-move' }, [ltr('#' + m.baseRank + ' -> #' + m.nextRank), '  ' + rankTxt])
      ]);
    });
    return el('section', { class: 'stack' }, [
      el('h2', { class: 'section-title' }, T('whatif.title')),
      el('p', { class: 'note' }, T('whatif.note')),
      el('div', { class: 'card stack' }, [
        el('div', { class: 'row row-end' }, [
          field(T('whatif.skill'), bound(ctx, 'wi.skill', { list: 'dl-skills', id: 'wi-skill', maxlength: '60' })),
          field(T('whatif.level'), select(lvOpts, ui.fields['wi.level'] === undefined ? 'Intermediate' : ui.fields['wi.level'], function (e) { ui.fields['wi.level'] = e.target.value; }, T('whatif.level'))),
          el('button', { class: 'btn', type: 'button', onclick: function () { act.wiApply(ui.fields['wi.skill'], ui.fields['wi.level'] === undefined ? 'Intermediate' : ui.fields['wi.level']); } }, T('whatif.apply'))
        ]),
        errorList(ui.errors.whatif), skillDatalist(ctx),
        el('h3', null, T('whatif.changes')),
        changeItems.length ? el('ul', { class: 'skill-list' }, changeItems) : el('p', { class: 'muted' }, T('whatif.noChanges')),
        el('div', { class: 'row' }, [
          el('button', { class: 'btn', type: 'button', disabled: (ui.changes.length && !ctx.readOnly) ? null : true, onclick: act.wiSave }, T('whatif.save')),
          el('button', { class: 'btn btn-outline', type: 'button', onclick: act.wiClear }, T('whatif.clear'))
        ])
      ]),
      el('p', { class: 'counter', role: 'status' }, T('whatif.counter', { a: w.baseOver70, b: w.nextOver70 })),
      el('div', { class: 'card table-wrap' }, el('table', { class: 'table table-wide' }, [
        el('thead', null, el('tr', null, ['whatif.job', 'whatif.pct', 'whatif.rank'].map(function (k) { return el('th', null, T(k)); }))),
        el('tbody', null, rows)
      ]))
    ]);
  }

  SB.ui = { courseList: courseList, gapDialog: gapDialog, mathDrawer: mathDrawer, skeleton: skeleton, emptyState: emptyState, reduced: reduced, leave: leave, whatif: whatif, top3: top3, el: el, toast: toast, dialog: dialog, confirmDialog: confirmDialog, matches: matches, profile: profile, employer: employer, T: T, L: L, field: field, select: select, bound: bound, errorList: errorList, pts: pts, levelOptions: levelOptions, skillDatalist: skillDatalist };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.ui;
