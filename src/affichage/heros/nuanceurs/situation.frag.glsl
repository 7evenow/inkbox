// Ce qui dépend du moment et du lieu, posé sur l'image du look avant ses derniers effets : la pénombre d'un pouvoir, la lumière d'une explosion,
// la pluie et le sol mouillé, la brume au fond des rues, l'orage d'un boss, le claquement d'un coup de grâce. Sans rien de tout ça, rien ne se calcule.
// Se place après COMMUN (partage.js).

uniform sampler2D uImage, uLueur;
uniform vec2 uBrume;       // hauteurs où la brume des rues commence, et où elle cache tout
uniform float uPenombre;   // de 0 à 1 : la ville s'assombrit autour de lui
uniform vec3 uOrage;       // le ciel d'un boss : sa force de 0 à 1, l'heure de la pluie, et l'éclair de 0 à 1
uniform vec4 uEclair;      // un coup de grâce : d'où partent les traits, sa force, et lequel de ses dessins
uniform vec3 uTeinteEclair;
uniform float uPluie, uReflets;
uniform sampler2D uRefletsDuSol;
// Les lumières brèves des effets (eclats.ts) : où elles sont, depuis la caméra, et jusqu'où elles portent.
uniform vec4 uEclats[ECLATS];
uniform vec3 uFeux[ECLATS];
uniform int uAllumes;

const vec3 AIR_NUIT = vec3(.04, .026, .088);

/** De la famille du look à un effet, un corps, ou rien. */
bool estUnEffet(vec2 uv) { return textureLod(uT1, uv, 0.).a < -1.; }

/** La lumière brève d'une explosion : la même loi que celle des lampes, sans palier. `rayon` : de la caméra à ce point. */
vec3 feuSur(vec3 rayon, vec3 n) {
  vec3 somme = vec3(0.);
  for (int i = 0; i < uAllumes; i++) {
    vec3 l = uEclats[i].xyz - rayon;
    float loin = length(l), a = 1. - loin / uEclats[i].w;
    if (a > 0.) somme += uFeux[i] * .87 * smoothstep(0., .47, a) * smoothstep(-.15, .4, dot(n, l) / max(loin, .001));
  }
  return somme;
}
/** Sa lueur dans l'air, entre la caméra et ce qu'elle voit à cette distance. */
vec3 feuDansLAir(vec3 vers, float loin) {
  vec3 somme = vec3(0.);
  for (int i = 0; i < uAllumes; i++) {
    float b = dot(uEclats[i].xyz, vers);
    float h = length(uEclats[i].xyz - vers * b) / uEclats[i].w;
    // Derrière la caméra, elle s'efface en douceur : sinon l'image se couperait en deux.
    somme += uFeux[i] * smoothstep(-.1, .25, b / uEclats[i].w) * smoothstep(-.12, .05, (loin - b) / uEclats[i].w) * pow(max(0., 1. - h * 1.9), 2.5);
  }
  return somme;
}

/** Trois rideaux de traits obliques, de plus en plus loin. */
float averse(vec3 v, float distance) {
  float tour = atan(v.x, v.z), haut = v.y / max(length(v.xz), .2), somme = 0.;
  for (int i = 0; i < 3; i++) {
    float fond = 3. + float(i) * 5.;
    if (distance < fond) break;
    vec2 q = vec2((tour + haut * .05) * (30. + float(i) * 26.), haut * fond * .34 + uTemps * (5.2 - float(i) * .5));
    float colonne = floor(q.x);
    q.y += hacher(vec2(colonne, float(i) * 9.)) * 13.;
    float la = step(.62, hacher(vec2(colonne, floor(q.y) + float(i) * 37.)));
    vec2 f = fract(q);
    float fin = .055 + .02 * float(i);
    somme += la * smoothstep(fin, 0., abs(f.x - .5)) * smoothstep(0., .1, f.y) * smoothstep(.62, .3, f.y) * (.5 - .11 * float(i));
  }
  return somme * smoothstep(1.7, .7, abs(haut)) * smoothstep(-1.6, .3, uOeil.y);
}

/** La pluie d'encre du combat final : de longues gouttes noires qui tombent de travers, en trois plans, et un éclair brisé dans le ciel. */
vec3 orage(vec3 teinte, float ciel, float perso) {
  float force = uOrage.x, temps = uOrage.y, eclat = uOrage.z;
  // Le décor s'éteint, le ciel plus encore. Eux restent lisibles.
  teinte = mix(teinte, teinte * mix(mix(vec3(.72, .72, .86), vec3(.44, .42, .64), ciel), vec3(.95, .94, 1.), perso), force);
  float goutte = 0.;
  for (int i = 0; i < 3; i++) {
    float plan = float(i);
    float x = (gl_FragCoord.x + gl_FragCoord.y * .18) / uRes.y / (.0032 + .0016 * plan);
    float colonne = floor(x);
    float sort = fract(sin(colonne * (12.9898 + plan) + plan * 4.1) * 43758.5453);
    float chute = fract(gl_FragCoord.y / uRes.y * (1.3 + plan * .5) + temps * (1.7 + plan * .6) + sort * 9.);
    float large = 1. - smoothstep(.16, .34, abs(fract(x) - .5));
    goutte = max(goutte, step(.91, sort) * step(chute, .09) * large * (.55 + .2 * plan));
  }
  teinte = mix(teinte, vec3(.02, .017, .03), goutte * force * .38);
  // L'éclair : tout blanchit d'un coup, et une ligne brisée fend le ciel.
  float ligne = .3 + .4 * fract(floor(temps * .7) * .37);
  float brise = ligne + .14 * (abs(fract(vUv.y * 5.3 + temps) - .5) - .25) + .05 * (abs(fract(vUv.y * 17.7) - .5) - .25);
  float trait = ciel * smoothstep(.006, .0015, abs(vUv.x - brise));
  teinte = mix(teinte, teinte * 1.5 + vec3(.2, .18, .34), eclat * mix(1., .35, perso));
  return mix(teinte, vec3(.96, .93, 1.), trait * step(.05, eclat));
}

/** Un trait de pinceau par part de cercle : de 0 à 1, loin du centre et vers le bord de l'image. */
float rayons(vec2 p, float parts, float vide, float graine) {
  float angle = (atan(p.y, p.x) / 6.2831853 + .5) * parts, n = floor(angle);
  float ici = hacher(vec2(n, graine)), debut = vide + .5 * hacher(vec2(n, graine + 7.));
  float large = (.15 + .75 * ici) * smoothstep(debut, debut + .7, length(p));
  float bord = abs(fract(angle) - .5) * 2., fin = parts / (6.2831853 * max(length(p), .01) * uRes.y) * 2.;
  return ici < .3 || large <= 0. ? 0. : (1. - smoothstep(large - fin, large + fin, bord)) * min(1., large / fin);
}
/** L'image d'un coup de grâce : le temps de quelques dessins, la ville s'efface. Du papier, des traits qui partent du choc, et eux en encre pleine. */
vec3 claquer(Px x, vec3 teinte) {
  const vec3 PAPIER = vec3(.975, .96, .93), NOIR = vec3(.05, .035, .075);
  float clarte = dot(x.clair, vec3(.3, .5, .2)), genre = -textureLod(uT1, vUv, 0.).a;
  // L'étoile du choc reste telle quelle.
  if (genre > 197.5 && genre < 198.5) return clarte > .55 ? x.clair : NOIR;
  float trait = contour(vUv, .9 * uEch);
  // Eux : tout noir, et ce qui est clair chez eux reste blanc. Un trait blanc les détache l'un de l'autre.
  if (x.perso) return mix(NOIR, PAPIER, clarte > .6 ? 1. - trait : .8 * trait);
  vec2 p = (vUv - uEclair.xy) * vec2(uRes.x / uRes.y, 1.);
  float graine = 3. + 11. * uEclair.w;
  vec3 fond = mix(PAPIER, uTeinteEclair, .8 * rayons(p, 46., .3, graine + 50.));
  // L'encre qui gicle autour d'eux reste noire.
  fond = mix(fond, NOIR, max(trait * .28, step(clarte, .16) * step(x.dist, 14.)));
  return mix(fond, NOIR, rayons(p, 90., .42, graine));
}

void main() {
  vec4 image = textureLod(uImage, vUv, 0.);
  vec3 teinte = image.rgb;
  float eclat = image.a;
  Px x = lire(vUv);
  bool effet_ = estUnEffet(vUv), ciel = x.fam == 0;
  vec4 lueur = textureLod(uLueur, vUv, 0.);
  // Ce qui brille, même en partie, garde ses propres couleurs.
  float mat = effet_ ? 0. : lueur.a * (1. - smoothstep(.05, .4, eclat));

  // Le sol mouillé renvoie la rue. Sous terre, il est sec.
  if (uReflets > 0. && uNuit > 0. && x.fam == SOL && x.n.y > .9 && x.p.y > -.9) {
    float flaque_ = flaques(x.p.xz), rasant_ = pow(1. - clamp(-x.vers.y, 0., 1.), 4.);
    vec4 reflet = agrandir(uRefletsDuSol, vUv, x.dist, 3);
    float part = mix(.26 + .5 * rasant_, .5 + .45 * rasant_, flaque_) * uReflets * uNuit;
    vec3 lumiere = teinte * teinte * (1. - .45 * min(uReflets, 1.) * uNuit * mix(.5, 1., flaque_)) + mix(AIR_NUIT * .8, reflet.rgb, reflet.a) * part;
    teinte = sqrt(lumiere);
  }
  // Un gros pouvoir : la ville s'assombrit. Eux, les effets et ce qui brille gardent leurs couleurs. Le ciel l'a déjà fait.
  if (uPenombre > 0. && !ciel && !x.perso) teinte = mix(teinte, teinte * mix(vec3(.2, .17, .42), vec3(.3, .27, .6), dot(teinte, vec3(.33))), uPenombre * mix(1., .65, uNuit) * mat);
  if (uAllumes > 0) {
    vec3 rayon = x.p - uOeil;
    if (!ciel && mat > 0.) {
      vec3 feu = feuSur(rayon, x.n) * mat;
      float fort = max(feu.r, max(feu.g, feu.b));
      if (fort > 0.) {
        // En plein jour, une lumière teinte plus qu'elle n'éclaire. La nuit, elle éclaire.
        vec3 jour = mix(teinte, min(vec3(1.), (teinte * (.75 + .5 * feu / fort) + .2 * (.2 + x.clair)) * feu / fort), min(1., fort) * .72);
        teinte = mix(jour, teinte + x.clair * feu * .82 * (1. - teinte), uNuit);
      }
    }
    vec3 air = feuDansLAir(ciel ? x.vers : normalize(rayon), ciel ? 400. : length(rayon)) * .38 * (effet_ ? 0. : 1.);
    teinte = 1. - (1. - teinte) * (1. - clamp(air, 0., 1.));
  }
  // Vue des toits, la rue se perd dans la brume.
  if (!ciel) teinte = mix(teinte, mix(vec3(.7, .82, .98), vec3(.12, .13, .32), uNuit), smoothstep(uBrume.x, uBrume.y, x.p.y));
  if (uPluie > 0. && uNuit > 0.) teinte += averse(x.vers, ciel ? 1e4 : x.dist) * uPluie * uNuit * (vec3(.2, .24, .34) + teinte * .5);
  if (uEclair.z > 0.) {
    teinte = mix(teinte, claquer(x, teinte), uEclair.z);
    eclat *= 1. - uEclair.z;
  }
  if (uOrage.x > 0.) teinte = orage(teinte, ciel ? 1. : 0., x.perso || effet_ ? 1. : 0.);
  sortie = vec4(teinte, eclat);
}
