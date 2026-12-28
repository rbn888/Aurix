(function () {
  'use strict';
  // The URL survives OTP retries and reloads. No browser storage is needed.
  //
  // v1 (herramientas): sin cambios — `utm_source=herramientas` + `from` del catálogo cerrado.
  // v2 (AUR-008): portada y enlaces externos. Guarda por separado la campaña de origen (utm_*) y el botón
  // pulsado en la portada (`cta`, lista cerrada). Valores en minúsculas [a-z0-9_-] de hasta 40 caracteres:
  // nada de URL completas, correos, IP, códigos, importes ni posiciones. Último contacto atribuible de la
  // visita; el primer contacto no se guarda (exigiría almacenar en el dispositivo).
  var CTAS = ['hero', 'plans_annual', 'plans_monthly', 'plans_free', 'final', 'footer', 'demo', 'plans_premium'];   // A09-03 · portada V3: escenario y «Consultar planes»
  function clean(v) { if (/[@:\/]/.test(String(v || ''))) return null; v = String(v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40); return v || null; }
  window.aurixSignupMetadata = function (lang) {
    var data = { lang: lang === 'en' ? 'en' : 'es' };
    try {
      var query = new URLSearchParams(location.search);
      var slug = query.get('from');
      if (query.get('utm_source') === 'herramientas' &&
          Array.isArray(window.AURIX_SEO_RESOURCES) &&
          window.AURIX_SEO_RESOURCES.indexOf(slug) !== -1) {
        data.acquisition = { channel: 'herramientas', resource: slug, version: 1 };
        return data;
      }
      // Una herramienta abierta desde una campaña externa (p. ej. X) conserva esa campaña y dice por qué
      // herramienta entró (`via=herramientas` + `from`), sin sustituir la fuente por «herramientas».
      if (query.get('via') === 'herramientas') {
        var r = { channel: 'herramientas', version: 2 };
        if (Array.isArray(window.AURIX_SEO_RESOURCES) && window.AURIX_SEO_RESOURCES.indexOf(slug) !== -1) r.resource = slug;
        ['source', 'medium', 'campaign', 'content'].forEach(function (k) { var v = clean(query.get('utm_' + k)); if (v) r[k] = v; });
        data.acquisition = r;
        return data;
      }
      var cta = clean(query.get('cta'));
      if (CTAS.indexOf(cta) === -1) cta = null;
      var src = clean(query.get('utm_source'));
      if (cta || src) {
        var a = { channel: cta ? 'landing' : 'external', version: 2 };
        if (cta) a.cta = cta;
        if (src) a.source = src;
        ['medium', 'campaign', 'content'].forEach(function (k) { var v = clean(query.get('utm_' + k)); if (v) a[k] = v; });
        data.acquisition = a;
      }
    } catch (_) {}
    return data;
  };
})();
