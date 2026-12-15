// AURIX · INFORME MENSUAL DEL DÍA 27 — PLANTILLA (BORRADOR para el visto bueno del founder, 15-12-2026)
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Correo HTML seguro para clientes de email: tablas, estilos en línea, fuentes del sistema, sin JS, sin
// imágenes remotas ni animaciones. Misma paleta y estructura que la plantilla base de Aurix
// (email/aurix-base-template.html), con el dorado de Premium en los rótulos.
//
// TONO: un amigo que sabe de finanzas, no un asesor. Cuenta lo que pasó con TUS datos, normaliza la
// volatilidad y nunca dice qué comprar, vender o promediar. Las frases salen de PATRONES elegidos por
// signos y hechos certificados (como el informe semanal); esta plantilla sólo las coloca.
//
// render(data) → HTML. `data` lo construirá el envío del día 27 con la MISMA fórmula de rentabilidad que la
// app (pendiente: módulo único + revisión financiera). Aquí sólo se maquetan cifras ya certificadas.

const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = { bg: '#030712', card: '#080D18', line: 'rgba(38,132,255,0.16)', blue: '#2684FF', soft: '#8FB3FF',
  gold: '#E6C480', text: '#E8EEF7', body: '#C7D3E3', muted: '#9FB0C7', dim: '#7E8CA3', up: '#6FD6A0', down: '#FF9A85' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tone = v => v > 0 ? C.up : v < 0 ? C.down : C.text;

function section(label, inner) {
  return `
          <tr><td class="ax-pad" style="padding:0 40px;"><div style="height:1px; line-height:1px; font-size:0; background:${C.line};">&nbsp;</div></td></tr>
          <tr>
            <td class="ax-pad" style="padding:26px 40px 6px 40px; font-family:${F};">
              <div style="font-size:11px; font-weight:800; letter-spacing:2.4px; text-transform:uppercase; color:${C.gold}; margin:0 0 12px 0;">${esc(label)}</div>
              ${inner}
            </td>
          </tr>`;
}
const p = (txt, extra = '') => `<p style="margin:0 0 14px 0; font-family:${F}; font-size:16px; line-height:1.65; color:${C.body}; ${extra}">${txt}</p>`;

function kpis(k) {
  const cell = (label, value, sub, color) => `
                <td class="ax-kpi" valign="top" width="33%" style="padding:16px 14px; border-radius:12px; background:rgba(38,132,255,0.07); border:1px solid rgba(38,132,255,0.18);">
                  <div style="font-family:${F}; font-size:11px; font-weight:700; letter-spacing:1.4px; text-transform:uppercase; color:${C.muted};">${esc(label)}</div>
                  <div style="font-family:${F}; font-size:24px; line-height:1.2; font-weight:800; color:${color || '#FFFFFF'}; margin-top:6px; white-space:nowrap;">${esc(value)}</div>
                  <div style="font-family:${F}; font-size:12.5px; line-height:1.45; color:${C.dim}; margin-top:4px;">${esc(sub)}</div>
                </td>`;
  return `
          <tr>
            <td class="ax-pad" style="padding:8px 40px 26px 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate; border-spacing:8px 0;">
                <tr>${k.map(x => cell(x.label, x.value, x.sub, x.color)).join('<td class="ax-gap" width="0" style="font-size:0;">&nbsp;</td>')}</tr>
              </table>
            </td>
          </tr>`;
}
function ledger(rows) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 16px 0;">
    ${rows.map((r, i) => `<tr>
      <td style="padding:11px 0; font-family:${F}; font-size:15px; color:${r.strong ? '#FFFFFF' : C.body}; font-weight:${r.strong ? 700 : 400}; ${i ? `border-top:1px solid ${C.line};` : ''}">${esc(r.label)}</td>
      <td align="right" style="padding:11px 0; font-family:${F}; font-size:15px; font-weight:700; white-space:nowrap; color:${r.color || '#FFFFFF'}; ${i ? `border-top:1px solid ${C.line};` : ''}">${esc(r.value)}</td>
    </tr>`).join('')}
  </table>`;
}
function bars(rows) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 14px 0;">
    ${rows.map(r => `<tr><td style="padding:0 0 14px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="font-family:${F}; font-size:15px; font-weight:650; color:${C.text};">${esc(r.label)}</td>
        <td align="right" style="font-family:${F}; font-size:15px; white-space:nowrap; color:${C.muted};">${esc(r.a)} <span style="color:${C.soft};">&rarr;</span> <b style="color:#FFFFFF;">${esc(r.b)}</b></td>
      </tr></table>
      <div style="height:8px; border-radius:8px; background:rgba(165,196,255,0.10); margin-top:7px; overflow:hidden;">
        <div style="height:8px; width:${Math.max(1, Math.min(100, r.bn)).toFixed(1)}%; border-radius:8px; background:${C.blue};"></div>
      </div></td></tr>`).join('')}
  </table>`;
}
function movers(rows) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
    ${rows.map((r, i) => `<tr>
      <td style="padding:10px 0; font-family:${F}; font-size:15px; color:${C.text}; ${i ? `border-top:1px solid ${C.line};` : ''}">${esc(r.name)} <span style="font-size:12px; font-weight:700; letter-spacing:.5px; color:${C.dim};">${esc(r.ticker)}</span></td>
      <td align="right" style="padding:10px 0; font-family:${F}; font-size:15px; font-weight:700; white-space:nowrap; color:${tone(r.pctN)}; ${i ? `border-top:1px solid ${C.line};` : ''}">${esc(r.pct)}</td>
    </tr>`).join('')}
  </table>`;
}

export function render(d) {
  const sections = [
    section(d.labels.money, ledger(d.ledger) + d.money.map(t => p(esc(t))).join('')),
    d.movers ? section(d.labels.movers, (d.moversNote ? p(esc(d.moversNote), 'font-size:13px; color:#7E8CA3;') : '') + movers(d.movers) + p(esc(d.moversText))) : '',
    section(d.labels.alloc, bars(d.alloc) + (d.allocText ? p(esc(d.allocText)) : '')),
    section(d.labels.acts, d.acts.map(t => p(esc(t))).join('')),
    d.cash ? section(d.labels.cash, p(esc(d.cash))) : '',
    section(d.labels.note, d.note.map(t => p(esc(t), 'color:#E8EEF7;')).join('')),
  ].join('');
  return `<!DOCTYPE html>
<html lang="${d.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark light">
  <title>${esc(d.subject)}</title>
  <style>
    body { margin:0 !important; padding:0 !important; width:100% !important; background:${C.bg}; }
    @media only screen and (max-width:620px) {
      .ax-container { width:100% !important; border-radius:0 !important; }
      .ax-pad { padding-left:22px !important; padding-right:22px !important; }
      .ax-kpi { display:block !important; width:auto !important; margin:0 0 8px 0 !important; }
      .ax-gap { display:none !important; }
      .ax-cta { display:block !important; text-align:center !important; }
      .ax-h1 { font-size:26px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background:${C.bg}; -webkit-text-size-adjust:100%;">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all; font-size:1px; line-height:1px; color:${C.bg};">${esc(d.preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  ${d.draftBanner ? `<div style="font-family:${F}; font-size:13px; text-align:center; padding:10px; color:#0b1222; background:${C.gold};">${esc(d.draftBanner)}</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg};">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" class="ax-container" width="600" cellpadding="0" cellspacing="0" border="0"
             style="width:600px; max-width:600px; background:${C.card}; border:1px solid rgba(230,196,128,0.35); border-radius:16px; overflow:hidden;">
        <tr><td style="height:3px; line-height:3px; font-size:0; background:linear-gradient(90deg, rgba(230,196,128,0), ${C.gold}, rgba(230,196,128,0));">&nbsp;</td></tr>
        <tr>
          <td class="ax-pad" style="padding:30px 40px 0 40px; font-family:${F};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="font-size:20px; font-weight:800; letter-spacing:4px; color:#FFFFFF;">AURIX</td>
              <td align="right" style="font-size:11px; font-weight:800; letter-spacing:2.4px; text-transform:uppercase; color:${C.gold};">${esc(d.labels.eyebrow)}</td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td class="ax-pad" style="padding:26px 40px 4px 40px; font-family:${F};">
            <h1 class="ax-h1" style="margin:0; font-size:30px; line-height:1.2; font-weight:800; letter-spacing:-0.3px; color:#FFFFFF;">${esc(d.title)}</h1>
            <div style="margin-top:8px; font-size:14px; color:${C.muted};">${esc(d.period)}</div>
          </td>
        </tr>
        <tr>
          <td class="ax-pad" style="padding:22px 40px 8px 40px;">
            ${p(esc(d.greeting), 'color:#FFFFFF; font-weight:650;')}
            ${d.intro.map(t => p(esc(t))).join('')}
          </td>
        </tr>
        ${kpis(d.kpis)}
        ${sections}
        <tr>
          <td class="ax-pad" style="padding:20px 40px 30px 40px; font-family:${F};">
            <a class="ax-cta" href="${esc(d.ctaUrl)}" target="_blank" rel="noopener noreferrer"
               style="display:inline-block; background:${C.blue}; color:#FFFFFF; font-size:16px; font-weight:700; text-decoration:none; padding:15px 28px; border-radius:12px;">${esc(d.cta)}</a>
            <div style="margin-top:22px; font-size:15px; line-height:1.6; color:${C.body};">${esc(d.signoff)}<br><b style="color:#FFFFFF;">${esc(d.team)}</b></div>
          </td>
        </tr>
        <tr><td class="ax-pad" style="padding:0 40px;"><div style="height:1px; line-height:1px; font-size:0; background:${C.line};">&nbsp;</div></td></tr>
        <tr>
          <td class="ax-pad" style="padding:20px 40px 28px 40px; font-family:${F}; font-size:12.5px; line-height:1.6; color:${C.dim};">
            ${esc(d.legal)}<br><br>
            <a href="${esc(d.unsubscribeUrl)}" style="color:${C.soft}; text-decoration:underline;">${esc(d.unsubscribe)}</a>
            <br><span style="color:#4A566B;">&copy; ${esc(d.year)} Aurix</span>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
