// Boot, state and event wiring
(function () {
  var t = SB.i18n.t, el = SB.ui.el;
  var TABS = ['matches', 'profile', 'whatif', 'top3', 'employer'];
  var state = SB.store.load();
  var tab = 'matches';

  // Save state after a change; the banner shows if storage is blocked
  function persist() { SB.store.save(state); }

  // Switch the active student
  function setStudent(id) { state.activeStudentId = id; persist(); render(); }

  // Switch language and save the choice
  function setLang(l) { state.lang = SB.i18n.setLang(l); persist(); render(); }

  // Open the Data dialog (Reset with confirm)
  function openData() {
    var d;
    var body = el('div', null, [
      el('div', { class: 'dialog-actions' }, [
        el('button', { class: 'btn btn-danger', type: 'button', onclick: function () {
          SB.ui.confirmDialog(t('confirm.reset'), t('confirm.yes'), t('confirm.no'), function () {
            state = SB.store.reset(state); d.close(); render(); SB.ui.toast(t('toast.reset'));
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
      return el('button', { class: 'tab', role: 'tab', id: 'tab-' + k, type: 'button', 'aria-selected': String(k === tab),
        onclick: function () { tab = k; render(); var b = document.getElementById('tab-' + k); if (b) b.focus(); } }, t('tab.' + k));
    }));
  }

  // Rebuild the whole page from state
  function render() {
    SB.i18n.setLang(state.lang);
    var root = document.getElementById('root');
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(header());
    if (SB.store.isBlocked()) root.appendChild(el('div', { class: 'banner', role: 'status' }, t('banner.blocked')));
    root.appendChild(tabs());
    root.appendChild(el('main', { class: 'wrap', role: 'tabpanel' },
      tab === 'matches' ? SB.ui.matches(state) : el('p', { class: 'muted' }, t('tab.placeholder'))));
  }

  document.title = 'SkillBridge Oman';
  render();
})();
