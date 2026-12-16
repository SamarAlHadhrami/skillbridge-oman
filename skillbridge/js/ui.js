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

  // Show a message for 3 seconds in the bottom corner
  function toast(message) {
    var box = document.getElementById('toasts');
    if (!box) return;
    var item = el('div', { class: 'toast' }, message);
    box.appendChild(item);
    setTimeout(function () { if (item.parentNode) item.parentNode.removeChild(item); }, 3000);
  }

  // Open a modal dialog; Esc closes, Tab stays inside, focus returns to opener
  function dialog(title, body, opts) {
    var opener = document.activeElement, overlay, box;
    function close() {
      var i = dialogs.indexOf(api); if (i >= 0) dialogs.splice(i, 1);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (opener && opener.focus && document.body.contains(opener)) opener.focus();
      if (opts && opts.onClose) opts.onClose();
    }
    var api = { close: close, box: null };
    box = el('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, [
      el('h2', { class: 'dialog-title' }, title), body
    ]);
    overlay = el('div', { class: 'overlay', onmousedown: function (e) { if (e.target === overlay) close(); } }, box);
    api.box = box; dialogs.push(api);
    document.body.appendChild(overlay);
    var first = box.querySelector('button, input, select, textarea');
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
  function select(options, value, onchange, aria, cls) {
    return el('select', { class: 'select ' + (cls || ''), 'aria-label': aria, onchange: onchange },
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

  // Gap report dialog: Met / Below level / Missing
  function gapDialog(item) {
    var groups = ['met', 'below', 'missing'].map(function (st) {
      var rows = item.score.rows.filter(function (r) { return r.status === st; });
      return el('section', { class: 'gap-group' }, [
        el('h3', null, statusChip(st)),
        rows.length ? el('ul', { class: 'gap-list' }, rows.map(function (r) {
          var detail = st === 'below' ? T('gap.needs', { have: T('level.' + r.studentLevel), need: T('level.' + r.minLevel) })
            : st === 'missing' ? T('gap.needs', { have: T('gap.notHave'), need: T('level.' + r.minLevel) }) : T('level.' + r.studentLevel);
          return el('li', null, [el('strong', null, L('skill', r.name)), ' ', el('span', { class: 'badge badge-' + r.need }, T('need.' + r.need)), el('div', { class: 'muted small' }, detail)]);
        })) : el('p', { class: 'muted small' }, T('gap.none'))
      ]);
    });
    var d;
    var body = el('div', null, [groups, el('div', { class: 'dialog-actions' },
      el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { d.close(); } }, T('gap.close')))]);
    d = dialog(T('gap.title', { title: SB.i18n.listingTitle(item.listing) }), body);
  }

  // One job card with Gap report and Show math
  function jobCard(item, ctx) {
    var l = item.listing, s = item.score, open = !!ctx.ui.math[l.id];
    return el('article', { class: 'card job' + (ctx.ui.highlightId === l.id ? ' highlight' : ''), 'data-id': l.id }, [
      el('div', { class: 'job-top' }, [
        el('span', { class: 'rank', title: T('matches.rank', { n: item.rank }) }, '#' + item.rank),
        el('div', { class: 'job-main' }, [
          el('h3', { class: 'job-title' }, SB.i18n.listingTitle(l)),
          el('p', { class: 'muted' }, L('sectors', l.sector) + ' - ' + L('locations', l.location)),
          el('div', { class: 'badges' }, [el('span', { class: 'badge' }, T('type.' + l.type)),
            SB.data.visionSectors.indexOf(l.sector) >= 0 ? el('span', { class: 'badge badge-vision' }, T('badge.vision')) : null,
            l.omanisation === true ? el('span', { class: 'badge badge-oman', tabindex: '0', title: T('omanisation.tip'), 'aria-label': T('omanisation.badge') + ': ' + T('omanisation.tip') }, T('omanisation.badge')) : null])
        ]),
        el('div', { class: 'pct', 'aria-label': s.pct + '%' }, s.pct + '%')
      ]),
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(s.pct) },
        el('div', { class: 'bar-fill', style: 'width:' + s.pct + '%' })),
      el('p', { class: 'muted small' }, [ltr(pts(s.earnedHp) + ' / ' + pts(s.totalHp)), ' ' + T('matches.pts')]),
      el('div', { class: 'card-actions' }, [
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { gapDialog(item); } }, T('gap.button')),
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
      results.appendChild(ranked.length ? el('div', { class: 'grid' }, ranked.map(function (x) { return jobCard(x, ctx); })) : el('p', { class: 'empty' }, T('matches.empty')));
    }
    var sectors = [];
    ctx.state.listings.forEach(function (l) { if (sectors.indexOf(l.sector) < 0) sectors.push(l.sector); });
    var sectorOpts = [{ value: '', text: T('filter.all') }].concat(sectors.map(function (v) { return { value: v, text: L('sectors', v) }; }));
    var typeOpts = [{ value: '', text: T('filter.all') }, { value: 'Job', text: T('type.Job') }, { value: 'Internship', text: T('type.Internship') }];
    var box = el('input', { class: 'input', type: 'search', maxlength: '80', value: f.q, placeholder: T('filter.placeholder'), 'aria-label': T('filter.search'),
      oninput: function (e) { f.q = e.target.value; fill(); } });
    fill();
    return el('section', null, [
      el('h2', { class: 'section-title' }, T('matches.title')),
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

  // Profile tab: edit student, skills, add skill, add student
  function profile(ctx) {
    var st = ctx.student, ui = ctx.ui, act = ctx.act;
    var skillRows = st.skills.map(function (sk) {
      return el('li', { class: 'skill-row' }, [
        el('span', { class: 'skill-name' }, L('skill', sk.name)),
        select(levelOptions(), sk.level, function (e) { act.setSkillLevel(sk.name, e.target.value); }, sk.name + ' ' + T('profile.level')),
        el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': T('profile.remove', { skill: sk.name }),
          onclick: function () { act.removeSkill(sk.name); } }, '\u2715')
      ]);
    });
    function saveEdit() { act.saveStudent(document.getElementById('pf-name').value, document.getElementById('pf-major').value); }
    return el('section', { class: 'stack' }, [
      el('h2', { class: 'section-title' }, T('profile.title')),
      el('div', { class: 'card stack' }, [
        el('h3', null, T('profile.edit')),
        el('div', { class: 'row' }, [
          field(T('profile.name'), el('input', { class: 'input', type: 'text', maxlength: '80', value: st.name, id: 'pf-name', onchange: saveEdit })),
          field(T('profile.major'), el('input', { class: 'input', type: 'text', maxlength: '80', value: st.major, id: 'pf-major', onchange: saveEdit }))
        ]),
        errorList(ui.errors.edit)
      ]),
      el('div', { class: 'card stack' }, [
        el('h3', null, T('profile.skills')),
        skillRows.length ? el('ul', { class: 'skill-list' }, skillRows) : el('p', { class: 'muted' }, T('profile.noSkills')),
        el('div', { class: 'row row-end' }, [
          field(T('profile.skillName'), bound(ctx, 'pf.skill', { list: 'dl-skills', maxlength: '60', id: 'pf-skill' })),
          field(T('profile.level'), select(levelOptions(), ui.fields['pf.level'] || 'Beginner', function (e) { ui.fields['pf.level'] = e.target.value; }, T('profile.level'))),
          el('button', { class: 'btn', type: 'button', onclick: function () { act.addSkill(ui.fields['pf.skill'], ui.fields['pf.level'] || 'Beginner'); } }, T('profile.addSkill'))
        ]),
        errorList(ui.errors.skill), skillDatalist(ctx)
      ]),
      el('div', { class: 'card stack' }, [
        el('h3', null, T('profile.newStudent')),
        el('div', { class: 'row row-end' }, [
          field(T('profile.name'), bound(ctx, 'ns.name', { id: 'ns-name' })),
          field(T('profile.major'), bound(ctx, 'ns.major', { id: 'ns-major' })),
          el('button', { class: 'btn', type: 'button', onclick: function () { act.addStudent(ui.fields['ns.name'], ui.fields['ns.major']); } }, T('profile.addStudent'))
        ]),
        errorList(ui.errors.student)
      ])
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
      })) : el('p', { class: 'empty' }, T('top3.empty'))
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
          el('button', { class: 'btn', type: 'button', disabled: ui.changes.length ? null : true, onclick: act.wiSave }, T('whatif.save')),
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

  SB.ui = { whatif: whatif, top3: top3, el: el, toast: toast, dialog: dialog, confirmDialog: confirmDialog, matches: matches, profile: profile, employer: employer, T: T, L: L, field: field, select: select, bound: bound, errorList: errorList, pts: pts, levelOptions: levelOptions, skillDatalist: skillDatalist };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.ui;
