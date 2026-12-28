// Déplace des fichiers et des noms, et récrit tous les imports. `node deplacer.mjs plan.mjs`
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
const RACINE = '/home/user/inkbox'
const ts = createRequire(RACINE + '/package.json')('typescript')
const { moves = {}, symboles = {}, selon = [] } = (await import(resolve(process.argv[2]))).default
const abs = (p) => join(RACINE, p)
const rel = (p) => relative(RACINE, p)

const fichiers = []
const lister = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    if (statSync(p).isDirectory()) { if (n !== 'node_modules' && n !== 'dist') lister(p) } else if (p.endsWith('.ts')) fichiers.push(p)
  }
}
for (const d of ['src', 'tests', 'outils']) lister(abs(d))

const nouvellePlace = (p) => (moves[rel(p)] ? abs(moves[rel(p)]) : p)
/** Le fichier visé par un import relatif, avec ce qui suit son nom (`?inline`). */
function viser(depuis, spec) {
  const [chemin, queue = ''] = spec.split(/(?=\?)/)
  const p = resolve(dirname(depuis), chemin)
  for (const essai of [p, p + '.ts', join(p, 'index.ts')]) if (existsSync(essai) && statSync(essai).isFile()) return { fichier: essai, queue }
  return { fichier: p, queue, manque: true }
}
function ecrire(depuis, vers, queue) {
  let r = relative(dirname(depuis), vers)
  if (!r.startsWith('.')) r = './' + r
  return r.replace(/\.ts$/, '').replace(/\/index$/, '') + queue
}
const profondeur = (m) => (m.match(/\.\.\//g) ?? []).length
const parModule = (a, b) => (a.startsWith('.') ? 1 : 0) - (b.startsWith('.') ? 1 : 0) || profondeur(b) - profondeur(a) || (a < b ? -1 : a > b ? 1 : 0)
const plat = (n) => n.toLowerCase()

const ecrits = []
for (const ancien of fichiers) {
  const neuf = nouvellePlace(ancien)
  const texte = readFileSync(ancien, 'utf8')
  const source = ts.createSourceFile(ancien, texte, ts.ScriptTarget.Latest, true)
  const imports = source.statements.filter(ts.isImportDeclaration)
  if (imports.length === 0) { ecrits.push([ancien, neuf, texte]); continue }
  const modules = new Map()
  const seuls = []
  let change = false
  for (const im of imports) {
    const spec = im.moduleSpecifier.text
    const relatif = spec.startsWith('.')
    const cible = relatif ? viser(ancien, spec) : null
    if (cible?.manque) console.log(`import introuvable dans ${rel(ancien)} : ${spec}`)
    const vers = (nom) => {
      if (!relatif) return spec
      let f = nouvellePlace(cible.fichier)
      const cle = `${rel(cible.fichier)}#${nom}`
      if (nom && symboles[cle]) f = abs(symboles[cle])
      for (const s of selon) if (nom && s.de === cle && s.dans.some((d) => rel(neuf).startsWith(d)) && !(s.sauf ?? []).some((d) => rel(neuf).startsWith(d))) f = abs(s.vers)
      return ecrire(neuf, f, cible.queue)
    }
    const c = im.importClause
    if (!c) {
      const m = vers(null)
      if (m !== spec) change = true
      seuls.push(m)
      continue
    }
    const ajouter = (m, quoi) => {
      if (m !== spec) change = true
      if (!modules.has(m)) modules.set(m, { defaut: null, espace: null, noms: [] })
      const e = modules.get(m)
      if (quoi.defaut) e.defaut = quoi
      else if (quoi.espace) e.espace = quoi
      else if (!e.noms.some((n) => n.local === quoi.local)) e.noms.push(quoi)
    }
    if (c.name) ajouter(vers('default'), { defaut: c.name.text, type: c.isTypeOnly })
    if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) ajouter(vers('*'), { espace: c.namedBindings.name.text, type: c.isTypeOnly })
    else if (c.namedBindings) for (const e of c.namedBindings.elements) ajouter(vers((e.propertyName ?? e.name).text), { nom: (e.propertyName ?? e.name).text, local: e.name.text, type: c.isTypeOnly || e.isTypeOnly })
  }
  if (!change) { ecrits.push([ancien, neuf, texte]); continue }
  const lignes = seuls.map((m) => `import '${m}'`)
  for (const m of [...modules.keys()].sort(parModule)) {
    // Le nom est maintenant dans ce fichier même.
    if (m.startsWith('.') && resolve(dirname(neuf), m) === neuf.replace(/\.ts$/, '')) { console.log(`${rel(neuf)} s'importe lui-même : ${modules.get(m).noms.map((n) => n.nom)}`); continue }
    const { defaut, espace, noms } = modules.get(m)
    const tousTypes = noms.length > 0 && !defaut && !espace && noms.every((n) => n.type)
    const liste = noms.sort((a, b) => (plat(a.nom) < plat(b.nom) ? -1 : plat(a.nom) > plat(b.nom) ? 1 : 0)).map((n) => `${n.type && !tousTypes ? 'type ' : ''}${n.nom}${n.local !== n.nom ? ` as ${n.local}` : ''}`)
    const parts = [defaut?.defaut, espace && `* as ${espace.espace}`, liste.length ? `{ ${liste.join(', ')} }` : null].filter(Boolean)
    const type = tousTypes || defaut?.type || espace?.type ? 'type ' : ''
    lignes.push(`import ${type}${parts.join(', ')} from '${m}'`)
  }
  const [debut, fin] = [imports[0].getStart(), imports.at(-1).getEnd()]
  const entre = imports.slice(1).map((im, i) => texte.slice(imports[i].getEnd(), im.getStart()).trim()).join('')
  if (entre) console.log(`du texte entre les imports de ${rel(ancien)} : ${entre}`)
  ecrits.push([ancien, neuf, texte.slice(0, debut) + lignes.join('\n') + texte.slice(fin)])
}
for (const [ancien, neuf, texte] of ecrits) if (ancien === neuf) { if (readFileSync(ancien, 'utf8') !== texte) writeFileSync(ancien, texte) }
for (const [a, n] of Object.entries(moves)) {
  mkdirSync(dirname(abs(n)), { recursive: true })
  execFileSync('git', ['mv', a, n], { cwd: RACINE })
}
for (const [ancien, neuf, texte] of ecrits) if (ancien !== neuf) writeFileSync(neuf, texte)
console.log(`${Object.keys(moves).length} fichiers déplacés`)
