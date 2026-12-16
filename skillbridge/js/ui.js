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

  // One job card
  function jobCard(item) {
    var t = SB.i18n.t, l = item.listing, s = item.score;
    return el('article', { class: 'card job', 'data-id': l.id }, [
      el('div', { class: 'job-top' }, [
        el('span', { class: 'rank', title: t('matches.rank', { n: item.rank }) }, '#' + item.rank),
        el('div', { class: 'job-main' }, [
          el('h3', { class: 'job-title' }, SB.i18n.listingTitle(l)),
          el('p', { class: 'muted' }, SB.i18n.label('sectors', l.sector) + ' - ' + SB.i18n.label('locations', l.location)),
          el('span', { class: 'badge' }, t('type.' + l.type))
        ]),
        el('div', { class: 'pct', 'aria-label': s.pct + '%' }, s.pct + '%')
      ]),
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(s.pct) },
        el('div', { class: 'bar-fill', style: 'width:' + s.pct + '%' })),
      el('p', { class: 'muted small' }, t('matches.points', { earned: pts(s.earnedHp), total: pts(s.totalHp) }))
    ]);
  }

  // Matches tab: all listings for the active student, sorted
  function matches(state) {
    var t = SB.i18n.t;
    var student = state.students.filter(function (s) { return s.id === state.activeStudentId; })[0];
    if (!student) return el('p', { class: 'muted' }, t('matches.noStudent'));
    var ranked = SB.scoring.rankListings(state.listings, student);
    if (!ranked.length) return el('p', { class: 'empty' }, t('matches.empty'));
    return el('section', null, [
      el('h2', { class: 'section-title' }, t('matches.title')),
      el('p', { class: 'muted' }, t('matches.count', { n: ranked.length })),
      el('div', { class: 'grid' }, ranked.map(jobCard))
    ]);
  }

  SB.ui = { el: el, toast: toast, dialog: dialog, confirmDialog: confirmDialog, matches: matches };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.ui;
