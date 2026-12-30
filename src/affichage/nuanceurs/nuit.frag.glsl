// La nuit : l'image du jour s'éteint, puis chaque lampe la rallume, avec ses ombres et son halo dans la brume.
// Tout se calcule sur l'image finie : perso, ennemis et effets sont éclairés sans rien savoir de la nuit.
// Les couleurs sont ici des quantités de lumière. La composition les ramène à l'écran.

in vec2 vEcran;

uniform sampler2D uCouleur;       // l'alpha dit ce qui brille : 1 pour rien, moins pour une vitre ou un néon
uniform sampler2D uEncre;
uniform sampler2D uProfondeur;
uniform sampler2D uHalos;         // la brume autour des lampes, en petit
uniform vec2 uPlans;
uniform mat4 uVersMonde;
uniform vec3 uOeil;
uniform vec3 uAirNuit;
uniform float uNuit;
uniform float uNeons;
uniform float uPaliers;            // 0 : la lumière baisse sans marches ; 0.65 : deux aplats
uniform float uDouces;             // 1 : la pénombre s'élargit loin de la lampe
uniform mat4 uVersLampe[LAMPES];  // de la ville à ce que voit chaque lampe
uniform sampler2DShadow uOmbres;       // ce que voient les lampes : le décor, qui ne bouge pas
uniform sampler2DShadow uOmbresVives;  // et ceux qui bougent, pour les lampes les plus proches de lui
uniform int uVives[VIVES];
uniform int uProches[LAMPES];     // celles qui éclairent quelque chose dans l'image
uniform int uNombre;

out vec4 couleur;

vec3 normale(vec2 plat) {
  vec2 p = plat * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}

/** Vers où lire les ombres : au hasard d'un point à l'autre, pour un bord doux. */
vec2 tour;

/** Lit la case d'une lampe dans une planche d'ombres : le bord est plus flou loin d'elle. */
float lire(sampler2DShadow planche, vec3 c, vec2 rang, vec2 cases, float flou) {
  float somme = 0.;
  vec2 autour = tour * flou;
  for (int i = 0; i < 4; i++) {
    vec2 q = clamp(c.xy + autour, .004, .996);
    autour = vec2(-autour.y, autour.x);
    somme += textureLod(planche, vec3((rang + q) / cases, c.z), 0.);
  }
  if (uDouces < .5) return somme * .25;
  // Douces : quatre points de plus, entre les premiers et plus près, pour un bord large sans grain.
  autour = vec2(tour.x - tour.y, tour.x + tour.y) * flou * .45;
  for (int i = 0; i < 4; i++) {
    vec2 q = clamp(c.xy + autour, .004, .996);
    autour = vec2(-autour.y, autour.x);
    somme += textureLod(planche, vec3((rang + q) / cases, c.z), 0.);
  }
  return somme * .125;
}

/** 1 si la lampe voit ce point, 0 s'il est dans une ombre. */
float eclaire(int i, vec3 p, float distance) {
  vec4 q = uVersLampe[i] * vec4(p, 1.);
  if (q.w <= 0.) return 1.;
  vec3 c = q.xyz / q.w;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  float flou = .0016 + mix(.00016, .0004, uDouces) * distance;
  float vu = i >= FIXES ? 1. : lire(uOmbres, c, vec2(i % COTE, i / COTE), vec2(COTE), flou);
  for (int k = 0; k < VIVES; k++) if (uVives[k] == i) vu = min(vu, lire(uOmbresVives, c, vec2(k, 0), vec2(VIVES, 1), flou));
  return vu;
}

void main() {
  vec4 image = textureLod(uCouleur, vEcran, 0.);
  vec3 matiere = image.rgb * image.rgb;
  float brille = clamp(1. - image.a, 0., 1.);
  vec4 encre = textureLod(uEncre, vEcran, 0.);
  float profondeur = textureLod(uProfondeur, vEcran, 0.).r;
  bool ciel = profondeur >= 1.;
  float z = uPlans.x * uPlans.y / (uPlans.y - profondeur * (uPlans.y - uPlans.x));
  vec4 fond = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
  vec3 rayon = fond.xyz / fond.w * (z / uPlans.y);
  float loin = length(rayon);
  vec3 vers = rayon / loin;
  vec3 p = uOeil + rayon;
  vec3 n = normale(encre.xy);
  float corps = step(199.5, encre.w * 255.);
  float bord = pow(1. - clamp(dot(n, -vers), 0., 1.), 2.5);

  // La lune et la lueur de la ville : de quoi lire les formes, plus froid en haut qu'en bas.
  vec3 lueur = mix(vec3(.045, .026, .07), vec3(.032, .042, .125), n.y * .5 + .5);
  vec3 lumiere = lueur;
  vec3 lisere = vec3(.02, .03, .07);
  float visible = min(loin, 160.);
  vec3 halo = agrandir(uHalos, vEcran, visible, 2).rgb;
  float angle = hacher(gl_FragCoord.xy) * 6.2832;
  tour = vec2(cos(angle), sin(angle));
  if (!ciel) for (int j = 0; j < uNombre; j++) {
    int i = uProches[j];
    vec3 l = uLampes[i].xyz - p;
    float d = dot(l, l);
    if (d > uLampes[i].w * uLampes[i].w) continue;
    d = sqrt(d);
    l /= d;
    float portee = 1. - d / uLampes[i].w;
    float force = portee * portee * 42. / (6. + d * d * .46);
    // Une enseigne éclaire toute la rue, un phare seulement devant lui.
    float dedans = dot(-l, uVers[i]);
    float devant = i < FIXES ? smoothstep(-.25, .45, dedans) : smoothstep(.8, .94, dedans);
    if (i >= FIXES) force = portee * 9. / (4. + d * d * .035) * devant;
    float face = dot(n, l);
    // Un peu de sa lumière rebondit partout autour d'elle, même dans les ombres.
    lumiere += uCouleurs[i] * force * (i < FIXES ? .07 : .02) * (.6 + .4 * face);
    if (devant <= 0. || (face <= 0. && corps < .5)) continue;
    // Deux paliers, comme deux aplats de peinture, adoucis juste ce qu'il faut.
    float pale = mix(clamp(face, 0., 1.), smoothstep(.04, .16, face) * .45 + smoothstep(.42, .56, face) * .4, uPaliers);
    // Trop faible pour se voir : inutile de chercher ses ombres.
    if (force * devant * max(uCouleurs[i].r, max(uCouleurs[i].g, uCouleurs[i].b)) < .002) continue;
    float vu = eclaire(i, p + n * .05 + l * .04, d);
    lumiere += uCouleurs[i] * force * devant * pale * vu;
    lisere += uCouleurs[i] * force * devant * vu * smoothstep(-.5, .4, face);
  }

  vec3 feu = vec3(0.);
  if (uAllumes > 0) {
    // Ce qui brille déjà n'en reçoit rien : le feu garde ses couleurs.
    if (!ciel) feu = feuSur(rayon, n) * step(brille, .02);
    lumiere += feu * feu * .7;
    lisere += feu * .25;
    vec3 lueurDuFeu = feuDansLAir(vers, visible);
    halo += lueurDuFeu * lueurDuFeu * 4.;
  }

  vec3 teinte = matiere * lumiere;
  // Un corps presque noir se détache par ses bords, qui prennent la couleur des néons.
  // Ni la peau ni les cheveux : autour d'une tête, ce bord clair ferait un halo.
  float noir = (1. - smoothstep(.02, .06, dot(matiere, vec3(.333)))) * (1. - step(200.5, encre.w * 255.) * step(encre.w * 255., 201.5));
  teinte += corps * bord * noir * lisere * .55;
  teinte = mix(teinte, matiere * uNeons * 2.6, brille);
  if (ciel) teinte = matiere;

  // La brume : plus épaisse près du sol, elle avance par nappes.
  float bas = exp(-max(p.y, 0.) * .16);
  float epais = ciel ? .0 : 1. - exp(-loin * .0062 * uBrumeNuit * (.55 + .9 * bas));
  teinte = mix(teinte, uAirNuit, epais * .85);
  // L'encre du sol et sa vague (numéros 77 et 78 de la famille 200) restent noires : sur elles, le halo chaud des
  // lampadaires virerait au kaki.
  float flaque = corps * step(abs(encre.z * 255. - 77.5), 1.) * step(abs(encre.w * 255. - 200.), .5);
  teinte += halo * .017 * uBrumeNuit * uNeons * mix(vec3(1.), vec3(.12, .1, .45), flaque);

  // Entre le jour et la nuit, un instant de crépuscule.
  vec3 jour = image.rgb * image.rgb;
  float couchant = uNuit * (1. - uNuit) * 4.;
  jour *= mix(vec3(1.), vec3(1.05, .55, .5), couchant);
  // La courbe de la composition écrase les fortes lumières : le jour la traverse sans changer.
  jour = -log(max(1. - jour, vec3(.004))) / EXPOSITION;
  couleur = vec4(mix(jour, teinte, uNuit), 1. - epais);
}
