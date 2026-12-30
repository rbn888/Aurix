// Org. 10 · Escritor mínimo de .xlsx (Office Open XML) sin dependencias ni macros: texto en línea, números y fórmulas.
// ZIP sin compresión y con fecha fija, así que el archivo es idéntico en cada ejecución.
// hojas: [{ nombre, anchos:[…], filas:[[celda…]…] }], celda = 'texto' | número | {f:'SUM(B2:B4)', v:valor} | {t:'texto'} | null
// estilo de celda: {…, s:1} = negrita (cabecera), s:2 = número con 2 decimales, s:3 = número con 2 decimales en negrita,
// s:4 = fecha dd/mm/aaaa, s:5 = mes mm/aaaa. {d:'AAAA-MM-DD'} escribe una FECHA real (número de serie de Excel), no texto.
// A24 · validaciones por hoja: h.validaciones = [{rango:'B2:B101', lista:['Aportación','Retirada']} | {rango:'A2:A101', fecha:true}].

const crcTabla = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = crcTabla[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const col = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

function zip(archivos) {
  const enc = new TextEncoder(), partes = [], central = [];
  let pos = 0;
  for (const [nombre, contenido] of archivos) {
    const n = enc.encode(nombre), d = enc.encode(contenido), crc = crc32(d);
    const cab = Buffer.alloc(30); cab.writeUInt32LE(0x04034b50, 0); cab.writeUInt16LE(20, 4); cab.writeUInt16LE(0x0800, 6); cab.writeUInt16LE(0, 8);
    cab.writeUInt16LE(0, 10); cab.writeUInt16LE(0x5d21, 12); cab.writeUInt32LE(crc, 14); cab.writeUInt32LE(d.length, 18); cab.writeUInt32LE(d.length, 22); cab.writeUInt16LE(n.length, 26);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(0, 12); cen.writeUInt16LE(0x5d21, 14); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(d.length, 20); cen.writeUInt32LE(d.length, 24); cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(pos, 42);
    partes.push(cab, n, d); central.push(cen, n); pos += 30 + n.length + d.length;
  }
  const tam = central.reduce((s, b) => s + b.length, 0), fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(archivos.length, 8); fin.writeUInt16LE(archivos.length, 10); fin.writeUInt32LE(tam, 12); fin.writeUInt32LE(pos, 16);
  return Buffer.concat([...partes, ...central, fin]);
}

const serie = iso => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5;
function celda(v, ref) {
  if (v === null || v === undefined || v === '') return '';
  let o = typeof v === 'object' ? v : (typeof v === 'number' ? { v } : { t: v });
  if (o.d) o = { ...o, v: serie(o.d) };
  if (o.s && o.v === undefined && o.f === undefined && o.t === undefined) return '<c r="' + ref + '" s="' + o.s + '"/>';   // celda vacía con formato (fecha al teclear)
  const s = o.s ? ' s="' + o.s + '"' : '';
  if (o.f) return '<c r="' + ref + '"' + s + '><f>' + xml(o.f) + '</f>' + (typeof o.v === 'number' ? '<v>' + o.v + '</v>' : '') + '</c>';
  if (typeof o.v === 'number') return '<c r="' + ref + '"' + s + '><v>' + o.v + '</v></c>';
  return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xml(o.t) + '</t></is></c>';
}

export function libro(hojas) {
  // Los estilos de fecha solo se escriben si el libro los usa: así los libros ya publicados quedan idénticos byte a byte.
  const conFechas = hojas.some(h => h.filas.some(f => f.some(c => c && typeof c === 'object' && (c.s === 4 || c.s === 5 || c.d))));
  const hoja = h => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    (h.anchos ? '<cols>' + h.anchos.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' : '') +
    '<sheetData>' + h.filas.map((f, r) => '<row r="' + (r + 1) + '">' + f.map((v, c) => celda(v, col(c) + (r + 1))).join('') + '</row>').join('') + '</sheetData>' +
    (h.validaciones ? '<dataValidations count="' + h.validaciones.length + '">' + h.validaciones.map(x => x.lista
      ? '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="' + x.rango + '"><formula1>"' + xml(x.lista.join(',')) + '"</formula1></dataValidation>'
      : '<dataValidation type="date" operator="greaterThan" allowBlank="1" showErrorMessage="1" errorTitle="Fecha" error="Escribe una fecha, por ejemplo 15/01/2027." sqref="' + x.rango + '"><formula1>1</formula1></dataValidation>').join('') + '</dataValidations>' : '') + '</worksheet>';
  const estilos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    (conFechas ? '<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="mm/yyyy"/></numFmts>' : '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>') +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + (conFechas ? 6 : 4) + '"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
    (conFechas ? '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' : '') + '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      hojas.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      hojas.map((h, i) => '<sheet name="' + xml(h.nombre) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      hojas.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (hojas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', estilos],
    ...hojas.map((h, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', hoja(h)]),
  ]);
}
