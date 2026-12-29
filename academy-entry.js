// Aurix Academy · entrada en la app.
// Añade «Academy» a la cabecera de escritorio y al menú de cuenta. Abre el escaparate público de la
// academia (catálogo con precios, todavía sin venta). En local abre la demo de la plataforma.
(function () {
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  // La academia vive en el mismo dominio que la app (/academy/): comparte la sesión y no pide volver a entrar.
  var url = window.AURIX_ACADEMY_URL || (local ? 'http://127.0.0.1:8780/#/cursos' : '/academy/');
  var abrir = function (e) { e.preventDefault(); if (local) window.open(url, '_blank', 'noopener'); else location.href = url; };

  var css = document.createElement('style');
  css.textContent =
    '.header-tab--academy{display:inline-flex;align-items:center;gap:7px;text-decoration:none}' +
    '.academy-chip{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:2px 7px;border-radius:99px;background:rgba(74,130,240,.16);color:#9db9ff}' +
    '.menu-item--academy{display:flex;align-items:center;justify-content:space-between;gap:10px;text-decoration:none}';
  document.head.appendChild(css);

  // A17M · L2 — textos del diccionario de la app (ES «Academia» · «NUEVO», EN «Academy» · «NEW»); `data-i18n` hace
  // que applyI18n los repinte al cambiar de idioma. Sin diccionario (no debería ocurrir) se queda el texto en español.
  var tx = function (k, d) { try { var v = T[lang][k]; return typeof v === 'string' ? v : d; } catch (_) { return d; } };
  var etiqueta = function () { return '<span data-i18n="academyTab">' + tx('academyTab', 'Academia') + '</span> <span class="academy-chip" data-i18n="academyNew">' + tx('academyNew', 'Nuevo') + '</span>'; };
  var poner = function () {
    var tabs = document.getElementById('headerTabs');
    if (tabs && !tabs.querySelector('.header-tab--academy')) {
      var a = document.createElement('a');
      a.className = 'header-tab header-tab--academy';
      a.href = url;
      a.innerHTML = etiqueta();
      a.addEventListener('click', abrir);
      tabs.appendChild(a);
    }
    var menu = document.getElementById('menuPanel');
    var div = menu && menu.querySelector('.menu-divider');
    if (div && !menu.querySelector('.menu-item--academy')) {
      var m = document.createElement('a');
      m.className = 'menu-item menu-item--academy';
      m.setAttribute('role', 'menuitem');
      m.href = url;
      m.innerHTML = etiqueta();
      m.addEventListener('click', abrir);
      div.insertAdjacentElement('afterend', m);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poner); else poner();
})();
