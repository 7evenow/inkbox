in vec3 vNormale;
flat in float vFenetres;
flat in float vLoin;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec3 uAir;

out vec4 couleur;

/** Un trait tous les `pas` mètres, jamais plus fin qu'un pixel. */
float quadrillage(vec2 p, float pas, float epaisseur) {
  vec2 pixel = fwidth(p);
  vec2 d = abs(fract(p / pas + .5) - .5) * pas;
  vec2 demi = max(vec2(epaisseur * .5), pixel * .5);
  vec2 trait = (1. - smoothstep(demi - pixel * .5, demi + pixel * .5, d)) * min(vec2(1.), epaisseur / pixel);
  return max(trait.x, trait.y);
}

/** Le sol : des dalles d'un mètre, de teintes à peine différentes, et un trait plus fort tous les 5 m. */
vec3 dallage(vec3 teinte) {
  vec2 p = vPosition.xz;
  float dalle = hacher(floor(p) + 7.);
  teinte *= 1. - .035 * step(.62, dalle) - .035 * step(.86, dalle);
  teinte = mix(teinte, teinte * vec3(.86, .84, .93), quadrillage(p, 1., .022));
  return mix(teinte, teinte * vec3(.76, .72, .88), quadrillage(p, 5., .06));
}

float nappe(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), u.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), u.x), u.y);
}

/** Des briques, dessinées par plaques : un mur couvert partout brouillerait l'image. */
vec3 briques(vec3 teinte) {
  vec2 p = vSurface / vec2(.62, .24);
  p.x += .5 * mod(floor(p.y), 2.);
  vec2 pixel = fwidth(vSurface);
  float net = 1. - smoothstep(.03, .1, max(pixel.x, pixel.y));
  float plaque = smoothstep(.5, .56, nappe(vSurface * .42 + vNumero) * .7 + nappe(vSurface * 1.3) * .3);
  vec2 d = min(fract(p), 1. - fract(p)) * vec2(.62, .24);
  float joint = 1. - smoothstep(.012, .012 + max(pixel.x, pixel.y), min(d.x, d.y));
  float pleine = step(.72, hacher(floor(p) + vNumero));
  teinte *= 1. - .2 * pleine * mix(.4, 1., plaque) * net;
  return mix(teinte, teinte * vec3(.45, .4, .52), joint * mix(.12, .85, plaque) * net);
}

/** Des coulures sous les toits et des taches sombres au pied des murs. */
vec3 salir(vec3 teinte) {
  float coulure = nappe(vec2(vSurface.x * 2.2 + vNumero * 3., vSurface.y * .12));
  float longueur = 1. + 6. * nappe(vec2(vSurface.x * .9, vNumero));
  teinte *= 1. - .22 * step(.6, coulure) * smoothstep(longueur, longueur * .5, -vSurface.y);
  return teinte;
}

/** Le bitume : des plaques refaites, des fissures à l'encre, un grain. */
vec3 bitume(vec3 teinte) {
  vec2 p = vPosition.xz;
  float pixel = max(fwidth(p.x), fwidth(p.y));
  float net = 1. - smoothstep(.02, .12, pixel);
  teinte *= 1. - .13 * step(.56, nappe(p * .16 + 5.)) - .05 * step(.7, hacher(floor(p * 9.))) * net;
  float fil = abs(nappe(p * .55 + nappe(p * 1.7) * .9) - .5);
  return mix(teinte, teinte * .42, (1. - smoothstep(.004, .012 + pixel * .4, fil)) * step(.5, nappe(p * .2 + 40.)) * net);
}

/** De grandes dalles, et une bordure claire. */
vec3 dalles(vec3 teinte) {
  vec2 p = vPosition.xz;
  teinte *= 1. - .07 * step(.55, hacher(floor(p / 1.5) + 3.));
  return mix(teinte, teinte * vec3(.6, .56, .7), quadrillage(p, 1.5, .03));
}

/** La couleur d'une pièce éclairée, vue de la rue. */
vec3 piece(float tirage) {
  return tirage < .62 ? vec3(1., .74, .36) : tirage < .82 ? vec3(1., .9, .66) : tirage < .93 ? vec3(.5, .84, 1.) : vec3(1., .5, .72);
}

/** Avec les textures : chaque immeuble peint a sa couleur, pastel comme dans un dessin animé. */
vec3 teinteDeFacade() {
  float t = tirageDe(vNumero, 2.);
  if (vMatiere == IMMEUBLE) {
    return t < .24 ? vec3(1.) : t < .42 ? vec3(1., .82, .83) : t < .6 ? vec3(1., .93, .78) : t < .73 ? vec3(.84, .95, .87) : t < .87 ? vec3(.84, .88, .97) : vec3(.93, .85, .75);
  }
  if (vMatiere == CREPI) return t < .5 ? vec3(1.) : t < .75 ? vec3(.86, 1.02, 1.12) : vec3(1.02, .9, 1.04);
  // Les rez-de-chaussée : blancs, crème, roses ou gris bleu.
  if (vMatiere == BETON && vPosition.y < 4.) return t < .4 ? vec3(1.03) : t < .62 ? vec3(1.06, .98, .85) : t < .82 ? vec3(1.04, .86, .87) : vec3(.88, .93, 1.02);
  return vec3(1.);
}

/** La texture pose sa peinture et ses joints sur la teinte du mur. */
void habiller(inout vec3 clair, inout vec3 ombre, int couche, vec4 lu) {
  if (couche == TOIT) {
    float t = tirageDe(vNumero, 4.);
    clair = t < .5 ? vec3(.74, .93, .87) : t < .78 ? vec3(.86, .85, .89) : vec3(.9, .83, .75);
    ombre = t < .5 ? vec3(.47, .65, .77) : t < .78 ? vec3(.6, .57, .75) : vec3(.65, .53, .66);
  }
  if (couche == PAVES) {
    clair = vec3(.85, .67, .62);
    ombre = vec3(.57, .43, .6);
  }
  float peinture = 1. + (lu.b - .5) * (couche == PEINT ? .85 : 1.1);
  // Les grandes auréoles du mur peint passent par-dessus le carrelage, les panneaux et la brique.
  if (couche == CARRELAGE || couche == PANNEAUX || couche == BRIQUES) {
    vec2 ailleurs = vec2(tirageDe(vNumero, 5.), tirageDe(vNumero, 6.));
    peinture *= 1. + (texture(uMatieres, vec3(vSurface / 9. + ailleurs, float(PEINT))).b - .5) * (couche == BRIQUES ? .55 : .8);
  }
  clair *= peinture;
  ombre *= 1. + (peinture - 1.) * .8;
  if (couche == CARRELAGE || couche == PAVES) {
    // Des joints clairs, comme au mortier.
    clair = mix(clair, vec3(.97, .95, .94), lu.a * .65);
    ombre = mix(ombre, ombre * 1.22, lu.a * .65);
  } else {
    clair *= mix(vec3(1.), vec3(.68, .65, .79), lu.a);
    ombre *= mix(vec3(1.), vec3(.72, .69, .83), lu.a);
  }
}

/** Des rangées de fenêtres tracées à l'encre. `soleil` : vers lui, dans le repère du mur. `creux` rend la part de vitre. */
uniform float uFenetres, uPortee;  // la lueur des fenêtres sur le mur : sa force, et jusqu'où elle porte en mètres

void percerFenetres(inout vec3 clair, inout vec3 ombre, inout float brille, vec3 soleil, out float creux) {
  creux = 0.;
  const float ETAGE = 3.5;
  vec2 travee = vec2(vFenetres, ETAGE);
  vec2 p = vec2(vSurface.x, -vSurface.y - 1.1);
  vec2 place = floor(p / travee);
  if (place.y < 0.) return;
  vec2 d = (fract(p / travee) - .5) * travee;
  bool baies = vMatiere == VERRE;
  bool peintes = uTextures > .5;
  // Avec les textures, trois façons de percer un mur : des fenêtres, un bandeau vitré par étage, ou des lames devant les vitres.
  float facon = tirageDe(vNumero, 3.);
  bool bandeau = peintes && (vMatiere == IMMEUBLE || vMatiere == CREPI) && facon < .36;
  bool volets = peintes && !baies && !bandeau && facon > .76;
  vec2 demi = baies ? vec2(.47 * vFenetres, 1.62) : bandeau ? vec2(.5 * vFenetres - .09, .82) : vec2(.29 * vFenetres, 1.02);
  vec2 pixel = fwidth(vSurface);
  float maille = max(pixel.x, pixel.y);
  float bord = max(abs(d.x) - demi.x, abs(d.y) - demi.y);
  float vitre = 1. - smoothstep(-maille * .5, maille * .5, bord);
  float cadre = .07 + maille * .55;
  float trait = (1. - smoothstep(cadre - maille * .6, cadre + maille * .4, abs(bord))) * min(1., .16 / maille);
  float tiers = vFenetres / 3.;
  float axe = bandeau ? abs(fract(d.x / tiers) - .5) * tiers : abs(d.x);
  float montant = (1. - smoothstep(cadre * .5, cadre * .5 + maille, axe)) * vitre * min(1., .1 / maille) * .7;
  float tirage = hacher(place + vNumero * 3.7);
  float reflet = step(.62, fract((d.x + d.y) * .36 + tirage)) * .5;
  float store = step(.72, tirage) * step(-.25, d.y * (tirage > .86 ? 1. : -1.));
  vec3 verreClair = mix(vec3(.72, .73, .9), vec3(.86, .87, .97), max(reflet, store));
  vec3 verreOmbre = mix(vec3(.52, .49, .74), vec3(.6, .57, .8), max(reflet, store));
  if (peintes) {
    // Des vitres sombres, bleu-vert, avec le reflet en aplat.
    float eclat = max(reflet * 2., store * .7);
    verreClair = mix(vec3(.36, .47, .56), vec3(.62, .78, .84), eclat);
    verreOmbre = mix(vec3(.25, .3, .48), vec3(.37, .46, .66), eclat);
  }
  if (baies) {
    verreClair = mix(clair, vec3(.78, .93, 1.), reflet * .8);
    verreOmbre = mix(ombre, vec3(.4, .52, .78), reflet * .8);
    if (peintes) {
      // Les tours de verre reflètent des nuages, d'un seul tenant d'un étage à l'autre.
      vec2 ciel = vec2(vSurface.x + vNumero * 7., vPosition.y * 1.7) * .11;
      float nuage = smoothstep(.56, .58, nappe(ciel) * .7 + nappe(ciel * 3.1) * .3);
      verreClair = mix(verreClair, vec3(.88, .96, 1.), nuage * .75);
      verreOmbre = mix(verreOmbre, vec3(.55, .66, .9), nuage * .6);
    }
  }
  float lame = 0.;
  if (volets && tirage < .68) {
    lame = 1.;
    float fente = smoothstep(.55, .75, fract(d.y / .14)) * (1. - smoothstep(.02, .06, maille));
    verreClair = mix(vec3(.66, .67, .83), vec3(.42, .42, .62), fente);
    verreOmbre = mix(vec3(.45, .43, .66), vec3(.29, .27, .47), fente);
  }
  if (peintes) {
    // La fenêtre est en retrait : le mur jette son ombre sur le haut et sur un côté de la vitre, selon le soleil.
    vec2 decale = soleil.z > .05 ? soleil.xy / max(soleil.z, .35) * .17 : vec2(0., .14);
    vec2 q = vec2(d.x + decale.x, d.y - decale.y);
    float retrait = smoothstep(-maille, maille, max(abs(q.x) - demi.x, abs(q.y) - demi.y)) * (1. - lame * .6);
    verreClair *= 1. - retrait * vec3(.36, .36, .22);
    verreOmbre *= 1. - retrait * vec3(.22, .22, .12);
  }
  // La nuit, une fenêtre sur trois est allumée. Un store ou une silhouette en cache un bout.
  float allumee = step(baies ? .6 : .66, hacher(place * 1.7 + vNumero * 9.1)) * uNuit;
  vec3 chaude = piece(hacher(place + vNumero * 5.3)) * (d.y > .1 * demi.y || tirage < .55 ? 1. : .72);
  float cache = step(hacher(place + 77.), .22) * step(length(vec2((d.x - .2) * 1.6, max(0., d.y + .15))), .3);
  chaude *= 1. - .85 * cache;
  verreClair = mix(verreClair, chaude, allumee);
  verreOmbre = mix(verreOmbre, chaude, allumee);
  // De très loin, les fenêtres se fondent dans la façade au lieu de scintiller.
  float net = 1. - smoothstep(.45, 1.1, maille);
  vec3 encre = vec3(.12, .1, .17);
  creux = vitre * net;
  if (bandeau) {
    // L'allège, une dalle claire qui file sous les vitres, et son ombre portée dessous.
    float sous = d.y - demi.y;
    float dalle = smoothstep(.06 - maille, .06 + maille, sous) * (1. - smoothstep(.6 - maille, .6 + maille, sous)) * net;
    float ombree = smoothstep(.6 - maille, .6 + maille, sous) * (1. - smoothstep(.78 - maille, .78 + maille, sous)) * net;
    clair = mix(clair, mix(clair, vec3(1.), .6), dalle) * mix(vec3(1.), vec3(.74, .72, .86), ombree);
    ombre = mix(ombre, mix(ombre, vec3(1.), .22), dalle) * mix(vec3(1.), vec3(.82, .8, .9), ombree);
    creux = max(creux, dalle);
  }
  brille = max(brille, allumee * vitre * (1. - max(trait, montant)) * mix(.45, .4, store) * mix(.55, 1., net));
  // La nuit, chaque fenêtre allumée éclaire le mur autour d'elle, de sa couleur.
  if (uNuit > 0. && uFenetres > 0.) {
    vec3 lueur = vec3(0.);
    float force = 0.;
    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        vec2 autre = place + vec2(i, j);
        if (autre.y < 0. || hacher(autre * 1.7 + vNumero * 9.1) < (baies ? .6 : .66)) continue;
        float part = max(0., 1. - length(max(abs(d - vec2(i, j) * travee) - demi, 0.)) / uPortee);
        lueur += piece(hacher(autre + vNumero * 5.3)) * part * part;
        force += part * part;
      }
    }
    if (force > 0.) {
      float k = min(force, 1.) * uFenetres * uNuit * (1. - vitre);
      vec3 teinte = lueur / force;
      clair = mix(clair, clair * teinte * 1.25 + teinte * .12, k);
      ombre = mix(ombre, ombre * teinte * 1.25 + teinte * .1, k);
      brille = max(brille, k * .3);
    }
  }
  clair = mix(mix(clair, vec3(.85, .85, .93), .3), mix(mix(clair, verreClair, vitre), encre, max(trait, montant)), net);
  ombre = mix(mix(ombre, vec3(.6, .57, .8), .3), mix(mix(ombre, verreOmbre, vitre), encre, max(trait, montant)), net);
}

void main() {
  vec3 n = normalize(vNormale);
  vec3 clair = uClair[vMatiere];
  vec3 ombre = uOmbre[vMatiere];
  vec3 t, b;
  repere(n, t, b);
  vec3 versSoleil = vec3(dot(uSoleil, t), dot(uSoleil, b), dot(uSoleil, n));
  int couche = coucheDe(vMatiere, n, vPosition.y);
  vec4 lu = lireMatiere(max(couche, 0));
  if (uTextures > .5) {
    vec3 facade = teinteDeFacade();
    clair *= facade;
    ombre *= mix(vec3(1.), facade, .85);
  }
  if (vMatiere == SOL && n.y > .5) {
    clair = dallage(clair);
    ombre = dallage(ombre);
  }
  if (vMatiere == ASPHALTE && n.y > .5) {
    clair = bitume(clair);
    ombre = bitume(ombre);
  }
  if (vMatiere == TROTTOIR && n.y > .5 && couche != PAVES) {
    clair = dalles(clair);
    ombre = dalles(ombre);
  }
  if (couche >= 0) habiller(clair, ombre, couche, lu);
  float brille = 0., vitrage = 0.;
  if (abs(n.y) < .5 && vMatiere >= BRIQUE && vMatiere <= CREPI) {
    if (vMatiere <= BRIQUE_SOMBRE) {
      clair = briques(clair);
      ombre = briques(ombre);
    }
    clair = salir(clair);
    ombre = salir(ombre);
  }
  if (vFenetres > 0. && abs(n.y) < .5) percerFenetres(clair, ombre, brille, versSoleil, vitrage);
  if (vMatiere == VITRINE && abs(n.y) < .5) {
    // Derrière la vitre : des étagères, et ce qu'on y vend.
    vec2 q = vSurface / vec2(.55, .62);
    float objet = step(.35, hacher(floor(q) + vNumero)) * step(abs(fract(q.x) - .5), .16 + .2 * hacher(floor(q) + 9.)) * step(fract(q.y), .35 + .4 * hacher(floor(q) + 4.));
    float reflet = step(.72, fract((vSurface.x + vSurface.y) * .22));
    // Plus clair sous les lampes du plafond, et une planche sous chaque rangée.
    float plafond = mix(.38, 1.05, smoothstep(-2.4, -.1, vSurface.y));
    float planche = step(fract(q.y), .08);
    vec3 dedans = piece(hacher(vec2(vNumero, 3.))) * plafond;
    dedans = mix(dedans, piece(hacher(floor(q) + 21.)) * vec3(.62, .4, .5) * plafond, objet);
    dedans *= 1. - .6 * planche;
    clair = mix(mix(clair, clair * .6, objet * .6), dedans, uNuit) + reflet * .06;
    ombre = mix(mix(ombre, ombre * .6, objet * .6), dedans, uNuit) + reflet * .06;
    brille = .34 * uNuit;
  }
  if (vMatiere >= NEONS) brille = 1.;

  float face = smoothstep(.0, .02, dot(n, uSoleil));
  float soleil = face * ensoleillementDoux(vPosition, n);
  // La trame se serre vers le bas des murs, comme sur une planche.
  float bas = n.y > .5 ? .26 : mix(.36, .15, smoothstep(0., 7., vPosition.y));
  float points = trame(vSurface, vMatiere == IMMEUBLE ? .22 : bas);
  // Une surface texturée porte sa peinture : les points de manga la brouilleraient.
  if (vMatiere >= NEONS || couche >= 0) points = 0.;
  ombre *= 1. - points * uTrame * vec3(.2, .21, .1);
  vec3 teinte = mix(ombre, clair, soleil);
  if (couche >= 0) {
    // Le relief, en aplats : les arêtes tournées vers la lumière s'éclaircissent, les autres se creusent.
    // À l'ombre, la lumière vient du ciel.
    vec3 vers = soleil > .5 ? versSoleil : normalize(vec3(0., .75, .65));
    float pente = dot(reliefDe(lu), vers) - vers.z;
    float hors = 1. - vitrage;
    teinte = mix(teinte, mix(teinte, vec3(1.), .55), smoothstep(.05, .1, pente) * mix(.45, 1., soleil) * hors);
    teinte *= mix(vec3(1.), vec3(.7, .68, .84), smoothstep(.06, .13, -pente) * hors);
  }
  // L'alpha garde ce qui brille dans la nuit.
  couleur = vec4(mix(teinte, uAir, vLoin * (1. - uNuit)), 1. - brille);
}
