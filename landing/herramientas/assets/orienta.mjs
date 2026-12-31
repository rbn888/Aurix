// Noche 30-12 · Marketing · «¿Por dónde empiezo?». Sin este script todo funciona (son <details> nativos); aquí solo:
// 1) Escape cierra la situación abierta (o la entrada) y devuelve el foco a su resumen;
// 2) al volver atrás se recupera qué situación estaba abierta, con el mismo mecanismo que el buscador (el historial
//    de esta pestaña: nunca la dirección ni el almacenamiento, y nunca un importe).
// Si algo falla aquí, se queda en silencio: el catálogo y los enlaces siguen funcionando.
try {
  const raiz = document.querySelector('.ori');
  if (raiz) {
    const sits = [...raiz.querySelectorAll('.ori-sit')];
    const guardar = () => {
      const abierta = sits.find(d => d.open)?.dataset.ori || '';
      const entrada = !!raiz.querySelector('.ori-entrada[open], .ori-todas[open]');
      try { history.replaceState({ ...(history.state || {}), orienta: { abierta, entrada } }, ''); } catch {}
    };
    // Una sola situación abierta a la vez también donde <details name> no existe.
    sits.forEach(d => d.addEventListener('toggle', () => {
      if (d.open) sits.forEach(o => { if (o !== d && o.open) o.open = false; });
      guardar();
    }));
    raiz.querySelectorAll('.ori-entrada, .ori-todas').forEach(d => d.addEventListener('toggle', guardar));
    raiz.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const d = e.target.closest('details[open]');
      if (!d || !raiz.contains(d)) return;
      d.open = false;
      d.querySelector(':scope > summary')?.focus();
      e.preventDefault();
    });
    const previo = history.state?.orienta;
    if (previo) {
      const s = sits.find(d => d.dataset.ori === previo.abierta);
      if (previo.entrada || s) raiz.querySelectorAll('.ori-entrada, .ori-todas').forEach(d => { if (!s || d.contains(s) || previo.entrada) d.open = true; });
      if (s) s.open = true;
    }
  }
} catch {}
