in vec3 repos;

out vec3 vRepos;  // où était ce sommet au repos : ses filets suivent son corps

void main() {
  vRepos = repos;
  poser(suivre());
}
