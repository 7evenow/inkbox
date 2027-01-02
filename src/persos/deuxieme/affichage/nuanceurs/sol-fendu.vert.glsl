// Le sol qu'un pouvoir a fendu, en vrais morceaux : des plaques de bitume qui se soulèvent, et des fentes droites et cassées. Le jeu n'en écrit que la naissance.

in vec3 coin;    // son numéro de coin, de 0 à 4, 1 en haut ou 0 en bas, et de quel côté d'une fente il est
in vec3 centre;
in vec4 coinsA;  // ses coins, à plat, en mètres depuis son centre
in vec4 coinsB;
in vec4 coinsC;  // le dernier, son épaisseur (0 : une fente), et de combien elle se soulève
in vec3 penche;  // autour de quoi elle bascule, et de combien
in vec4 vie;     // sa naissance, sa durée, son numéro, et combien de temps une fente reste chaude

uniform float uTemps;

out vec3 vPosition;
flat out vec3 vEtat;  // 1 pour une fente, sa chaleur, et son numéro
out float vTravers;

const float DEVANT = .014;

void main() {
  float age = uTemps - vie.x, reste = vie.y - age;
  vec2 p = coin.x < .5 ? coinsA.xy : coin.x < 1.5 ? coinsA.zw : coin.x < 2.5 ? coinsB.xy : coin.x < 3.5 ? coinsB.zw : coinsC.xy;
  float epais = coinsC.z;
  vEtat = vec3(epais > 0. ? 0. : 1., clamp(1. - age / max(vie.w, 1e-3), 0., 1.), vie.z);
  vTravers = coin.z;
  if (age < 0. || reste <= 0.) {
    vPosition = vec3(0.);
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 la;
  if (epais > 0.) {
    // Elle saute d'un coup, trop haut, et se rassoit. À la fin, elle rentre dans le sol.
    float saute = 1. - exp(-age * 30.) + .5 * sin(min(1., age * 4.5) * 3.14159) * exp(-age * 5.);
    float part = saute * smoothstep(0., .9, reste);
    la = vec3(p.x, (coin.y - 1.) * epais, p.y);
    float angle = length(penche);
    if (angle > 1e-4) {
      vec3 axe = penche / angle;
      angle *= part;
      la = mix(axe * dot(axe, la), la, cos(angle)) + cross(axe, la) * sin(angle);
    }
    la.y += coinsC.w * part - .02 - .12 * (1. - smoothstep(0., .5, reste));
  } else {
    // Une fente se referme en s'amincissant.
    float ferme = smoothstep(0., 1.1, reste);
    vec2 milieu = coin.x < 1.5 ? .5 * (coinsA.xy + coinsA.zw) : .5 * (coinsB.xy + coinsB.zw);
    vec2 bord = (p - milieu) * ferme * min(1., age * 16.);
    // De loin et de biais, jamais plus fine qu'un trait de plume : sinon elle se dessine en pointillés.
    vec3 vers = cameraPosition - centre;
    float mince = min(.07, .0011 * dot(vers, vers) / max(.3, abs(vers.y)));
    float large = length(bord);
    if (large > 1e-4) bord *= ferme < .05 ? 0. : max(1., mince / large);
    la = vec3(milieu + bord, DEVANT).xzy;
  }
  vPosition = centre + la;
  // De loin, elle se décolle un peu plus : sinon le sol la mange par endroits.
  if (epais <= 0.) vPosition += normalize(cameraPosition - vPosition) * distance(cameraPosition, vPosition) * .006;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.);
}
