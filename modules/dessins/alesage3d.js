// ---------- Alésage en 3D : ébauche, finition, coupe au choc, lamage ; et forets carbure ou à tête ----------
// Bloc traversé par un second trou, d'équerre : la fenêtre que la plaquette rencontre à chaque tour
function blocChoc(T,M,L,H,P,R,yc,rc){
  const g=new T.Group(), dbl={side:T.DoubleSide}, add=(geo,m,part)=>{ const x=new T.Mesh(geo,m); x.userData.part=part; g.add(x); return x; };
  [1,-1].forEach(s=>{ const S=new T.Shape(), w=L/2-R; S.moveTo(0,0); S.lineTo(P,0); S.lineTo(P,-H); S.lineTo(0,-H); S.lineTo(0,-yc-rc); S.absarc(0,-yc,rc,-Math.PI/2,Math.PI/2,false); S.closePath();
    const e=new T.ExtrudeGeometry(S,{depth:w,bevelEnabled:false,curveSegments:28}); e.rotateY(Math.PI/2); e.translate(s>0?R:-L/2,0,0); add(e,M('piece'),'Pièce, avec le trou sécant');
    [[0,yc-rc],[yc+rc,H]].forEach(b=>{ const p=add(new T.PlaneGeometry(w,b[1]-b[0]),M('coupe'),'Pièce, vue en coupe'); p.position.set(s*(R+w/2),-(b[0]+b[1])/2,.003); }); });
  // paroi du trou alésé, percée là où passe le trou sécant
  const N=72, K=90, Q=[], I=[]; for(let k=0;k<=K;k++) for(let i=0;i<=N;i++){ const a=Math.PI*i/N; Q.push(R*Math.cos(a),-H*k/K,-R*Math.sin(a)); }
  for(let k=0;k<K;k++) for(let i=0;i<N;i++){ const a=Math.PI*(i+.5)/N, y=-H*(k+.5)/K; if((y+yc)*(y+yc)+R*R*Math.sin(a)*Math.sin(a)<rc*rc) continue; const p=k*(N+1)+i; I.push(p,p+1,p+N+1,p+1,p+N+2,p+N+1); }
  const w=new T.BufferGeometry(); w.setAttribute('position',new T.Float32BufferAttribute(Q,3)); w.setIndex(I); w.computeVertexNormals(); add(w,M('piece',dbl),'Trou alésé');
  // le trou sécant rejoint la paroi courbe
  [1,-1].forEach(s=>{ const U=[],J=[],n=24; for(let i=0;i<=n;i++){ const a=Math.PI*i/n, z=-rc*Math.sin(a), y=-yc+rc*Math.cos(a), x=Math.sqrt(R*R-z*z); U.push(s*x,y,z,s*R,y,z); if(i<n){ const p=i*2; J.push(p,p+1,p+2,p+1,p+3,p+2); } } const c=new T.BufferGeometry(); c.setAttribute('position',new T.Float32BufferAttribute(U,3)); c.setIndex(J); c.computeVertexNormals(); add(c,M('piece',dbl),'Trou sécant'); });
  [[0,-Math.PI/2],[-H,-Math.PI/2]].forEach(d=>{ const S=new T.Shape(); S.moveTo(-R,0); S.absarc(0,0,R,Math.PI,0,true); S.lineTo(R,P); S.lineTo(-R,P); S.closePath(); const c=new T.ShapeGeometry(S,32); c.rotateX(-Math.PI/2); c.translate(0,d[0],0); add(c,M('piece',dbl),'Pièce'); });
  const f=add(new T.PlaneGeometry(2*R,H),M('piece',dbl),'Pièce'); f.position.set(0,-H/2,-P);
  return g; }
function sceneAlesage(gen){ return (T,M)=>{
  const g=new T.Group(), R=1, H=5, L=8.4, P=3.4, choc=gen==='alec', lam=gen==='lam', fin=gen==='alef', yc=2.35, rc=.72;
  const r0={aleb:.72,alef:.88,alec:.8,lam:.5}[gen], D=choc?4.5:lam?1.35:3.6, vit=choc?2.3:lam?5:fin?6:9, tr=choc?.78:.64, C=choc?11:6.5;
  g.add(choc?blocChoc(T,M,L,H,P,R,yc,rc):blocCoupe(T,M,L,H,P,R));
  const tour=(p,m,part)=>{ const x=new T.Mesh(new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),48),M(m)); x.userData.part=part; return x; }, boite=(a,b,c,x,y,z,m,part)=>{ const q=new T.Mesh(new T.BoxGeometry(a,b,c),M(m)); q.position.set(x,y,z); q.userData.part=part; return q; }, cyl=(r,h,x,y,z,m,part)=>{ const q=new T.Mesh(new T.CylinderGeometry(r,r,h,28),M(m)); q.position.set(x,y,z); q.userData.part=part; return q; };
  const outil=new T.Group(); g.add(outil);
  const plaq=(ang,y,ray)=>{ const q=new T.Group(), i=new T.Mesh(new T.CylinderGeometry(.25,.22,.1,3),M('tin')), v=new T.Mesh(new T.CylinderGeometry(.07,.07,.12,16),M('sombre')); i.rotation.x=v.rotation.x=Math.PI/2; i.rotation.y=Math.PI/2; i.position.set(ray-.2,y,.11); v.position.set(ray-.22,y,.12); i.userData.part='Plaquette'; v.userData.part='Vis de plaquette'; q.add(i,v); q.rotation.y=ang; return q; };
  if(gen==='aleb'){ outil.add(tour([[0,.55],[.6,.55],[.6,1.5],[.5,1.8],[.5,7.4],[0,7.4]],'sombre','Corps de la barre d\'ébauche')); [0,Math.PI].forEach(a=>{ const c=new T.Group(); c.add(boite(.6,.66,.34,.52,.58,-.09,'acier','Cartouche : elle règle le diamètre'),cyl(.1,.4,.5,.6,-.08,'noir','Vis de blocage')); c.children[1].rotation.x=Math.PI/2; c.rotation.y=a; outil.add(c,plaq(a,.2,1)); }); }
  if(fin||choc){ outil.add(tour([[0,.12],[.7,.12],[.78,.2],[.78,2.1],[0,2.1]],'sombre','Tête de finition'),tour([[.5,2.1],[.72,2.1],[.72,2.7],[.6,2.85],[.6,7.4],[0,7.4]],'acier','Barre'));
    const b=boite(.5,.42,.34,.56,.3,-.02,'acier','Porte-plaquette mobile'); b.rotation.z=-.22; outil.add(b,plaq(0,.2,1));
    const m=cyl(.36,.12,0,1.35,.74,'gris','Tambour gradué : règle le diamètre'); m.rotation.x=Math.PI/2; const e=cyl(.13,.16,0,1.35,.76,'noir','Empreinte de réglage'); e.rotation.x=Math.PI/2; outil.add(m,e); for(let i=0;i<20;i++){ const a=i*Math.PI/10, t=boite(.012,.07,.02,.3*Math.sin(a),1.35+.3*Math.cos(a),.81,'noir','Graduations'); t.rotation.z=-a; outil.add(t); }
    const s=cyl(.1,.1,.74,.85,.2,'tin','Vis de blocage'); s.rotation.z=Math.PI/2; const c=cyl(.2,.1,-.74,.9,0,'gris','Masse d\'équilibrage'); c.rotation.z=Math.PI/2; outil.add(s,c); }
  if(lam){ outil.add(tour([[0,.02],[.94,.02],[.94,.9],[.62,1.2],[.62,7.4],[0,7.4]],'sombre','Corps de l\'outil à lamer'),tour([[0,-1.25],[.4,-1.25],[r0-.03,-1.12],[r0-.03,.05],[0,.05]],'acier','Pilote : guide l\'outil dans le trou')); [0,Math.PI].forEach(a=>{ const q=new T.Group(); q.add(boite(.5,.34,.12,.75,.15,.05,'tin','Arête à fond plat'),boite(.52,.6,.3,.74,.5,.2,'noir','Logement de copeau')); q.rotation.y=a; outil.add(q); }); }
  outil.add(porteOutil3D(T,M,R,6.6,4)); outil.children[outil.children.length-1].scale.set(.92,1,.92);
  const y1=yc-rc, y2=yc+rc, N=choc?[[noyau3D(T,M,R,y1,0,r0),0],[noyau3D(T,M,R,H-y2,0,r0),y2]]:[[noyau3D(T,M,R,H,0,r0),0]]; N.forEach(n=>{ n[0].position.y=-n[1]; g.add(n[0]); });
  const cop=copeauxTrou(T,M,g,R,{n:fin?5:8}), et=boite(L+1.6,.5,P+1.2,0,-H-.25,-P/2,'sombre','Table'); g.add(et);
  let y=0, vide=false; const cadre=new T.Mesh(new T.BoxGeometry(L+1,H+5.4,P+1)); cadre.position.set(0,-H/2+2.6,-P/2); cadre.updateMatrixWorld(); const haut=lam?1.5:1.1;
  const anime=t=>{ const u=(t%C)/C, prof=-haut+(D+haut)*cyc(t,C,tr), rot=-t*vit, bas=u<tr+.06; y=-prof; outil.position.y=y; outil.rotation.y=rot; const mx=Math.max(0,bas?prof:D); N.forEach(n=>n[0].pose(Math.min(0,-(mx-n[1]))));
    vide=choc&&bas&&Math.abs(prof-.1-yc)<rc&&Math.abs(Math.sin(rot))*R<Math.sqrt(Math.max(0,rc*rc-Math.pow(prof-.1-yc,2))); cop(t,Math.max(0,prof),rot,prof>.2&&u<tr&&!vide); };
  return {group:g,cadre,anime,depart:choc?5.2:3.2,cotes:()=>[{k:'dc',t:'Dc',a:[-R,1.35,0],b:[R,1.35,0],dy:-8,fixe:1},{k:'d0',t:'d',a:[-r0,-H+.5,0],b:[r0,-H+.5,0],dy:-7,fixe:1},{k:'lp',t:'profondeur',a:[2.1,0,.05],b:[2.1,Math.min(-.01,y),.05],dx:42,fixe:!choc},
    {k:'choc',t:vide?'dans le vide':'dans la matière',a:[0,-H-.75,.3],fixe:choc&&y<-yc+rc+.1&&y>-yc-rc-.1},{k:'f',t:'f',a:[-2.6,2.6,0],b:[-2.6,1.2,0],dx:-12,sens:1,fixe:1},{k:'vf',t:'vf',a:[-2.6,2.6,0],b:[-2.6,1.2,0],dx:-16,sens:1},{k:'n',t:'n ↻',a:[0,3.9,1.4]},{k:'vc',t:'vc au bord',a:[R,y+.5,.3],b:[R+.9,y+.5,1.1],dx:30,sens:1},{k:'ap',t:'ap',a:[-R,-H+1.1,0],b:[-r0,-H+1.1,0],dy:-8},{k:'z',t:'arêtes',a:[R*.8,y+.3,.2]},{k:'r',t:'rayon de bec',a:[R,y+.1,.1]}] }; }; }
['aleb','alef','alec','lam'].forEach(k=>{ COUPE3[k]=sceneAlesage(k); VUES3[k]=k==='alec'?[20,16]:[24,13]; });
COUPE3.carb=scenePercage('carb'); COUPE3.tete=scenePercage('tete'); VUES3.carb=VUES3.tete=[24,13];
