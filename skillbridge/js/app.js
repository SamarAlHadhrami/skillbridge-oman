// App shell: hash router with guards, state from the API, header, tabs, actions
(function () {
  var t = function (k, p) { return SB.i18n.t(k, p); }, el = SB.ui.el, ic = SB.icons.icon;
  var STUDENT_TABS = ['matches', 'profile', 'whatif', 'top3', 'applications'];
  var TAB_ICON = { matches: 'matches', profile: 'profile', whatif: 'whatif', top3: 'trendUp', applications: 'inbox' };
  var DEMO = { student: 'aisha@demo.om', employer: 'employer@demo.om' }, DEMO_PASSWORD = 'demo1234';
  var S = { me: null, demo: true, students: [], listings: [], loaded: false, viewId: null, booted: false, loading: false };
  var lang = readLang();
  var lastRouteKey = null, lastIndicator = null;
  function freshCv() { return { stage: 'input', text: '', name: '', major: '', rows: [], found: 0, errors: null, busy: false }; }
  var ui = { cv: freshCv(), tab: 'matches', filters: { q: '', sector: '', type: '', omanisation: false }, fields: {}, errors: {}, math: {}, highlightId: null, changes: [],
    employer: freshEmployer(), auth: {}, authErrors: [], regRole: 'student', lastScored: null };

  // Saved language (EN by default)
  function readLang() { try { return localStorage.getItem('skillbridge.lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }

  // Empty employer form draft
  function freshEmployer() {
    return { title: '', sector: '', location: '', type: '', omanisation: false, skills: [{ name: '', need: 'Essential', minLevel: 'Beginner' }], errors: [] };
  }

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function ownStudent() { return S.me && S.me.studentId ? byId(S.students, S.me.studentId) : null; }
  function viewedStudent() { return byId(S.students, S.viewId) || ownStudent(); }
  function isReadOnly() { var v = viewedStudent(); return !!(v && S.me && v.id !== S.me.studentId); }
  function areaHash() { return S.me ? (S.me.role === 'employer' ? '#/employer' : '#/student/matches') : '#/login'; }

  // Which page is the hash pointing at?
  function parseRoute() {
    var parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    if (!parts.length) return { name: 'landing' };
    if (parts[0] === 'login' && parts.length === 1) return { name: 'login' };
    if (parts[0] === 'register' && parts.length === 1) return { name: 'register' };
    if (parts[0] === 'employer') {
      if (parts.length === 1) return { name: 'employer', view: 'post' };
      if (parts.length === 2 && ['jobs', 'shortlisted', 'closed'].indexOf(parts[1]) >= 0) return { name: 'employer', view: parts[1] };
      if (parts.length === 3 && parts[1] === 'jobs' && /^\d+$/.test(parts[2])) return { name: 'employer', view: 'job', id: parts[2] };
      return { name: 'notfound' };
    }
    if (parts[0] === 'student' && parts.length <= 2 && (parts.length === 1 || parts[1] === 'onboarding' || STUDENT_TABS.indexOf(parts[1]) >= 0)) return { name: 'student', tab: parts[1] || 'matches' };
    return { name: 'notfound' };
  }

  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

  // Fetch students and listings (all roles need both)
  function loadData() {
    var student = S.me && S.me.role === 'student';
    return Promise.all([SB.api.students(), SB.api.listings(), student ? SB.api.myApplications() : Promise.resolve({ ok: true, data: { applications: [] } })]).then(function (r) {
      if (r[0].ok && r[1].ok && r[2].ok) {
        S.apps = {}; S.myApps = r[2].data.applications; S.myApps.forEach(function (a) { S.apps[a.jobId] = a.status; });
        S.students = r[0].data.students; S.listings = r[1].data.listings; S.loaded = true;
        if (S.me && S.me.studentId && (!S.viewId || !byId(S.students, S.viewId))) S.viewId = S.me.studentId;
      }
      return r[0].ok && r[1].ok && r[2].ok;
    });
  }

  // Employer screens other than "Post a job" need their own data from the server
  function loadView(rt) {
    if (rt.name !== 'employer' || rt.view === 'post') return Promise.resolve();
    var key = rt.view + ':' + (rt.id || '');
    var call = rt.view === 'job' ? SB.api.employerApplicants(rt.id) : rt.view === 'shortlisted' ? SB.api.employerShortlisted() : SB.api.employerJobs();
    return call.then(function (r) {
      if (!r.ok) { if (r.status === 404 && rt.view === 'job') { go('#/employer/jobs'); } return; }
      S.ev = Object.assign({ key: key }, r.data);
      if (rt.view === 'jobs' || rt.view === 'closed') S.ev.jobs = r.data.jobs;
    });
  }
  function refreshView() { return loadView(parseRoute()).then(render); }

  // Route handler: guards, data loading, render
  function route() {
    var p = S.booted ? Promise.resolve() : SB.api.me().then(function (r) { S.me = r.ok ? r.data.user : null; S.demo = !!(r.data && r.data.demo); S.booted = true; });
    return p.then(function () {
      var rt = parseRoute();
      if ((rt.name === 'login' || rt.name === 'register') && S.me) return go(areaHash());
      if (rt.name === 'student' && !S.me) return go('#/login');
      if (rt.name === 'student' && S.me.role !== 'student') return go('#/employer');
      if (rt.name === 'employer' && !S.me) return go('#/login');
      if (rt.name === 'employer' && S.me.role !== 'employer') return go('#/student/matches');
      if (rt.name === 'student') ui.tab = rt.tab;
      if (rt.name === 'student' || rt.name === 'employer') {
        if (!S.loaded) { S.loading = true; render(); return loadData().then(function () { S.loading = false; return loadView(rt).then(render); }); }
        render();
        return Promise.all([loadData(), loadView(rt)]).then(function () {
          var again = JSON.stringify([S.students, S.listings, S.ev && S.ev.key]);
          if (again !== route.snapshot) render();
        });
      }
      render();
    });
  }

  // Send the user to login when the server says the session is over
  SB.api.setUnauthorizedHandler(function () {
    if (!S.me) return;
    S.me = null; S.loaded = false; SB.ui.toast(t('toast.sessionExpired')); go('#/login');
  });

  // ---- actions ----
  var act = {
    render: render,
    viewSelf: function () { S.viewId = S.me.studentId; ui.changes = []; render(); },
    login: function (email, password) {
      return SB.api.login(email, password).then(function (r) {
        if (!r.ok) { ui.authErrors = r.errors; return render(); }
        S.me = r.data.user; S.loaded = false; S.viewId = null; ui.auth = {}; ui.authErrors = []; ui.changes = []; ui.lastScored = null; ui.cv = freshCv();
        go(areaHash()); SB.ui.toast(t('toast.welcome', { name: S.me.name }));
      });
    },
    demoLogin: function (role) { return act.login(DEMO[role], DEMO_PASSWORD); },
    register: function () {
      var a = ui.auth, body = { role: ui.regRole, email: a.email, password: a.password, name: a.name };
      if (ui.regRole === 'student') body.major = a.major;
      return SB.api.register(body).then(function (r) {
        if (!r.ok) { ui.authErrors = r.errors; return render(); }
        S.me = r.data.user; S.loaded = false; S.viewId = null; ui.auth = {}; ui.authErrors = []; ui.changes = [];
        ui.cv = freshCv(); go(S.me.role === 'student' ? '#/student/onboarding' : areaHash()); SB.ui.toast(t('toast.registered'));
      });
    },
    // ---- CV onboarding: everything stays in this browser tab; the CV text is dropped after saving or skipping ----
    cvStart: function () { ui.cv = freshCv(); go('#/student/onboarding'); },
    cvSkip: function () { ui.cv = freshCv(); go('#/student/matches'); },
    cvBack: function () { ui.cv.stage = 'input'; ui.cv.errors = null; render(); },
    cvFile: function (file) {
      var cv = ui.cv, name = String(file.name || '');
      if (!/\.(pdf|docx|txt)$/i.test(name)) { cv.errors = [{ code: 'unsupported_type' }]; return render(); }
      if (file.size > 2 * 1024 * 1024) { cv.errors = [{ code: 'too_large' }]; return render(); }
      cv.errors = null;
      if (/\.txt$/i.test(name)) { return file.text().then(function (txt) { act.cvAnalyze(txt); }); }   // plain text never leaves the browser
      cv.busy = true; render();
      return new Promise(function (resolve, reject) {
        var fr = new FileReader(); fr.onload = function () { resolve(String(fr.result).replace(/^[^,]*,/, '')); }; fr.onerror = reject; fr.readAsDataURL(file);
      }).then(function (b64) { return SB.api.cvExtract({ filename: name, data: b64 }); }).then(function (r) {
        cv.busy = false;
        if (!r.ok) { cv.errors = r.status === 404 ? [{ code: 'cv_unavailable' }] : r.errors; return render(); }
        act.cvAnalyze(r.data.text);
      }).catch(function () { cv.busy = false; cv.errors = [{ code: 'file_invalid' }]; render(); });
    },
    cvAnalyze: function (text) {
      var cv = ui.cv, own = ownStudent();
      if (!String(text || '').trim()) { cv.errors = [{ code: 'onb_empty' }]; return render(); }
      var extra = []; S.listings.forEach(function (l) { l.skills.forEach(function (sk) { extra.push(sk.name); }); });
      var found = SB.cv.extractSkills(text, extra);
      cv.rows = found.map(function (f) { return { name: f.name, level: 'Beginner' }; }); cv.found = found.length;
      cv.name = SB.cv.guessName(text) || (own ? own.name : ''); cv.major = SB.cv.guessMajor(text) || (own ? own.major : '');
      cv.text = ''; cv.errors = null; cv.stage = 'review'; render();
    },
    cvAddRow: function (name, level) {
      var probe = SB.store.upsertSkill({ skills: [] }, name, level), cv = ui.cv;
      if (!probe.ok) { cv.errors = probe.errors; return render(); }
      var k = SB.scoring.skillKey(name), row = cv.rows.filter(function (r) { return SB.scoring.skillKey(r.name) === k; })[0];
      if (row) row.level = level; else cv.rows.push({ name: String(name).trim().replace(/\s+/g, ' '), level: level });
      ui.fields['cv.skill'] = ''; cv.errors = null; render();
    },
    cvConfirm: function () {
      var cv = ui.cv, v = SB.scoring.validateStudent({ name: cv.name, major: cv.major });
      if (!v.ok) { cv.errors = v.errors; return render(); }
      return act.saveOwn(function (st) {
        SB.store.updateStudent(st, cv.name, cv.major);
        for (var i = 0; i < cv.rows.length; i++) { var r = SB.store.upsertSkill(st, cv.rows[i].name, cv.rows[i].level); if (!r.ok) return r; }
        return { ok: true };
      }, 'toast.cvSaved').then(function (r) {
        if (r && r.ok) { ui.cv = freshCv(); go('#/student/profile'); }
        else { cv.errors = ui.errors.profile; ui.errors.profile = null; render(); }
      });
    },
    // ---- hiring flow ----
    applyTo: function (jobId) {
      return SB.api.applyTo(jobId).then(function (r) {
        if (r.ok) { S.apps[jobId] = 'applied'; render(); SB.ui.toast(t('apply.toast')); return loadData().then(render); }
        if (r.status === 409) { S.apps[jobId] = S.apps[jobId] || 'applied'; render(); }
        else if (r.status === 404) { S.listings = S.listings.filter(function (l) { return l.id !== jobId; }); render(); }
        SB.ui.toast(t('err.' + (r.status === 404 ? 'job_closed' : (r.errors[0] || {}).code || 'server_error')), 'error');
      });
    },
    withdraw: function (appId) {
      return SB.api.withdraw(appId).then(function (r) {
        if (!r.ok) SB.ui.toast(t('err.' + ((r.errors[0] || {}).code || 'server_error')), 'error'); else SB.ui.toast(t('apps.toast'));
        return loadData().then(render);
      });
    },
    shortlist: function (appId) {
      return SB.api.shortlist(appId).then(function (r) {
        if (!r.ok) { SB.ui.toast(t('err.' + ((r.errors[0] || {}).code || 'server_error')), 'error'); return refreshView(); }
        SB.ui.toast(t('toast.shortlisted')); return refreshView();
      });
    },
    accept: function (appId, name) {
      return SB.api.accept(appId).then(function (r) {
        if (!r.ok) { SB.ui.toast(t('err.' + ((r.errors[0] || {}).code || 'server_error')), 'error'); return refreshView(); }
        SB.ui.toast(t('short.toast', { name: name })); return loadData().then(refreshView);
      });
    },
    logout: function () {
      return SB.api.logout().then(function () {
        S.me = null; S.loaded = false; S.students = []; S.listings = []; S.apps = {}; S.ev = null; S.viewId = null; ui.changes = []; ui.lastScored = null; ui.employer = freshEmployer(); ui.cv = freshCv();
        go('#/'); SB.ui.toast(t('toast.loggedOut'));
      });
    },
    // Save a changed copy of the viewer's own profile to the database
    saveOwn: function (mutate, toastKey) {
      var own = ownStudent(); if (!own) return;
      var copy = clone(own), res = mutate(copy);
      if (res && res.ok === false) { ui.errors.profile = res.errors; return render(); }
      return SB.api.updateStudent(copy.id, { name: copy.name, major: copy.major, skills: copy.skills }).then(function (r) {
        if (!r.ok) { ui.errors.profile = r.errors; return render(); }
        S.students = S.students.map(function (s) { return s.id === copy.id ? r.data.student : s; });
        ui.errors.profile = null; ui.errors.edit = null; ui.errors.skill = null; render();
        if (toastKey) SB.ui.toast(typeof toastKey === 'function' ? toastKey(res) : t(toastKey));
        return r;
      });
    },
    saveStudent: function (name, major) {
      var v = SB.scoring.validateStudent({ name: name, major: major });
      ui.errors.edit = v.ok ? null : v.errors;
      if (!v.ok) return render();
      return act.saveOwn(function (st) { return SB.store.updateStudent(st, name, major); }, 'toast.saved');
    },
    addSkill: function (name, level) {
      var probe = SB.store.upsertSkill({ skills: [] }, name, level);
      ui.errors.skill = probe.ok ? null : probe.errors;
      if (!probe.ok) return render();
      ui.fields['pf.skill'] = '';
      return act.saveOwn(function (st) { return SB.store.upsertSkill(st, name, level); }, function (res) { return t(res.action === 'updated' ? 'toast.updated' : 'toast.added'); });
    },
    setSkillLevel: function (name, level) { return act.saveOwn(function (st) { return SB.store.upsertSkill(st, name, level); }, 'toast.updated'); },
    removeSkill: function (name) { return act.saveOwn(function (st) { SB.store.removeSkill(st, name); }, 'toast.removed'); },
    // What-If: preview only until Save
    wiApply: function (name, level) {
      var v = SB.scoring.validateStudent({ name: 'x', major: 'x', skills: [{ name: name }] });
      ui.errors.whatif = v.ok ? null : v.errors;
      if (!v.ok) { render(); return; }
      ui.changes.push({ name: String(name).trim().replace(/\s+/g, ' '), level: level || null });
      ui.fields['wi.skill'] = ''; render();
    },
    wiRemove: function (i) { ui.changes.splice(i, 1); render(); },
    wiClear: function () { ui.changes = []; ui.errors.whatif = null; render(); },
    wiSave: function () {
      if (isReadOnly()) return;
      var changes = ui.changes.slice();
      return act.saveOwn(function (st) {
        st.skills = changes.reduce(function (sk, c) { return SB.scoring.applyDraft(sk, c.name, c.level); }, st.skills);
      }, 'whatif.saved').then(function (r) { if (r) { ui.changes = []; render(); } });
    },
    // Employer: validate, save, score for every student
    submitListing: function () {
      var d = ui.employer, v = SB.scoring.validateListing(d);
      if (!v.ok) { d.errors = v.errors; return render(); }
      var body = { title: d.title, sector: d.sector, location: d.location, type: d.type, omanisation: d.omanisation === true, skills: d.skills };
      return SB.api.createListing(body).then(function (r) {
        if (!r.ok) { d.errors = r.errors; return render(); }
        var l = r.data.listing;
        S.listings.push(l);
        ui.lastScored = { id: l.id, title: SB.i18n.listingTitle(l), rows: S.students.map(function (s) { return { id: s.id, name: s.name, pct: SB.scoring.scoreListing(l, s).pct }; }) };
        ui.employer = freshEmployer(); ui.highlightId = l.id;
        setTimeout(function () { ui.highlightId = null; if (parseRoute().name === 'employer') render(); }, 3000);
        render(); SB.ui.toast(t('emp.toast', { n: S.students.length }));
      });
    }
  };

  // Switch language (saved in the browser)
  function setLang(l) { lang = l === 'ar' ? 'ar' : 'en'; try { localStorage.setItem('skillbridge.lang', lang); } catch (e) { /* ignore */ } render(); }

  // Download students and listings as JSON
  function exportFile() {
    var data = {
      students: S.students.map(function (s) { return { name: s.name, major: s.major, skills: s.skills }; }),
      listings: S.listings.map(function (l) { var o = { title: l.title, sector: l.sector, location: l.location, type: l.type, omanisation: l.omanisation, skills: l.skills }; if (l.ar) o.ar = l.ar; return o; })
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = el('a', { href: URL.createObjectURL(blob), download: 'skillbridge-data.json' });
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    SB.ui.toast(t('toast.exported'));
  }

  // Data dialog: Export, Import (validated, confirmed), Reset in demo mode (confirmed)
  function openData() {
    var d, errBox = el('div', null), area = el('textarea', { class: 'input textarea', id: 'import-text', rows: '6', 'aria-label': t('data.paste'), placeholder: t('data.paste') });
    function showErrors(errors) { while (errBox.firstChild) errBox.removeChild(errBox.firstChild); if (errors) { errBox.appendChild(el('strong', null, t('data.importErrors'))); errBox.appendChild(SB.ui.errorList(errors)); } }
    function tryImport() {
      showErrors(null);
      var parsed; try { parsed = JSON.parse(area.value); } catch (e) { return showErrors([{ code: 'json_invalid' }]); }
      var v = SB.scoring.validateImport(parsed);
      if (!v.ok) return showErrors(v.errors);
      SB.ui.confirmDialog(t('confirm.import'), t('confirm.importYes'), t('confirm.no'), function () {
        SB.api.importData(parsed).then(function (r) {
          if (!r.ok) return showErrors(r.errors);
          d.close(); loadData().then(function () { render(); SB.ui.toast(t('toast.imported')); });
        });
      });
    }
    var body = el('div', { class: 'stack' }, [
      el('div', { class: 'row' }, [el('button', { class: 'btn btn-outline', type: 'button', onclick: exportFile }, [ic('data', 18), t('data.export')])]),
      el('div', { class: 'stack-sm' }, [el('h3', null, t('data.import')), el('p', { class: 'muted small' }, t('data.importNote')), area,
        el('div', null, el('button', { class: 'btn', type: 'button', onclick: tryImport }, t('data.importBtn'))), errBox]),
      el('div', { class: 'dialog-actions' }, [
        S.demo ? el('button', { class: 'btn btn-danger', type: 'button', title: t('data.demoReset'), onclick: function () {
          SB.ui.confirmDialog(t('confirm.reset'), t('confirm.yes'), t('confirm.no'), function () {
            SB.api.reset().then(function (r) {
              if (!r.ok) return;
              d.close(); S.me = null; S.loaded = false; ui.employer = freshEmployer(); ui.math = {}; ui.errors = {}; ui.changes = []; ui.lastScored = null; go('#/'); SB.ui.toast(t('toast.reset'));
            });
          });
        } }, t('data.reset')) : null,
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { d.close(); } }, t('data.close'))
      ])
    ]);
    d = SB.ui.dialog(t('data.title'), body);
  }

  // Language toggle button
  function langBtn() {
    return el('button', { class: 'btn btn-outline btn-sm lang-btn', type: 'button', 'aria-label': t('header.lang'), onclick: function () { setLang(lang === 'ar' ? 'en' : 'ar'); } }, [ic('globe', 16), t('header.langBtn')]);
  }

  // Header for the current page
  function header(rt) {
    var inApp = rt.name === 'student' || rt.name === 'employer';
    var brand = el('a', { class: 'brand', href: '#/', 'aria-label': t('a11y.logo') }, [SB.icons.logo(30), el('span', { class: 'brand-name' }, t('app.title'))]);
    var tools;
    if (inApp && S.me) {
      var items = [];
      if (rt.name === 'student') {
        items.push(el('label', { class: 'switch' }, [el('span', { class: 'switch-label' }, [t('header.switch'), el('span', { class: 'badge badge-demo' }, t('header.demo'))]),
          el('select', { class: 'select', id: 'student-switch', 'aria-label': t('header.switch'), onchange: function (e) { S.viewId = e.target.value; ui.changes = []; ui.errors = {}; render(); } },
            S.students.map(function (s) { return el('option', { value: s.id, selected: s.id === S.viewId }, s.name); }))]));
      } else items.push(el('span', { class: 'who' }, S.me.company || S.me.name));
      items.push(el('span', { class: 'avatar', 'aria-hidden': 'true', title: S.me.name }, (Array.from(String(S.me.name || '?').trim())[0] || '?').toUpperCase()));
      items.push(langBtn());
      items.push(el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: openData }, [ic('data', 16), t('header.data')]));
      items.push(el('button', { class: 'btn btn-outline btn-sm', type: 'button', id: 'logout', onclick: act.logout }, [ic('logout', 16), t('nav.logout')]));
      tools = el('div', { class: 'header-tools' }, items);
    } else {
      tools = el('div', { class: 'header-tools' }, [langBtn(),
        S.me ? el('a', { class: 'btn btn-sm', href: areaHash() }, t('nav.openApp')) : [el('a', { class: 'btn btn-outline btn-sm', href: '#/login', id: 'nav-login' }, t('nav.login')), el('a', { class: 'btn btn-sm', href: '#/register', id: 'nav-register' }, t('nav.register'))]]);
    }
    return el('header', { class: 'header' }, el('div', { class: 'wrap header-row' }, [brand, tools]));
  }

  // Tab bar (top underline bar on desktop, bottom bar on phones); the indicator slides
  function tabs(spec) {
    var ind = el('span', { class: 'tab-ind', 'aria-hidden': 'true' });
    var bar = el('nav', { class: 'tabs', 'aria-label': spec.label }, el('div', { class: 'wrap tabs-inner', role: 'tablist' }, [
      spec.items.map(function (it) {
        return el('a', { class: 'tab', role: 'tab', id: it.id, href: it.href, 'aria-selected': String(it.k === spec.active) }, [ic(it.icon, 20), el('span', null, it.text)]);
      }), ind]));
    function place(animate) {
      var cur = bar.querySelector('[aria-selected="true"]'), inner = bar.querySelector('.tabs-inner');
      if (!cur) return;
      var a = cur.getBoundingClientRect(), b = inner.getBoundingClientRect();
      ind.style.width = a.width + 'px'; ind.style.transform = 'translateX(' + (a.left - b.left) + 'px)';
      lastIndicator = { x: a.left - b.left, w: a.width };
    }
    if (lastIndicator && !SB.ui.reduced()) { ind.style.width = lastIndicator.w + 'px'; ind.style.transform = 'translateX(' + lastIndicator.x + 'px)'; requestAnimationFrame(function () { requestAnimationFrame(place); }); }
    else requestAnimationFrame(place);
    return bar;
  }

  // Student tab content
  function studentPanel(ctx) {
    if (ui.tab === 'onboarding') return SB.cvPage.page(ctx);
    if (ui.tab === 'applications') return SB.applicationsPage.page(ctx);
    if (ui.tab === 'profile') return SB.ui.profile(ctx);
    if (ui.tab === 'whatif') return SB.ui.whatif(ctx);
    if (ui.tab === 'top3') return SB.hubPage.page(ctx);
    return SB.ui.matches(ctx);
  }

  // Rebuild the whole page from state
  function render() {
    SB.i18n.setLang(lang);
    var rt = parseRoute(), root = document.getElementById('root'), keepScroll = window.scrollY;
    var key = rt.name + ':' + (rt.tab || rt.view || '') + ':' + (rt.id || '') + ':' + lang;
    var changed = key !== lastRouteKey; lastRouteKey = key;
    var ctx = { rt: rt, S: S, state: { students: S.students, listings: S.listings }, student: viewedStudent(), ui: ui, act: act, readOnly: isReadOnly() };
    route.snapshot = JSON.stringify([S.students, S.listings, S.ev && S.ev.key]);
    while (root.firstChild) root.removeChild(root.firstChild);
    var content;
    if ((rt.name === 'student' || rt.name === 'employer') && (S.loading || !S.loaded)) content = el('div', { class: 'wrap' }, SB.ui.skeleton(4));
    else if (rt.name === 'student') content = el('div', { class: 'wrap' }, studentPanel(ctx));
    else if (rt.name === 'employer') content = SB.pages.employerArea(ctx);
    else if (rt.name === 'landing') content = SB.pages.landing(ctx);
    else if (rt.name === 'login') content = SB.pages.login(ctx);
    else if (rt.name === 'register') content = SB.pages.register(ctx);
    else content = SB.pages.notFound(ctx);
    root.appendChild(el('a', { class: 'skip', href: '#main', onclick: function (e) { e.preventDefault(); var m = document.getElementById('main'); if (m) m.focus(); } }, t('nav.skip')));
    root.appendChild(header(rt));
    var withTabs = (rt.name === 'student' && rt.tab !== 'onboarding') || rt.name === 'employer';
    if (withTabs && S.me) root.appendChild(rt.name === 'employer'
      ? tabs({ label: t('emp.menu'), active: SB.employerPages.menuKey(rt), items: SB.employerPages.menuItems() })
      : tabs({ label: t('tabs.label'), active: ui.tab, items: STUDENT_TABS.map(function (k) { return { k: k, id: 'tab-' + k, href: '#/student/' + k, icon: TAB_ICON[k], text: t('tab.' + k) }; }) }));
    root.appendChild(el('main', { id: 'main', tabindex: '-1', class: 'main' + (changed ? ' page-enter' : '') + (withTabs ? ' has-tabs' : '') }, content));
    document.title = t('app.title') + (rt.name === 'student' ? ' - ' + t('tab.' + rt.tab) : '');
    if (changed) window.scrollTo(0, 0); else window.scrollTo(0, keepScroll);
  }

  window.addEventListener('hashchange', route);
  route();
})();
