// Genera los iconos que el sistema recorta (iOS y "maskable" de Android) a sangre completa,
// sin esquinas redondeadas propias, para evitar el efecto de doble borde.
import sharp from 'sharp'

const src = new URL('./logo-square.svg', import.meta.url)
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname

await sharp(src.pathname).resize(180, 180).png().toFile(out('apple-touch-icon-180x180.png'))
// Maskable: el contenido importante debe caber en el 80 % central; el logo ya lo cumple.
await sharp(src.pathname).resize(512, 512).png().toFile(out('maskable-icon-512x512.png'))
console.log('Iconos a sangre generados')
