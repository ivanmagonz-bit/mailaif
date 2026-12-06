# Precios automáticos (Fase 2)

Mailaif valora sola cripto, ETF, acciones y fondos con ISIN a través de **tu propio servidor de
precios**: un Cloudflare Worker gratuito (`worker/`) que guarda tu clave de EODHD. La web nunca ve la
clave, y el servidor solo recibe el ISIN o el id de la moneda, nunca importes ni datos tuyos.

```
Mailaif (tu iPhone) ──ISIN──▶ Worker en Cloudflare ──▶ EODHD (fondos, ETF, acciones)
                     ◀─precio EUR─                   ──▶ CoinGecko (cripto)
                                                     ──▶ Frankfurter/BCE (cambio de divisa)
```

- Una actualización al día por activo, al abrir la app, y botón manual en Activos y en cada activo.
- El Worker cachea cada ISIN 12 horas para no gastar llamadas.
- El precio manual sigue mandando si es más reciente que el automático.
- Si un precio tiene más de 7 días, la app lo marca como antiguo.

## Puesta en marcha (unos 15 minutos, sin instalar nada)

### 1. Clave de EODHD

1. Regístrate en [eodhd.com](https://eodhd.com/register) con el plan gratuito.
2. En tu panel, copia el **API token**.

El plan gratuito da 20 llamadas al día (cada ISIN es 1 llamada) y 500 de bienvenida. Con más de unos
15 fondos al día haría falta el plan de pago más barato.

### 2. Worker en Cloudflare

1. Crea una cuenta gratuita en [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. Ve a **Workers y Pages → Crear → Worker**, ponle de nombre `mailaif-precios` y pulsa **Desplegar**.
3. Pulsa **Editar código**, borra todo, pega el contenido de
   [`worker/dist/worker.js`](../worker/dist/worker.js) y pulsa **Desplegar**.
4. En **Configuración → Variables y secretos** añade:

   | Nombre              | Tipo               | Valor                                                       |
   | ------------------- | ------------------ | ----------------------------------------------------------- |
   | `EODHD_API_TOKEN`   | Secreto            | el token del paso 1                                         |
   | `APP_KEY`           | Secreto            | una contraseña larga inventada (p. ej. 30 letras y números) |
   | `ALLOWED_ORIGINS`   | Texto              | `https://ivanmagonz-bit.github.io`                          |
   | `COINGECKO_API_KEY` | Secreto (opcional) | clave Demo de CoinGecko, si la tienes                       |

5. Copia la dirección del Worker: `https://mailaif-precios.<tu-subdominio>.workers.dev`.
   Comprueba que `…/v1/health` responde `{"ok":true,"eodhd":true,…}`.

### 3. En Mailaif

1. **Ajustes → Precios automáticos**: pega la dirección y la `APP_KEY`, y pulsa **Probar y guardar**.
2. En cada fondo o ETF, edita el activo, pon el **ISIN** y deja activado **Precio automático**.
   En cripto, pon el **ID CoinGecko** (p. ej. `bitcoin`).
3. En **Activos**, pulsa el botón de actualizar para traer los precios por primera vez.

Con la CLI (opcional): `npx wrangler deploy --config worker/wrangler.toml` y
`npx wrangler secret put EODHD_API_TOKEN --config worker/wrangler.toml`.

## Por qué EODHD y qué queda por verificar

- EODHD busca por ISIN y cubre ETF, acciones y fondos europeos. La búsqueda devuelve el último cierre,
  así que cada ISIN cuesta 1 llamada.
- **Por verificar con la clave real**: la documentación no aclara si la búsqueda por ISIN y los fondos
  de inversión entran en el plan gratuito. Si no entran, la app lo mostrará como error en ese activo
  y habrá que valorar el plan de pago o el valor manual.
- Las cotizaciones en otra divisa se pasan a EUR con el tipo del BCE (Frankfurter). Las cotizaciones en
  peniques (GBX) se dividen entre 100.

## F2.4 · Evaluación de la CNMV para fondos españoles

**Conclusión: no se implementa por ahora.** La CNMV publica el valor liquidativo de los fondos
españoles en sus informes periódicos, con al menos un mes de retraso y sin una API pensada para
consultas por ISIN. Para una valoración diaria aporta poco frente a EODHD o al valor manual, y obliga a
descargar y procesar archivos grandes. Si algún fondo español no aparece en EODHD, la opción
recomendada es el **precio manual** (desde el detalle del activo → Nuevo valor) con el aviso de precio
antiguo como recordatorio. Planes de pensiones: siempre manuales, por extracto (D-04).
