import { expect, test } from '@playwright/test'

// F3: ingresos y gastos a mano, recurrentes con aviso y cuota que amortiza la hipoteca.
test('mes con ingresos, gastos, suscripciones y cuota de hipoteca', async ({ page }) => {
  await page.goto('/activos/deudas/nueva')
  await page.getByLabel('Pendiente').fill('100.000')
  await page.getByRole('button', { name: 'Crear deuda' }).click()

  await page.goto('/mes')
  await page.getByRole('link', { name: '+ Ingreso' }).click()
  await page.getByLabel('Importe').fill('3.000')
  await page.getByLabel('Categoría').selectOption({ label: 'Nómina' })
  await page.getByRole('button', { name: 'Guardar' }).click()

  await page.getByRole('link', { name: '− Gasto' }).click()
  await page.getByLabel('Importe').fill('900')
  await page.getByLabel('Categoría').selectOption({ label: 'Supermercado' })
  await page.getByLabel('Nota').fill('Compra grande')
  await page.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByTestId('month-income')).toHaveText('3.000,00 €')
  await expect(page.getByTestId('month-expense')).toHaveText('900,00 €')
  await expect(page.getByTestId('month-balance')).toHaveText('2.100,00 €')
  await expect(page.getByTestId('savings-rate')).toContainText('70')
  await expect(page.getByRole('list', { name: 'Gastos por categoría' })).toContainText(
    'Supermercado',
  )

  // Recurrentes: suscripción y cuota de la hipoteca (día 1: siempre vencida este mes).
  await page.getByRole('link', { name: /Recurrentes y suscripciones/ }).click()
  await page.getByRole('link', { name: 'Añadir el primero' }).click()
  await page.getByLabel('Nombre').fill('Netflix')
  await page.getByLabel('Importe').fill('12,99')
  await page.getByRole('button', { name: 'Crear recurrente' }).click()

  await page.getByRole('link', { name: 'Nuevo', exact: true }).click()
  await page.getByLabel('Nombre').fill('Cuota hipoteca')
  await page.getByLabel('Importe').fill('700')
  await page.getByLabel('Categoría').selectOption({ label: 'Hipoteca o alquiler' })
  await page.getByLabel('Amortiza').selectOption({ label: 'Hipoteca' })
  await page.getByLabel('Parte a capital').fill('400')
  await page.getByRole('button', { name: 'Crear recurrente' }).click()

  await expect(page.getByTestId('subs-monthly')).toContainText('12,99 €/mes')
  await expect(page.getByTestId('subs-monthly')).toContainText('155,88 €/año')

  // Aviso dentro de la app: pestaña con contador y lista para anotar u omitir.
  await expect(page.getByRole('link', { name: /Mes, 2 pendientes/ })).toBeVisible()
  await page.getByRole('link', { name: /Mes, 2 pendientes/ }).click()
  const pending = page.getByRole('list', { name: 'Pendiente de confirmar' })
  const quota = pending.getByRole('listitem').filter({ hasText: 'Cuota hipoteca' })
  await quota.getByRole('button', { name: 'Anotar' }).click()
  const netflix = pending.getByRole('listitem').filter({ hasText: 'Netflix' })
  await netflix.getByRole('button', { name: 'Omitir' }).click()
  await expect(page.getByRole('list', { name: 'Pendiente de confirmar' })).toHaveCount(0)
  await expect(page.getByTestId('month-expense')).toHaveText('1.600,00 €')

  // La cuota restó la parte de capital de la hipoteca.
  await page.getByRole('link', { name: 'Activos' }).click()
  await expect(page.getByText('99.600,00 €').first()).toBeVisible()
})
