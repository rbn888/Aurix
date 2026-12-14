# AURIX · Unión real entre dispositivos (diseño, 14-12-2026)

## Exigencia del founder
Cualquier usuario, en cualquier navegador o móvil, al entrar con su correo, tiene **todo** lo que registró y todos sus movimientos. Cada cuenta es independiente y se conserva «como un tesoro». Ningún dispositivo puede borrar lo de otro.

## Cómo funciona hoy (`_aurixMergePortfolio`, app.js)
La unión elige **la cartera entera** de un lado:
- si `rc > lc`, gana la remota; si `lc > rc`, gana la local y se empuja;
- con el mismo número de activos, gana la más reciente (con la guarda `_aurixRemoteLosesEconomicGround`);
- el empuje (`_flushStatePersistence` → `upsert` de `assets`/`holdings`) sustituye la fila completa.

**Fallo:** dos dispositivos con activos distintos ⇒ el que tiene más borra los del otro en el servidor.
Caso real: la pestaña web de rbn892 tiene 12 activos; el servidor (móvil) tiene 7. Si esa pestaña lee bien el servidor, gana `local-more` y los 7 del móvil desaparecen.

Hay una copia de seguridad de esa fila en `aurix-informes/copias/rbn892-user_portfolios-2026-12-14.json`.

No hay lápidas: borrar un activo lo quita del array. Por eso una unión ingenua resucitaría lo borrado.

## Propuesta (SYNC-UNION v1)
1. **Identidad de activo:** `asset.id`, que es estable y viaja con la sincronización. Si el mismo instrumento se dio de alta en dos dispositivos con ids distintos, se detecta por la identidad del instrumento (tipo + coinId / marketSymbol / ticker / isin / quilates para el oro). En ese caso se **unen sus transacciones** bajo un solo activo y nunca se suman las cantidades a ciegas.
2. **Identidad de transacción:** la huella `(ts, type, qty, price, execDate)`. La unión de transacciones es por huella, así que la misma transacción nunca se duplica. La cantidad y el coste se **recalculan desde las transacciones** con los owners que ya existen (`syncQtyFromTransactions`, `syncCostBasisFromTransactions`).
3. **Campos editables de un activo** (nombre, precio manual, divisa, renta…): ganador por campo según el `updatedAt` de ese activo (LWW por activo, nunca por cartera).
4. **Borrados con lápida:** al borrar un activo se guarda `{id, deletedAt}`. Una lápida solo gana a un activo cuyo último cambio sea anterior a `deletedAt`, así que si alguien lo modifica después en otro dispositivo, no se borra. Dónde se guardan las lápidas está pendiente de decidir; ver la pregunta 1.
5. **Empuje:** se envía la UNIÓN, nunca solo el estado local. Solo se escribe después de leer con éxito el servidor (la barrera actual se mantiene).
6. **Después de esto, y no antes:** reintento automático de la lectura remota fallida (5 s · 15 s · 30 s · 60 s) y aviso «Sin sincronizar» en el indicador de guardado existente.
7. **Recuperación de la pestaña web de rbn892:** la unión dará 12 + 7 (deduplicados por instrumento). Antes, copia de seguridad del estado local de esa pestaña.

## Preguntas para la revisión
1. ¿Dónde guardar las lápidas sin romper clientes antiguos que aún tengan en caché un bundle viejo? Opción A: columna nueva `deleted_assets jsonb` (necesita SQL del founder). Opción B: dentro de `assets`, con un `deletedAt` que los clientes viejos NO filtrarían y mostrarían.
2. Deduplicar el mismo instrumento con dos ids: ¿qué hacer si los dos tienen transacciones con la misma huella? Proponemos contarla una sola vez.
3. ¿Qué hacer con `realizedPnL`, posiciones cerradas y el ledger de flujos (`_aurixCapitalFlowsPull`) al unir?
4. Interacción con el RESET irreversible (tombstone de reset, `_shouldDistrustRemote`, epoch).

## Pruebas exigidas antes de publicar
Harness de comportamiento con dos dispositivos simulados:
- A añade X y B añade Y ⇒ los dos ven X+Y.
- A borra X y B no lo toca ⇒ X desaparece en los dos.
- A borra X y B lo edita después ⇒ X permanece.
- La misma compra registrada en los dos ⇒ cuenta una sola vez.
- Recarga ⇒ nada se pierde.
- Reset ⇒ se respeta.
