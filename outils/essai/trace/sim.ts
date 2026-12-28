// Joue des centaines de robots au hasard (mais toujours le même hasard), et garde l'empreinte de tout ce qui leur arrive.
import { adapter } from 'ADAPTE'
import { reglagesDeDepart } from 'JEU/reglages'
import { salleEssai } from 'JEU/ville/salle-essai'
import { writeFileSync } from 'node:fs'

const [, , sortie, deArg = '0', aArg = '40', dureeArg = '40', detailArg] = process.argv
const PAS = 1 / 120
const TOUCHES = ['saut', 'glisse', 'dash', 'fouet', 'rail', 'encre', 'frappe', 'arme', 'contre'] as const
type Touche = (typeof TOUCHES)[number]
type Rythme = Partial<Record<Touche | 'changer' | 'finisher', readonly [parSeconde: number, garde: number]>>

/** Combien d'appuis par seconde, et combien de temps ils sont gardés en moyenne. */
const GENRES: Record<string, Rythme> = {
  parkour: { saut: [1.1, 0.25], glisse: [0.25, 0.5] },
  pouvoirs: { saut: [0.8, 0.5], glisse: [0.2, 0.3], dash: [0.5, 0.1], fouet: [0.7, 0.45], rail: [0.35, 0.8], encre: [0.35, 1.4] },
  combat: { saut: [0.35, 0.3], glisse: [0.3, 0.1], dash: [0.12, 0.1], fouet: [0.35, 0.3], encre: [0.08, 0.6], frappe: [2.2, 0.16], arme: [1.2, 0.35], contre: [0.6, 0.35], changer: [0.25, 0], finisher: [0.5, 0] },
  lourds: { saut: [0.3, 0.3], glisse: [0.25, 0.1], frappe: [0.9, 0.7], arme: [1.1, 1.1], contre: [0.7, 0.5], changer: [0.3, 0], finisher: [0.3, 0], fouet: [0.3, 0.6] },
  chaos: { saut: [1, 0.4], glisse: [0.6, 0.3], dash: [0.5, 0.1], fouet: [0.6, 0.4], rail: [0.4, 0.6], encre: [0.4, 0.8], frappe: [1.2, 0.3], arme: [0.8, 0.5], contre: [0.6, 0.4], changer: [0.3, 0], finisher: [0.5, 0] },
}
const NOMS = Object.keys(GENRES)

const hasard = (graine: number) => () => {
  graine = (graine + 0x6d2b79f5) | 0
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const f64 = new Float64Array(1)
const u32 = new Uint32Array(f64.buffer)
class Empreinte {
  a = 0x811c9dc5
  b = 0x1234567
  nombre(n: number) {
    f64[0] = n === 0 ? 0 : n
    this.entier(u32[0]!)
    this.entier(u32[1]!)
  }
  entier(n: number) {
    this.a = Math.imul(this.a ^ n, 0x01000193) ^ (this.a >>> 13)
    this.b = Math.imul(this.b + n, 0x5bd1e995) ^ (this.b >>> 15)
  }
  texte(t: string) {
    for (let i = 0; i < t.length; i++) this.entier(t.charCodeAt(i))
    this.entier(0xffff)
  }
  get valeur() {
    return (this.a >>> 0).toString(16) + (this.b >>> 0).toString(16)
  }
}

const vus = new Map<string, number>()
const voir = (nom: string) => vus.set(nom, (vus.get(nom) ?? 0) + 1)
const ville = salleEssai()
const resultats: Record<string, string[]> = {}
const [de, a, duree] = [Number(deArg), Number(aArg), Number(dureeArg)]
// detail : robot,pasDebut,pasFin
const detail = detailArg?.split(',').map(Number)

for (let robot = de; robot < a; robot++) {
  const tire = hasard(robot * 7919 + 17)
  const genre = NOMS[robot % NOMS.length]!
  const rythme = GENRES[genre]!
  const reglages = reglagesDeDepart()
  const J = adapter(ville, reglages)
  const { jeu } = J
  const { corps } = jeu
  const empreinte = new Empreinte()
  const traces: string[] = []
  const garde = {} as Record<Touche, number>
  for (const t of TOUCHES) garde[t] = 0
  let vers = tire() * 6.28
  let force = 1
  let prochain = 0
  let hausse = 0
  let ecart = 0
  let deplace = 0
  const lieux = [...(ville.departs ?? []), ...(ville.reprises ?? []), ville.depart]
  const { aretes, barres, poteaux, gouttieres } = jeu.prises
  const pas = Math.round(duree / PAS)
  for (let i = 0; i < pas; i++) {
    const t = i * PAS
    if (t >= deplace) {
      deplace = t + 6 + tire() * 8
      // Un nouvel endroit : un départ, un bord, une prise, ou un adversaire.
      const ou = tire()
      const mannequins = J.mannequins()
      const bat = genre === 'combat' || genre === 'lourds'
      if (ou < (bat ? 0.85 : 0.2) && mannequins.length) {
        const m = mannequins[Math.floor(tire() * mannequins.length)]!
        const angle = tire() * 6.28
        const loin = 1.5 + tire() * 5
        corps.placer(m.depart.x + Math.sin(angle) * loin, m.depart.y + 0.05, m.depart.z + Math.cos(angle) * loin, angle + Math.PI)
        vers = angle + Math.PI
      } else if (ou < 0.5) {
        const m = aretes[Math.floor(tire() * aretes.length)]!
        const dedans = tire() < 0.5 ? -1 : 1
        const loin = 2 + tire() * 5
        vers = Math.atan2(-m.nx * dedans, -m.nz * dedans)
        corps.placer(m.x + m.nx * loin * dedans, dedans < 0 ? m.y + 0.05 : Math.max(0.05, m.y - tire() * 4), m.z + m.nz * loin * dedans, vers)
      } else if (ou < 0.7) {
        const prises = [...barres, ...poteaux, ...gouttieres] as { x: number; z: number; y?: number; bas?: number }[]
        const m = prises[Math.floor(tire() * prises.length)]!
        const angle = tire() * 6.28
        const loin = 2 + tire() * 4
        vers = angle + Math.PI
        corps.placer(m.x + Math.sin(angle) * loin, m.y !== undefined ? m.y - 2 - tire() : (m.bas ?? 0) + 0.05, m.z + Math.cos(angle) * loin, vers)
      } else {
        const m = lieux[Math.floor(tire() * lieux.length)]!
        corps.placer(m.x, m.y + 0.05, m.z, (m.cap * Math.PI) / 180)
        vers = (m.cap * Math.PI) / 180
      }
      if (tire() < 0.7) corps.filer(vers, 6 + tire() * 8)
      if (bat) J.barre(tire() < 0.6 ? 1 : 0)
      prochain = t + 0.5 + tire()
    }
    if (t >= prochain) {
      prochain = t + 0.25 + tire() * 1.6
      const quoi = tire()
      force = quoi < 0.14 ? 0 : quoi < 0.22 ? 0.5 : 1
      if (genre === 'combat' || genre === 'lourds') {
        let pres: { x: number; z: number } | null = null
        let loin = 30
        for (const m of J.mannequins()) {
          const d = Math.hypot(m.x - corps.x, m.z - corps.z)
          if (d < loin && m.debout) [pres, loin] = [m, d]
        }
        if (pres && tire() < 0.8) vers = Math.atan2(pres.x - corps.x, pres.z - corps.z) + (tire() - 0.5) * 0.6
        else vers += (tire() - 0.5) * 3
        if (loin < 3 && tire() < 0.5) force = 0
      } else vers += tire() < 0.75 ? (tire() - 0.5) * 1.4 : (tire() - 0.5) * 6
      ecart = tire() < 0.7 ? 0 : (tire() - 0.5) * 2
      hausse = (tire() - 0.35) * 1.2
    }
    jeu.diriger(Math.sin(vers) * force, Math.cos(vers) * force)
    jeu.regarder(vers + ecart, hausse)
    for (const touche of TOUCHES) {
      const [parSeconde, tenue] = rythme[touche] ?? [0, 0]
      garde[touche] -= PAS
      if (tire() < parSeconde * PAS) {
        garde[touche] = tenue * (0.2 + tire() * 1.8)
        J.presser(touche)
      }
      J.garder(touche, garde[touche] > 0)
    }
    if (tire() < (rythme.changer?.[0] ?? 0) * PAS) J.changer()
    if (tire() < (rythme.finisher?.[0] ?? 0) * PAS) J.finisher()
    jeu.pas()
    for (const n of J.nombres()) empreinte.nombre(n)
    for (const n of J.textes()) empreinte.texte(n)
    voir('m:' + jeu.mouvement)
    const arrive = jeu.relever()
    for (const e of arrive) {
      voir('e:' + e.nom + ('genre' in e ? '/' + e.genre : '') + ('coup' in e ? '/' + e.coup : ''))
      empreinte.texte(JSON.stringify(e))
    }
    if (detail && detail[0] === robot && i >= detail[1]! && i <= detail[2]!) console.log(i, J.textes().join(','), J.nombres().join(' '), JSON.stringify(arrive))
    if (i % 60 === 59) traces.push(empreinte.valeur)
  }
  resultats[robot] = traces
}
if (sortie !== '-') writeFileSync(sortie!, JSON.stringify({ resultats, vus: Object.fromEntries([...vus].sort()) }))
