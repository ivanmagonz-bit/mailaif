# Flujo de caja (Fase 3)

Pestaña **Mes**: ingresos y gastos anotados a mano (sin importar extractos, por decisión de diseño).

- **Resumen del mes**: ingresos, gastos, saldo y tasa de ahorro (saldo / ingresos). Flechas para ver
  meses anteriores.
- **Categorías**: 20 de serie con id estable (se pueden renombrar o archivar) y propias, en
  Ajustes → Categorías. Una categoría propia en uso no se borra: se archiva.
- **Recurrentes** (Mes → Recurrentes y suscripciones): cargos e ingresos mensuales, trimestrales o
  anuales. Calendario de los próximos 45 días y totales de suscripciones y gastos fijos al mes y al año.
- **Avisos dentro de la app**: cuando llega el día de un recurrente, aparece en _Pendiente de
  confirmar_ (este mes y el anterior) con **Anotar** u **Omitir**, y la pestaña Mes muestra un
  contador. También se listan los de los próximos 7 días. Las notificaciones push quedan para más
  adelante (en iOS solo funcionan con la app instalada en la pantalla de inicio).
- **Cuota de la hipoteca (F3.4)**: un recurrente puede _amortizar_ una deuda. Al anotarlo, la parte a
  capital se resta del pendiente de la deuda (sin bajar de cero). Si se borra el movimiento, se
  devuelve.

## Datos

Esquema IndexedDB v2: tablas `categories`, `cashflow` y `recurringCashflows`. Las bases v1 se
actualizan solas al abrir la app y las copias `.mailaif` antiguas se importan con estas tablas vacías
(hay tests de ambos casos). El plan llamaba a los modelos `Income`, `Expense` y `RecurringExpense`:
aquí son `CashflowEntry` y `RecurringCashflow` con un campo `kind` (ingreso o gasto).
