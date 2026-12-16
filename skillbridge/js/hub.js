// Student "Career Hub" tab: top 3 skills to learn, skills in demand, a simple roadmap, and every skill per job. Text only, never innerHTML.
(function () {
  var T = function (k, p) { return SB.i18n.t(k, p); }, L = function (k, v) { return SB.i18n.label(k, v); }, el = SB.ui.el;
  var DEMAND_SHOWN = 8;

  function section(title, note, body, id) {
    return el('section', { class: 'stack-sm hub-block', id: id }, [el('h2', { class: 'section-title' }, title), note ? el('p', { class: 'muted small' }, note) : null, body]);
  }

  // How many listings ask for each skill (all listings, filters do not apply), with the student's own status
  function demand(listings, student) {
    var map = new Map(), best = { met: 3, below: 2, missing: 1 };
    listings.forEach(function (l) {
      SB.scoring.scoreListing(l, student).rows.forEach(function (r) {
        var k = SB.scoring.skillKey(r.name), g = map.get(k);
        if (!g) { g = { key: k, name: r.name, count: 0, essential: 0, status: r.status }; map.set(k, g); }
        g.count++; if (r.need === 'Essential') g.essential++;
        if (best[r.status] > best[g.status]) g.status = r.status;
      });
    });
    return Array.from(map.values()).sort(function (a, b) { return (b.count - a.count) || (b.essential - a.essential) || (a.key < b.key ? -1 : 1); });
  }

  function demandBlock(ctx) {
    var list = demand(ctx.state.listings, ctx.student), top = list.slice(0, DEMAND_SHOWN), max = top.length ? top[0].count : 1;
    var rows = top.map(function (g) {
      return el('li', { class: 'demand-row', 'data-skill': SB.scoring.skillKey(g.name), 'data-status': g.status }, [
        el('div', { class: 'demand-top' }, [el('strong', null, L('skill', g.name)),
          el('span', { class: 'muted small' }, T('hub.inListings', { n: g.count, total: ctx.state.listings.length })),
          el('span', { class: 'chip status-chip chip-' + g.status }, T('hub.you.' + g.status))]),
        el('div', { class: 'demand-bar', 'aria-hidden': 'true' }, el('span', { style: 'width:' + Math.round(g.count / max * 100) + '%' }))]);
    });
    return section(T('hub.demandTitle'), T('hub.demandNote'), rows.length ? el('ul', { class: 'demand-list' }, rows) : SB.ui.emptyState(T('hub.noListings')), 'hub-demand');
  }

  // Everything still to learn after the top 3, in order of point gain
  function roadmapBlock(ctx) {
    var rest = SB.scoring.topSkills(ctx.state.listings, ctx.student, 500).slice(3);
    var steps = rest.map(function (s, i) {
      var c = SB.courses.forSkill(s.name, 1)[0];
      return el('li', { class: 'road-step', 'data-skill': s.key }, [
        el('span', { class: 'road-num', 'aria-hidden': 'true' }, String(i + 4)),
        el('div', { class: 'road-body' }, [
          el('strong', null, L('skill', s.name)),
          el('div', { class: 'muted small' }, T('top3.learnTo', { level: T('level.' + s.targetLevel) }) + ' - ' + T('top3.gain', { pts: SB.ui.pts(s.gainHp), n: s.listingCount })),
          c ? el('a', { href: c.link, target: '_blank', rel: 'noopener', class: 'course-link small' }, [c.title, el('span', { class: 'sr-only' }, ' ' + T('course.opensNew'))]) : null])]);
    });
    return section(T('hub.roadTitle'), T('hub.roadNote'), steps.length ? el('ol', { class: 'road-list' }, steps) : el('p', { class: 'muted' }, T('hub.roadEmpty')), 'hub-roadmap');
  }

  // Each listing with only the skills the student does not meet yet, and a button for recommended courses
  function perJobBlock(ctx) {
    var ranked = SB.scoring.rankListings(ctx.state.listings, ctx.student);
    var items = ranked.map(function (x) {
      var lacking = x.score.rows.filter(function (r) { return r.status !== 'met'; }), panel = null, btn = null, shown = false;
      var body = lacking.length ? [
        el('ul', { class: 'hub-skill-list' }, lacking.map(function (r) {
          var detail = T('gap.needs', { have: r.studentLevel ? T('level.' + r.studentLevel) : T('gap.notHave'), need: T('level.' + r.minLevel) });
          return el('li', { class: 'hub-skill', 'data-status': r.status }, [el('span', { class: 'chip status-chip chip-' + r.status }, T('status.' + r.status)),
            el('span', { class: 'hub-skill-name' }, [el('strong', null, L('skill', r.name)), el('span', { class: 'muted small' }, ' ' + detail)]),
            el('span', { class: 'badge badge-' + r.need }, T('need.' + r.need))]);
        })),
        btn = el('button', { class: 'btn btn-outline hub-courses-btn', type: 'button', 'aria-expanded': 'false', onclick: function () {
          shown = !shown;
          if (shown && !panel) { panel = SB.ui.courseList(lacking, 'hub-courses-' + x.listing.id); btn.parentNode.insertBefore(panel, btn.nextSibling); }
          if (panel) panel.hidden = !shown;
          btn.setAttribute('aria-expanded', String(shown)); btn.firstChild.textContent = shown ? T('gap.hideCourses') : T('gap.showCourses');
        } }, el('span', null, T('gap.showCourses')))
      ] : [el('p', { class: 'muted small' }, T('hub.allMet'))];
      return el('details', { class: 'card hub-job', 'data-job': x.listing.id }, [
        el('summary', null, [el('span', { class: 'hub-job-title' }, SB.i18n.listingTitle(x.listing)),
          el('span', { class: 'muted small' }, lacking.length ? T('hub.toLearn', { n: lacking.length }) : T('hub.noneToLearn')), el('span', { class: 'chip' }, x.score.pct + '%')]),
        el('div', { class: 'stack-sm' }, body)]);
    });
    return section(T('hub.jobsTitle'), T('hub.jobsNote'), items.length ? el('div', { class: 'stack-sm' }, items) : SB.ui.emptyState(T('hub.noListings')), 'hub-jobs');
  }

  function page(ctx) {
    var s = ctx.student;
    if (!s) return el('section', { class: 'stack' }, SB.ui.emptyState(T('hub.noListings')));
    return el('section', { class: 'stack hub' }, [
      el('p', { class: 'muted' }, T('hub.intro')),
      SB.ui.top3(ctx),
      demandBlock(ctx), roadmapBlock(ctx), perJobBlock(ctx)
    ]);
  }

  SB.hubPage = { page: page };
})();
