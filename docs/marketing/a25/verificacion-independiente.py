"""A25 · Verificación independiente (Python + Decimal, sin el código JS) de las tablas de ejemplo y de la usura de enero.
Lee el HTML generado y compara cada cifra mostrada con el cálculo propio. Uso: python3 -I verificacion-independiente.py <landing>"""
import re, sys, html
from decimal import Decimal as D, getcontext, ROUND_HALF_UP
getcontext().prec = 50
L = sys.argv[1]
ok = fallos = 0

def tabla(ruta):
    h = open(f'{L}/{ruta}/index.html', encoding='utf-8').read()
    s = re.search(r'<section class="compara">([\s\S]*?)</section>', h).group(1)
    filas = [[html.unescape(re.sub(r'<[^>]+>', '', c)).strip() for c in re.findall(r'<t[hd][^>]*>([\s\S]*?)</t[hd]>', f)] for f in re.findall(r'<tr>([\s\S]*?)</tr>', s)]
    return filas[1:]

def num(t):
    t = re.sub(r'[^\d,.\-−]', '', t).replace('−', '-')
    if ',' in t and '.' in t:   # es-MX/es-PE usan coma de miles y punto decimal; es-CO/es-CL/es al revés
        t = t.replace(',', '') if t.rfind('.') > t.rfind(',') else t.replace('.', '').replace(',', '.')
    elif ',' in t: t = t.replace(',', '.') if len(t.split(',')[-1]) != 3 else t.replace(',', '')
    elif t.count('.') > 1 or (t.count('.') == 1 and len(t.split('.')[-1]) == 3): t = t.replace('.', '')
    return D(t)

def cmp(nombre, mostrado, esperado, dec):
    global ok, fallos
    e = esperado.quantize(D(1).scaleb(-dec), rounding=ROUND_HALF_UP)
    if num(mostrado) == e: ok += 1
    else: fallos += 1; print('FALLO', nombre, mostrado, '≠', e)

def tir(neto, pago, n):   # tasa mensual que iguala el valor actual de las cuotas con lo recibido (bisección en Decimal)
    lo, hi = D('-0.99'), D(1)
    for _ in range(200):
        r = (lo + hi) / 2
        va = pago * n if r == 0 else pago * (1 - (1 + r) ** -n) / r
        lo, hi = (r, hi) if va > neto else (lo, r)
    return (lo + hi) / 2

for ruta, casos, anual in [('cl/calculadoras/cae-credito-consumo', [(2000000, 100000, 24), (1950000, 100000, 24), (2000000, 72000, 36)], lambda r: 12 * r),
                           ('pe/calculadoras/tcea-prestamo-cuotas-fijas', [(5000, 460, 12), (4900, 460, 12), (5000, 255, 24)], lambda r: (1 + r) ** 12 - 1),
                           ('mx/calculadoras/cat-credito-cuotas-fijas', [(10000, 980, 12), (9700, 980, 12), (10000, 690, 18)], lambda r: (1 + r) ** 12 - 1)]:
    dec = 0 if ruta.startswith('cl') else 2
    for fila, (neto, pago, n) in zip(tabla(ruta), casos):
        neto, pago = D(neto), D(pago)
        cmp(ruta + ' tasa', fila[1], 100 * anual(tir(neto, pago, n)), 2)
        cmp(ruta + ' total', fila[2], pago * n, dec)
        cmp(ruta + ' costo', fila[3], pago * n - neto, dec)

for fila, tea in zip(tabla('pe/conversores/convertir-tea-a-tem'), [12, 20, 40]):
    tem = (1 + D(tea) / 100) ** (D(1) / 12) - 1
    cmp('tem', fila[1], 100 * tem, 2); cmp('tea/12', fila[2], D(tea) / 12, 2)
assert ((1 + D('0.009489')) ** 12 - 1).quantize(D('0.0001')) == D('0.1200')   # la comprobación del texto

for fila, (b, dp, bc, dc) in zip(tabla('co/calculadoras/prima-de-servicios-y-cesantias'), [(2222000, 180, 2222000, 360), (2222000, 90, 2222000, 90), (4000000, 180, 4000000, 360)]):
    ces = D(bc) * dc / 360
    cmp('prima', fila[1], D(b) * dp / 360, 2); cmp('cesantías', fila[2], ces, 2); cmp('intereses', fila[3], ces * dc / 360 * D('0.12'), 2)
assert 1927746 + 294254 == 2222000 and 2 * 1927746 == 3855492

for fila, (sueldo, otros, entrada) in zip(tabla('es/calculadoras/coche-segun-sueldo'), [(2000, 1400, 4000), (2000, 1750, 4000), (2000, 1400, 8000)]):
    disp = max(D(0), min(D(400), D(sueldo - otros)) - 150); i = D(7) / 1200
    fin = disp * (1 - (1 + i) ** -48) / i
    cmp('cuota disponible', fila[1], disp, 2); cmp('precio máximo', fila[2], entrada + fin, 2)

# Usura de enero de 2027: 1,5 × 18,93 (Res. SFC 2148 de 2026, art. 1) redondeado a 2 decimales, la misma regla que da el
# máximo publicado de diciembre (1,5 × 19,51 = 29,265 → 29,27)
q = lambda x: x.quantize(D('0.01'), rounding=ROUND_HALF_UP)
assert q(D('1.5') * D('19.51')) == D('29.27') and q(D('1.5') * D('18.93')) == D('28.40')
h = re.sub(r'\s', ' ', html.unescape(open(f'{L}/co/fiscalidad/tasa-usura-consumo-diciembre-2026/index.html', encoding='utf-8').read()))
assert '18,93 % EA' in h and '28,40 % EA' in h; ok += 1
dd = dict(re.findall(r'<dt>([^<]+)</dt><dd>([^<]+)</dd>', h))
cmp('margen enero (25 %)', dd['Margen hasta el máximo de enero (negativo si lo supera)'], D('28.40') - 25, 2)
cmp('margen diciembre (25 %)', dd['Margen hasta el máximo de diciembre'], D('29.27') - 25, 2)
cmp('mensual enero', dd['Equivalente mensual vencido del máximo de enero'], 100 * ((1 + D('0.284')) ** (D(1) / 12) - 1), 2)
print(f'verificación independiente A25: {ok}/{ok + fallos} cifras iguales')
sys.exit(1 if fallos else 0)
