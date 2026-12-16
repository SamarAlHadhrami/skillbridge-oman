var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

// Thin fetch wrapper for the JSON API. Every call returns {ok, status, data, errors}.
(function () {
  var onUnauthorized = null;

  // Call the API; network problems become a 'network' error code
  function call(method, url, body) {
    var opts = { method: method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        var err = data && data.error;
        var out = { ok: res.ok, status: res.status, data: data, errors: err ? (err.errors && err.errors.length ? err.errors : [{ code: err.code }]) : [] };
        if (res.status === 401 && onUnauthorized && url !== '/api/login' && url !== '/api/me') onUnauthorized();
        return out;
      });
    }).catch(function () { return { ok: false, status: 0, data: {}, errors: [{ code: 'network' }] }; });
  }

  SB.api = {
    setUnauthorizedHandler: function (f) { onUnauthorized = f; },
    me: function () { return call('GET', '/api/me'); },
    login: function (email, password) { return call('POST', '/api/login', { email: email, password: password }); },
    register: function (b) { return call('POST', '/api/register', b); },
    logout: function () { return call('POST', '/api/logout', {}); },
    students: function () { return call('GET', '/api/students'); },
    updateStudent: function (id, b) { return call('PUT', '/api/students/' + encodeURIComponent(id), b); },
    listings: function () { return call('GET', '/api/listings'); },
    createListing: function (b) { return call('POST', '/api/listings', b); },
    cvExtract: function (b) { return call('POST', '/api/cv/extract', b); },
    applyTo: function (id) { return call('POST', '/api/listings/' + encodeURIComponent(id) + '/apply', {}); },
    withdraw: function (id) { return call('POST', '/api/applications/' + encodeURIComponent(id) + '/withdraw', {}); },
    myApplications: function () { return call('GET', '/api/applications'); },
    employerJobs: function () { return call('GET', '/api/employer/jobs'); },
    employerApplicants: function (id) { return call('GET', '/api/employer/jobs/' + encodeURIComponent(id) + '/applicants'); },
    employerShortlisted: function () { return call('GET', '/api/employer/shortlisted'); },
    shortlist: function (appId) { return call('POST', '/api/employer/applications/' + encodeURIComponent(appId) + '/shortlist', {}); },
    accept: function (appId) { return call('POST', '/api/employer/applications/' + encodeURIComponent(appId) + '/accept', {}); },
    importData: function (b) { return call('POST', '/api/import', b); },
    reset: function () { return call('POST', '/api/reset', {}); }
  };
})();
