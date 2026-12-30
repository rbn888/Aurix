import assert from 'node:assert/strict';
import test from 'node:test';
import patrimonio from './patrimonio.mjs';
import {cuota, futuro, mostrar} from '../../landing/herramientas/assets/calculo.mjs';
import {proyectar} from '../../landing/herramientas/assets/simulador.mjs';

const resolver = (id, ...datos) => patrimonio.find(p => p.ids.includes(id)).calcular(...datos);
const moneda = (importe, divisa) => new Intl.NumberFormat('es', {
  style:'currency', currency:divisa, currencyDisplay:'code'
}).format(importe);
function cerca(real, esperado) {
  assert.ok(Math.abs(real-esperado) <= 1e-10*Math.max(1,Math.abs(esperado)), `${real} frente a ${esperado}`);
}

// Combinaciones imposibles que una ficha rechaza A PROPÓSITO, con su mensaje (no un cálculo roto).
const imposibles = {'peso-inversion-cartera': /no puede valer más que la cartera completa/, 'coste-total-dos-prestamos': /no te dan el mismo importe/,
  // A08-05 · «Solo aportar» rechaza a propósito un objetivo extremo inalcanzable y una cartera vacía sin aportación.
  'rebalanceo-dos-activos': /No se puede alcanzar solo aportando|Escribe el valor/};
for (const ficha of patrimonio.filter(f => f.calcular)) {   // A22 · el interés compuesto es un simulador propio (simulador.test.mjs)
  test(ficha.slug+' admite el ejemplo y las combinaciones de extremos declarados', () => {
    const probar = datos => {
      let filas;
      try { filas = ficha.calcular(...datos); }
      catch (e) { if (imposibles[ficha.slug]?.test(e.message)) return; throw e; }
      for (const [etiqueta,valor,unidad] of filas) {
        assert.ok(Number.isFinite(valor), etiqueta+' con '+datos);
        assert.ok(mostrar(valor,unidad,'CLP','es-CL').length > 0);
      }
    };
    probar(ficha.campos.map(c => c[1]));
    for (let caso=0; caso<2**ficha.campos.length; caso++) {
      probar(ficha.campos.map((c,i) => caso & (1<<i) ? c[3] : c[2]));
    }
  });
}

test('el ahorro para una meta cubre el importe hasta el último céntimo o peso', () => {
  const [,importe,unidad] = resolver('A11',100,0,3,0)[0];
  assert.equal(mostrar(importe,unidad,'EUR'),moneda(33.34,'EUR'));
  assert.equal(mostrar(importe,unidad,'CLP'),moneda(34,'CLP'));
  assert.equal(mostrar(30.000000000000004,unidad,'EUR'),moneda(30,'EUR'));
  assert.equal(resolver('A11',100,110,3,0)[0][1],0);
  const objetivo=20000, plazo=60, inicial=3000;
  const aporte=resolver('A11',objetivo,inicial,plazo,4)[0][1];
  cerca(futuro(inicial,aporte,.04,plazo),objetivo);
});

test('el CAGR extremo conserva la variación total y expresa la tasa en notación científica', () => {
  const [anual,total] = resolver('I7',1,10000,.01);
  assert.equal(mostrar(anual[1],anual[2]),'1 × 10^402 %');
  assert.equal(total[1],999900);
  cerca(resolver('I7',100,121,2)[0][1],10);
  assert.deepEqual(resolver('I7',100,0,1).map(f=>f[1]),[-100,-100]);
});

test('el coste por unidad conserva las fracciones y suma las cinco compras y los gastos', () => {
  const [media,total] = resolver('I8',3,10,1,10.01,2,5,4,6,1,3.55,.65);
  cerca(total[1],78.21);
  cerca(media[1],78.21/11);
  const fraccion=resolver('I8',3,10,1,10.01,0,0,0,0,0,0,0)[0];
  assert.match(mostrar(fraccion[1],fraccion[2],'CLP'),/10,0025/);
});

test('la proyección coincide con una capitalización mensual paso a paso', () => {
  for (const anual of [-.95,0,.04,1]) {
    const inicial=1000, aporte=75, meses=48;
    const mensual=(1+anual)**(1/12)-1;
    let saldo=inicial;
    for (let mes=0; mes<meses; mes++) saldo=saldo*(1+mensual)+aporte;
    cerca(futuro(inicial,aporte,anual,meses),saldo);
    cerca(proyectar({capital: inicial, aporte, tasa: anual*100, meses}).saldo,saldo);
  }
  assert.ok(futuro(1e12,0,-.95,180)>0);
  assert.equal(resolver('I1',1e12,1e12,5,0,100)[0][1],0);
  cerca(resolver('I4',100,1,0,0)[0][1],1200);
});

test('inflación, patrimonio y asignación conservan los signos y unidades acordados', () => {
  assert.equal(resolver('E15',100,120)[0][1],-20);
  assert.equal(resolver('I6',10,10)[0][1],0);
  cerca(resolver('A3',10000,0,10,1)[0][1],10000/1.1);
  cerca(resolver('A12',100)[0][1],1);
  assert.equal(resolver('E12',500,3,2500)[1][1],0);
  assert.equal(resolver('E16',100,130)[0][1],-30);
  assert.equal(resolver('E14',100,20,10)[0][1],30);
  assert.deepEqual(resolver('I9',6000,4000,50).map(f=>f[1]),[5000,-1000,1000]);
  assert.equal(resolver('T2',12000,4)[0][1],300000);
});

test('la cuota amortiza el saldo con y sin interés', () => {
  assert.equal(cuota(1200,0,12),100);
  const cuotaMensual=cuota(1200,.01,12);
  let pendiente=1200;
  for (let i=0; i<12; i++) pendiente=pendiente*1.01-cuotaMensual;
  cerca(pendiente,0);
});

test('peso de una inversión: el ejemplo del encargo y sus supuestos', () => {
  const r = (...d) => resolver('I21', ...d).map(f => f[1]);
  const [peso, cambio, pct, total] = r(12486.5, 4620, 10);
  assert.equal(mostrar(peso,'%'), '37 %');
  cerca(cambio, 462); cerca(total, 12948.5); assert.equal(mostrar(pct,'%'), '3,7 %');
  cerca(r(12486.5, 4620, -10)[3], 12024.5);
  cerca(r(12486.5, 4620, 20)[1], 924); cerca(r(12486.5, 3870, 30)[1], 1161); cerca(r(12486.5, 1500, 10)[1], 150);
  assert.deepEqual(r(12486.5, 0, 10).slice(0, 2), [0, 0]);
  cerca(r(100, 100, -100)[3], 0);
  assert.throws(() => r(100, 100.01, 0), /no puede valer más que la cartera completa/);
});

test('dos préstamos: coste en dinero, cuota más baja que cuesta más, pago final sin contarlo dos veces', () => {
  const r = (...d) => resolver('D20', ...d).map(f => f[1]);
  // Orden de los campos: importe A, importe B, cuota A, cuota B, cuotas A, cuotas B, gastos A, gastos B, final A, final B
  assert.deepEqual(r(10000,10000, 320,260, 36,48, 200,100, 0,0), [1720,2580,11720,12580,860]);
  assert.deepEqual(r(10000,10000, 250,300, 36,36, 0,0, 1500,0), [500,800,10500,10800,300]);   // pago final una vez
  assert.deepEqual(r(10000,10000, 300,300, 36,36, 0,0, 0,0).slice(0,2), [800,800]);
  assert.throws(() => r(10000,9000, 320,290, 36,36, 0,0, 0,0), /no te dan el mismo importe/);
  const t = resolver('D20',10000,10000,320,260,36,48,200,100,0,0).map(f => f[0]).join(' ');
  assert.doesNotMatch(t, /TAE|anual|tasa/i);
});
