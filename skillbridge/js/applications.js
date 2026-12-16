// Student "Applications" tab: each application with a simple status and a Withdraw button. Text only, never innerHTML.
(function () {
  var T = function (k, p) { return SB.i18n.t(k, p); }, el = SB.ui.el;

  function page(ctx) {
    var S = ctx.S, act = ctx.act, list = S.myApps || [];
    var head = [el('h2', { class: 'section-title' }, T('apps.title')), el('p', { class: 'muted' }, T('apps.note'))];
    if (ctx.readOnly) return el('section', { class: 'stack' }, head.concat(el('div', { class: 'note note-row' }, [el('span', null, T('readonly.note', { name: ctx.student.name })), el('button', { class: 'btn btn-outline', type: 'button', onclick: act.viewSelf }, T('readonly.back'))])));
    var rows = list.map(function (a) {
      var title = SB.i18n.listingTitle({ title: a.job.title, ar: a.job.ar }), canWithdraw = a.job.status === 'open' && (a.status === 'applied' || a.status === 'shortlisted');
      return el('article', { class: 'card app-row', 'data-app': a.id, 'data-status': a.status }, [
        el('div', { class: 'job-main' }, [el('h3', { class: 'job-title' }, title),
          el('p', { class: 'muted small' }, [a.job.company ? a.job.company + ' - ' : '', SB.i18n.label('sectors', a.job.sector) + ' - ' + SB.i18n.label('locations', a.job.location)])]),
        el('div', { class: 'app-row-side' }, [
          el('span', { class: 'chip app-status app-' + a.status, 'data-status': a.status }, T('app.' + a.status)),
          canWithdraw ? el('button', { class: 'btn btn-outline btn-sm withdraw-btn', type: 'button', onclick: function () {
            SB.ui.confirmDialog(T('apps.confirm', { job: title }), T('apps.yes'), T('apps.no'), function () { act.withdraw(a.id); });
          } }, T('apps.withdraw')) : null])]);
    });
    return el('section', { class: 'stack' }, head.concat(rows.length ? el('div', { class: 'stack-sm app-list' }, rows) : SB.ui.emptyState(T('apps.empty'))));
  }

  SB.applicationsPage = { page: page };
})();
