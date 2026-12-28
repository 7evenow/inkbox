import subprocess,sys
R='/tmp/essai/mut/'
M=[
 ('src/principal.ts','    commandes.donner(touches, racine)\n',"    if (!donne) commandes.donner(touches, racine)\n    donne = true\n"),
 ('src/principal.ts','    accueil.montrerLesTouches(touches)\n',"    if (!donne) accueil.montrerLesTouches(touches)\n    donne = true\n"),
]
for f,a,b in M:
    p=R+f; s=open(p).read(); assert a in s,(f,a)
    t=s.replace(a,b)
    if 'donne' in b: t=t.replace("  function presenter(): void {","  let donne = false\n  function presenter(): void {")
    open(p,'w').write(t)
    r=subprocess.run('npx vitest run tests/page.test.ts',shell=True,capture_output=True,text=True,cwd=R,stdin=subprocess.DEVNULL,timeout=170).stdout
    open(p,'w').write(s)
    print(f,'| ',a.strip()[:60],'→',[l.strip()[:80] for l in r.split('\n') if '×' in l or 'Tests ' in l],flush=True)
