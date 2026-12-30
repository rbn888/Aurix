# v956 · A5 — dos pruebas largas rozaban el corte de 300 s del gate

Revisado el 30-12-2026 con perfil de CPU (`node --cpu-prof`), cada una por separado, sobre `aurix/v956-candidata`.

| Prueba | Antes, a solas (carga ~20) | Causa (perfil) | Qué se ha hecho | Después |
|---|---|---|---|---|
| `AURIX-ADVANCED-INTELLIGENCE-CLOSURE` | 156,8 s reales · 132 s de CPU | El 89 % del tiempo estaba en la propia prueba: `fnSrc`/`konstSrc` recorrían los ~5 MB de `app.js` carácter a carácter en cada uno de sus 121 contextos | Se recuerda el texto extraído por nombre (mismo texto, mismas 565 aserciones). Solo cambia la prueba | **4,2 s**, 565/565 |
| `AURIX-CHART-VISUAL-CONTINUITY` | 176,6 s reales · 154 s de CPU | El 90 % del tiempo está en `app.js`: `near()` dentro de `_aurixMergeSnapshotSources` recorre todo el frontal por cada punto del servidor (O(F·B)), y la prueba usa un historial realista de 400 días | **No se toca.** `_aurixMergeSnapshotSources` está congelada byte a byte por tres certificaciones del motor del gráfico (CATEGORY-HISTORY-READER 17.3, ASSET-LEVEL-INTEGRITY 19.1 y SNAPSHOT-USER-HEALTH 22.1). Se probó una búsqueda binaria con el mismo resultado exacto en 4.200 mezclas aleatorias, que bajaba la prueba a 6,5 s, pero rompe esas congelaciones: cambiarla exige recertificar el motor del gráfico, así que no es una corrección aislada | Sin cambios: 31/31 en ~177 s a solas |

**Riesgo que queda:** con la máquina muy cargada (carga media > ~40), `CHART-VISUAL-CONTINUITY` puede superar los 300 s del gate y salir como «exit null», sin fallo de comportamiento. Mientras no se recertifique el motor, se repite a solas.

**Propuesta, si se quiere quitar el riesgo del todo:** una tarea propia de recertificación del gráfico que cambie `near()` por la búsqueda binaria ya probada, con la equivalencia aleatoria como prueba, y actualice las tres huellas. También acortaría el cálculo real del gráfico con historiales largos.
