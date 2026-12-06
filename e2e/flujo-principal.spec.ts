import { expect, test } from '@playwright/test'

// F1.13: crear fondo → aportar 300 € → ver patrimonio → exportar → borrar → importar.
test('flujo principal con copia cifrada', async ({ page }) => {
  await page.goto('/activos/nuevo')
  await page.getByLabel('Nombre').fill('Fondo MSCI World')
  await page.getByLabel('ISIN').fill('IE00B4L5Y983')
  await page.getByRole('button', { name: 'Crear activo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fondo MSCI World' })).toBeVisible()

  await page.getByRole('button', { name: 'Movimiento' }).click()
  await page.getByLabel('Importe').fill('300')
  await page.getByLabel('Precio por unidad').fill('25')
  await expect(page.getByLabel('Unidades')).toHaveValue('12')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fondo MSCI World' })).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo valor' }).click()
  await page.getByLabel('Precio por unidad').fill('27,50')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('+30,00 €')).toBeVisible()

  await page.getByRole('link', { name: 'Patrimonio' }).click()
  await expect(page.getByTestId('net-worth')).toHaveText(/330,00\s€/)

  // Exportar copia cifrada
  await page.getByRole('link', { name: 'Ajustes' }).click()
  await page.getByRole('button', { name: /Exportar copia/ }).click()
  await page.getByLabel('Contraseña', { exact: true }).fill('contraseña de prueba')
  await page.getByLabel('Repítela').fill('contraseña de prueba')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Crear copia' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^mailaif-\d{4}-\d{2}-\d{2}\.mailaif$/)
  const file = await download.path()
  await page.getByRole('button', { name: 'Cerrar' }).click()

  // Borrar todo
  await page.getByRole('button', { name: 'Borrar todos los datos' }).click()
  await page.getByRole('button', { name: 'Borrar todo', exact: true }).click()
  await page.getByRole('link', { name: 'Patrimonio' }).click()
  await expect(page.getByText('Empieza por tus activos')).toBeVisible()

  // Importar
  await page.getByRole('link', { name: 'Ajustes' }).click()
  await page.getByRole('button', { name: /Importar copia/ }).click()
  await page.getByLabel('Archivo de copia').setInputFiles(file)
  await page.getByLabel('Contraseña').fill('mala')
  await page.getByRole('button', { name: 'Sustituir mis datos' }).click()
  await expect(page.getByRole('alert')).toContainText('Contraseña incorrecta')
  await page.getByLabel('Contraseña').fill('contraseña de prueba')
  await page.getByRole('button', { name: 'Sustituir mis datos' }).click()
  await expect(page.getByRole('status')).toContainText('Importados 1 activos')
  await page.getByRole('button', { name: 'Cerrar' }).click()

  await page.getByRole('link', { name: 'Patrimonio' }).click()
  await expect(page.getByTestId('net-worth')).toHaveText(/330,00\s€/)
})

test('funciona sin conexión tras la primera visita', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await context.setOffline(true)
  await page.goto('/activos')
  await expect(page.getByRole('heading', { level: 1, name: 'Activos' })).toBeVisible()
  await context.setOffline(false)
})
