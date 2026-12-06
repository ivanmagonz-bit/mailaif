# Mailaif

Tu patrimonio de un vistazo. PWA personal (ordenador + iPhone) que guarda los datos solo en el
dispositivo. Plan completo: `plan.txt` del proyecto.

## Requisitos

Node 22 o superior.

## Comandos

| Comando               | Qué hace                                                                     |
| --------------------- | ---------------------------------------------------------------------------- |
| `npm install`         | Instala dependencias                                                         |
| `npm run dev`         | Servidor de desarrollo en http://localhost:5173                              |
| `npm test`            | Tests (Vitest)                                                               |
| `npm run lint`        | ESLint                                                                       |
| `npm run format`      | Prettier                                                                     |
| `npm run build`       | Compila en `dist/` para servir en la raíz (Cloudflare Pages, dominio propio) |
| `npm run build:pages` | Compila para GitHub Pages en `/mailaif/` (o `BASE_PATH=/otro/`)              |
| `npm run preview`     | Sirve `dist/` para probar la PWA y el modo sin conexión                      |
| `npm run icons`       | Regenera los iconos desde `public/favicon.svg` y `scripts/logo-square.svg`   |

## Despliegue

- **GitHub Pages**: el flujo `.github/workflows/deploy-pages.yml` compila y publica en cada push a
  `main`. Activar en _Settings → Pages → Source: GitHub Actions_. En una cuenta gratuita, Pages
  necesita que el repositorio sea público (el código no contiene datos personales).
- **Cloudflare Pages**: conectar el repositorio, comando `npm run build`, carpeta `dist`.

## Ingresos y gastos

Ver [docs/flujo-de-caja.md](docs/flujo-de-caja.md): pestaña Mes, recurrentes y avisos.

## Precios automáticos

Ver [docs/precios.md](docs/precios.md): servidor propio en Cloudflare con EODHD y CoinGecko.

## Instalar en iPhone

Abrir la URL en Safari → Compartir → _Añadir a pantalla de inicio_. Abrir siempre desde el icono
(los datos de una web no instalada pueden borrarse, ver D-02 del plan).

## Estructura

```
src/
  app/          # rutas y layout con la barra de pestañas
  domain/       # lógica pura y testeada (money.ts)
  db/ prices/ backup/   # Fase 1 y 2
  ui/
    tokens.css  # colores, tipografía, radios, espaciados (claro/oscuro)
    global.css
    Screen.tsx  # pantalla con título grande y safe areas
    components/ # Card, ListRow, SectionHeader, SegmentedControl, TabBar, Button, AmountInput, Sheet
  screens/      # Patrimonio, Activos, Aportacion, Ajustes
```
