// Récrit les accès à ce qui quitte `Jeu` : jeu.combat → jeu.pouvoirs.combat, etc. À lancer avant de déplacer les fichiers.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const RACINE = '/home/user/inkbox'
const ts = createRequire(RACINE + '/package.json')('typescript')
const cfg = ts.parseJsonConfigFileContent(JSON.parse(readFileSync(RACINE + '/tsconfig.json', 'utf8')), ts.sys, RACINE)
const programme = ts.createProgram(cfg.fileNames, cfg.options)
const types = programme.getTypeChecker()

const MOVED = new Set(['dashDemande', 'depuisDash', 'fouetDemande', 'depuisRebord', 'depuisFouet', 'railDemande', 'encre', 'combat', 'liquide', 'jets', 'trait', 'fouet', 'rail', 'sansDirection', 'fouetReforme', 'fouetPret'])
const MONDE = new Set(['mannequins', 'menace', 'achever'])
const GARDES = { fouetGarde: 'fouet', encreGardee: 'encre', railGarde: 'rail', frappeGardee: 'frappe', armeGardee: 'arme', contreGarde: 'contre' }
const SIENS = new Set(['combat', 'pouvoirs', 'grappins', 'formes', 'chute', 'planer'])
const DU_MONDE = new Set(['attaque', 'signe', 'parade', 'retour'])
const DEMANDES = { demanderDash: 'dash', demanderFouet: 'fouet', demanderRail: 'rail', demanderContre: 'contre', demanderFinisher: 'finisher', changerDArme: 'changer', demanderFrappe: 'frappe' }

const estJeu = (noeud) => nomDuType(noeud) === 'Jeu'
const nomDuType = (noeud) => types.getNonNullableType(types.getTypeAtLocation(noeud)).symbol?.name
const SAUF = process.argv.slice(2)
const bilan = { aRevoir: [] }

for (const source of programme.getSourceFiles()) {
  const chemin = source.fileName
  if (!chemin.startsWith(RACINE + '/src') && !chemin.startsWith(RACINE + '/tests')) continue
  if (chemin.endsWith('simulation/jeu.ts') || SAUF.some((s) => chemin.endsWith(s))) continue
  const texte = source.text
  const coupes = []
  const remplacer = (de, a, par) => coupes.push({ de, a, par })
  const dire = (noeud, quoi) => bilan.aRevoir.push(`${chemin.replace(RACINE + '/', '')}:${source.getLineAndCharacterOfPosition(noeud.getStart()).line + 1} ${quoi}`)
  const parent = (n) => n.parent

  /** Toutes les places où ce nom local est lu. */
  function lectures(nom) {
    const symbole = types.getSymbolAtLocation(nom)
    let portee = nom
    while (portee && !ts.isFunctionLike(portee) && !ts.isSourceFile(portee) && !(ts.isBlock(portee) && !ts.isFunctionLike(portee.parent))) portee = portee.parent
    const trouvees = []
    const voir = (n) => {
      if (ts.isIdentifier(n) && n !== nom && n.text === nom.text) {
        const s = ts.isShorthandPropertyAssignment(n.parent) ? types.getShorthandAssignmentValueSymbol(n.parent) : types.getSymbolAtLocation(n)
        if (s === symbole) trouvees.push(n)
      }
      ts.forEachChild(n, voir)
    }
    voir(portee)
    return trouvees
  }
  const suite = (n) => (ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n ? n.parent.name.text : null)

  function motif(p) {
    const [restent, siens, adversaires] = [[], [], []]
    let brut = false
    for (const el of p.elements) {
      const prop = (el.propertyName ?? el.name).text
      const t = el.getText()
      if (prop === 'combat') {
        if (ts.isObjectBindingPattern(el.name)) {
          const dedans = el.name.elements
          const monde = dedans.filter((d) => MONDE.has((d.propertyName ?? d.name).text)).map((d) => d.getText())
          const reste = dedans.filter((d) => !MONDE.has((d.propertyName ?? d.name).text)).map((d) => d.getText())
          if (monde.length) adversaires.push(`adversaires: { ${monde.join(', ')} }`)
          if (reste.length) siens.push(`combat: { ${reste.join(', ')} }`)
        } else {
          const lus = lectures(el.name)
          const monde = lus.filter((n) => MONDE.has(suite(n)))
          for (const n of monde) remplacer(n.getStart(), n.getEnd(), 'adversaires')
          // `const { menace } = combat`
          const motifs = lus.filter((n) => ts.isVariableDeclaration(n.parent) && n.parent.initializer === n && ts.isObjectBindingPattern(n.parent.name) && n.parent.name.elements.some((d) => MONDE.has((d.propertyName ?? d.name).text)))
          let restants = lus.length - monde.length
          for (const n of motifs) {
            const dedans = n.parent.name.elements
            if (dedans.every((d) => MONDE.has((d.propertyName ?? d.name).text))) {
              remplacer(n.getStart(), n.getEnd(), 'adversaires')
              restants--
            } else dire(n, 'motif mêlé sur combat')
          }
          if (monde.length || motifs.length) adversaires.push('adversaires')
          if (restants > 0) siens.push(t)
        }
      } else if (MOVED.has(prop)) siens.push(t)
      else if (prop === 'ordres' && ts.isIdentifier(el.name)) {
        const lus = lectures(el.name)
        const gardes = lus.filter((n) => GARDES[suite(n)])
        for (const n of gardes) remplacer(n.getStart(), n.parent.getEnd(), `gardes.${GARDES[suite(n)]}`)
        if (gardes.length) siens.push('gardes')
        if (lus.length > gardes.length) restent.push(t)
      } else if (prop === 'reglages' && ts.isObjectBindingPattern(el.name)) {
        const dedans = el.name.elements
        const eux = dedans.filter((d) => SIENS.has((d.propertyName ?? d.name).text)).map((d) => d.getText())
        const base = dedans.filter((d) => !SIENS.has((d.propertyName ?? d.name).text)).map((d) => d.getText())
        if (eux.length) siens.push(`reglages: { ${eux.join(', ')} }`)
        if (base.length) restent.push(`reglages: { ${base.join(', ')} }`)
      } else if (prop === 'reglages') {
        const lus = lectures(el.name)
        const eux = lus.filter((n) => SIENS.has(suite(n)))
        if (eux.length === 0) restent.push(t)
        else if (eux.length === lus.length) siens.push(t)
        else {
          for (const n of eux) remplacer(n.getStart(), n.getEnd(), 'pouvoirs.reglages')
          restent.push(t)
          brut = true
          dire(el, 'réglages mêlés')
        }
      } else restent.push(t)
    }
    return { restent: [...restent, ...adversaires], siens, brut, change: siens.length > 0 || adversaires.length > 0 || brut }
  }

  const voir = (n) => {
    if (ts.isPropertyAccessExpression(n)) {
      const nom = n.name.text
      const apres = suite(n)
      if (estJeu(n.expression)) {
        const fin = n.expression.getEnd()
        if (nom === 'combat' && MONDE.has(apres)) remplacer(fin, n.getEnd(), '.adversaires')
        else if (MOVED.has(nom)) remplacer(fin, n.getEnd(), `.pouvoirs.${nom}`)
        else if (nom === 'ordres' && GARDES[apres]) remplacer(fin, n.parent.getEnd(), `.pouvoirs.gardes.${GARDES[apres]}`)
        else if (nom === 'reglages' && SIENS.has(apres)) remplacer(fin, n.getEnd(), '.pouvoirs.reglages')
        else if (DEMANDES[nom] && ts.isCallExpression(n.parent)) {
          const [arg] = n.parent.arguments
          if (nom === 'demanderFrappe' && arg && !ts.isStringLiteral(arg)) {
            remplacer(fin, n.parent.getEnd(), `.presser(${arg.getText()} === 'arme' ? 'arme' : 'frappe')`)
          } else remplacer(fin, n.parent.getEnd(), `.presser('${arg ? 'arme' : DEMANDES[nom]}')`)
        } else if (nom === 'encaisser') dire(n, 'encaisser')
      } else if (nom === 'reglages' && nomDuType(n.expression) === 'Robot' && SIENS.has(apres)) {
        const encore = suite(n.parent)
        if (apres === 'combat' && DU_MONDE.has(encore)) remplacer(n.parent.name.getStart(), n.parent.getEnd(), 'adversaires')
        else remplacer(n.expression.getEnd(), n.getEnd(), '.jeu.pouvoirs.reglages')
      }
    }
    if (ts.isObjectBindingPattern(n) && estJeu(n)) {
      const { restent, siens, brut, change } = motif(n)
      if (change) {
        const p = n.parent
        const declaration = ts.isVariableDeclaration(p) && ts.isVariableDeclarationList(p.parent) && p.parent.declarations.length === 1 && ts.isVariableStatement(p.parent.parent)
        if (declaration) {
          const sur = p.initializer.getText()
          const ligne = p.parent.parent
          const debut = texte.lastIndexOf('\n', ligne.getStart()) + 1
          const marge = texte.slice(debut, ligne.getStart())
          const mot = p.parent.getText().split(' ')[0]
          const lignes = []
          const base = [...restent, ...(brut ? ['pouvoirs'] : [])]
          if (base.length) lignes.push(`${mot} { ${base.join(', ')} } = ${sur}`)
          if (siens.length) lignes.push(`${mot} { ${siens.join(', ')} } = ${brut ? 'pouvoirs' : `${sur}.pouvoirs`}`)
          remplacer(ligne.getStart(), ligne.getEnd(), lignes.join(`\n${marge}`))
        } else {
          const tout = [...restent]
          if (brut) tout.push('pouvoirs')
          if (siens.length) tout.push(`pouvoirs: { ${siens.join(', ')} }`)
          remplacer(n.getStart(), n.getEnd(), `{ ${tout.join(', ')} }`)
        }
        // L'intérieur du motif est déjà récrit.
        if (p.initializer) voir(p.initializer)
        return
      }
    }
    ts.forEachChild(n, voir)
  }
  voir(source)
  if (coupes.length === 0) continue
  // Du plus loin au plus près. Un morceau pris dans un autre est une erreur.
  coupes.sort((a, b) => b.de - a.de || b.a - a.a)
  let neuf = texte
  let limite = Infinity
  for (const { de, a, par } of coupes) {
    if (a > limite) {
      bilan.aRevoir.push(`${chemin.replace(RACINE + '/', '')} coupes mêlées vers ${source.getLineAndCharacterOfPosition(de).line + 1}`)
      continue
    }
    neuf = neuf.slice(0, de) + par + neuf.slice(a)
    limite = de
  }
  writeFileSync(chemin, neuf)
}
console.log(bilan.aRevoir.join('\n') || 'rien à revoir')
