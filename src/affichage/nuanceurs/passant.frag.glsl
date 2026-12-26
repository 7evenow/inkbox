// Un passant : deux tons nets par vêtement, comme le reste de la ville.

flat in int vHabit;

uniform vec3 uHabits[6];

const vec3 A_L_OMBRE = vec3(.58, .52, .7);

void main() {
  vec3 ton = uHabits[vHabit];
  couleur = vec4(mix(ton * A_L_OMBRE, ton, auSoleil(versDehors(), .06)), 1.);
}
