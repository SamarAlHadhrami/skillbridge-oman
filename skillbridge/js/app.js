// Boot, state and event wiring
(function () {
  var t = SB.i18n.t, el = SB.ui.el;
  var TABS = ['matches', 'profile', 'whatif', 'top3', 'employer'];
  var state = SB.store.load();
  var ui = { changes: [], tab: 'matches', filters: { q: '', sector: '', type: '', omanisation: false }, fields: {}, errors: {}, math: {}, highlightId: null,
    employer: freshEmployer() };

  // Empty employer form draft
  function freshEmployer() {
    return { title: '', sector: '', location: '', type: '', omanisation: false, skills: [{ name: '', need: 'Essential', minLevel: 'Beginner' }], errors: [] };
  }

  // The active student object
  function activeStudent() {
    return state.students.filter(function (s) { return s.id === state.activeStudentId; })[0];
  }

  // Save state after a change (banner shows if storage is blocked)
  function persist() { SB.store.save(state); }

  // Save then redraw
  function commit() { persist(); render(); }

  // Actions used by the views
  var act = {
    render: render,
    saveStudent: function (name, major) {
      var r = SB.store.updateStudent(activeStudent(), name, major);
      ui.errors.edit = r.ok ? null : r.errors;
      if (r.ok) { commit(); SB.ui.toast(t('toast.saved')); } else render();
    },
    addSkill: function (name, level) {
      var r = SB.store.upsertSkill(activeStudent(), name, level);
      ui.errors.skill = r.ok ? null : r.errors;
      if (r.ok) { ui.fields['pf.skill'] = ''; commit(); SB.ui.toast(r.action === 'updated' ? t('toast.updated') : t('toast.added')); } else render();
    },
    setSkillLevel: function (name, level) {
      SB.store.upsertSkill(activeStudent(), name, level); commit(); SB.ui.toast(t('toast.updated'));
    },
    removeSkill: function (name) { SB.store.removeSkill(activeStudent(), name); commit(); SB.ui.toast(t('toast.removed')); },
    addStudent: function (name, major) {
      var r = SB.store.addStudent(state, name, major);
      ui.errors.student = r.ok ? null : r.errors;
      if (r.ok) { ui.fields['ns.name'] = ''; ui.fields['ns.major'] = ''; resetStudentUi(); commit(); SB.ui.toast(t('toast.studentAdded')); } else render();
    },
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
      var st = activeStudent();
      st.skills = ui.changes.reduce(function (sk, c) { return SB.scoring.applyDraft(sk, c.name, c.level); }, st.skills);
      ui.changes = []; commit(); SB.ui.toast(t('whatif.saved'));
    },
    submitListing: function () {
      var r = SB.store.addListing(state, ui.employer);
      if (!r.ok) { ui.employer.errors = r.errors; render(); return; }
      persist();
      var ranked = SB.scoring.rankListings(state.listings, activeStudent());
      var mine = ranked.filter(function (x) { return x.listing.id === r.listing.id; })[0];
      ui.employer = freshEmployer();
      ui.filters = { q: '', sector: '', type: '', omanisation: false };
      ui.tab = 'matches'; ui.highlightId = r.listing.id;
      setTimeout(function () { ui.highlightId = null; render(); }, 3000);
      render();
      SB.ui.toast(t('employer.added', { pct: mine.score.pct, rank: mine.rank, total: ranked.length }));
      var card = document.querySelector('[data-id="' + r.listing.id + '"]');
      if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center' });
    }
  };

  // Clear per-student UI state (used when the student changes)
  function resetStudentUi() { ui.errors = {}; ui.changes = []; }

  // Switch the active student
  function setStudent(id) { state.activeStudentId = id; resetStudentUi(); commit(); }

  // Switch language and save the choice
  function setLang(l) { state.lang = SB.i18n.setLang(l); commit(); }

  // Download the students and listings as skillbridge-data.json
  function exportFile() {
    var blob = new Blob([SB.store.exportData(state)], { type: 'application/json' });
    var a = el('a', { href: URL.createObjectURL(blob), download: 'skillbridge-data.json' });
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    SB.ui.toast(t('toast.exported'));
  }

  // Open the Data dialog: Export, Import (validated, confirmed) and Reset (confirmed)
  function openData() {
    var d, errBox = el('div', null), area = el('textarea', { class: 'input textarea', id: 'import-text', rows: '6', 'aria-label': t('data.paste'), placeholder: t('data.paste') });
    function tryImport() {
      while (errBox.firstChild) errBox.removeChild(errBox.firstChild);
      var text = area.value, probe = SB.store.importData(JSON.parse(JSON.stringify(state)), text);
      if (!probe.ok) {
        errBox.appendChild(el('strong', null, t('data.importErrors'))); errBox.appendChild(SB.ui.errorList(probe.errors)); return;
      }
      SB.ui.confirmDialog(t('confirm.import'), t('confirm.importYes'), t('confirm.no'), function () {
        SB.store.importData(state, text); ui.employer = freshEmployer(); ui.math = {}; resetStudentUi(); ui.filters = { q: '', sector: '', type: '', omanisation: false };
        d.close(); commit(); SB.ui.toast(t('toast.imported'));
      });
    }
    var body = el('div', { class: 'stack' }, [
      el('div', { class: 'row' }, [el('button', { class: 'btn btn-outline', type: 'button', onclick: exportFile }, t('data.export'))]),
      el('div', { class: 'stack-sm' }, [el('h3', null, t('data.import')), area,
        el('div', null, el('button', { class: 'btn', type: 'button', onclick: tryImport }, t('data.importBtn'))), errBox]),
      el('div', { class: 'dialog-actions' }, [
        el('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
          SB.ui.confirmDialog(t('confirm.reset'), t('confirm.yes'), t('confirm.no'), function () {
            state = SB.store.reset(state); ui.employer = freshEmployer(); ui.math = {}; resetStudentUi(); ui.filters = { q: '', sector: '', type: '', omanisation: false };
            d.close(); render(); SB.ui.toast(t('toast.reset'));
          });
        } }, t('data.reset')),
        el('button', { class: 'btn btn-outline', type: 'button', onclick: function () { d.close(); } }, t('data.close'))
      ])
    ]);
    d = SB.ui.dialog(t('data.title'), body);
  }

  // Header: logo, student switcher, language toggle, Data button
  function header() {
    return el('header', { class: 'header' }, el('div', { class: 'wrap header-row' }, [
      el('div', { class: 'logo' }, [t('app.title'), el('span', { class: 'muted' }, ' ' + t('app.tagline'))]),
      el('div', { class: 'header-tools' }, [
        el('select', { class: 'select', 'aria-label': t('header.student'), onchange: function (e) { setStudent(e.target.value); } },
          state.students.map(function (s) { return el('option', { value: s.id, selected: s.id === state.activeStudentId }, s.name); })),
        el('button', { class: 'btn btn-outline', type: 'button', 'aria-label': t('header.lang'),
          onclick: function () { setLang(state.lang === 'ar' ? 'en' : 'ar'); } }, t('header.langBtn')),
        el('button', { class: 'btn btn-outline', type: 'button', onclick: openData }, t('header.data'))
      ])
    ]));
  }

  // Tab bar with ARIA roles
  function tabs() {
    return el('nav', { class: 'wrap tabs', role: 'tablist', 'aria-label': t('tabs.label') }, TABS.map(function (k) {
      return el('button', { class: 'tab', role: 'tab', id: 'tab-' + k, type: 'button', 'aria-selected': String(k === ui.tab),
        onclick: function () { ui.tab = k; render(); var b = document.getElementById('tab-' + k); if (b) b.focus(); } }, t('tab.' + k));
    }));
  }

  // Build the active tab content
  function panel(ctx) {
    if (ui.tab === 'matches') return SB.ui.matches(ctx);
    if (ui.tab === 'profile') return SB.ui.profile(ctx);
    if (ui.tab === 'whatif') return SB.ui.whatif(ctx);
    if (ui.tab === 'top3') return SB.ui.top3(ctx);
    if (ui.tab === 'employer') return SB.ui.employer(ctx);
    return el('p', { class: 'muted' }, t('tab.placeholder'));
  }

  // Rebuild the whole page from state
  function render() {
    SB.i18n.setLang(state.lang);
    var ctx = { state: state, student: activeStudent(), ui: ui, act: act };
    var root = document.getElementById('root');
    var keepScroll = window.scrollY;
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(header());
    if (SB.store.isBlocked()) root.appendChild(el('div', { class: 'banner', role: 'status' }, t('banner.blocked')));
    root.appendChild(tabs());
    root.appendChild(el('main', { class: 'wrap', role: 'tabpanel' }, panel(ctx)));
    window.scrollTo(0, keepScroll);
  }

  document.title = 'SkillBridge Oman';
  persist();
  render();
})();
