// Genera worker/dist/worker.js: un solo archivo JavaScript para pegar en el editor de Cloudflare.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import ts from 'typescript'

const src = readFileSync(new URL('./src/index.ts', import.meta.url), 'utf8')
const out = ts.transpileModule(src, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    removeComments: false,
  },
}).outputText
mkdirSync(new URL('./dist/', import.meta.url), { recursive: true })
writeFileSync(
  new URL('./dist/worker.js', import.meta.url),
  `// Generado desde worker/src/index.ts con \`npm run worker:build\`. No editar a mano.\n${out}`,
)
console.log('worker/dist/worker.js listo')
