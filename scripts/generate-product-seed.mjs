import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const ts = require('typescript')
const source = await readFile(path.join(root, 'src/data/products.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const module = { exports: {} }
new Function('exports', 'require', 'module', compiled)(module.exports, require, module)
const products = module.exports.products

const sqlString = (value) => `'${String(value).replaceAll("'", "''")}'`
const values = products.map((product) => `  (${[
  product.id,
  sqlString(product.name),
  product.price,
  sqlString(product.image),
  sqlString(product.description),
  sqlString(product.categorie),
  product.quantite,
].join(', ')})`).join(',\n')

const sql = `-- Catalogue initial exporté depuis src/data/products.ts.
-- À exécuter après supabase/setup-seneora.sql dans un projet Seneora neuf.
-- Les conflits d'identifiant sont ignorés pour permettre de relancer l'import sans doublons.
insert into public.produits (id, name, price, image, description, categorie, stock)
values
${values}
on conflict (id) do nothing;

select setval(
  pg_get_serial_sequence('public.produits', 'id')::regclass,
  coalesce(max(id), 1),
  max(id) is not null
)
from public.produits;
`

await writeFile(path.join(root, 'supabase/seed-produits.sql'), sql, 'utf8')
process.stdout.write(`Seed SQL généré pour ${products.length} produits.\n`)
