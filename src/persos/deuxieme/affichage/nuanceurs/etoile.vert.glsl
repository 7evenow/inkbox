// Ce que ses explosions jettent : des étoiles à quatre branches, des éclats, des anneaux, et des lances de lumière. Le jeu n'en écrit que la naissance.

in vec2 coin;
in vec3 depart;
in vec3 jet;      // jusqu'où elle va, depuis là ; d'un anneau, le sens du souffle ; d'une lance, jusqu'où va sa pointe
in vec3 elan;     // de combien elle l'accompagne, en m/s
in vec4 vie;      // sa naissance, sa durée, la longueur d'une branche ou la demi-largeur d'une lance, son hasard
in vec4 allure;   // de combien elle penche, sa largeur pour une hauteur de 1, le creux entre ses branches, et 1 pour un anneau, 2 pour une lance, 3 pour une boule, 4 pour une amorce, 5 pour un trait, 6 pour un lambeau, 7 pour un panache, -1 pour une étoile rouge

uniform float uTemps;

out vec2 vLa;             // où l'on est, compté en branches
flat out vec4 vAllure;
flat out vec2 vAge;       // de 0 à 1, et son hasard
flat out float vEpais;    // d'un anneau, de combien il s'épaissit
flat out float vDessin;   // le hasard du dessin en cours : il change à chaque dessin

/** Sa lueur déborde d'elle de tant. */
const float LUEUR = 1.6;
/** Dessins par seconde : une forme ne fond pas en douceur, elle est redessinée, comme dans un film d'animation. */
const float CADENCE = 15.;

float sorte(float k) { return fract(sin((vDessin * 91.7 + k * 7.13) * 12.9898) * 43758.5453); }

void main() {
  float age = uTemps - vie.x;
  float part = age / vie.y;
  vLa = vec2(0.);
  vAllure = allure;
  vAge = vec2(part, vie.w);
  vEpais = 0.;
  vDessin = fract(vie.w + floor(max(age, 0.) * CADENCE) * .618);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  float reste = 1. - part;
  vec3 la = depart + elan * age;
  vec3 oeil = cameraPosition - la;
  float loin = length(oeil), taille = vie.z;
  // Tout près de la caméra, elle s'efface : elle ne bouche jamais la vue.
  float pres = smoothstep(.8, 1. + 1.6 * min(taille, 2.), loin);
  if (allure.w > 2.5) {
    vec3 droit = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 debout = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 q;
    if (allure.w > 6.5) {
      // Il jaillit le long du souffle, freine, puis dérive en montant un peu.
      vec2 proj = vec2(dot(jet, droit), dot(jet, debout));
      float vu = length(proj) / max(taille, 1e-3);
      // Droit vers l'oeil ou à l'opposé, il n'a plus de sens à l'écran : il monte.
      vec2 devant = normalize(proj + vec2(0., .25 * taille * (1. - smoothstep(.15, .5, vu))) + vec2(0., 1e-4));
      float longueur = taille * max(vu, .5) * (.45 + .55 * (1. - reste * reste * reste)) * pres;
      vAllure.xy = devant;
      vLa = vec2(mix(-.08, 1.3, coin.x * .5 + .5), coin.y * .6);
      q = (devant * (vLa.x + .12 * part) + vec2(-devant.y, devant.x) * vLa.y) * longueur + vec2(0., .35 * age);
    } else if (allure.w > 4.5) {
      // Traits et lambeaux filent droit et freinent, tournés vers là où ils vont.
      la = depart + elan * age + jet * (1. - reste * reste * reste);
      vec2 allant = vec2(dot(jet, droit), dot(jet, debout));
      float vite = length(allant);
      vec2 devant = allant / max(vite, 1e-3);
      vLa = coin;
      float gros = taille * pres * clamp(loin / 7., .35, 1.);
      if (allure.w > 5.5) {
        vAllure.xy = devant;
        vLa = coin * 1.3;
        q = vLa * gros;
      } else {
        // Il s'étire au départ, puis s'amincit.
        float longueur = gros * (5. + 4. * min(vite, 2.5)) * (1. - part * part);
        q = devant * vLa.x * longueur + vec2(-devant.y, devant.x) * vLa.y * gros * reste;
      }
    } else if (allure.w > 3.5) {
      vLa = coin * 1.3;
      // Elle se ramasse, puis l'éclair s'ouvre d'un coup.
      q = vLa * taille * (part < .6 ? mix(1.5, .35, part / .6) : 1.25) * pres;
    } else {
      // La boule gonfle d'un coup, puis à peine. Orientée, elle s'étire et se décale du côté du souffle.
      vec2 vers = vec2(dot(allure.xyz, droit), dot(allure.xyz, debout));
      vAllure.xy = vers;
      vLa = coin * (2.1 + 1.5 * length(vers));
      float grosseur = taille * (.4 + .6 * (1. - reste * reste * reste)) * pres;
      q = (vLa + .3 * vers) * grosseur;
    }
    la += droit * q.x + debout * q.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
    vec4 avant = projectionMatrix * viewMatrix * vec4(la + oeil / loin * min(taille * .8, loin * .5), 1.);
    gl_Position.z = avant.z / avant.w * gl_Position.w;
    return;
  }
  if (allure.w > 1.5) {
    // Une branche d'étoile, démesurée : elle jaillit d'un trait le long du souffle, puis sa queue rattrape sa pointe.
    vLa = vec2(coin.x * .5 + .5, coin.y * 1.35);
    vec3 cote = normalize(cross(jet, oeil) + vec3(1e-5));
    la += jet * mix(.85 * part * part, 1. - pow(reste, 5.), vLa.x) + cote * vLa.y * taille * pres;
    gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
    return;
  }
  if (allure.w > .5) {
    vEpais = smoothstep(1., 7., loin);
    vLa = coin;
    vec3 a = normalize(abs(jet.y) > .9 ? cross(jet, vec3(1, 0, 0)) : cross(jet, vec3(0, 1, 0)));
    la += (a * coin.x + cross(jet, a) * coin.y) * taille * (1. - reste * reste * reste) * pres + jet * part * .5;
    gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
    return;
  }
  la += jet * (1. - reste * reste * reste);
  // Elle jaillit d'un coup, un peu trop grande, puis se referme. Et elle crépite : à chaque dessin une autre,
  // à côté, d'une autre taille et d'un autre angle. Les petites manquent parfois, ou passent en losange.
  bool petite = taille < .35;
  if (petite && part > .12 && sorte(1.) < .28) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  float ouverte = min(1., .35 + part * 6.) + .18 * sin(min(1., part * 4.) * 3.14159);
  ouverte *= (1. - .45 * part * part) * (petite ? .65 + .7 * sorte(2.) : .84 + .32 * sorte(2.));
  if (petite && sorte(3.) < .14) vAllure.z = 1.;
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  la += (droite * (sorte(4.) - .5) + haut * (sorte(5.) - .5)) * taille * (petite ? 1.5 : .14);
  vLa = coin * vec2(max(allure.y, .3), 1.) * LUEUR * 1.25;
  float penche = allure.x + (sorte(6.) - .5) * (petite ? 1.3 : .45);
  float c = cos(penche), s = sin(penche);
  vec2 q = mat2(c, s, -s, c) * vLa * taille * ouverte * pres;
  la += droite * q.x + haut * q.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
  // Un peu devant là où elle est : ni le sol ni le mur ne la coupe en deux.
  vec4 devant = projectionMatrix * viewMatrix * vec4(la + oeil / loin * min(taille * .85, loin * .5), 1.);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
}
