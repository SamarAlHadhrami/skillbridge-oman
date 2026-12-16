// Employer screens: Post a job, My jobs, one job's applicants, Shortlisted, Closed jobs. Text only, never innerHTML.
(function () {
  var T = function (k, p) { return SB.i18n.t(k, p); }, el = SB.ui.el, ic = function (n, s) { return SB.icons.icon(n, s); };
  var MENU = [
    { k: 'post', id: 'etab-post', href: '#/employer', icon: 'plus' },
    { k: 'jobs', id: 'etab-jobs', href: '#/employer/jobs', icon: 'employer' },
    { k: 'shortlisted', id: 'etab-shortlisted', href: '#/employer/shortlisted', icon: 'star' },
    { k: 'closed', id: 'etab-closed', href: '#/employer/closed', icon: 'archive' }
  ];
  function menuKey(rt) { return rt.view === 'job' ? 'jobs' : rt.view; }
  function menuItems() { return MENU.map(function (m) { return { k: m.k, id: m.id, href: m.href, icon: m.icon, text: T('emp.menu.' + m.k) }; }); }

  function jobBadges(l) {
    return el('div', { class: 'badges' }, [el('span', { class: 'badge' }, T('type.' + l.type)),
      l.omanisation ? el('span', { class: 'badge badge-oman', tabindex: '0', title: T('omanisation.tip'), 'aria-label': T('omanisation.badge') + ': ' + T('omanisation.tip') }, T('omanisation.badge')) : null,
      el('span', { class: 'badge badge-muted' }, T('emp.skillsCount', { n: l.skills.length }))]);
  }
  function titleLine(l) { return [el('p', { class: 'muted' }, SB.i18n.label('sectors', l.sector) + ' - ' + SB.i18n.label('locations', l.location)), jobBadges(l)]; }
  function head(title, note) { return el('div', null, [el('h1', { class: 'h2' }, title), note ? el('p', { class: 'muted' }, note) : null]); }
  function loading() { return SB.ui.skeleton(3); }

  // ---- Post a job: the form on its own screen, plus the "scored for N students" panel after saving
  function post(ctx) {
    var S = ctx.S, scored = ctx.ui.lastScored;
    var panel = scored ? el('section', { class: 'card stack-sm scored', 'aria-live': 'polite' }, [
      el('h2', { class: 'h3' }, T('emp.scored', { n: scored.rows.length })), el('p', { class: 'muted small' }, scored.title + ' - ' + T('emp.scoredHint')),
      el('ul', { class: 'scored-list' }, scored.rows.map(function (r) {
        return el('li', { class: 'scored-row', 'data-student': r.id }, [el('span', { class: 'scored-name' }, r.name),
          el('span', { class: 'bar' }, el('span', { class: 'bar-fill', style: 'width:' + r.pct + '%' })), el('strong', { class: 'scored-pct' }, r.pct + '%')]);
      }))]) : null;
    return [head(T('emp.title'), T('emp.hello', { name: S.me.company || S.me.name })), SB.ui.employer(ctx), panel];
  }

  // ---- My jobs: open jobs with applicant counts
  function jobs(ctx) {
    var ev = ctx.S.ev, open = ev.jobs.filter(function (j) { return j.listing.status === 'open'; });
    return [head(T('jobs.title'), T('jobs.note')),
      open.length ? el('div', { class: 'grid' }, open.map(function (j) {
        var l = j.listing;
        return el('article', { class: 'card my-listing', 'data-id': l.id }, [
          el('div', { class: 'job-main' }, [el('h3', { class: 'job-title' }, el('a', { href: '#/employer/jobs/' + l.id, class: 'job-link' }, SB.i18n.listingTitle(l))), titleLine(l)]),
          el('div', { class: 'card-actions' }, [el('span', { class: 'chip chip-neutral applicant-count', 'data-count': String(j.applicants) }, T('jobs.applicants', { n: j.applicants })),
            el('a', { class: 'btn btn-outline', href: '#/employer/jobs/' + l.id }, T('jobs.open'))])]);
      })) : SB.ui.emptyState(T('jobs.empty'))];
  }

  // Score an applicant with the same code the student side uses
  function scoreOf(listing, student) { return SB.scoring.scoreListing(listing, student); }
  function counts(score) { var c = { met: 0, below: 0, missing: 0 }; score.rows.forEach(function (r) { c[r.status]++; }); return c; }
  function statusChip(st) { return el('span', { class: 'chip app-status app-' + st, 'data-status': st }, T('app.' + st)); }

  // One applicant row: name, match %, skill report, Show math, actions
  function applicantRow(ctx, listing, a, actions) {
    var score = scoreOf(listing, a.student), item = { listing: listing, score: score }, c = counts(score), key = 'a' + a.applicationId, open = !!ctx.ui.math[key];
    return el('article', { class: 'card applicant', 'data-app': a.applicationId, 'data-pct': String(score.pct) }, [
      el('div', { class: 'job-top' }, [
        el('div', { class: 'job-main' }, [el('h3', { class: 'job-title applicant-name' }, a.student.name), el('p', { class: 'muted small' }, T('job.major', { major: a.student.major })),
          el('div', { class: 'badges' }, [statusChip(a.status),
            el('span', { class: 'chip chip-met' }, T('status.met') + ' ' + c.met), el('span', { class: 'chip chip-below' }, T('status.below') + ' ' + c.below), el('span', { class: 'chip chip-missing' }, T('status.missing') + ' ' + c.missing)])]),
        el('div', { class: 'pct', 'aria-label': score.pct + '%' }, score.pct + '%')]),
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(score.pct) }, el('div', { class: 'bar-fill', style: 'width:' + score.pct + '%' })),
      el('div', { class: 'card-actions' }, [
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { SB.ui.gapDialog(item, { noCourses: true }); } }, T('gap.button')),
        el('button', { class: 'btn btn-outline', type: 'button', 'aria-expanded': String(open), onclick: function () { ctx.ui.math[key] = !open; ctx.act.render(); } }, open ? T('math.hide') : T('math.button')),
        actions]),
      open ? SB.ui.mathDrawer(score) : null]);
  }
  function sortApplicants(listing, list) {
    return list.map(function (a) { return { a: a, s: scoreOf(listing, a.student) }; }).sort(function (x, y) {
      return (y.s.pct - x.s.pct) || (y.s.earnedHp - x.s.earnedHp) || (x.a.student.name < y.a.student.name ? -1 : x.a.student.name > y.a.student.name ? 1 : 0);
    }).map(function (x) { return x.a; });
  }

  // ---- One job: applicants sorted by match, Shortlist
  function job(ctx) {
    var ev = ctx.S.ev, l = ev.listing, closed = l.status === 'closed';
    var rows = sortApplicants(l, ev.applicants).map(function (a) {
      var act = (!closed && a.status === 'applied') ? el('button', { class: 'btn shortlist-btn', type: 'button', onclick: function () { ctx.act.shortlist(a.applicationId); } }, [ic('star', 16), el('span', null, T('job.shortlist'))]) : null;
      return applicantRow(ctx, l, a, act);
    });
    return [el('a', { class: 'back-link', href: '#/employer/jobs' }, T('job.back')),
      el('div', null, [el('h1', { class: 'h2' }, SB.i18n.listingTitle(l)), titleLine(l)]),
      closed ? el('p', { class: 'note' }, T('job.closedNote')) : null,
      el('h2', { class: 'h3' }, T('job.applicants')), el('p', { class: 'muted small' }, T('job.matchNote')),
      rows.length ? el('div', { class: 'stack-sm applicant-list' }, rows) : SB.ui.emptyState(T('job.none'))];
  }

  // ---- Shortlisted: grouped by job, Accept (with confirmation)
  function shortlisted(ctx) {
    var groups = ctx.S.ev.groups;
    return [head(T('short.title'), T('short.note')),
      groups.length ? groups.map(function (g) {
        var l = g.listing;
        return el('section', { class: 'stack-sm short-group', 'data-job': l.id }, [el('h2', { class: 'h3' }, SB.i18n.listingTitle(l)),
          sortApplicants(l, g.applicants).map(function (a) {
            var btn = el('button', { class: 'btn accept-btn', type: 'button', onclick: function () {
              SB.ui.confirmDialog(T('short.confirm', { name: a.student.name, job: SB.i18n.listingTitle(l) }), T('short.yes'), T('short.no'), function () { ctx.act.accept(a.applicationId, a.student.name); });
            } }, [ic('check', 16), el('span', null, T('short.accept'))]);
            return applicantRow(ctx, l, a, btn);
          })]);
      }) : SB.ui.emptyState(T('short.empty'))];
  }

  // ---- Closed jobs: with the accepted candidate; no reopen
  function closedJobs(ctx) {
    var list = ctx.S.ev.jobs.filter(function (j) { return j.listing.status === 'closed'; });
    return [head(T('closed.title'), T('closed.note')),
      list.length ? el('div', { class: 'grid' }, list.map(function (j) {
        var l = j.listing;
        return el('article', { class: 'card closed-job', 'data-id': l.id }, [
          el('div', { class: 'job-main' }, [el('h3', { class: 'job-title' }, SB.i18n.listingTitle(l)), titleLine(l)]),
          el('div', { class: 'card-actions' }, [el('span', { class: 'chip app-status app-accepted' }, j.accepted ? T('closed.accepted', { name: j.accepted.name }) : T('closed.noneAccepted')),
            el('span', { class: 'chip chip-neutral' }, T('jobs.applicants', { n: j.applicants }))])]);
      })) : SB.ui.emptyState(T('closed.empty'))];
  }

  function page(ctx) {
    var rt = ctx.rt, key = rt.view + ':' + (rt.id || '');
    var body;
    if (rt.view === 'post') body = post(ctx);
    else if (!ctx.S.ev || ctx.S.ev.key !== key) body = loading();
    else body = rt.view === 'jobs' ? jobs(ctx) : rt.view === 'job' ? job(ctx) : rt.view === 'shortlisted' ? shortlisted(ctx) : closedJobs(ctx);
    return el('div', { class: 'wrap stack page-stack' }, body);
  }

  SB.employerPages = { page: page, menuItems: menuItems, menuKey: menuKey };
})();
