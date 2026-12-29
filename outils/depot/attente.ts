/** Ce qui attend sur la branche d'essai, une ligne par mouvement ou par scène, et de quoi en retirer une. */
import { type Depot, enJson, type Essai } from './depot'
import fichiers from './fichiers.json'

export interface EnAttente {
  nom: string
  chemin: string
  /** L'animation, dans un fichier de corrections ; sans elle, c'est tout le fichier (une scène). */
  anim?: string
}

const SCENES: Readonly<Record<string, string>> = { balade: 'La balade dans la rue', duel: 'Le duel sur le toit', mue: 'La mue', final: 'Le final aux voitures', fuite: 'La fuite' }

/** Comparés au jeu et non aux enregistrements : dix retouches du même mouvement ne font qu'une ligne. */
export async function enAttente(depot: Depot, essai: Essai): Promise<EnAttente[]> {
  const { tete } = essai
  if (!tete) return []
  const parFichier = essai.fichiers
    .filter((chemin) => fichiers.includes(chemin))
    .map(async (chemin): Promise<EnAttente[]> => {
      const [la, jeu] = (await Promise.all([depot.lire(chemin, tete), depot.lire(chemin, 'main')])).map((t) => JSON.parse(t) as Record<string, unknown>) as [Record<string, unknown>, Record<string, unknown>]
      const differe = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)
      if (chemin.endsWith('corrections.json'))
        return Object.keys({ ...jeu, ...la })
          .filter((anim) => differe(la[anim], jeu[anim]))
          .map((anim) => ({ nom: `Animation « ${anim} »`, chemin, anim }))
      const scene = chemin.endsWith('balade.json') ? 'balade' : chemin.split('/').at(-2)!
      return differe(la, jeu) ? [{ nom: `Scène « ${SCENES[scene] ?? scene} »`, chemin }] : []
    })
  return (await Promise.all(parFichier)).flat()
}

/** Remet ce mouvement ou cette scène comme dans le jeu, sur la branche d'essai. Le reste ne bouge pas. */
export async function retirer(depot: Depot, { nom, chemin, anim }: EnAttente): Promise<void> {
  const jeu = await depot.lire(chemin, 'main')
  await depot.enregistrer(
    {
      [chemin]: (actuel) => {
        if (!anim) return jeu
        const la = JSON.parse(actuel) as Record<string, unknown>
        const avant = (JSON.parse(jeu) as Record<string, unknown>)[anim]
        if (avant === undefined) delete la[anim]
        else la[anim] = avant
        // Plus rien de différent : le fichier redevient exactement celui du jeu.
        return JSON.stringify(la) === JSON.stringify(JSON.parse(jeu)) ? jeu : `${enJson(la)}\n`
      },
    },
    `Retiré : ${nom}`,
  )
}
