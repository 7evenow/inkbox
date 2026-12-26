/** Retrouve un élément de la page. Son absence est une erreur du programme. */
export function trouver<T extends Element = HTMLElement>(selecteur: string, dans: ParentNode = document): T {
  const element = dans.querySelector<T>(selecteur)
  if (!element) throw new Error(`Élément introuvable : ${selecteur}`)
  return element
}

/** Crée un élément, avec ses attributs et son contenu. */
export function creer<K extends keyof HTMLElementTagNameMap>(
  nom: K,
  attributs: Record<string, string> = {},
  ...contenu: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(nom)
  for (const [attribut, valeur] of Object.entries(attributs)) element.setAttribute(attribut, valeur)
  element.append(...contenu)
  return element
}

/** Un texte où les touches sont entre crochets, comme `[Maj]` : chacune devient une petite touche dessinée. */
export function avecTouches(texte: string): (Node | string)[] {
  // Devant un double signe, l'espace ne se coupe pas en fin de ligne.
  return texte
    .replaceAll(/ (?=[:;])/g, '\u00a0')
    .split(/\[(.+?)\]/)
    .map((morceau, i) => (i % 2 === 1 ? creer('kbd', {}, morceau) : morceau))
}

/** Un petit dessin au trait, pour un bouton. */
export function icone(trace: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const ligne = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  ligne.setAttribute('d', trace)
  svg.append(ligne)
  return svg
}
