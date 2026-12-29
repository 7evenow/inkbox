/** Le panneau de droite : tout ce qu'on peut changer à ce qui est choisi. */
import { NOMS_DES_ANCRES, replacer, suivreAvec, viser } from './prises'
import type { Cle, Film, GesteDuFilm, Lampe, Fondu, Place, Plan, Point, Prise, AncreDePrise, Qui, RegardDuFilm, Replique, Retouche, Sol } from '../../src/cinematique/film/format'
import { ancre, etatDe, finDuPlan, marcheDe, placeDeLaCle, poseA, posesDe, CORPS, DEPLACEMENT } from '../../src/cinematique/film/jouer'
import { creer } from '../../src/interface/elements'
import { nomClair, preteurDe } from '../../src/cinematique/emprunts'
import { type Entree, entreesDe, ouvrirSelecteur } from '../catalogue/selecteur'
import { type Contexte, secondes } from './contexte'
import { angles, effacerPose, nouvellePose, poseEcrite, poseIci, quandPose, corpsIci } from './pose'
import { arrondi, debutDe, deplacer, effacer, etirer, finDe, fixe, NOMS, POSTURES, type BlocJeu, etirable, changerDeLigne, lignesDe } from './pistes'

/** Des images prises dans ses animations, qu'on lui fait rejoindre et tenir : leur nom, l'animation, et où dedans. */
const POSES: Readonly<Record<Qui, readonly (readonly [nom: string, anim: string, de: number])[]>> = {
  elle: [
    ['Réception accroupie', 'Duel atterrit', 0.22],
    ['Tête en bas', 'Parfaite par-dessus', 0.34],
    ['Cambrée en l’air', 'Air cambre', 0.5],
    ['Ramassée, mains chargées', 'Se charge', 0.6],
    ['Poing lancé', 'Casse nez', 0.36],
    ['Coude retourné', 'Coude retourne', 0.4],
    ['Coup de pied tendu', 'Semelle', 0.4],
    ['Glissade', 'Duel glisse', 0.35],
    ['En garde', 'Garde de rue', 0],
  ],
  lui: [
    ['Réception accroupie', 'Duel atterrit', 0.22],
    ['Fouet lancé', 'Fouette', 0.31],
    ['Claque des deux bras', 'Claque', 0.38],
    ['Plié en deux', 'Encaisse ventre', 0.3],
    ['Tête rejetée', 'Encaisse visage', 0.3],
    ['Garde, lame sortie', 'Garde lame', 0],
    ['Garde, tentacules', 'Garde tentacules', 0],
  ],
}

export const OS: Readonly<Record<string, string>> = {
  tete: 'Tête', cou: 'Cou', torse: 'Buste', bassin: 'Bassin',
  epauleG: 'Épaule gauche', brasG: 'Bras gauche', avantbrasG: 'Avant-bras gauche', mainG: 'Main gauche',
  epauleD: 'Épaule droite', brasD: 'Bras droit', avantbrasD: 'Avant-bras droit', mainD: 'Main droite',
  cuisseG: 'Cuisse gauche', molletG: 'Mollet gauche', piedG: 'Pied gauche',
  cuisseD: 'Cuisse droite', molletD: 'Mollet droit', piedD: 'Pied droit',
}

const DEG = 180 / Math.PI
/** Un nombre comme les champs l'écrivent : avec une virgule. */
const enClair = (v: number): string => String(arrondi(v)).replace('.', ',')

export class Panneau {
  constructor(
    private readonly boite: HTMLElement,
    private readonly c: Contexte,
  ) {
    // Un champ qu'on quitte : le changement est fini, il s'annulera d'un coup.
    boite.addEventListener('change', () => c.carnet.finir())
    boite.addEventListener('focusout', () => c.carnet.finir())
  }

  private changer(faire: (film: Film) => void): void {
    this.c.carnet.retenir()
    faire(this.c.carnet.film)
    this.c.carnet.touche('panneau')
  }

  /** Change la forme du panneau lui-même : il se redessine. */
  private refaire(faire: (film: Film) => void): void {
    this.c.carnet.modifier('carnet', faire)
  }

  private champ(nom: string, ...controles: Node[]): HTMLElement {
    return creer('label', { class: 'champ' }, creer('span', {}, nom), ...controles)
  }

  private nombre(nom: string, valeur: number, pas: number, poser: (v: number, film: Film) => void): HTMLElement {
    const champ = creer('input', { type: 'number', step: String(pas), value: String(arrondi(valeur)) })
    champ.addEventListener('input', () => {
      const v = champ.valueAsNumber
      if (Number.isFinite(v)) this.changer((film) => poser(v, film))
    })
    return this.champ(nom, champ)
  }

  private curseur(nom: string, valeur: number, [min, max, pas]: readonly [number, number, number], poser: (v: number, film: Film) => void, unite = ''): HTMLElement {
    const montre = creer('output', {}, `${enClair(valeur)}${unite}`)
    const champ = creer('input', { type: 'range', min: String(min), max: String(max), step: String(pas) })
    champ.value = String(valeur)
    champ.addEventListener('input', () => {
      montre.textContent = `${enClair(champ.valueAsNumber)}${unite}`
      this.changer((film) => poser(champ.valueAsNumber, film))
    })
    return this.champ(nom, champ, montre)
  }

  private liste(nom: string, valeur: string, choix: readonly (readonly [valeur: string, texte: string])[], poser: (v: string, film: Film) => void, redessine = false): HTMLElement {
    const liste = creer('select', {}, ...choix.map(([v, texte]) => creer('option', { value: v }, texte)))
    liste.value = valeur
    liste.addEventListener('change', () => (redessine ? this.refaire((film) => poser(liste.value, film)) : this.changer((film) => poser(liste.value, film))))
    return this.champ(nom, liste)
  }

  private coche(nom: string, valeur: boolean, poser: (v: boolean, film: Film) => void, redessine = false): HTMLElement {
    const champ = creer('input', { type: 'checkbox' })
    champ.checked = valeur
    champ.addEventListener('change', () => (redessine ? this.refaire((film) => poser(champ.checked, film)) : this.changer((film) => poser(champ.checked, film))))
    return creer('label', { class: 'coche' }, champ, nom)
  }

  private bouton(texte: string, faire: () => void, classe = ''): HTMLButtonElement {
    const bouton = creer('button', { type: 'button', class: classe }, texte)
    bouton.addEventListener('click', faire)
    return bouton
  }

  /** Le choix d'une animation : un bouton qui ouvre le catalogue, rangé et avec aperçu. */
  private anim(nom: string, qui: Qui, valeur: string, poser: (v: string, film: Film) => void, { redessine = false, avant = [] as readonly Entree[] } = {}): HTMLElement {
    const { c } = this
    const entrees = [...avant, ...entreesDe(c.animations(qui), (n) => c.propre(qui, n), (n) => c.partage(qui, n))]
    let choisie = valeur
    const texte = () => (preteurDe(choisie) ? nomClair(choisie) : (entrees.find((e) => e.valeur === choisie)?.nom ?? choisie))
    const bouton = creer('button', { type: 'button', class: 'anim', 'data-valeur': valeur }, texte())
    bouton.addEventListener('click', () => {
      c.pause()
      ouvrirSelecteur({
        titre: `${nom} · ${NOMS[qui]}`,
        qui,
        corps: c.corps(qui),
        entrees,
        valeur: choisie,
        choisir: (v) => {
          choisie = v
          bouton.dataset.valeur = v
          bouton.textContent = texte()
          if (redessine) this.refaire((film) => poser(v, film))
          else c.carnet.modifier('panneau', (film) => poser(v, film))
        },
      })
    })
    return this.champ(nom, bouton)
  }

  dessiner(): void {
    const { choix, film } = this.c
    this.boite.replaceChildren()
    if (!choix) return this.scene(film)
    const { piste, element } = choix
    const titres = { replique: 'Réplique', geste: 'Geste', place: 'Déplacement', regard: 'Regard', retouche: 'Pose retouchée', plan: 'Plan de caméra', prise: 'Caméra', lampe: 'Lumière', fondu: 'Noir', fige: 'Écrit dans la scène', jeu: 'Animation' }
    const [de, a] = [debutDe(element), finDe(piste, film, element)]
    const numero = piste.type === 'prise' ? ` ${piste.liste(film).indexOf(element) + 1}` : ''
    this.boite.append(creer('h2', {}, `${titres[piste.type]}${numero}${piste.qui ? ` · ${NOMS[piste.qui]}` : ''}`), creer('p', { class: 'quand' }, numero ? secondes(de) : `${secondes(de)} → ${secondes(a)}`))
    if (!fixe(piste, film, element)) this.boite.append(this.nombre('Début (s)', de, 0.1, (v, f) => deplacer(piste, f, element, v)))
    if (etirable(piste)) this.boite.append(this.nombre('Fin (s)', a, 0.1, (v, f) => etirer(piste, f, element, 'fin', v)))

    if (piste.type === 'replique') this.replique(element as Replique)
    else if (piste.type === 'geste') this.geste(element as GesteDuFilm)
    else if (piste.type === 'place') this.place(element as Place, piste.qui!)
    else if (piste.type === 'regard') this.regard(element as RegardDuFilm)
    else if (piste.type === 'retouche') this.retouche(element as Retouche)
    else if (piste.type === 'plan') this.plan(element as Plan)
    else if (piste.type === 'prise') this.prise(element as Prise, piste.liste(film).indexOf(element))
    else if (piste.type === 'lampe') this.lampe(element as Lampe)
    else if (piste.type === 'fondu') this.fondu(element as Fondu)
    else if (piste.type === 'jeu') this.jeu(element as unknown as BlocJeu)
    else {
      this.boite.append(
        creer('p', {}, piste.texte(element)),
        creer('p', { class: 'mot' }, 'Ça ne se change pas encore ici. Ajoute une « Pose retouchée » par-dessus pour changer ses gestes.'),
      )
    }

    if (!fixe(piste, film, element)) {
      this.boite.append(
        creer(
          'div',
          { class: 'actions' },
          this.bouton('Effacer', () => {
            this.refaire((f) => effacer(piste, f, element))
            this.c.choisir(null)
          }, 'danger'),
        ),
      )
    }
  }

  /** Une animation d'une scène du toit : on règle comment le corps passe de la précédente à elle, et on peut la couper. */
  private jeu(bloc: BlocJeu): void {
    if (bloc.raccord) return this.raccord(bloc)
    const change = this.c.film.lissages?.find((l) => l.qui === bloc.qui && l.t === bloc.t)
    this.boite.append(
      creer('p', {}, bloc.texte),
      this.curseur('Lissage avec le geste d’avant', change?.fondu ?? bloc.defaut, [0, 0.6, 0.02], (fondu, film) => {
        const autres = (film.lissages ?? []).filter((l) => l.qui !== bloc.qui || l.t !== bloc.t)
        if (Math.abs(fondu - bloc.defaut) > 1e-3) autres.push({ qui: bloc.qui, t: bloc.t, fondu: arrondi(fondu) })
        if (autres.length) film.lissages = autres
        else delete film.lissages
      }, ' s'),
      creer('p', { class: 'mot' }, 'Plus long : le corps glisse d’un geste à l’autre. Plus court : le geste claque. Pour changer une pose, ajoute une « Pose retouchée » par-dessus.'),
      this.couper(bloc),
    )
  }

  private couper(bloc: BlocJeu): HTMLElement {
    const { c } = this
    return creer(
      'div',
      { class: 'actions' },
      this.bouton('✂ Couper à l’instant montré', () => {
        const t = arrondi(c.t)
        if (t < bloc.de + 0.05 || t > bloc.a - 0.05) return c.dire('Place d’abord le temps à l’intérieur de ce bloc, là où tu veux le couper.')
        c.pause()
        this.refaire((film) => (film.raccords ??= []).push({ qui: bloc.qui, t, anim: 'Duel atterrit', de: 0, duree: 0.8, fondu: 0.2 }))
        const piste = c.pistes.find((p) => p.type === 'jeu' && p.qui === bloc.qui)!
        c.choisir({ piste, element: piste.liste(c.carnet.film).find((e) => (e as unknown as BlocJeu).raccord && (e as unknown as BlocJeu).t === t)! })
      }),
    )
  }

  /** Ce qu'on a raccordé après une coupe : une animation, ou une pose toute prête qu'il rejoint et garde. */
  private raccord(bloc: BlocJeu): void {
    const { c } = this
    const lire = (film: Film) => film.raccords!.find((r) => r.qui === bloc.qui && r.t === bloc.t)!
    const r = lire(c.film)
    const noms = c.animations(bloc.qui)
    const poses = POSES[bloc.qui].filter(([, anim]) => noms.includes(anim))
    const choisie = r.tenue ? poses.findIndex(([, anim, de]) => anim === r.anim && de === r.de) : -1
    const toutes: Entree[] = poses.map(([nom, anim, de], i) => ({ valeur: `pose ${i}`, nom, anim, tenue: de, perso: bloc.qui, categorie: 'Poses toutes prêtes' }))
    const puis = this.anim('Puis il fait', bloc.qui, choisie >= 0 ? `pose ${choisie}` : r.anim, (v, film) => {
      const ici = lire(film)
      const pose = v.startsWith('pose ') ? poses[Number(v.slice(5))] : undefined
      if (pose) Object.assign(ici, { anim: pose[1], de: pose[2], tenue: true })
      else {
        Object.assign(ici, { anim: v, de: 0 })
        delete ici.tenue
      }
    }, { redessine: true, avant: toutes })
    this.boite.append(
      puis,
      ...(r.tenue
        ? []
        : [
            this.curseur('Y entrer à', Math.round(r.de * 100), [0, 95, 1], (v, film) => (lire(film).de = v / 100), ' %'),
            this.curseur('Durée de l’animation entière', r.duree, [0.2, 4, 0.05], (v, film) => (lire(film).duree = v), ' s'),
          ]),
      this.curseur('Lissage avec le geste d’avant', r.fondu, [0, 0.8, 0.02], (v, film) => (lire(film).fondu = v), ' s'),
      creer('div', { class: 'actions' }, this.bouton('Retirer ce raccord', () => {
        this.refaire((film) => {
          film.raccords = film.raccords!.filter((x) => x.qui !== bloc.qui || x.t !== bloc.t)
          if (!film.raccords.length) delete film.raccords
        })
        c.choisir(null)
      }, 'danger')),
      this.couper(bloc),
    )
  }

  private scene(film: Film): void {
    if (!this.c.modifiable) {
      this.boite.append(
        creer('h2', {}, film.titre),
        creer('p', { class: 'quand' }, secondes(film.duree)),
        creer(
          'ul',
          { class: 'aide' },
          ...[
            'Cette scène se regarde, et ses poses se retouchent : « + » sur la ligne « Pose retouchée », puis tire une main, un pied, un coude ou un genou.',
            'Les répliques et les animations se lisent. La caméra se règle : clique un repère de sa ligne, ou « + Caméra ici » (P).',
            '« Vue libre » pour tourner autour, « Gros plan » (G) pour voir de près.',
            'Revenir en arrière rejoue la scène depuis son début : ça peut prendre une seconde.',
          ].map((texte) => creer('li', {}, texte)),
        ),
      )
      return
    }
    this.boite.append(
      creer('h2', {}, film.titre),
      creer('p', { class: 'quand' }, `${secondes(film.duree)} · ${film.repliques.length} répliques · ${film.camera.length} plans`),
      this.nombre('Durée (s)', film.duree, 0.5, (v, f) => (f.duree = Math.max(5, v))),
      this.anim('Sa marche, à lui', 'lui', film.acteurs.lui.marche, (v, f) => (f.acteurs.lui.marche = v)),
      this.anim('Sa marche, à elle', 'elle', film.acteurs.elle.marche, (v, f) => (f.acteurs.elle.marche = v)),
      creer(
        'ul',
        { class: 'aide' },
        ...[
          'Clique un bloc en bas pour le changer. Tire-le pour le déplacer, tire ses bords pour l’allonger.',
          'Maj + tirer : tout ce qui suit glisse avec.',
          'Le « + » d’une ligne ajoute à l’instant montré. Sur la ligne Caméra, il coupe.',
          '« Vue libre » : tu tournes autour de la scène, et tu tires les points à la souris (chemins, caméra, lumières).',
          '« Pose retouchée » : ajoute un bloc, puis tire une main, un pied (points verts), un coude ou un genou (points bleus). Les autres articulations se tournent avec les anneaux.',
          '« Regard » : clique qui regarde, puis ce qu’il regarde.',
          '« Gros plan » (G) : de près sur le perso, et la vue le suit. G de nouveau pour revenir, Maj+G pour l’autre.',
          'Espace : lecture · ← → : image par image · Ctrl+Z : annuler · C : vue libre.',
        ].map((texte) => creer('li', {}, texte)),
      ),
    )
  }

  private replique(r: Replique): void {
    const texte = creer('textarea', { rows: '3' })
    texte.value = r.texte
    texte.addEventListener('input', () => this.changer(() => (r.texte = texte.value)))
    this.boite.append(
      this.liste('Qui parle', r.qui, [['lui', 'Lui'], ['elle', 'Elle']], (v) => (r.qui = v as Qui)),
      this.champ('Texte', texte),
    )
  }

  private geste(g: GesteDuFilm): void {
    this.boite.append(
      this.anim('Geste', g.qui, g.nom, (v) => (g.nom = v)),
      this.liste('Mains', g.main ?? '', [['', 'Les deux'], ['G', 'La gauche'], ['D', 'La droite']], (v) => {
        if (v) g.main = v as 'G' | 'D'
        else delete g.main
      }),
      this.coche('Le buste suit aussi', g.buste === true, (v) => {
        if (v) g.buste = true
        else delete g.buste
      }),
    )
  }

  private place(p: Place, qui: Qui): void {
    const { film, allure } = this.c
    const rang = film.acteurs[qui].places.indexOf(p)
    const avant = rang > 0 ? etatDe(film, qui, p.de, allure, rang - 1) : null
    const ici = etatDe(film, qui, p.de, allure, rang)
    this.boite.append(
      this.liste('Il ou elle', p.posture, Object.entries(POSTURES), (v) => {
        const posture = v as Place['posture']
        if (posture === 'marche') {
          const cap = ici.cap
          p.par = [[arrondi(ici.x + Math.sin(cap) * 3), arrondi(ici.z + Math.cos(cap) * 3)]]
          p.y = arrondi(ici.y)
          if (rang === 0) p.depart = [arrondi(ici.x), arrondi(ici.z)]
          delete p.ou
          delete p.cap
        } else {
          if (p.posture === 'marche' && (rang === 0 || p.depart)) {
            const [x, z] = p.depart ?? [ici.x, ici.z]
            p.ou = [x, p.y ?? ici.y, z]
          }
          delete p.par
          delete p.depart
          delete p.y
          delete p.mise
          delete p.phase
        }
        p.posture = posture
        delete p.anim
      }, true),
      this.anim('Animation', qui, p.anim ?? '', (v) => {
        if (v) p.anim = v
        else delete p.anim
      }, { avant: [{ valeur: '', nom: 'Celle de sa posture', perso: qui, categorie: 'Cinématiques' }] }),
    )
    if (p.posture === 'marche') return this.marche(p, avant ? [avant.x, avant.z] : null)

    if (rang > 0) {
      this.boite.append(
        this.coche('Reste là où il était', !p.ou, (v) => {
          if (v) {
            delete p.ou
            delete p.cap
          } else {
            p.ou = [arrondi(ici.x), arrondi(ici.y), arrondi(ici.z)]
            p.cap = ici.cap
          }
        }, true),
      )
    }
    if (p.ou) {
      const ou = p.ou
      this.boite.append(
        this.nombre('X (m)', ou[0], 0.05, (v) => (ou[0] = v)),
        this.nombre('Hauteur (m)', ou[1], 0.05, (v) => (ou[1] = v)),
        this.nombre('Z (m)', ou[2], 0.05, (v) => (ou[2] = v)),
      )
    }
    this.boite.append(this.curseur('Tourné vers', Math.round((p.cap ?? ici.cap) * DEG), [-180, 180, 1], (v) => (p.cap = v / DEG), '°'))
  }

  private marche(p: Place, debut: Sol | null): void {
    const { allure } = this.c
    const chemin = marcheDe(p, debut ? { x: debut[0], y: 0, z: debut[1], cap: 0, posture: 'debout', chemin: 0 } : null)
    this.boite.append(
      creer('p', { class: 'mot' }, `${chemin.long.toFixed(1).replace('.', ',')} m à ${allure.toFixed(2).replace('.', ',')} m/s : ${(chemin.long / allure).toFixed(1).replace('.', ',')} s de marche. Ses pieds suivent le chemin, ils ne glissent pas.`),
      this.nombre('Départ en douceur (s)', p.mise ?? 0.5, 0.1, (v) => (p.mise = Math.max(0, v))),
      this.nombre('Décalage du pas (m)', p.phase ?? 0, 0.05, (v) => (p.phase = v)),
      this.coche('Part de là où il est', !p.depart, (v) => {
        if (v) delete p.depart
        else p.depart = debut ?? [p.par![0]![0], p.par![0]![1]]
      }, true),
    )
    const points = p.par!
    const ligne = (nom: string, point: Sol, i: number | null) => {
      const [x, z] = [0, 1].map((axe) => {
        const champ = creer('input', { type: 'number', step: '0.1', value: String(arrondi(point[axe]!)), 'aria-label': `${nom}, ${axe ? 'Z' : 'X'}` })
        champ.addEventListener('input', () => {
          if (Number.isFinite(champ.valueAsNumber)) this.changer(() => (point[axe] = champ.valueAsNumber))
        })
        return champ
      })
      const enlever = i !== null && points.length > 1 ? this.bouton('×', () => this.refaire(() => points.splice(i, 1))) : creer('span')
      return creer('div', { class: 'point' }, creer('span', {}, nom), x!, z!, enlever)
    }
    this.boite.append(
      creer('h3', {}, 'Le chemin (X, Z)'),
      ...(p.depart ? [ligne('Départ', p.depart, null)] : []),
      ...points.map((point, i) => ligne(`Point ${i + 1}`, point, i)),
      creer(
        'div',
        { class: 'actions' },
        this.bouton('+ Un point au bout', () =>
          this.refaire(() => {
            const fin = points[points.length - 1]!
            const d = chemin.en(chemin.long)
            points.push([arrondi(fin[0] + Math.sin(d.cap) * 2), arrondi(fin[1] + Math.cos(d.cap) * 2)])
          }),
        ),
      ),
    )
  }

  private regard(r: RegardDuFilm): void {
    const vers = Array.isArray(r.vers) ? 'point' : r.vers
    this.boite.append(
      this.liste('Regarde', vers, [['autre', 'L’autre'], ['devant', 'Devant soi'], ['camera', 'La caméra'], ['point', 'Un point précis']], (v) => {
        if (v !== 'point') r.vers = v as 'autre' | 'devant' | 'camera'
        else {
          const ou = this.c.ou(this.c.t)[r.qui]
          r.vers = [arrondi(ou.x + Math.sin(ou.cap) * 3), arrondi(ou.y + 1.5), arrondi(ou.z + Math.cos(ou.cap) * 3)]
        }
      }, true),
      this.curseur('À quel point', r.force, [0, 1, 0.05], (v) => (r.force = v)),
    )
    if (Array.isArray(r.vers)) {
      const p = r.vers
      this.boite.append(
        ...(['X', 'Hauteur', 'Z'] as const).map((nom, i) => this.nombre(`${nom} (m)`, p[i]!, 0.1, (v) => (p[i] = v))),
        creer('p', { class: 'mot' }, 'En vue libre, tire le point à la souris.'),
      )
    }
  }

  private retouche(r: Retouche): void {
    const { c } = this
    this.boite.append(
      this.nombre('Fondu (s)', r.fondu, 0.05, (v) => (r.fondu = Math.max(0, v))),
      this.ligne(r),
      creer('p', { class: 'mot' }, 'Point vert : tire la main ou le pied. Point bleu : tire le coude ou le genou. Un clic sur l’un d’eux donne des flèches (côté, haut, avant et arrière) ; la molette pendant que tu tires éloigne ou approche. Les autres points se tournent avec des anneaux.'),
      ...this.poses(r),
      creer('h3', {}, 'Le perso entier'),
      creer('div', { class: 'actions' }, this.bouton('Le tourner ou le déplacer d’un bloc', () => {
        c.os = CORPS
        c.choisir(c.choix)
      }, `${c.os === CORPS ? 'actif' : ''}${posesDe(r).some((p) => p.os[CORPS] || p.os[DEPLACEMENT]) ? ' touche' : ''}`)),
      creer('h3', {}, 'Articulations'),
      creer(
        'div',
        { class: 'os' },
        ...Object.entries(OS).map(([os, nom]) => {
          const b = this.bouton(nom, () => {
            c.os = os
            c.choisir(c.choix)
          }, `${c.os === os ? 'actif' : ''}${posesDe(r).some((p) => p.os[os]) ? ' touche' : ''}`)
          return b
        }),
      ),
    )
    const os = c.os
    if (os === CORPS) return this.entier(r)
    if (!os || !OS[os]) return
    const tour = poseA(r, c.t).get(os)
    const vus: Point = tour ? angles(tour) : [0, 0, 0]
    const actions = creer(
      'div',
      { class: 'actions' },
      this.bouton('Remettre cet os', () => this.refaire(() => posesDe(r).forEach((p) => delete p.os[os]))),
      this.bouton('Tout remettre', () => this.refaire(() => {
        r.os = {}
        delete r.poses
      })),
    )
    const noms = ['Bascule avant / arrière', 'Pivote sur lui-même', 'Penche de côté']
    this.boite.append(
      creer('h3', {}, OS[os]!),
      ...noms.map((nom, i) =>
        this.curseur(nom, vus[i]!, [-180, 180, 1], (v) => {
          const a = (poseEcrite(r, c.t)[os] ??= [...vus] as Point) as Point
          a[i] = v
        }, '°'),
      ),
      actions,
    )
    // Sur un écran peu haut, les curseurs de l'os tombent sous le bord du panneau.
    actions.scrollIntoView({ block: 'nearest' })
  }

  /** La ligne de la timeline où elle se range. */
  private ligne(r: Retouche): HTMLElement {
    const combien = lignesDe(this.c.film, r.qui)
    const liste = creer('select', {}, ...Array.from({ length: combien + 1 }, (_, i) => creer('option', { value: String(i) }, i < combien ? `Ligne ${i + 1}` : 'Une nouvelle ligne')))
    liste.value = String(r.ligne ?? 0)
    liste.addEventListener('change', () => this.refaire((film) => changerDeLigne(film, r, Number(liste.value))))
    return this.champ('Ligne', liste)
  }

  /** Le perso d'un bloc : les tours comptent, on peut en faire un ou deux entiers. */
  private entier(r: Retouche): void {
    const { c } = this
    const vus = corpsIci(r, c.t)
    const ecrire = (nom: typeof CORPS | typeof DEPLACEMENT, axe: number, v: number) => {
      const ici = corpsIci(r, c.t)
      const ou = poseEcrite(r, c.t)
      ou[CORPS] ??= ici.tour
      ou[DEPLACEMENT] ??= ici.place
      ;(ou[nom] as Point)[axe] = v
    }
    const tours = ['Salto avant / arrière', 'Vrille sur lui-même', 'Roue de côté']
    const pas = ['Vers le côté', 'Hauteur', 'Vers l’avant']
    const actions = creer('div', { class: 'actions' }, this.bouton('Remettre le perso', () => this.refaire(() => posesDe(r).forEach((p) => {
      delete p.os[CORPS]
      delete p.os[DEPLACEMENT]
    }))))
    this.boite.append(
      creer('h3', {}, 'Le perso entier'),
      ...tours.map((nom, i) => this.curseur(nom, vus.tour[i]!, [-720, 720, 5], (v) => ecrire(CORPS, i, v), '°')),
      ...pas.map((nom, i) => this.curseur(nom, vus.place[i]!, [-3, 3, 0.05], (v) => ecrire(DEPLACEMENT, i, v), ' m')),
      creer('p', { class: 'mot' }, 'Il tourne autour de ses hanches. Pour un mouvement dans le temps, ajoute une pose à chaque moment. Point jaune au-dessus de lui : tire-le pour le déplacer.'),
      actions,
    )
    actions.scrollIntoView({ block: 'nearest' })
  }

  /** Les poses de la retouche, l'une après l'autre. */
  private poses(r: Retouche): HTMLElement[] {
    const { c } = this
    const poses = posesDe(r)
    const ici = poseIci(r, c.t)
    const lignes = poses.map((p, i) =>
      creer(
        'div',
        { class: 'pose' },
        this.bouton(`Pose ${i + 1} · ${secondes(r.de + p.apres)}`, () => {
          c.pause()
          c.aller(quandPose(r, i))
          c.choisir(c.choix)
        }, i === ici ? 'actif' : ''),
        poses.length > 1 ? this.bouton('×', () => this.refaire(() => effacerPose(r, i))) : creer('span'),
      ),
    )
    const ajouter = this.bouton('+ Nouvelle pose ici', () => {
      if (c.t < r.de || poseIci(r, c.t) >= 0) return c.dire('Avance d’abord dans le temps, puis ajoute la pose.')
      c.pause()
      this.refaire(() => {
        nouvellePose(r, c.t)
        if (c.t > r.a - r.fondu) r.a = arrondi(c.t + r.fondu)
      })
    })
    return [
      creer('h3', {}, 'Poses dans le temps'),
      ...lignes,
      creer('div', { class: 'actions' }, ajouter),
      ...(poses.length > 1 ? [creer('p', { class: 'mot' }, 'Il passe d’une pose à l’autre en douceur. Changer quelque chose entre deux crée une pose à cet instant.')] : []),
    ]
  }

  /** Une caméra posée sur la timeline d'une scène du toit. */
  private prise(p: Prise, rang: number): void {
    const { c } = this
    const ancre = c.ancre
    const libre = c.vueLibre()
    const actions = creer('div', { class: 'actions' })
    const replace = this.bouton('Replacer ici', () => {
      const vue = c.vueLibre()
      if (vue) this.refaire(() => replacer(p, vue, ancre))
    }, 'fort')
    replace.disabled = !libre
    replace.title = libre ? 'La caméra se met là d’où tu regardes' : 'Passe d’abord en vue libre et place-toi'
    actions.append(replace)
    if (libre) actions.append(this.bouton('Voir à travers', () => c.regarderParLaCamera()))
    const ancres = (la: AncreDePrise) => (['monde', 'elle', 'lui', 'deux', ...(['v1', 'v2', 'v3', 'encre'].includes(la) ? [la] : [])] as AncreDePrise[]).map((n) => [n, NOMS_DES_ANCRES[n]] as const)
    this.boite.append(
      actions,
      creer('p', { class: 'mot' }, libre ? 'Place-toi avec ZQSD et la souris, puis « Replacer ici ».' : 'Tu regardes à travers la caméra. Pour changer le cadre : « Vue libre », place-toi, « Replacer ici ».'),
      this.curseur('Angle de vue', p.champ, [15, 90, 1], (v) => (p.champ = v), '°'),
      this.curseur('Penchée', Math.round(((p.roulis ?? 0) * 180) / Math.PI), [-30, 30, 1], (v) => {
        if (v) p.roulis = Math.round(((v * Math.PI) / 180) * 1000) / 1000
        else delete p.roulis
      }, '°'),
      this.liste('Elle vise', p.vise[0], ancres(p.vise[0]), (v) => viser(p, v as AncreDePrise, ancre), true),
      this.liste('Se déplace avec', p.oeil[0], ancres(p.oeil[0]).map(([v, texte]) => [v, v === 'monde' ? 'Rien, elle reste là' : texte] as const), (v) => suivreAvec(p, v as AncreDePrise, ancre), true),
    )
    if (rang > 0) {
      this.boite.append(
        this.liste('Pour arriver ici', p.coupe ? 'coupe' : (p.allure ?? ''), [['coupe', 'Coupe nette'], ['', 'Glisse, souple'], ['douce', 'Glisse, départ et arrivée doux'], ['droite', 'Glisse, régulier'], ['fouettee', 'Glisse, d’un coup de fouet']], (v) => {
          if (v === 'coupe') p.coupe = true
          else delete p.coupe
          if (v === 'coupe' || v === '') delete p.allure
          else p.allure = v as Prise['allure']
        }, true),
      )
    }
  }

  /** La clé de ce canal à cet endroit du plan, faite de la vue libre. */
  private cadrer(plan: Plan, u: number): void {
    const vue = this.c.vueLibre()
    if (!vue) return this.c.dire('Passe d’abord en vue libre, place-toi, puis reviens cliquer ici.')
    const t = plan.de + u * (finDuPlan(this.c.film, this.c.film.camera.indexOf(plan)) - plan.de)
    const ou = this.c.ou(t)
    this.refaire(() => {
      plan.champ = Math.round(vue.champ)
      for (const canal of ['oeil', 'vise'] as const) {
        const cles = plan[canal]
        let i = cles.findIndex((k) => Math.abs(k.u - u) < 0.03)
        const proche = cles[i >= 0 ? i : cles.length - 1]!
        const zero = ancre(proche.en, ou)
        const p = vue[canal].map((v, axe) => arrondi(v - zero[axe]!)) as Point
        if (i >= 0) cles[i] = { ...proche, p }
        else {
          cles.push({ u: arrondi(u), en: proche.en, p, courbe: 'douce' })
          cles.sort((a, b) => a.u - b.u)
        }
      }
    })
    this.c.aller(Math.min(t, this.c.film.duree - 0.01))
  }

  private plan(plan: Plan): void {
    const film = this.c.film
    const rang = film.camera.indexOf(plan)
    const fin = finDuPlan(film, rang)
    const u = Math.min(1, Math.max(0, (this.c.t - plan.de) / (fin - plan.de || 1)))
    this.boite.append(
      this.curseur('Champ (zoom)', plan.champ, [15, 90, 1], (v) => (plan.champ = v), '°'),
      creer('h3', {}, 'Cadrer depuis la vue libre'),
      creer(
        'div',
        { class: 'actions' },
        this.bouton('Début du plan = ma vue', () => this.cadrer(plan, 0)),
        this.bouton('Fin du plan = ma vue', () => this.cadrer(plan, 1)),
        this.bouton('Ici = ma vue', () => this.cadrer(plan, u)),
      ),
    )
    for (const [canal, titre] of [['oeil', 'Où est la caméra'], ['vise', 'Ce qu’elle vise']] as const) {
      const cles = plan[canal]
      this.boite.append(creer('h3', {}, titre))
      cles.forEach((cle, i) => this.boite.append(this.cle(plan, cles, cle, i, fin)))
    }
  }

  private cle(plan: Plan, cles: Cle[], cle: Cle, i: number, fin: number): HTMLElement {
    const t = plan.de + cle.u * (fin - plan.de)
    const ancres = creer('select', { 'aria-label': 'Accrochée à' }, ...([['monde', 'au décor'], ['lui', 'à lui'], ['elle', 'à elle'], ['deux', 'aux deux']] as const).map(([v, texte]) => creer('option', { value: v }, texte)))
    ancres.value = cle.en
    // Changer d'accroche ne bouge pas la caméra.
    ancres.addEventListener('change', () => {
      const ou = this.c.ou(t)
      const monde = placeDeLaCle(cle, ou)
      this.refaire(() => {
        cle.en = ancres.value as Cle['en']
        const zero = ancre(cle.en, ou)
        cle.p = monde.map((v, axe) => arrondi(v - zero[axe]!)) as Point
      })
    })
    const courbe = creer('select', { 'aria-label': 'Comment elle y arrive' }, creer('option', { value: 'droite' }, 'régulier'), creer('option', { value: 'douce' }, 'en douceur'), ...(Array.isArray(cle.courbe) ? [creer('option', { value: 'mixte' }, 'mixte')] : []))
    courbe.value = Array.isArray(cle.courbe) ? 'mixte' : (cle.courbe ?? 'droite')
    courbe.addEventListener('change', () => this.changer(() => (cle.courbe = courbe.value as 'droite' | 'douce')))
    const quand = creer('input', { type: 'number', step: '5', min: '0', max: '100', value: String(Math.round(cle.u * 100)), 'aria-label': 'Moment dans le plan, en %' })
    quand.addEventListener('change', () => {
      if (!Number.isFinite(quand.valueAsNumber)) return
      this.refaire(() => {
        cle.u = Math.min(1, Math.max(0, quand.valueAsNumber / 100))
        cles.sort((a, b) => a.u - b.u)
      })
    })
    const enlever = cles.length > 1 ? this.bouton('×', () => this.refaire(() => cles.splice(i, 1))) : creer('span')
    return creer('div', { class: 'cle' }, quand, creer('span', {}, '%'), ancres, i > 0 ? courbe : creer('span'), enlever)
  }

  private lampe(l: Lampe): void {
    const hexa = `#${l.couleur.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('')}`
    const couleur = creer('input', { type: 'color', value: hexa })
    couleur.addEventListener('input', () => this.changer(() => (l.couleur = [0, 2, 4].map((i) => arrondi(parseInt(couleur.value.slice(1 + i, 3 + i), 16) / 255)) as Point)))
    this.boite.append(
      this.curseur('Force', l.force, [0, 2, 0.05], (v) => (l.force = v)),
      this.curseur('Portée', l.portee, [1, 15, 0.1], (v) => (l.portee = v), ' m'),
      this.champ('Couleur', couleur),
      ...(['X', 'Hauteur', 'Z'] as const).map((nom, i) => this.nombre(`${nom} (m)`, l.en[i]!, 0.1, (v) => (l.en[i] = v))),
    )
  }

  private fondu(f: Fondu): void {
    this.boite.append(
      this.curseur('Noir au début', f.noirDe, [0, 1, 0.05], (v) => (f.noirDe = v)),
      this.curseur('Noir à la fin', f.noirA, [0, 1, 0.05], (v) => (f.noirA = v)),
    )
  }

}

