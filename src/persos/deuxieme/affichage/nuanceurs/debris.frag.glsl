in vec3 vPosition;
flat in vec2 vEtat;
flat in vec3 vDepart;

uniform vec3 uSoleil;
uniform bool uBrulants;

out vec4 couleur;

// Du béton clair, comme les toits. Du côté de l'explosion, il est encore brûlant.
const vec3 CLAIR = vec3(.86, .84, .9), OMBRE = vec3(.52, .47, .68), BRULANT = vec3(1., .52, .08);

void main() {
  vec3 n = normalize(cross(dFdx(vPosition), dFdy(vPosition)));
  vec3 teinte = dot(n, uSoleil) > .1 ? CLAIR : OMBRE;
  bool brule = uBrulants && vEtat.x < .22 && dot(n, normalize(vDepart - vPosition)) > .25;
  couleur = brule ? vec4(BRULANT, .55) : vec4(teinte, 1.);
}
