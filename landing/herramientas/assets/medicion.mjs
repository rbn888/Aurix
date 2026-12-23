// Medición A (prueba de 4 semanas, aprobada por Rubén el 23-12-2026). Vercel Hobby no admite eventos propios, así que
// el USO REAL de una herramienta se cuenta como una visita normal a su «página de resultado» (/herramientas/r/<id>/),
// que se abre una sola vez, invisible, cuando la persona obtiene un resultado válido tras escribir y deja de teclear
// 1,5 s. No sale ningún dato: ni importes, ni campos, ni identificadores; sólo la ruta del recurso.
const PATRON = /^\/herramientas\/r\/[a-z0-9-]+\/$/;
let hecho = false;
let espera = null;

export function usoReal() {
  if (hecho) return;
  clearTimeout(espera);
  espera = setTimeout(() => {
    const ruta = document.documentElement.dataset.medir;
    if (hecho || !ruta || !PATRON.test(ruta)) return;
    hecho = true;
    const marco = document.createElement('iframe');
    marco.src = ruta;
    marco.title = 'Medición de uso';
    marco.tabIndex = -1;
    marco.setAttribute('aria-hidden', 'true');
    marco.style.cssText = 'position:absolute;width:0;height:0;border:0;left:-9999px;visibility:hidden';
    document.body.append(marco);
  }, 1500);
}

// Un resultado inválido cancela la medición pendiente: sólo cuenta un resultado que se ha visto.
export function sinUso() { clearTimeout(espera); }
