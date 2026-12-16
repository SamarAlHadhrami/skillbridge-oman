var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

// Public and employer pages: landing, login, register, employer area, 404
(function () {
  function T(k, p) { return SB.i18n.t(k, p); }
  function el() { return SB.ui.el.apply(null, arguments); }
  function ic(n, s) { return SB.icons.icon(n, s); }

  // Link styled as a button
  function linkBtn(href, text, cls) { return el('a', { class: 'btn ' + (cls || ''), href: href }, text); }

  // Landing page: hero, how it works, features, Omanisation, Vision 2040, footer
  function landing(ctx) {
    var steps = [1, 2, 3].map(function (n) {
      return el('li', { class: 'step card' }, [el('span', { class: 'step-num' }, String(n)), el('h3', null, T('how.' + n + '.t')), el('p', { class: 'muted' }, T('how.' + n + '.d'))]);
    });
    var icons = ['chart', 'check', 'book', 'sparkle', 'globe', 'users'];
    var feats = [1, 2, 3, 4, 5, 6].map(function (n) {
      return el('li', { class: 'feature card' }, [el('span', { class: 'feature-icon' }, ic(icons[n - 1], 22)), el('h3', null, T('feat.' + n + '.t')), el('p', { class: 'muted' }, T('feat.' + n + '.d'))]);
    });
    return el('div', { class: 'landing' }, [
      el('section', { class: 'hero wrap' }, [
        el('div', { class: 'hero-copy' }, [
          el('span', { class: 'eyebrow' }, T('hero.eyebrow')),
          el('h1', null, T('hero.title')),
          el('p', { class: 'lead' }, T('hero.sub')),
          el('div', { class: 'hero-actions' }, [
            linkBtn('#/register', [T('hero.cta'), ic('arrow', 18)], 'btn-lg'),
            el('button', { class: 'btn btn-outline btn-lg', type: 'button', id: 'hero-demo', onclick: function () { ctx.act.demoLogin('student'); } }, T('hero.demo'))
          ]),
          el('p', { class: 'muted small' }, T('hero.note'))
        ]),
        el('div', { class: 'hero-visual' }, SB.icons.hero())
      ]),
      el('section', { class: 'wrap section', id: 'how' }, [el('h2', { class: 'h2' }, T('how.title')), el('ol', { class: 'steps' }, steps)]),
      el('section', { class: 'wrap section' }, [el('h2', { class: 'h2' }, T('feat.title')), el('ul', { class: 'features' }, feats)]),
      el('section', { class: 'band-oman' }, el('div', { class: 'wrap band-inner' }, [
        el('span', { class: 'feature-icon feature-icon-accent' }, ic('flag', 24)),
        el('div', null, [el('h2', { class: 'h2' }, T('oman.title')), el('p', null, T('oman.d')), el('span', { class: 'badge badge-oman' }, T('oman.chip'))])
      ])),
      el('section', { class: 'wrap section vision' }, [el('h2', { class: 'h2' }, T('vision.title')), el('blockquote', { class: 'quote' }, T('vision.d'))]),
      el('footer', { class: 'footer' }, el('div', { class: 'wrap footer-inner' }, [
        el('span', null, T('footer.text')), el('span', { class: 'muted' }, T('footer.demo'))
      ]))
    ]);
  }

  // Which fields a list of error codes points at
  function fieldOf(code) {
    return { email_invalid: 'email', email_taken: 'email', password_short: 'password', name_required: 'name', company_required: 'name', major_required: 'major', bad_credentials: 'password' }[code];
  }

  // Input bound to ctx.ui.auth[id]; no re-render while typing
  function authInput(ctx, id, label, attrs, errs) {
    var bad = errs.some(function (e) { return fieldOf(e.code) === id; });
    return SB.ui.field(label, el('input', Object.assign({ class: 'input' + (bad ? ' invalid' : ''), id: 'au-' + id, name: id, value: ctx.ui.auth[id] || '', maxlength: '120',
      'aria-invalid': bad ? 'true' : null, oninput: function (e) { ctx.ui.auth[id] = e.target.value; } }, attrs)));
  }

  // Login page with one-click demo accounts
  function login(ctx) {
    var errs = ctx.ui.authErrors || [];
    return el('div', { class: 'wrap auth' }, el('div', { class: 'card auth-card stack' }, [
      el('h1', { class: 'h2' }, T('login.title')), el('p', { class: 'muted' }, T('login.sub')),
      el('form', { class: 'stack', novalidate: 'novalidate', onsubmit: function (e) { e.preventDefault(); ctx.act.login(ctx.ui.auth.email, ctx.ui.auth.password); } }, [
        authInput(ctx, 'email', T('login.email'), { type: 'email', autocomplete: 'username', inputmode: 'email' }, errs),
        authInput(ctx, 'password', T('login.password'), { type: 'password', autocomplete: 'current-password' }, errs),
        SB.ui.errorList(errs),
        el('button', { class: 'btn btn-lg', type: 'submit', id: 'login-submit' }, T('login.submit'))
      ]),
      el('div', { class: 'demo-box' }, [
        el('strong', null, T('login.demo')),
        el('div', { class: 'row' }, [
          el('button', { class: 'btn btn-outline', type: 'button', id: 'demo-student', onclick: function () { ctx.act.demoLogin('student'); } }, [ic('profile', 18), T('login.demoStudent')]),
          el('button', { class: 'btn btn-outline', type: 'button', id: 'demo-employer', onclick: function () { ctx.act.demoLogin('employer'); } }, [ic('employer', 18), T('login.demoEmployer')])
        ]),
        el('p', { class: 'muted small' }, T('login.demoHint'))
      ]),
      el('p', { class: 'muted' }, [T('login.noAccount') + ' ', el('a', { href: '#/register', class: 'link' }, T('nav.register'))])
    ]));
  }

  // Register page: Student or Employer
  function register(ctx) {
    var errs = ctx.ui.authErrors || [], role = ctx.ui.regRole;
    function roleBtn(value, label, iconName) {
      return el('button', { class: 'seg' + (role === value ? ' active' : ''), type: 'button', role: 'radio', 'aria-checked': String(role === value), id: 'role-' + value,
        onclick: function () { ctx.ui.regRole = value; ctx.ui.authErrors = []; ctx.act.render(); } }, [ic(iconName, 18), label]);
    }
    return el('div', { class: 'wrap auth' }, el('div', { class: 'card auth-card stack' }, [
      el('h1', { class: 'h2' }, T('register.title')), el('p', { class: 'muted' }, T('register.sub')),
      el('div', { class: 'field' }, [el('span', { class: 'field-label' }, T('register.role')),
        el('div', { class: 'segmented', role: 'radiogroup', 'aria-label': T('register.role') }, [roleBtn('student', T('register.student'), 'profile'), roleBtn('employer', T('register.employer'), 'employer')])]),
      el('form', { class: 'stack', novalidate: 'novalidate', onsubmit: function (e) { e.preventDefault(); ctx.act.register(); } }, [
        authInput(ctx, 'name', role === 'employer' ? T('register.company') : T('register.name'), { type: 'text', autocomplete: role === 'employer' ? 'organization' : 'name' }, errs),
        role === 'student' ? authInput(ctx, 'major', T('register.major'), { type: 'text' }, errs) : null,
        authInput(ctx, 'email', T('login.email'), { type: 'email', autocomplete: 'email', inputmode: 'email' }, errs),
        authInput(ctx, 'password', T('login.password'), { type: 'password', autocomplete: 'new-password' }, errs),
        el('p', { class: 'muted small' }, T('register.passwordHint')),
        SB.ui.errorList(errs),
        el('button', { class: 'btn btn-lg', type: 'submit', id: 'register-submit' }, T('register.submit'))
      ]),
      el('p', { class: 'muted' }, [T('register.haveAccount') + ' ', el('a', { href: '#/login', class: 'link' }, T('nav.login'))])
    ]));
  }

  // Employer area: add listing form, "scored for N students" panel, my listings
  function employerArea(ctx) {
    var S = ctx.S, ui = ctx.ui, scored = ui.lastScored;
    var mine = S.listings.filter(function (l) { return l.employerId === S.me.employerId; }).reverse();
    var scoredPanel = scored ? el('section', { class: 'card stack-sm scored', 'aria-live': 'polite' }, [
      el('h2', { class: 'h3' }, T('emp.scored', { n: scored.rows.length })), el('p', { class: 'muted small' }, scored.title + ' - ' + T('emp.scoredHint')),
      el('ul', { class: 'scored-list' }, scored.rows.map(function (r) {
        return el('li', { class: 'scored-row', 'data-student': r.id }, [el('span', { class: 'scored-name' }, r.name),
          el('span', { class: 'bar' }, el('span', { class: 'bar-fill', style: 'width:' + r.pct + '%' })), el('strong', { class: 'scored-pct' }, r.pct + '%')]);
      }))
    ]) : null;
    var items = mine.map(function (l) {
      return el('article', { class: 'card my-listing' + (ui.highlightId === l.id ? ' highlight' : ''), 'data-id': l.id }, [
        el('div', { class: 'job-main' }, [
          el('h3', { class: 'job-title' }, SB.i18n.listingTitle(l)),
          el('p', { class: 'muted' }, SB.i18n.label('sectors', l.sector) + ' - ' + SB.i18n.label('locations', l.location)),
          el('div', { class: 'badges' }, [el('span', { class: 'badge' }, T('type.' + l.type)),
            l.omanisation ? el('span', { class: 'badge badge-oman', tabindex: '0', title: T('omanisation.tip'), 'aria-label': T('omanisation.badge') + ': ' + T('omanisation.tip') }, T('omanisation.badge')) : null,
            el('span', { class: 'badge badge-muted' }, T('emp.skillsCount', { n: l.skills.length }))]),
          el('p', { class: 'muted small' }, l.skills.map(function (k) { return SB.i18n.label('skill', k.name) + ' (' + T('need.' + k.need) + ')'; }).join(', '))
        ])
      ]);
    });
    return el('div', { class: 'wrap stack page-stack' }, [
      el('div', null, [el('h1', { class: 'h2' }, T('emp.title')), el('p', { class: 'muted' }, T('emp.hello', { name: S.me.company || S.me.name }))]),
      SB.ui.employer(ctx), scoredPanel,
      el('section', { class: 'stack-sm' }, [el('h2', { class: 'h3' }, T('emp.myListings')),
        items.length ? el('div', { class: 'grid' }, items) : SB.ui.emptyState(T('emp.noListings'))])
    ]);
  }

  // Friendly 404
  function notFound() {
    return el('div', { class: 'wrap auth' }, el('div', { class: 'card auth-card stack center' }, [
      SB.icons.empty(), el('h1', { class: 'h2' }, T('nf.title')), el('p', { class: 'muted' }, T('nf.d')), linkBtn('#/', T('nf.home'))
    ]));
  }

  SB.pages = { landing: landing, login: login, register: register, employerArea: employerArea, notFound: notFound };
})();
