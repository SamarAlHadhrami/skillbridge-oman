// CV onboarding screen: step 1 upload or paste, step 2 review and confirm. Text only, never innerHTML.
(function () {
  var T = function (k, p) { return SB.ui.T(k, p); }, el = SB.ui.el;


  // Step 1: file area + textarea + buttons
  function inputStep(ctx) {
    var ui = ctx.ui, act = ctx.act, cv = ui.cv;
    var fileInput = el('input', { type: 'file', id: 'cv-file', class: 'sr-only', accept: '.pdf,.docx,.txt', 'aria-label': T('onb.fileLabel'), tabindex: '-1',
      onchange: function (e) { var f = e.target.files && e.target.files[0]; if (f) act.cvFile(f); e.target.value = ''; } });
    var zone = el('div', { class: 'dropzone' + (cv.busy ? ' busy' : ''), id: 'cv-drop',
      ondragover: function (e) { e.preventDefault(); zone.classList.add('over'); },
      ondragleave: function () { zone.classList.remove('over'); },
      ondrop: function (e) { e.preventDefault(); zone.classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) act.cvFile(f); } }, [
      el('span', { class: 'dropzone-icon', 'aria-hidden': 'true' }, SB.icons.icon('upload', 28)),
      el('p', null, cv.busy ? T('onb.reading') : T('onb.drop')),
      el('button', { class: 'btn btn-outline', type: 'button', id: 'cv-choose', disabled: cv.busy, onclick: function () { fileInput.click(); } }, T('onb.choose')),
      el('p', { class: 'muted small' }, T('onb.types')), fileInput]);
    return [
      zone,
      el('label', { class: 'field' }, [el('span', { class: 'field-label' }, T('onb.paste')),
        el('textarea', { class: 'input textarea', id: 'cv-text', rows: '8', maxlength: '100000', oninput: function (e) { cv.text = e.target.value; } }, cv.text || '')]),
      SB.ui.errorList(cv.errors),
      el('div', { class: 'card-actions' }, [
        el('button', { class: 'btn', type: 'button', id: 'cv-find', disabled: cv.busy, onclick: function () { act.cvAnalyze(cv.text); } }, T('onb.find')),
        el('button', { class: 'btn btn-ghost', type: 'button', id: 'cv-skip', onclick: act.cvSkip }, T('onb.skip'))])
    ];
  }

  // Step 2: editable name, major, skills; nothing is saved until Confirm
  function reviewStep(ctx) {
    var ui = ctx.ui, act = ctx.act, cv = ui.cv;
    var rows = cv.rows.map(function (r, i) {
      return el('li', { class: 'skill-row' }, [
        el('span', { class: 'skill-name' }, SB.ui.L('skill', r.name)),
        SB.ui.select(SB.ui.levelOptions(), r.level, function (e) { r.level = e.target.value; }, r.name + ' ' + T('profile.level')),
        el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': T('profile.remove', { skill: r.name }), onclick: function () { cv.rows.splice(i, 1); act.render(); } }, SB.icons.icon('x', 18))]);
    });
    return [
      el('p', { class: 'muted' }, T('onb.reviewIntro')),
      el('div', { class: 'card stack' }, [
        el('div', { class: 'row' }, [
          SB.ui.field(T('profile.name'), el('input', { class: 'input', type: 'text', id: 'cv-name', maxlength: '80', value: cv.name, oninput: function (e) { cv.name = e.target.value; } })),
          SB.ui.field(T('profile.major'), el('input', { class: 'input', type: 'text', id: 'cv-major', maxlength: '80', value: cv.major, oninput: function (e) { cv.major = e.target.value; } }))]),
        el('h3', null, T('profile.skills')),
        rows.length ? el('p', { class: 'muted small' }, T('onb.foundCount', { n: cv.found })) : null,
        rows.length ? el('ul', { class: 'skill-list', id: 'cv-rows' }, rows) : el('p', { class: 'note', id: 'cv-none' }, T('onb.none')),
        el('div', { class: 'row row-end' }, [
          SB.ui.field(T('profile.skillName'), SB.ui.bound(ctx, 'cv.skill', { list: 'dl-skills', maxlength: '60', id: 'cv-skill' })),
          SB.ui.field(T('profile.level'), SB.ui.select(SB.ui.levelOptions(), ui.fields['cv.level'] || 'Beginner', function (e) { ui.fields['cv.level'] = e.target.value; }, T('profile.level'))),
          el('button', { class: 'btn btn-outline', type: 'button', id: 'cv-add', onclick: function () { act.cvAddRow(ui.fields['cv.skill'], ui.fields['cv.level'] || 'Beginner'); } }, T('profile.addSkill'))]),
        SB.ui.skillDatalist(ctx)]),
      SB.ui.errorList(cv.errors),
      el('div', { class: 'card-actions' }, [
        el('button', { class: 'btn', type: 'button', id: 'cv-confirm', onclick: act.cvConfirm }, T('onb.confirm')),
        el('button', { class: 'btn btn-outline', type: 'button', id: 'cv-back', onclick: act.cvBack }, T('onb.back')),
        el('button', { class: 'btn btn-ghost', type: 'button', id: 'cv-skip', onclick: act.cvSkip }, T('onb.skip'))])
    ];
  }

  function page(ctx) {
    var review = ctx.ui.cv.stage === 'review';
    return el('section', { class: 'stack cv-page' }, [
      el('h2', { class: 'section-title' }, review ? T('onb.reviewTitle') : T('onb.title')),
      review ? null : el('p', { class: 'muted' }, T('onb.intro')),
      review ? reviewStep(ctx) : inputStep(ctx)
    ]);
  }

  SB.cvPage = { page: page };
})();
