(function () {
  'use strict';
  // The URL survives OTP retries and reloads. No browser storage is needed.
  window.aurixSignupMetadata = function (lang) {
    var data = { lang: lang === 'en' ? 'en' : 'es' };
    try {
      var query = new URLSearchParams(location.search);
      var slug = query.get('from');
      if (query.get('utm_source') === 'herramientas' &&
          Array.isArray(window.AURIX_SEO_RESOURCES) &&
          window.AURIX_SEO_RESOURCES.indexOf(slug) !== -1) {
        data.acquisition = { channel: 'herramientas', resource: slug, version: 1 };
      }
    } catch (_) {}
    return data;
  };
})();
