import { expect, test } from '@playwright/test'

// F2: configurar el servidor de precios y valorar un ETF por ISIN (servidor simulado).
test('actualiza el precio de un ETF desde el servidor de precios', async ({ page }) => {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  await page.route('https://precios.example/**', async (route) => {
    const url = route.request().url()
    const headers = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }
    if (route.request().headers()['x-mailaif-key'] !== 'clave') {
      return route.fulfill({
        status: 401,
        headers,
        body: JSON.stringify({ error: 'Clave de la app incorrecta' }),
      })
    }
    if (url.endsWith('/v1/ping')) return route.fulfill({ headers, body: '{"ok":true}' })
    if (url.includes('/v1/isin/IE00B4L5Y983')) {
      return route.fulfill({
        headers,
        body: JSON.stringify({
          isin: 'IE00B4L5Y983',
          symbol: 'IWDA.AS',
          name: 'iShares',
          priceEur: 110.5,
          date: today,
          originalCurrency: 'EUR',
        }),
      })
    }
    return route.fulfill({ status: 404, headers, body: '{"error":"no"}' })
  })

  await page.goto('/ajustes')
  await page.getByRole('button', { name: /Precios automáticos/ }).click()
  await page.getByLabel('Dirección').fill('precios.example')
  await page.getByLabel('Clave de la app').fill('mala')
  await page.getByRole('button', { name: 'Probar y guardar' }).click()
  await expect(page.getByRole('status')).toContainText('Clave de la app incorrecta')
  await page.getByLabel('Clave de la app').fill('clave')
  await page.getByRole('button', { name: 'Probar y guardar' }).click()
  await expect(page.getByRole('status')).toContainText('Conectado')
  await page.getByRole('button', { name: 'Cerrar' }).click()

  await page.goto('/activos/nuevo')
  await page.getByLabel('Tipo').selectOption('etf')
  await page.getByLabel('Nombre').fill('MSCI World ETF')
  await page.getByLabel('ISIN').fill('IE00B4L5Y983')
  await expect(page.getByLabel('Precio automático')).toBeChecked()
  await page.getByRole('button', { name: 'Crear activo' }).click()

  await page.getByRole('button', { name: 'Movimiento' }).click()
  await page.getByLabel('Importe').fill('1.000')
  await page.getByLabel('Unidades').fill('10')
  await page.getByRole('button', { name: 'Guardar' }).click()

  await page.getByRole('button', { name: 'Actualizar ahora' }).click()
  await expect(page.getByText('Precio actualizado.')).toBeVisible()
  await expect(page.getByText('1.105,00 €').first()).toBeVisible()
  await expect(page.getByText(/EODHD/).first()).toBeVisible()
})
