'use strict';
// AURIX-BOOT-CONSOLE-harness — v876 · P1-23: el save() de la carga no lanza
// «Cannot access 'DERIVED_FINANCIAL_STATE' before initialization».
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n); } };
console.log('AURIX-BOOT-CONSOLE — v876 · P1-23\n');
const iVar = app.indexOf('var _aurixDerivedStateInit = false;'), iSave = app.indexOf('function save(context) {'),
      iConst = app.indexOf('const DERIVED_FINANCIAL_STATE = {'), iSet = app.indexOf('_aurixDerivedStateInit = true;');
ok('a la bandera es `var` y está declarada antes de save()', iVar > 0 && iVar < iSave);
ok('b se activa justo tras declarar el estado derivado', iSet > iConst && app.slice(iConst, iSet).split('\n};').length === 2);
ok('c save() sólo recalcula con el estado ya declarado', /if \(_aurixDerivedStateInit === true && typeof recomputeDerivedFinancialState === 'function'\) \{\n      try \{ recomputeDerivedFinancialState\('mutation-sync'\); \}/.test(app));
console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
