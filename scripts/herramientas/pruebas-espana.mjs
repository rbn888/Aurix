import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import paginas from './espana.mjs';
import {cuota, futuro} from '../../landing/herramientas/assets/calculo.mjs';

const porId=new Map(paginas.flatMap(p=>p.ids.map(id=>[id,p])));
function resultados(id,...datos) {
  return porId.get(id).calcular(...datos).map(([,valor])=>valor);
}
function aproxima(real,esperado,margen=1e-7) {
  assert.ok(Math.abs(real-esperado)<margen, `Esperado ${esperado}, obtenido ${real}`);
}

test('cada simulador funciona en aislamiento con los valores que aparecen en la página',()=>{
  for(const ficha of paginas.filter(p=>p.calcular)) {
    const calcular=runInNewContext('('+ficha.calcular.toString()+')',{cuota,futuro});
    const datos=ficha.campos.map(([nombre,valor,min,max,paso,opciones])=>{
      assert.ok(nombre && min<=valor && valor<=max && paso>0);
      if(opciones) assert.ok(opciones[valor-min]);
      return valor;
    });
    const filas=calcular(...datos);
    assert.ok(filas.length>0, ficha.slug);
    for(const [etiqueta,valor,unidad] of filas) assert.ok(etiqueta && Number.isFinite(valor) && unidad, ficha.slug);
  }
});

test('cuotas y amortización separan principal, intereses y plazo',()=>{
  assert.deepEqual(resultados('H1',12000,0,1),[1000,0,1000,0]);
  aproxima(resultados('H1',180000,3,25)[1],450);
  assert.deepEqual(resultados('H2',2000,800,30,3,15),[0,0,1200]);
  assert.deepEqual(resultados('H3',200000,210000,6,0,2000),[14600,12600,214600]);
  assert.deepEqual(resultados('H4',200000,80,15000,39000,1000).map(Math.round),[55000,40000,16000,16]);
  const [mensual,ahorro,meses,ahorroPlazo]=resultados('H5',12000,0,12,1000);
  aproxima(mensual,11000/12);
  aproxima(ahorro,0);
  assert.equal(meses,1); aproxima(ahorroPlazo,0);
  assert.deepEqual(resultados('H5',12000,0,12,12000),[0,0,12,0]);
  assert.throws(()=>resultados('H5',200,3,12,201));
  assert.deepEqual(resultados('H6',12000,0,10,0),[12000,12000,0,100]);
  aproxima(resultados('H7',12000,10,3,2,1)[2],0);
  assert.deepEqual(resultados('H8',120000,120000,0,10,12,800,2000,1000,0),[14000,115200,-101200,0]);
  assert.deepEqual(resultados('H15',100000,10000,1000,11,2200,500),[12,8,2800]);
});

test('costes de crédito, vehículos y deuda',()=>{
  assert.deepEqual(resultados('P1',12000,0,12),[1000,0,12000]);
  aproxima(resultados('P2',1200,0,1,100,0)[0],100*((1200/1100)**12-1));
  assert.deepEqual(resultados('P2',1200,0,12,0,0),[0,100,0]);
  assert.throws(()=>resultados('P2',10000,5,12,10000,0));
  aproxima(resultados('E1',12,12)[0],12.682503013197);
  assert.deepEqual(resultados('P3',14000,1000,100,1000,12,500,0),[13600,14000,-400,13600]);
  assert.deepEqual(resultados('P4',2000,1600,450,100,3000,0,48),[17400,300,14400]);
  assert.deepEqual(resultados('P5',5,10000,24000,12000,18,.2,600,20000,9000,6,1.5,700),[16800,19000,-2200]);
  assert.deepEqual(resultados('P6',48,20000,10000,2000,0,250,0),[250,250,0]);
  const [meses,intereses,total]=resultados('P10',1000,12,600,0);
  assert.equal(meses,2); aproxima(intereses,14.1); aproxima(total,1014.1);
  assert.throws(()=>resultados('P10',1000,12,10,0));
  assert.deepEqual(resultados('P11',100,0,20,0,0,0,0,0,0,5),[0,0,4,4]);
  const [aval,nieve]=resultados('P11',200,0,10,500,18,20,0,0,0,40);
  assert.ok(aval<nieve);
});

test('series históricas y costes de ahorro',()=>{
  const [equivalente]=resultados('A2',1000,2021,2025);
  aproxima(equivalente,1184.15);
  aproxima(resultados('A2',equivalente,2025,2021)[0],1000);
  const pesetas=resultados('E11',166386,1999);
  aproxima(pesetas[0],1839); aproxima(pesetas[1],1000); assert.equal(pesetas[2],83.9);
  assert.deepEqual(resultados('A4',10000,0,6,19,5),[-5,0,0]);
  aproxima(resultados('A4',10000,4,12,19,0)[0],324);
  const letra=resultados('A5',10,975,365,5,5,20);
  aproxima(letra[0],192); aproxima(letra[1],240); aproxima(letra[3],100*192/9755);
  assert.throws(()=>resultados('A5',1,995,365,0,1000,19));
  const [letras,deposito,cuenta,sobrante]=resultados('D2',10000,365,980,5,2,0,3,0);
  assert.equal(letras,195); aproxima(deposito,200); aproxima(cuenta,300); assert.equal(sobrante,200);
});

test('IRPF, pensión, salario y comparativas',()=>{
  assert.deepEqual(resultados('I2',1000,15,19,0),[688.5,150,161.5]);
  assert.deepEqual(resultados('I3',1000,30,1000,19),[150,300,150]);
  assert.deepEqual(resultados('I3',1000,15,500,10),[50,150,0]);
  assert.deepEqual(resultados('I5',1000,0,1100,0,5950),[100,20,80]);
  assert.deepEqual(resultados('I5',1000,0,950,0,10000),[-50,0,-50]);
  for(const [base,impuesto,tipo] of [[0,0,19],[6000,1140,21],[50000,10380,23],[200000,44880,27],[300000,71880,30],[400000,101880,30]]) {
    const [cuotaCalculada,,marginal]=resultados('F1',base);
    aproxima(cuotaCalculada,impuesto); aproxima(marginal,tipo);
  }
  assert.deepEqual(resultados('T1',30000,30000,15,1500,0,12),[24000,2000,4500]);
  assert.deepEqual(resultados('T3',2000,180),[1000,14000,50]);
  assert.deepEqual(resultados('T3',4000,438),[3359.60,47034.40,100]);
  assert.deepEqual(resultados('D1',10000,0.2,0,.1,12,1,0),[20,22,2]);
  const costes=resultados('F5',10000,12,500,.12,1,25,0,500,.3,.2,2);
  assert.deepEqual(costes,[35.5,1,.355]);
});

test('ITP aplica umbrales distintos y el redondeo territorial',()=>{
  const territorios=porId.get('F3').campos[0][5];
  const cuotaTerritorial=(lugar,base)=>resultados('F3',territorios.indexOf(lugar),base)[0];
  const casos=[
    ['Andalucía',200000,14000],['Aragón',500000,40750],['Asturias',480000,43200],
    ['Illes Balears',700000,59990],['Canarias',200000,13000],['Cantabria',200000,18000],
    ['Castilla y León',350000,30000],['Castilla-La Mancha',200000,18000],['Cataluña',1500000,165000],
    ['Comunitat Valenciana',1000000,90000],['Comunitat Valenciana',1300000,143000],['Extremadura',700000,63800],
    ['Galicia',200000,16000],['Comunidad de Madrid',200000,12000],['Región de Murcia',200000,15500],
    ['Navarra',200000,12000],['País Vasco (Álava, Bizkaia y Gipuzkoa)',200000,8000],['La Rioja',200000,14000],
    ['Ceuta',200000,6000],['Melilla',200000,6000]
  ];
  for(const [lugar,base,esperado] of casos) aproxima(cuotaTerritorial(lugar,base),esperado);
});
