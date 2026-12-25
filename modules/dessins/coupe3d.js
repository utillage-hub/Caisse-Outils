// ---------- Conditions de coupe : l'opération en 3D ----------
// Une scène par opération : l'outil a sa vraie forme, la matière disparaît là où il passe, le copeau sort.
// Broche vue de dessus : sens horaire. Une hélice à droite fait alors monter le copeau.
const COUPE3={};
const cyc=(t,T0,d)=>{ const u=(t%T0)/T0; return u<d?u/d:u<d+.06?1:Math.max(0,1-(u-d-.06)/(1-d-.06)*1.6); };   // descend, s'arrête, remonte
const V3=(T,a)=>new T.Vector3(a[0],a[1],a[2]);
// Bloc coupé en deux dans l'axe du trou : la face orange est la coupe
function blocCoupe(T,M,L,H,P,R){
  const g=new T.Group(), s=new T.Shape(); s.moveTo(-L/2,0); s.lineTo(-R,0); s.absarc(0,0,R,Math.PI,0,true); s.lineTo(L/2,0); s.lineTo(L/2,P); s.lineTo(-L/2,P); s.closePath();
  const e=new T.ExtrudeGeometry(s,{depth:H,bevelEnabled:false,curveSegments:moderne3D()?40:20}); e.rotateX(-Math.PI/2); e.translate(0,-H,0);
  const b=new T.Mesh(e,M('piece')); b.userData.part='Pièce'; g.add(b);
  const f=M('coupe'); [-1,1].forEach(k=>{ const w=L/2-R, m=new T.Mesh(new T.PlaneGeometry(w,H),f); m.position.set(k*(R+w/2),-H/2,.003); m.userData.part='Pièce, vue en coupe'; g.add(m); });
  return g; }
// Ce qui reste sous l'outil dans le trou : face de coupe et fond, déplacés à chaque image
function noyau3D(T,M,R,H,hc,r0){ r0=r0||0; const N=28, P=new Float32Array((r0?8:5)*3+(N+1)*6), I=[], g=new T.BufferGeometry(), nf=r0?8:5;
  if(r0) [0,4].forEach(k=>I.push(k,k+1,k+2,k,k+2,k+3)); else I.push(0,1,4,1,3,4,1,2,3);
  for(let i=0;i<N;i++){ const a=nf+i*2; I.push(a,a+1,a+2,a+1,a+3,a+2); }
  g.setAttribute('position',new T.BufferAttribute(P,3)); g.setIndex(I); g.addGroup(0,r0?12:9,0); g.addGroup(r0?12:9,N*6,1);
  const m=new T.Mesh(g,[M('coupe',{side:T.DoubleSide}),M('piece',{side:T.DoubleSide})]); m.userData.part='Matière restante'; m.userData.sansOmbre=true;
  m.pose=y=>{ y=Math.max(y,-H); const h=Math.min(hc,H+y); let n=0; const p=(a,b,c)=>{ P[n++]=a; P[n++]=b; P[n++]=c; };   // y : haut du bord du trou
    if(r0){ [-1,1].forEach(s=>{ p(s*R,y,.003); p(s*r0,y,.003); p(s*r0,-H,.003); p(s*R,-H,.003); }); } else { p(-R,y,.003); p(0,y-h,.003); p(R,y,.003); p(R,-H,.003); p(-R,-H,.003); }
    for(let i=0;i<=N;i++){ const a=Math.PI+Math.PI*i/N; p(R*Math.cos(a),y,R*Math.sin(a)); p(r0*Math.cos(a),y-(r0?0:h),r0*Math.sin(a)); }
    g.attributes.position.needsUpdate=true; g.computeVertexNormals(); g.computeBoundingSphere(); };
  m.pose(0); return m; }
// Copeaux qui montent dans les goujures, puis retombent sur la pièce
function copeauxTrou(T,M,G,R,o){ const L=[], n=o.n||14; for(let i=0;i<n;i++){ const m=new T.Mesh(copeau3D(T,R*(.2+.1*((i*7)%5)/5),1+((i*3)%4)*.5,R*.13),M(i%3?'copeau':'bleu',{side:T.DoubleSide})); m.userData.sansOmbre=false; G.add(m); L.push(m); }
  return (t,prof,rot,actif)=>L.forEach((m,i)=>{ const u=(t*.55+i/n)%1, mt=.55; m.visible=actif; if(!actif) return; const a0=i*2.4;
    if(u<mt){ const k=u/mt, y=-prof+(prof+R*.5)*k; m.position.set(Math.cos(rot+a0)*R*.72,y,-Math.sin(rot+a0)*R*.72); m.rotation.set(k*9,a0,k*5); m.scale.setScalar(.55+.45*k); }
    else { const k=(u-mt)/(1-mt), d=R*(.9+2.1*k), a=a0*1.7; m.position.set(Math.cos(a)*d,Math.max(R*.12,R*.5+R*2.4*k-R*4.6*k*k),-Math.abs(Math.sin(a))*d*.7+R*.3); m.rotation.set(k*7+i,a0,k*6); m.scale.setScalar(1); } }); }
function scenePercage(gen){ return (T,M)=>{
  const g=new T.Group(), R=1, H=5, L=8.4, P=3.4, D=3.6; g.add(blocCoupe(T,M,L,H,P,R));
  const outil=new T.Group(); g.add(outil); let hc=R/Math.tan(59*Math.PI/180), r0=0, tr=.62;
  if(gen==='sym') outil.add(outilHelice(T,M,{R,N:2,helice:30,Lb:7,Ls:1,ame:.18,pointe:118,zl:.07,nom:'Foret hélicoïdal'}));
  if(gen==='asym'){ hc=.12; tr=.7; outil.add(outilHelice(T,M,{R:R*.97,N:2,helice:12,Lb:6.6,Ls:1,ame:.5,zl:.3,zd:.55,rl:1,mat:'sombre',nom:'Corps du foret'}));
    [[.62,0,1],[.3,Math.PI,.62]].forEach(p=>{ const q=new T.Group(), s=.56, m=new T.Mesh(new T.BoxGeometry(s,s,.16),M('tin')); m.userData.part=p[2]===1?'Plaquette périphérique':'Plaquette centrale'; const v=new T.Mesh(new T.CylinderGeometry(.12,.12,.05,18),M('sombre')); v.rotation.x=Math.PI/2; v.position.z=.1; q.add(m,v);
      q.position.set(p[0]*Math.cos(p[1])+(p[2]===1?.1:0),s/2-.1,.14*(p[1]?-1:1)); if(p[1]) q.rotation.y=Math.PI; outil.add(q); }); }
  if(gen==='ale'){ hc=0; r0=.72; tr=.62; const b=new T.Mesh(new T.LatheGeometry([[0,.5],[.62,.5],[.62,1.4],[.5,1.7],[.5,7.4],[0,7.4]].map(p=>new T.Vector2(p[0],p[1])),40),M('sombre')); b.userData.part='Barre d\'alésage'; outil.add(b);
    [0,Math.PI].forEach(a=>{ const q=new T.Group(), c=new T.Mesh(new T.BoxGeometry(.62,.62,.34),M('acier')), i=new T.Mesh(new T.CylinderGeometry(.24,.21,.1,3),M('tin')); c.position.set(.56,.55,-.1); c.userData.part='Cartouche réglable'; i.rotation.x=Math.PI/2; i.rotation.y=Math.PI/2; i.position.set(.8,.2,.1); i.userData.part='Plaquette'; q.add(c,i); q.rotation.y=a; outil.add(q); }); }
  outil.add(porteOutil3D(T,M,R,gen==='ale'?6.6:7.1,4)); outil.children[outil.children.length-1].scale.set(.92,1,.92);
  const n=noyau3D(T,M,R,H,hc,r0); g.add(n); const cop=copeauxTrou(T,M,g,R,{n:gen==='ale'?8:14});
  const et=new T.Mesh(new T.BoxGeometry(L+1.6,.5,P+1.2),M('sombre')); et.position.set(0,-H-.25,-P/2); et.userData.part='Table'; g.add(et);
  let y=0; const cadre=new T.Mesh(new T.BoxGeometry(L+1,H+5.4,P+1)); cadre.position.set(0,-H/2+2.6,-P/2); cadre.updateMatrixWorld();
  const anime=t=>{ const k=cyc(t,6.5,tr); const prof=-1.1+(D+1.1)*k; y=-prof; const rot=-t*(gen==='ale'?9:7); outil.position.y=y-hc*0; outil.rotation.y=rot;
    const mx=(t%6.5)/6.5<tr+.06?prof:D; n.pose(Math.min(0,-Math.max(0,mx-hc))); if(mx<hc&&!r0) n.pose(0); const monte=(t%6.5)/6.5<tr; cop(t,Math.max(0,prof),rot,prof>.2&&monte); };
  return {group:g,cadre,anime,depart:3.2,cotes:()=>[{k:'dc',t:'Dc',a:[-R,1.35,0],b:[R,1.35,0],dy:-8,fixe:1},{k:'d0',t:'d',a:[-r0,-H+.5,0],b:[r0,-H+.5,0],dy:-7,fixe:gen==='ale'},{k:'lp',t:'profondeur',a:[2.1,0,.05],b:[2.1,Math.min(-.01,y),.05],dx:42,fixe:1},
    {k:'f',t:'f',a:[-2.6,2.6,0],b:[-2.6,1.2,0],dx:-12,sens:1,fixe:1},{k:'vf',t:'vf',a:[-2.6,2.6,0],b:[-2.6,1.2,0],dx:-16,sens:1},{k:'n',t:'n ↻',a:[0,3.9,1.4]},{k:'vc',t:'vc au bord',a:[R,y+.5,.3],b:[R+.9,y+.5,1.1],dx:30,sens:1},{k:'pte',t:'angle de pointe',a:[-R,y+hc,0],b:[R,y+hc,0],dy:26},{k:'ap',t:'ap',a:[-R,-H+1.1,0],b:[-r0,-H+1.1,0],dy:-8}] }; }; }
COUPE3.sym=scenePercage('sym'); COUPE3.asym=scenePercage('asym'); COUPE3.ale=scenePercage('ale');

// ----- taraudage : le filet apparaît au passage du taraud (deux moitiés de trou, séparées par un plan de coupe qui descend) -----
function surfaceFilet(T,R,r1,p,H,demi,o){ // hélicoïde à droite ; demi : seulement la moitié arrière
  o=o||{}; const fin=moderne3D(), J=demi?(fin?64:32):(fin?120:60), K=Math.round(H/p*(fin?12:8)), P=[], I=[], a0=demi?0:0, am=demi?Math.PI:2*Math.PI;
  for(let k=0;k<=K;k++) for(let j=0;j<=J;j++){ const th=a0+am*j/J, y=k/K*H; let u=(y/p-th/(2*Math.PI))%1; if(u<0) u+=1; let r=r1+(R-r1)*Math.max(0,Math.min(1,(1-Math.abs(2*u-1))*1.25-.12)); if(o.forme) r=o.forme(r,th,y); P.push(r*Math.cos(th),y,-r*Math.sin(th)); }
  for(let k=0;k<K;k++) for(let j=0;j<J;j++){ const a=k*(J+1)+j; I.push(a,a+1,a+J+1,a+1,a+J+2,a+J+1); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return g; }
function profilFilet(T,R,r1,p,H,L,s){ // face de coupe d'un côté du trou, dents comprises
  const S=new T.Shape(), th=s>0?0:Math.PI, n=Math.round(H/p*12); S.moveTo(s*L/2,-H); S.lineTo(s*L/2,0);
  for(let k=n;k>=0;k--){ const y=k/n*H; let u=(y/p-th/(2*Math.PI))%1; if(u<0) u+=1; S.lineTo(s*(r1+(R-r1)*Math.max(0,Math.min(1,(1-Math.abs(2*u-1))*1.25-.12))),y-H); } S.closePath(); return new T.ShapeGeometry(S); }
function sceneTaraud(gen){ return (T,M)=>{
  const g=new T.Group(), R=1, r1=.84, p=.34, H=4.4, L=8, P=3.2, D=3.3, Lc=6, dbl={side:T.DoubleSide};
  const haut=new T.Plane(new T.Vector3(0,1,0),0), bas=new T.Plane(new T.Vector3(0,-1,0),0);   // haut : au-dessus du taraud (fileté) ; bas : dessous (lisse)
  const s=new T.Shape(); s.moveTo(-L/2,0); s.lineTo(-R*1.02,0); s.absarc(0,0,R*1.02,Math.PI,0,true); s.lineTo(L/2,0); s.lineTo(L/2,P); s.lineTo(-L/2,P); s.closePath(); const e=new T.ExtrudeGeometry(s,{depth:H,bevelEnabled:false,curveSegments:32}); e.rotateX(-Math.PI/2); e.translate(0,-H,0); const b=new T.Mesh(e,M('piece')); b.userData.part='Pièce'; g.add(b);
  const add=(geo,m,part,y)=>{ const x=new T.Mesh(geo,m); x.position.y=y||0; x.userData.part=part; x.userData.sansOmbre=true; g.add(x); return x; };
  add(surfaceFilet(T,R,r1,p,H,true),M('piece',{side:T.DoubleSide,roughness:.41,clippingPlanes:null}).clone(),'Filet taillé',-H).material.clippingPlanes=[haut];
  const lisse=add(new T.CylinderGeometry(r1,r1,H,40,1,true,Math.PI/2,Math.PI),M('piece',dbl).clone(),'Avant-trou',-H/2); lisse.material.clippingPlanes=[bas];
  [-1,1].forEach(k=>{ const a=add(profilFilet(T,R,r1,p,H,L,k),M('coupe',dbl).clone(),'Filet en coupe'); a.position.z=.004; a.material.clippingPlanes=[haut]; const w=L/2-r1, c=add(new T.PlaneGeometry(w,H),M('coupe',dbl).clone(),'Pièce, vue en coupe',-H/2); c.position.set(k*(r1+w/2),-H/2,.004); c.material.clippingPlanes=[bas]; });
  const et=new T.Mesh(new T.BoxGeometry(L+1.6,.5,P+1.2),M('sombre')); et.position.set(0,-H-.25,-P/2); et.userData.part='Table'; g.add(et);
  const outil=new T.Group(); g.add(outil);
  const ent=p*(gen==='form'?2.2:3.2), gouj=gen==='form'?0:3;
  if(gen!=='fdf'){ const geo=surfaceFilet(T,R*1.0,r1*.985,p,Lc,false,{forme:(r,th,y)=>{ const lim=r1*.8+(R-r1*.8)*Math.min(1,y/ent); r=Math.min(r,lim); if(gen==='form') return r*(1-.022*(1-Math.cos(5*th))); const u=((th/(2*Math.PI)*gouj)%1+1)%1; if(u>.62){ const q=(u-.62)/.38; return r-(r-.42)*Math.pow(Math.sin(Math.PI*q),.6)*Math.min(1,(Lc-y)/1.2); } return r; }});
    const c=new T.Mesh(geo,M(gen==='form'?'tin':'rapide',dbl)); c.userData.part=gen==='form'?'Taraud à refouler, sans goujure':'Taraud : dents et goujures'; outil.add(c);
    const bout=new T.Mesh(new T.CircleGeometry(r1*.8,30),M('rapide',dbl)); bout.rotation.x=Math.PI/2; outil.add(bout);
    const q=new T.Mesh(new T.CylinderGeometry(.7,.7,3,40),M('acier')); q.position.y=Lc+1.4; q.userData.part='Queue'; const col=new T.Mesh(new T.CylinderGeometry(.7,r1,.3,40),M('acier')); col.position.y=Lc; const car=new T.Mesh(new T.BoxGeometry(.98,1,.98),M('acier')); car.position.y=Lc+3.3; car.userData.part='Carré d\'entraînement'; outil.add(q,col,car); }
  else { const rf=.6, f=new T.Group(); [0,1,2,3,4,5,6,7,8].forEach(i=>{ for(let z=0;z<3;z++){ const d=new T.Mesh(new T.ConeGeometry(.12,.17,3),M('tin')); const a=z*2.094; d.position.set(Math.cos(a)*(rf-.07),.2+i*p,-Math.sin(a)*(rf-.07)); d.rotation.set(0,a,-Math.PI/2); d.userData.part='Dents de la fraise à fileter'; f.add(d); } });
    const c=new T.Mesh(new T.CylinderGeometry(rf-.14,rf-.14,3.2,30),M('carbure')); c.position.y=1.6; c.userData.part='Fraise à fileter'; const q=new T.Mesh(new T.CylinderGeometry(.5,.5,4.6,30),M('acier')); q.position.y=5.4; f.add(c,q); outil.add(f); outil.f=f; }
  const cop=gen==='tar'?copeauxTrou(T,M,g,R,{n:9}):null, cadre=new T.Mesh(new T.BoxGeometry(L+.6,H+5.6,P+.8)); cadre.position.set(0,-H/2+2.8,-P/2); cadre.updateMatrixWorld(); let y=0;
  const anime=t=>{ const C=9, u=(t%C)/C; if(gen==='fdf'){ const a=-t*1.1, d=R-.6+.02; outil.position.set(Math.cos(a)*d,-H+.7+p*((t*1.1/(2*Math.PI))%1),-Math.sin(a)*d); outil.f.rotation.y=-t*13; haut.constant=H+9; bas.constant=-H-9; y=-H+.7; return; }
    const prof=u<.55?-.6+(D+.6)*(u/.55):u<.6?D:D-(D+.6)*(u-.6)/.4; y=-prof; outil.position.y=y; outil.rotation.y=prof/p*2*Math.PI*-1; const fait=u<.6?prof:D, l=-Math.max(0,fait-ent*.55); haut.constant=-l; bas.constant=l; if(cop) cop(t,Math.max(.1,prof),outil.rotation.y,prof>.5&&u<.55); };
  return {group:g,cadre,anime,depart:3.6,cotes:()=>[{k:'dn',t:gen==='fdf'?'DN':'M',a:[-R,.25,.02],b:[R,.25,.02],dy:gen==='fdf'?-8:-6,fixe:gen==='fdf'},{k:'pas',t:'pas',a:[r1+1.1,-p*1.1,.05],b:[r1+1.1,-p*2.1,.05],dx:22,fixe:1},{k:'lc',t:'Lc',a:[3.5,0,.05],b:[3.5,-D,.05],dx:-16,fixe:1},{k:'lf',t:'entrée Lf',a:[-1.5,y,.1],b:[-1.5,y+ent,.1],dx:-36,fixe:gen==='tar'},{k:'zg',t:'goujure',a:[.2,Math.max(1.4,y+3.4),.9]},{k:'n',t:'n ↻',a:[0,4.4,1]},{k:'vf',t:'vf = n × p',a:[-2.4,2.8,0],b:[-2.4,1.5,0],dx:-32,sens:1,fixe:gen!=='fdf'},{k:'vc',t:'vc',a:[R,1.2,.3],b:[R+.9,1.2,1],dx:14,sens:1},{k:'df',t:'Dc',a:[outil.position.x-.6,.9,outil.position.z],b:[outil.position.x+.6,.9,outil.position.z],dy:-8,fixe:gen==='fdf'},{k:'np',t:'passes',a:[R,-H+1.4,0]},{k:'z',t:'dents',a:[outil.position.x,1.4,outil.position.z+.5]}] }; }; }
COUPE3.tar=sceneTaraud('tar'); COUPE3.form=sceneTaraud('form'); COUPE3.fdf=sceneTaraud('fdf');

// ----- fraisage : la bande de matière s'efface devant la fraise, un plan de coupe la borne en bout de pièce -----
function sceneFraisage(gen){ return (T,M)=>{
  const g=new T.Group(), C={surf:{R:2.3,ap:.5,z0:-1.75,z1:1.75,Lx:10,H:2.2,P:3.5},cont:{R:1,ap:2.1,z0:.62,z1:1,Lx:9,H:3.2,P:3.6},rain:{R:1,ap:1.25,z0:-1,z1:1,Lx:9,H:2.8,P:5}}[gen], {R,ap,z0,z1,Lx,H,P}=C;
  // la fraise avance vers +x ; pièce fixe ; z vers l'observateur
  const zp=gen==='cont'?[-P-.62,-.62]:[-P/2,P/2], bout=new T.Plane(new T.Vector3(-1,0,0),Lx/2), boite=(x0,x1,y0,y1,a,b,m,part)=>{ const q=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,b-a),M(m)); q.position.set((x0+x1)/2,(y0+y1)/2,(a+b)/2); q.userData.part=part; g.add(q); return q; };
  const sg=gen==='cont'?-1:1;   // contournage : la pièce est derrière la fraise
  if(gen==='surf') boite(-Lx/2,Lx/2,-H,0,zp[0],zp[1],'piece','Pièce usinée');
  if(gen==='rain'){ boite(-Lx/2,Lx/2,-H,-ap,zp[0],zp[1],'piece','Pièce'); boite(-Lx/2,Lx/2,-ap,0,zp[0],-R,'piece','Flanc de la rainure'); boite(-Lx/2,Lx/2,-ap,0,R,zp[1],'piece','Flanc de la rainure'); }
  if(gen==='cont'){ boite(-Lx/2,Lx/2,-H,-ap,-R-P,.35,'piece','Pièce'); boite(-Lx/2,Lx/2,-ap,0,-R-P,-R,'piece','Flanc usiné'); }
  const a=gen==='cont'?-z1:z0, b=gen==='cont'?-z0:z1, S=new T.Shape(), n=36, X=z=>Math.sqrt(Math.max(0,R*R-z*z)); // bord mangé par la fraise
  S.moveTo(X(a),-a); for(let i=1;i<=n;i++){ const z=a+(b-a)*i/n; S.lineTo(X(z),-z); } S.lineTo(30,-b); S.lineTo(30,-a); S.closePath();
  const eg=new T.ExtrudeGeometry(S,{depth:ap,bevelEnabled:false}); eg.rotateX(-Math.PI/2); const mr=M('coupe').clone(); mr.clippingPlanes=[bout]; mr.side=T.DoubleSide; const reste=new T.Mesh(eg,mr); reste.userData.part='Matière à enlever'; reste.position.y=gen==='surf'?0:-ap; g.add(reste);
  const y0=gen==='surf'?0:-ap, outil=new T.Group(); outil.position.y=y0; g.add(outil);
  const bf=new T.Mesh(new T.PlaneGeometry(b-a,ap),M('coupe',{side:T.DoubleSide})); bf.rotation.y=Math.PI/2; bf.position.set(Lx/2-.002,y0+ap/2,(a+b)/2); g.add(bf);
  if(gen==='surf'){ const corps=new T.Mesh(new T.LatheGeometry([[0,.35],[R-.55,.35],[R-.34,.62],[R-.3,1.15],[R-.7,1.45],[1.15,1.75],[1.15,2.3],[0,2.3]].map(p=>new T.Vector2(p[0],p[1])),64),M('sombre')); corps.userData.part='Corps de la fraise à surfacer'; outil.add(corps);
    for(let i=0;i<6;i++){ const q=new T.Group(), l=new T.Mesh(new T.BoxGeometry(.62,.72,.3),M('noir')), p=new T.Mesh(new T.CylinderGeometry(.46,.4,.18,8),M('tin')), v=new T.Mesh(new T.CylinderGeometry(.13,.13,.06,18),M('sombre')); l.position.set(R-.52,.72,.2); l.userData.part='Logement de copeau'; p.position.set(R-.34,.42,-.04); p.rotation.x=-Math.PI/2; p.rotation.y=Math.PI/8; p.userData.part='Plaquette carbure à 45°'; v.rotation.x=Math.PI/2; v.position.set(R-.34,.42,-.14); q.add(l,p,v); q.rotation.y=i*Math.PI/3; outil.add(q); }
    const pf=porteOutil3D(T,M,.62,2.3,3.2); outil.add(pf); }
  else { outil.add(outilHelice(T,M,{R,N:gen==='rain'?3:4,helice:40,Lb:4.4,Ls:1.6,ame:gen==='rain'?.42:.55,rl:.93,zl:.06,zd:.36,creux:.03,mat:gen==='rain'?'tin':'carbure',matQ:'acier',nom:'Fraise carbure'})); outil.add(porteOutil3D(T,M,R,5.4,3.4)); }
  // copeaux en virgule, projetés dans le sens de la dent
  const cops=[]; for(let i=0;i<22;i++){ const m=new T.Mesh(copeau3D(T,.13+.05*(i%3),.42+.1*(i%3),gen==='surf'?.26:.34),M(i%4?'copeau':'bleu',{side:T.DoubleSide})); g.add(m); cops.push(m); }
  const et=boite(-Lx/2-.7,Lx/2+.7,-H-.45,-H,zp[0]-(gen==='cont'?1:.5),zp[1]+.5+(gen==='cont'?1:0),'sombre','Table'); let x=0;
  const cadre=new T.Mesh(new T.BoxGeometry(Lx+.8,H+(gen==='surf'?3.4:4.6),P+(gen==='surf'?1.2:.8))); cadre.position.set(0,-H/2+(gen==='surf'?1.6:2.1),(zp[0]+zp[1])/2); cadre.updateMatrixWorld();
  const anime=t=>{ const Cc=8, u=(t%Cc)/Cc, A=-Lx/2-R-.3, B=Lx/2+R*.3; x=u<.9?A+(B-A)*u/.9:B; const leve=u<.9?0:(u-.9)*30; outil.position.set(x,y0+leve,0); outil.rotation.y=-t*(gen==='surf'?4.6:9); reste.position.x=x; reste.visible=u<.9; bf.visible=u<.9&&x+X(Math.max(Math.abs(a),0))<Lx/2+.1; 
    const mord=u<.9&&x+R>-Lx/2&&x<Lx/2-.1; cops.forEach((m,i)=>{ const v=(t*1.25+i/22)%1; m.visible=mord; if(!mord) return; const z=a+(b-a)*((i*7)%22)/22, xx=x+X(z), vz=gen==='cont'?1.6:(i%2?2.2:-2.2), vx=gen==='surf'?-1.4:-1.8; m.position.set(xx+vx*v,Math.max(gen==='rain'?.08:y0+.08,y0+ap*.7+3.4*v-4.6*v*v),z+vz*v*(gen==='rain'?.9:1)); m.rotation.set(v*9+i,i,v*6); m.scale.setScalar(Math.min(1,.3+v*3)); }); };
  return {group:g,cadre,anime,depart:4,cotes:()=>[{k:'dc',t:'Dc',a:[x-R,y0+(gen==='surf'?1.2:3.2),R*.4],b:[x+R,y0+(gen==='surf'?1.2:3.2),R*.4],dy:-7,fixe:1},{k:'ap',t:'ap',a:[Lx/2+.25,y0,b],b:[Lx/2+.25,y0+ap,b],dx:15,fixe:1},{k:'ae',t:gen==='rain'?'ae = Dc':'ae',a:[Lx/2+.1,y0+ap+.12,a],b:[Lx/2+.1,y0+ap+.12,b],dy:-9,dx:10,fixe:1},{k:'vf',t:'vf',a:[x+R+.5,y0+ap+1.1,0],b:[x+R+2,y0+ap+1.1,0],dy:-7,sens:1,fixe:1},{k:'f',t:'f',a:[x+R+.5,y0+ap+1.1,0],b:[x+R+2,y0+ap+1.1,0],dy:-7,sens:1},{k:'fz',t:'fz, une dent',a:[x+R*.95,y0+ap+.1,.1]},{k:'n',t:'n ↻',a:[x,y0+(gen==='surf'?2:4),R*.8]},{k:'vc',t:'vc',a:[x+R*.7,y0+ap+.3,R*.7],b:[x-.2*R,y0+ap+.3,R*1.35],dx:-6,dy:14,sens:1},{k:'z',t:'dents',a:[x-R*.7,y0+.4,R*.7]},{k:'kap',t:gen==='surf'?'κ 45°':'κ 90°',a:[x+R,y0+.2,0]},{k:'lm',t:'longueur usinée',a:[-Lx/2,-H-.1,zp[1]+.2],b:[Lx/2,-H-.1,zp[1]+.2],dy:-6}] }; }; }
COUPE3.surf=sceneFraisage('surf'); COUPE3.cont=sceneFraisage('cont'); COUPE3.rain=sceneFraisage('rain');

// ----- tournage : mandrin à trois mors, barre brute, plaquette et porte-outil -----
function sceneTournage(gen){ return (T,M)=>{
  const g=new T.Group(), R=1.35, L=7.2, xm=-3.4, xf=xm+L, ap=.28, r=R-ap, tourne=new T.Group(); g.add(tourne);
  const cyl=(a,b,x0,x1,m,part,G)=>{ const q=new T.Mesh(new T.CylinderGeometry(a,b,x1-x0,moderne3D()?72:36,1),m); q.rotation.z=Math.PI/2; q.position.x=(x0+x1)/2; q.userData.part=part; (G||tourne).add(q); return q; };
  // mandrin
  cyl(2.75,2.75,xm-2.1,xm-.75,M('sombre'),'Mandrin'); cyl(2.6,2.75,xm-.75,xm-.6,M('gris'),'Mandrin');
  for(let i=0;i<3;i++){ const j=new T.Group(), m1=new T.Mesh(new T.BoxGeometry(.95,1.35,.78),M('acier')), m2=new T.Mesh(new T.BoxGeometry(.5,.62,.78),M('acier')); m1.position.set(xm-.15,R+.68,0); m2.position.set(xm-.36,R+1.5,0); m1.userData.part=m2.userData.part='Mors'; j.add(m1,m2); [-.0,.45].forEach(h=>{ const v=new T.Mesh(new T.CylinderGeometry(.13,.13,.05,16),M('noir')); v.rotation.z=Math.PI/2; v.position.set(xm+.34,R+.55+h,0); j.add(v); }); j.rotation.x=i*2*Math.PI/3+.5; tourne.add(j); }
  const tb=strie3D(T,'#6f6a68','#2c2826'), tf=strie3D(T,'#d5dbe0','#7e8890',240); tb.repeat.set(2,3); tf.repeat.set(2,9);
  const mb=mat3D({color:'#ffffff',map:tb,metalness:.5,roughness:.7}), mf=mat3D({color:'#ffffff',map:tf,metalness:.9,roughness:.27});
  // longueurs variables : cylindres unité étirés
  const brut=cyl(R,R,0,1,mb,'Pièce brute'), fini=cyl(r,r,0,1,mf,'Surface usinée'), cone=cyl(R,R,0,.02,M('coupe'),'Épaulement'); const met=(q,a,b)=>{ q.visible=b-a>.01; q.scale.y=Math.max(.01,b-a); q.position.x=(a+b)/2; };
  let brut2=null, fond=null; if(gen==='gorge') { brut2=cyl(R,R,0,1,mb,'Pièce'); fond=cyl(1,1,0,1,mf,'Fond de gorge'); fini.visible=false; }
  // l'outil vient du côté de l'observateur, face de coupe vers le haut
  const outil=new T.Group(); g.add(outil); let ins;
  if(gen==='iso'){ const s=new T.Shape(), a=80*Math.PI/180, l=1.05, d1=[-Math.cos(a/2+.087)*0,0]; // losange 80°, angle d'attaque 95°
    const p0=[0,0], u=[Math.sin(.087),Math.cos(.087)], v=[Math.sin(.087+a),Math.cos(.087+a)]; s.moveTo(.03,.05); s.quadraticCurveTo(0,0,.07,.01); s.lineTo(v[0]*l,v[1]*l); s.lineTo((u[0]+v[0])*l,(u[1]+v[1])*l); s.lineTo(u[0]*l,u[1]*l); s.closePath();
    const h=new T.Path(); h.absarc((u[0]+v[0])*l/2,(u[1]+v[1])*l/2,.2,0,2*Math.PI); s.holes.push(h); const ge=new T.ExtrudeGeometry(s,{depth:.24,bevelEnabled:true,bevelThickness:.025,bevelSize:.02,bevelSegments:2}); ge.rotateX(Math.PI/2); ins=new T.Mesh(ge,M('tin')); ins.userData.part='Plaquette CNMG, 80°'; outil.add(ins);
    const c=new T.Mesh(new T.CylinderGeometry(.19,.15,.12,20),M('sombre')); c.position.set((u[0]+v[0])*l/2,.02,(u[1]+v[1])*l/2); c.userData.part='Vis de plaquette'; outil.add(c);
    const cs=new T.Shape(); cs.moveTo(.16,.18); cs.lineTo(1.1,.34); cs.lineTo(1.75,1.5); cs.lineTo(1.75,6); cs.lineTo(.12,6); cs.lineTo(.12,1.2); cs.closePath(); const cg=new T.ExtrudeGeometry(cs,{depth:.95,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:1}); cg.rotateX(Math.PI/2); const cb=new T.Mesh(cg,M('sombre')); cb.position.y=-.27; cb.userData.part='Porte-outil'; outil.add(cb); }
  else { const w=.62, l=new T.Mesh(new T.BoxGeometry(w*.72,1.15,3.4),M('sombre')); l.position.set(w/2,-.72,1.95); l.userData.part='Lame'; ins=new T.Mesh(new T.BoxGeometry(w,.3,.75),M('tin')); ins.position.set(w/2,-.15,.375); ins.userData.part='Plaquette à gorge'; const br=new T.Mesh(new T.BoxGeometry(1.5,1.7,3.2),M('sombre')); br.position.set(w/2+.25,-.75,4.6); br.userData.part='Porte-lame'; const bd=new T.Mesh(new T.BoxGeometry(w*.8,.3,2.4),M('acier')); bd.position.set(w/2,.02,1.95); bd.userData.part='Bride'; outil.add(l,ins,br,bd); }
  // copeau : un ressort qui s'allonge, puis casse
  const cop=new T.Mesh(copeau3D(T,.3,7,.17),M('copeau',{side:T.DoubleSide})), cop2=new T.Mesh(copeau3D(T,.3,3,.17),M('bleu',{side:T.DoubleSide})); cop.userData.part=cop2.userData.part='Copeau'; g.add(cop,cop2);
  let x=0, rg=R; const cadre=new T.Mesh(new T.BoxGeometry(L+1.9,5.4,7)); cadre.position.set(.05,-.05,1.4); cadre.updateMatrixWorld();
  const anime=t=>{ const C=9, u=(t%C)/C, rot=-t*7.5; tourne.rotation.x=rot;
    if(gen==='iso'){ const A=xf+.5, B=xm+1.9; x=u<.8?A+(B-A)*u/.8:B; const recul=u<.8?0:Math.min(1.6,(u-.8)*14), rev=u>.9?(u-.9)*10:0; outil.position.set(x+(A-B)*rev,0,r+recul); const xc=u<.8?Math.min(xf,x):B; met(brut,xm-.6,xc); met(fini,xc,xf); cone.position.x=xc; cone.visible=xc<xf-.02; cone.scale.set(1,1,1);
      const v=(t*.8)%1, on=u<.8&&x<xf-.1; cop.visible=on; cop2.visible=on; cop.position.set(x+.28,.22,r+.32); cop.rotation.set(.9,t*7,.5); cop.scale.set(1,.25+.75*v,1); cop2.position.set(x+.5+v*1.4,.6+v*1.1-v*v*4.2,r+.9+v*2.2); cop2.rotation.set(v*6,v*4,v*3); rg=r; }
    else { const w=.62, x0=.7; const k=u<.7?u/.7:u<.76?1:1-(u-.76)/.24*1.4, ent=Math.max(0,Math.min(1,k)); rg=R+.35-(R+.35-.55)*k; outil.position.set(x0,0,rg); const bas=u<.76?Math.min(R,rg):.55; met(brut,xm-.6,x0); met(brut2,x0+w,xf); fond.scale.set(bas,w,bas); fond.position.x=x0+w/2; cone.visible=false; x=x0; const on=u<.7&&rg<R, v=(t*.9)%1; cop.visible=on; cop2.visible=on; cop.scale.set(.9,.2+.7*v,.9); cop.position.set(x0+.3,.2,rg+.45); cop.rotation.set(1.1,t*8,Math.PI/2); cop2.position.set(x0+.3+(v-.3)*1.2,.7+v*1.2-v*v*4,rg+1+v*2); cop2.rotation.set(v*5,v*3,1); } };
  return {group:g,cadre,anime,depart:4.4,cotes:()=>[{k:'dc',t:'Dc',a:[xm+1.1,R,.0],b:[xm+1.1,-R,.0],dx:-14,fixe:1},{k:'ap',t:'ap',a:[x-.35,.1,r],b:[x-.35,.1,R],dx:-14,dy:6,fixe:gen==='iso'},{k:'f',t:'f',a:gen==='iso'?[x-.3,.5,R+1.6]:[x-.5,.5,rg+2.2],b:gen==='iso'?[x-1.7,.5,R+1.6]:[x-.5,.5,rg+.9],dy:-7,sens:1,fixe:1},{k:'vf',t:'vf',a:gen==='iso'?[x-.3,.5,R+1.6]:[x-.5,.5,rg+2.2],b:gen==='iso'?[x-1.7,.5,R+1.6]:[x-.5,.5,rg+.9],dy:-7,sens:1},{k:'n',t:'n ↻',a:[xm-1.4,2.2,1.6]},{k:'vc',t:'vc',a:[x-.1,1.5,R*.3],b:[x-.1,.9,R*1.05],dx:14,sens:1},{k:'kap',t:'κ 95°',a:[x+.2,.2,r+.9]},{k:'r',t:'rayon de bec',a:[x+.1,.1,r+.1]},{k:'lg',t:'largeur',a:[x,.35,rg],b:[x+.62,.35,rg],dy:-8,fixe:gen==='gorge'},{k:'lm',t:'longueur',a:gen==='iso'?[xm+1.9,-R-.4,0]:[x+.31,-R,.2],b:gen==='iso'?[xf,-R-.4,0]:[x+.31,-rg,.2],dy:14}] }; }; }
COUPE3.iso=sceneTournage('iso'); COUPE3.gorge=sceneTournage('gorge');
// angle de vue de départ : bas pour voir la pointe dans le trou, haut pour voir la surface
const VUES3={sym:[24,13],asym:[24,13],ale:[24,13],tar:[24,13],form:[24,13],fdf:[24,30],surf:[32,30],cont:[24,30],rain:[34,34],iso:[28,30],gorge:[28,30]};
