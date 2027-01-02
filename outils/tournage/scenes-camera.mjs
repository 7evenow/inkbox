// Les parcours que `filmer-camera.mjs` fait jouer pour regarder la caméra : course, virages, départs brusques, murs, bords de toit, grands élans.
// Chaque parcours rend, image par image (60 par seconde), ce que le joueur fait : `vers`, une direction dans la ville ; `presser`, des boutons
// pressés à cette image ; `gardees`, ceux qu'il tient. Rien ici ne dépend de la page : les parcours se rejouent aussi sans écran.

const IPS = 60
const s = (secondes) => Math.round(secondes * IPS)
/** La même chose pendant `duree` secondes. */
function* pendant(duree, ordre) {
  for (let i = 0; i < s(duree); i++) yield typeof ordre === 'function' ? ordre(i / IPS) : ordre
}
const RIEN = { vers: null }

/** Arrêt, départ sec, arrêt net, demi-tour. */
function* departs() {
  yield* pendant(1, RIEN)
  yield* pendant(2.4, { vers: [0, 1] })
  yield* pendant(1.2, RIEN)
  yield* pendant(2.2, { vers: [0, -1] })
  yield* pendant(1, RIEN)
}

/** De grandes courbes d'un côté puis de l'autre, puis des virages secs. */
function* virages() {
  let angle = 0
  yield* pendant(0.5, RIEN)
  for (const [duree, tour] of [[4, 1.25], [4, -1.25], [2, 1.9], [2, -1.9]]) {
    yield* pendant(duree, () => {
      angle += tour / IPS
      return { vers: [Math.sin(angle), Math.cos(angle)] }
    })
  }
}

/** Droit dans un mur, contre lui, puis on repart à l'opposé, et de biais le long de lui. */
function* mur() {
  yield* pendant(0.5, RIEN)
  yield* pendant(3, { vers: [0, 1] })
  yield* pendant(1.5, { vers: [0, -1] })
  yield* pendant(2.5, { vers: [0.9, 0.45] })
  yield* pendant(1, RIEN)
}

/** La boucle d'obstacles : toits, barres, poteau, gouttière, murs. Les mêmes ordres que `tests/boucle.ts`. */
function* boucle(J) {
  const c = J.corps
  let garde = false
  const sauter = () => ((garde = true), ['saut'])
  const vers = (x, z) => [x - c.x, z - c.z]
  function* jusqua(fini, ordre) {
    const debut = J.temps
    while (!fini()) {
      const { vers, presser = [] } = ordre()
      // Il lâche Espace en retombant : il saute, il ne plane pas.
      if (c.vy < -2.3 && !presser.length) garde = false
      yield { vers, presser, gardees: garde ? ['saut'] : [] }
      if (J.temps - debut > 12) throw new Error(`Il n'avance plus : ${J.mouvement} en x ${c.x.toFixed(1)}, z ${c.z.toFixed(1)}`)
    }
  }
  yield* jusqua(() => c.z > 30.4, () => ({ vers: vers(0, c.z + 8) }))
  yield { vers: [0, 1], presser: sauter(), gardees: ['saut'] }
  yield* jusqua(() => c.z > 50.6, () => ({ vers: vers(0, c.z + 8), presser: J.mouvement === 'barre' && J.sautDemande <= 0 ? sauter() : [] }))
  yield { vers: [0, 1], presser: sauter(), gardees: ['saut'] }
  yield* jusqua(() => J.mouvement === 'poteau', () => ({ vers: vers(0.2, 60) }))
  yield* jusqua(() => J.mouvement !== 'poteau', () => ({ vers: [1, 0.05], presser: J.sautDemande <= 0 && J.depuisDebut > 0.12 ? sauter() : [] }))
  yield* jusqua(() => c.x > 14, () => ({ vers: [1, 0.05] }))
  yield* jusqua(() => c.z < 49, () => ({ vers: vers(15, 47) }))
  yield* jusqua(() => c.z < 28.3, () => ({ vers: vers(15, c.z - 6) }))
  yield { vers: [0, -1], presser: sauter(), gardees: ['saut'] }
  yield* pendant(3, { vers: [0, -1] })
}

/** Le premier : il court, se jette deux fois en avant. */
function* dashs() {
  yield* pendant(0.5, RIEN)
  yield* pendant(1.2, { vers: [0, 1] })
  yield { vers: [0, 1], presser: ['dash'] }
  yield* pendant(1.3, { vers: [0, 1] })
  yield { vers: [0, 1], presser: ['dash'] }
  yield* pendant(1.5, { vers: [0, 1] })
  yield* pendant(1, RIEN)
}

/** La deuxième : elle court, se propulse, puis encore en l'air. */
function* propulsions() {
  yield* pendant(0.5, RIEN)
  yield* pendant(1.2, { vers: [0, 1] })
  yield { vers: [0, 1], presser: ['propulsion'] }
  yield* pendant(1.4, { vers: [0, 1] })
  yield { vers: [0, 1], presser: ['propulsion'] }
  yield* pendant(1.8, { vers: [0, 1] })
  yield* pendant(1, RIEN)
}

/** `place` : d'où il part, en x, y, z et son cap. */
export const PARCOURS = [
  { nom: 'departs', titre: 'Départs et arrêts', qui: 'premier', place: [0, 0, -14, 0], jouer: departs },
  { nom: 'virages', titre: 'Virages', qui: 'premier', place: [0, 0, 6, 0], jouer: virages },
  { nom: 'boucle', titre: 'Toits, barres et murs', qui: 'premier', place: [0, 0, -14, 0], jouer: boucle },
  { nom: 'dashs', titre: 'Élans du premier', qui: 'premier', place: [0, 0, -14, 0], jouer: dashs },
  { nom: 'mur', titre: 'Contre un mur', qui: 'premier', place: [0, 0, -14, 0], jouer: mur },
  { nom: 'virages-2', titre: 'Virages, deuxième perso', qui: 'deuxieme', place: [0, 0, 6, 0], jouer: virages },
  { nom: 'propulsions', titre: 'Propulsions', qui: 'deuxieme', place: [0, 0, -14, 0], jouer: propulsions },
]
