// ---------- Camions, bennes et grue en 3D ----------
// Repère : x vers l'arrière du camion, y vers le haut, z à droite ; l'avant du pare-chocs est en x = 0. En mètres.
const rrect=(T,w,h,r)=>{ const s=new T.Shape(), a=-w/2, b=-h/2; r=Math.min(r,w/2-.001,h/2-.001); s.moveTo(a+r,b); s.lineTo(a+w-r,b); s.quadraticCurveTo(a+w,b,a+w,b+r); s.lineTo(a+w,b+h-r); s.quadraticCurveTo(a+w,b+h,a+w-r,b+h); s.lineTo(a+r,b+h); s.quadraticCurveTo(a,b+h,a,b+h-r); s.lineTo(a,b+r); s.quadraticCurveTo(a,b,a+r,b); return s; };
const poly=(T,P,r)=>{ const s=new T.Shape(), n=P.length; P.forEach((p,i)=>{ const a=P[(i+n-1)%n], c=P[(i+1)%n], q=(u,v)=>{ const l=Math.hypot(v[0]-u[0],v[1]-u[1]), k=Math.min(p[2]==null?r:p[2],l/2)/l; return [u[0]+(v[0]-u[0])*k,u[1]+(v[1]-u[1])*k]; }, A=q(p,a), B=q(p,c); s[i?'lineTo':'moveTo'](A[0],A[1]); s.quadraticCurveTo(p[0],p[1],B[0],B[1]); }); s.closePath(); return s; };
function chantier(T,M){ // petite fabrique : pièces nommées, posées dans un groupe
  const C={}, K=(k,f)=>C[k]||(C[k]=f());
  const A={ T,M,groupe:p=>{ const g=new T.Group(); if(p) p.add(g); return g; },
    pose:(G,geo,m,x,y,z,nom,r)=>{ const q=new T.Mesh(geo,typeof m==='string'?M(m):m); q.position.set(x,y,z); if(r) q.rotation.set(r[0]||0,r[1]||0,r[2]||0); q.userData.part=nom; G.add(q); return q; },
    boite:(G,a,b,c,m,x,y,z,nom,r)=>A.pose(G,K('b'+a.toFixed(3)+'_'+b.toFixed(3)+'_'+c.toFixed(3),()=>new T.BoxGeometry(a,b,c)),m,x,y,z,nom,r),
    // boîte aux arêtes adoucies
    galet:(G,a,b,c,e,m,x,y,z,nom,r)=>A.pose(G,K('g'+[a,b,c,e].map(v=>v.toFixed(3)).join('_'),()=>{ const g=new T.ExtrudeGeometry(rrect(T,a-2*e*.6,b-2*e*.6,e),{depth:Math.max(.001,c-1.2*e),bevelEnabled:true,bevelThickness:e*.6,bevelSize:e*.6,bevelSegments:2,curveSegments:5}); g.translate(0,0,-(c-1.2*e)/2); return g; }),m,x,y,z,nom,r),
    cyl:(G,r,h,m,x,y,z,nom,ro,n)=>A.pose(G,K('c'+r.toFixed(3)+'_'+h.toFixed(3)+(n||''),()=>new T.CylinderGeometry(r,r,h,n||(moderne3D()?28:14))),m,x,y,z,nom,ro),
    plaque:(G,s,ep,m,x,y,z,nom,r)=>{ const g=new T.ExtrudeGeometry(s,{depth:ep,bevelEnabled:false,curveSegments:8}); return A.pose(G,g,m,x,y,z,nom,r); },
    // tige entre deux points, redessinée quand la machine bouge
    tige:(G,r,m,nom,carre)=>{ const q=new T.Mesh(carre?new T.BoxGeometry(carre,1,r):new T.CylinderGeometry(r,r,1,18),typeof m==='string'?M(m):m); q.userData.part=nom; G.add(q); const a=new T.Vector3(), b=new T.Vector3(), Y=new T.Vector3(0,1,0); q.entre=(p,s)=>{ a.set(p[0],p[1],p[2]); b.set(s[0],s[1],s[2]); q.position.copy(a).add(b).multiplyScalar(.5); b.sub(a); q.scale.y=Math.max(.001,b.length()); q.quaternion.setFromUnitVectors(Y,b.normalize()); }; return q; },
    verin:(G,r,nom)=>{ const c=A.tige(G,r,'sombre',nom), t=A.tige(G,r*.6,'inox','Tige de vérin'); c.pose2=(p,s,l)=>{ const d=Math.hypot(s[0]-p[0],s[1]-p[1],s[2]-p[2]), k=Math.min(.94,l/d), m=p.map((v,i)=>v+(s[i]-v)*k); c.entre(p,m); t.entre(m,s); }; return c; } };
  return A; }
// Roue : pneu galbé à rainures, voile de jante, écrous
function roue3D(A,G,r,w,x,y,z,s,nom){ const T=A.T, fin=moderne3D(), q=A.groupe(G); q.position.set(x,y,z); if(s<0) q.rotation.y=Math.PI;
  const L=P=>{ const g=new T.LatheGeometry(P.map(p=>new T.Vector2(p[0],p[1])),fin?52:26); g.rotateX(Math.PI/2); return g; }, h=w/2, ri=r*.56;
  const pn=[[ri,-h*.82],[r*.72,-h*1.0],[r*.88,-h*.98],[r*.965,-h*.86],[r,-h*.7]]; [-.42,0,.42].forEach(c=>pn.push([r,h*(c-.09)],[r*.965,h*(c-.07)],[r*.965,h*(c+.07)],[r,h*(c+.09)])); pn.push([r,h*.7],[r*.965,h*.86],[r*.88,h*.98],[r*.72,h],[ri,h*.82]);
  A.pose(q,L(pn),'pneu',0,0,0,nom||'Pneu'); A.pose(q,L([[ri*1.02,h*.84],[ri*1.02,h*.7],[ri*.9,h*.55],[ri*.86,h*.05],[ri*.62,h*.02],[ri*.52,h*.42],[ri*.34,h*.5],[ri*.3,h*.86],[0,h*.9]]),'jante',0,0,0,'Jante'); A.pose(q,L([[ri*1.02,-h*.84],[0,-h*.6]]),'noir',0,0,0,'Jante');
  if(fin) for(let i=0;i<10;i++){ const a=i*Math.PI/5; A.cyl(q,.018,.05,'acier',Math.cos(a)*ri*.43,Math.sin(a)*ri*.43,h*.5,'Écrou de roue',[Math.PI/2,0,0],6); A.cyl(q,ri*.085,.02,'noir',Math.cos(a+.31)*ri*.74,Math.sin(a+.31)*ri*.74,h*.045,'Jante',[Math.PI/2,0,0],12); }
  return q; }
function gardeBoue3D(A,G,r,w,x,y,z,a0,a1){ const T=A.T, s=new T.Shape(); s.absarc(0,0,r+.035,a0,a1,false); s.absarc(0,0,r,a1,a0,true); const g=new T.ExtrudeGeometry(s,{depth:w,bevelEnabled:false,curveSegments:14}); g.translate(0,0,-w/2); A.pose(G,g,'noir',x,y,z,'Garde-boue'); }
// Cabine avancée : volume galbé, pare-brise bombé, calandre, phares, portes, rétroviseurs
function cabine3D(A,G,o){ const T=A.T, W=o.W, h0=o.h0, H=o.H, Lc=o.Lc, xe=o.xe, re=o.re, C=o.couleur||'rouge', c=A.groupe(G), b=.09;
  const P=[[.1,h0-.2,.1],[.03,h0+.42*H,.25],[.2,h0+.93*H,.2],[.5,h0+H,.3],[Lc,h0+H*.985,.16],[Lc,h0,.05]];
  // passage de roue découpé dans le volume
  const s2=new T.Shape(), pts=poly(T,[[.1,h0-.2,.1],[.03,h0+.42*H,.25],[.2,h0+.93*H,.2],[.5,h0+H,.3],[Lc,h0+H*.985,.16],[Lc,h0-.02,.05]],.1).getPoints(8), dx=Math.sqrt(Math.max(.01,re.r*re.r-Math.pow(h0-.1-re.y,2)));
  while(pts.length>4&&pts[pts.length-1].x<Lc*.7) pts.pop();   // le bas de caisse est redessiné autour de la roue
  s2.moveTo(pts[0].x,pts[0].y); pts.slice(1).forEach(p=>s2.lineTo(p.x,p.y)); s2.lineTo(Math.min(Lc,xe+dx),h0-.05); const a1=Math.atan2(h0-.05-re.y,Math.min(Lc-xe,dx)), a2=Math.atan2(h0-.1-re.y,-dx); for(let i=0;i<=12;i++){ const a=a1+(a2-a1)*i/12; s2.lineTo(xe+re.r*Math.cos(a),re.y+re.r*Math.sin(a)); } s2.closePath();
  const g=new T.ExtrudeGeometry(s2,{depth:W-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b*.55,bevelSegments:4,curveSegments:8}); g.translate(0,0,-(W-2*b)/2); A.pose(c,g,C,0,0,0,'Cabine');
  A.boite(c,Lc-.35,.5,W-.5,'noir',Lc/2+.1,h0-.08,0,'Tunnel moteur');
  // pare-brise : plaque inclinée comme la face avant
  const y1=h0+.49*H, y2=h0+.9*H, x1=.045, x2=.185, an=Math.atan2(x2-x1,y2-y1), hp=Math.hypot(x2-x1,y2-y1), face=(sh,ep,m,y,z,nom,dec)=>{ const f=(y-y1)/(y2-y1), q=A.plaque(c,sh,ep,m,x1+(x2-x1)*f-(dec||.052),y,z,nom); q.rotation.set(0,-Math.PI/2,0); q.rotation.order='YXZ'; q.rotation.x=-an; return q; };
  face(rrect(T,W-.16,hp+.08,.12),.02,'noir',(y1+y2)/2,0,'Joint de pare-brise',.048); face(rrect(T,W-.24,hp,.1),.02,'vitre',(y1+y2)/2,0,'Pare-brise',.06);
  [-.42,.12].forEach(z=>{ const e=A.boite(c,.015,.62,.022,'noir',.01,y1+.2,z+.16,'Essuie-glace',[.95,0,-an*.9]); e.position.x=-.012; });
  // visière et feux de gabarit
  A.galet(c,.3,.05,W-.2,.02,'noir',.1,h0+H*.975,0,'Visière pare-soleil',[0,0,.25]); [-.4,-.13,.13,.4].forEach(f=>A.galet(c,.05,.035,.12,.012,'orange',.42,h0+H+.035,f*W,'Feu de gabarit'));
  // calandre
  const yc=h0+.2*H; A.plaque(c,rrect(T,W*.7,.3*H,.07),.03,'noir',.0,yc+.02*H,0,'Calandre',[0,-Math.PI/2,0]).position.x=.015; [0,1,2,3].forEach(i=>A.galet(c,.03,.028,W*.64,.01,'gris',-.018,yc-.09*H+i*.068*H,0,'Lame de calandre')); A.galet(c,.035,.05,W*.72,.015,'acier',-.01,h0+.375*H,0,'Jonc de calandre');
  // pare-chocs, phares, plaque
  A.galet(c,.42,.34,W+.02,.09,C,.16,h0-.27,0,'Pare-chocs'); A.galet(c,.3,.13,W-.06,.04,'noir',.14,h0-.47,0,'Bas de pare-chocs'); A.boite(c,.02,.11,.52,'blanc',-.06,h0-.3,0,'Plaque d\'immatriculation'); A.galet(c,.05,.09,W*.42,.02,'noir',-.045,h0-.18,0,'Entrée d\'air');
  [-1,1].forEach(z=>{ const Z=z*(W/2-.27); A.galet(c,.12,.2,.44,.05,'noir',-.005,h0-.2,Z,'Bloc optique'); [-.1,.08].forEach(k=>{ A.cyl(c,.066,.05,'phare',-.055,h0-.2,Z+k*z,'Projecteur',[0,0,Math.PI/2]); }); A.galet(c,.03,.024,.38,.01,'phare',-.068,h0-.105,Z,'Feu de jour'); A.galet(c,.05,.07,.06,.02,'orange',.0,h0-.2,z*(W/2-.02),'Clignotant'); A.cyl(c,.045,.03,'phare',-.055,h0-.4,z*(W/2-.45),'Antibrouillard',[0,0,Math.PI/2]); });
  // portes
  [-1,1].forEach(z=>{ const F=(sh,ep,m,dz,nom)=>{ const q=A.plaque(c,sh,ep,m,0,0,z>0?W/2+dz:-W/2-dz-ep,nom); return q; }, xa=.42, xb=Lc-.12, yb=h0+.06, yh=h0+.94*H, ro=xe+re.r+.05;
    const porte=e=>poly(T,[[xa-.09+e,h0+.5*H],[xa+.06+e,yh-e],[xb-e,yh-e],[xb-e,yb+e],[Math.min(xb-.12,ro)-0,yb+e],[xa+.0+e,h0+.22*H]],.07);
    F(porte(-.012),.006,'noir',-.001,'Joint de porte'); F(porte(0),.012,C,0,'Porte');
    F(poly(T,[[xa+.0,h0+.52*H],[xa+.12,yh-.07],[xb-.08,yh-.07],[xb-.08,h0+.5*H],[xa+.5,h0+.46*H]],.06),.012,'vitre',.006,'Vitre de porte'); A.galet(c,.17,.04,.04,.012,'noir',xb-.2,h0+.4*H,z*(W/2+.025),'Poignée de porte');
    // marches et rétroviseurs
    if(o.lourd!==false){ [0,1].forEach(i=>A.galet(c,.42,.045,.2,.015,'gris',.42,h0-.32-i*.27,z*(W/2-.1),'Marchepied')); }
    A.galet(c,.07,.5,.2,.03,C,.16,h0+.74*H,z*(W/2+.23),'Rétroviseur'); A.boite(c,.012,.42,.15,'vitre',.2,h0+.74*H,z*(W/2+.23),'Miroir'); [.9,.6].forEach(f=>A.cyl(c,.014,.26,'noir',.22,h0+f*H-.02,z*(W/2+.1),'Bras de rétroviseur',[Math.PI/2,0,0],8)); });
  A.galet(c,.18,.09,.5,.03,'orange',Lc*.55,h0+H+.05,0,'Rampe de gyrophares'); if(o.lourd!==false){ A.galet(c,.16,1.5,.36,.04,'noir',Lc+.14,h0+.55*H,-W/2+.35,'Prise d\'air'); A.cyl(c,.075,1.7,'inox',Lc+.15,h0+.6*H,W/2-.34,'Échappement'); }
  return c; }
// Porteur lourd : châssis, essieux, réservoirs, protections
function porteur3D(A,G,o){ const T=A.T, L=o.L, W=2.5, r=.51, hc=1.02, zl=.42; cabine3D(A,G,{W:2.46,h0:1.12,H:1.98,Lc:1.98,xe:1.38,re:{y:r,r:.66},couleur:o.couleur});
  [-1,1].forEach(s=>{ A.boite(G,L-.5,.27,.03,'sombre',.4+(L-.5)/2,hc-.13,s*zl,'Longeron de châssis'); [0,-.27].forEach(y=>A.boite(G,L-.5,.022,.09,'sombre',.4+(L-.5)/2,hc+y,s*(zl-.03),'Longeron de châssis')); }); for(let x=2.3;x<L-.2;x+=.95) A.boite(G,.1,.2,2*zl,'sombre',x,hc-.13,0,'Traverse');
  [-1,1].forEach(s=>roue3D(A,G,r,.31,1.38,r,s*(W/2-.17),s,'Pneu directeur')); A.cyl(G,.07,2,'sombre',1.38,r,0,'Essieu avant',[Math.PI/2,0,0]);
  o.ar.forEach(x=>{ [-1,1].forEach(s=>{ roue3D(A,G,r,.27,x,r,s*(W/2-.15),s,'Pneu moteur'); roue3D(A,G,r,.27,x,r,s*(W/2-.47),s,'Pneu moteur, jumelé'); }); A.cyl(G,.1,1.6,'sombre',x,r,0,'Pont arrière',[Math.PI/2,0,0]); A.pose(G,new T.SphereGeometry(.24,20,14),'sombre',x,r,0,'Différentiel'); [-1,1].forEach(s=>{ A.boite(G,1.0,.09,.1,'gris',x,r+.2,s*zl,'Ressort à lames'); gardeBoue3D(A,G,r+.08,.62,x,r,s*(W/2-.32),.12*Math.PI,.88*Math.PI); }); });
  const xd=2.35, xf=o.ar[0]-r-.2, w=xf-xd; if(w>.7){ A.galet(G,Math.min(1.1,w*.6),.56,.56,.1,'inox',xd+Math.min(1.1,w*.6)/2+.05,.72,W/2-.34,'Réservoir de gazole'); [.25,.75].forEach(f=>A.boite(G,.04,.585,.585,'noir',xd+.05+Math.min(1.1,w*.6)*f,.72,W/2-.34,'Sangle')); A.galet(G,.6,.46,.5,.05,'noir',xd+.4,.74,-W/2+.32,'Coffre à batteries'); [0,.36].forEach(i=>A.cyl(G,.13,.62,'gris',xd+1.12,.68+i*.0+(i?.3:0),-W/2+.3+(i?0:0),'Réservoir d\'air',[0,0,Math.PI/2])); [-1,1].forEach(s=>[.42,.72].forEach(y=>{ if(w>1.6) A.galet(G,w-1.35,.1,.03,.012,'inox',xd+1.3+(w-1.35)/2,y,s*(W/2-.03),'Protection latérale'); })); }
  // arrière : barre anti-encastrement et feux
  A.galet(G,.1,.12,2.3,.03,'sombre',L-.1,.56,0,'Barre anti-encastrement'); [-1,1].forEach(s=>{ A.boite(G,.06,.4,.08,'sombre',L-.12,.76,s*.6,'Support'); A.galet(G,.07,.16,.46,.03,'noir',L-.03,.86,s*(W/2-.36),'Bloc de feux'); [['feu',-.14],['orange',0],['phare',.14]].forEach(c=>A.galet(G,.03,.12,.12,.02,c[0],L+.012,.86,s*(W/2-.36)+c[1]*s,'Feu arrière')); A.boite(G,.02,.45,.56,'noir',o.ar[o.ar.length-1]+r+.17,.42,s*(W/2-.32),'Bavette'); }); A.boite(G,.02,.11,.52,'blanc',L-.02,.8,0,'Plaque d\'immatriculation');
  return {L,W,hc,r}; }

// ----- Caissons -----
const nervure=(T,h,l,p)=>{ const s=new T.Shape(); s.moveTo(-l/2,0); s.lineTo(-l*.3,p); s.lineTo(l*.3,p); s.lineTo(l/2,0); s.closePath(); const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false}); g.rotateX(-Math.PI/2); return g; };   // tôle pliée, debout, saillie vers -z
// Caisson à crochet : avant (crochet) en x=0, bas des longerons en y=0
function caisson3D(A,o){ const T=A.T, g=A.groupe(), L=o.L, W=o.W, H=o.H, C=o.couleur||'rouge', hf=.2, ep=.045, hp=H-hf, F='rougeF', ry=(a,z)=>[0,a,0];
  [-1,1].forEach(s=>{ A.boite(g,L-.1,.17,.02,'sombre',L/2,.085,s*.53,'Longeron de roulement'); [.01,.16].forEach(y=>A.boite(g,L-.1,.02,.11,'sombre',L/2,y,s*.53,'Longeron de roulement')); A.cyl(g,.11,.2,'gris',L-.3,.11,s*(W/2-.26),'Galet de roulement',[Math.PI/2,0,0]); A.boite(g,.2,.2,.04,'sombre',L-.3,.18,s*(W/2-.13),'Chape de galet'); });
  for(let x=.3;x<L-.1;x+=.6) A.boite(g,.07,.08,W-.06,F,x,hf-.04,0,'Traverse de plancher'); A.boite(g,L,.03,W-.04,'gris',L/2,hf+.015,0,'Plancher');
  const n=Math.max(4,Math.round(L/.62)), nv=nervure(T,hp-.16,.17,.075);
  [-1,1].forEach(s=>{ A.boite(g,L,hp,ep,C,L/2,hf+hp/2,s*(W/2-.1),'Paroi latérale'); for(let i=0;i<=n;i++){ const q=A.pose(g,nv,C,.1+i*(L-.2)/n,hf+.08,s*(W/2-.1+ep/2),'Nervure en tôle pliée'); if(s>0) q.rotation.y=Math.PI; } A.galet(g,L+.06,.13,.13,.03,C,L/2,H-.05,s*(W/2-.08),'Lisse haute'); A.galet(g,L,.1,.1,.02,F,L/2,hf+.05,s*(W/2-.08),'Lisse basse'); [.12,.5,.88].forEach(f=>A.pose(g,new T.TorusGeometry(.05,.014,8,18),'acier',f*L,hf+.12,s*(W/2+.01),'Crochet de bâche'));
    for(let i=0;i<4;i++) A.boite(g,.13,.09,.012,i%2?'blanc':'feu',L-.2-i*.13,hf+.05,s*(W/2-.02),'Bande réfléchissante'); });
  A.boite(g,ep,hp,W-.2,C,ep/2,hf+hp/2,0,'Face avant'); A.galet(g,.13,.13,W-.06,.03,C,.03,H-.05,0,'Lisse haute'); [-.32,.32].forEach(f=>A.boite(g,.08,hp-.1,.1,F,-.03,hf+hp/2,f*W,'Raidisseur'));
  // portes à deux battants
  [-1,1].forEach(s=>{ const w=W/2-.1; A.boite(g,.05,hp-.04,w-.02,C,L-.02,hf+hp/2,s*w/2,'Porte arrière'); [.25,.75].forEach(f=>A.boite(g,.04,.09,w-.06,F,L+.022,hf+hp*f,s*w/2,'Raidisseur de porte')); [.32,.86].forEach(f=>{ A.cyl(g,.02,hp-.02,'zingue',L+.055,hf+hp/2,s*w*f*.9,'Barre de verrouillage',null,12); [.04,hp-.06].forEach(y=>A.galet(g,.07,.09,.09,.02,'zingue',L+.05,hf+y,s*w*f*.9,'Came de verrouillage')); }); A.galet(g,.03,.03,.4,.01,'jaune',L+.09,hf+hp*.45,s*w*.52,'Poignée'); [.14,.5,.86].forEach(f=>A.cyl(g,.032,.13,'acier',L+.0,hf+hp*f,s*(W/2-.05),'Gond',null,12)); });
  // potence de crochet
  const hk=o.hk||1.57, xk=-.16; [-1,1].forEach(s=>{ const a=A.tige(g,.09,F,'Montant de crochet',.12); a.entre([.02,.1,s*.42],[xk,hk-.02,s*.24]); const b=A.tige(g,.07,F,'Jambe de force',.08); b.entre([.0,Math.min(H-.1,hk*.62),s*.34],[xk+.02,hk*.72,s*.28]); }); A.cyl(g,.03,.62,'inox',xk,hk,0,'Barre de prise du crochet, à '+(hk).toFixed(2).replace('.',',')+' m',[Math.PI/2,0,0]); A.boite(g,.09,.12,1,F,.0,.12,0,'Traverse avant');
  if(H>=1.4){ const x=L*.24; [-.17,.17].forEach(d=>A.boite(g,.035,hp-.05,.035,'zingue',x+d,hf+hp/2,W/2+.06,'Échelle')); for(let y=hf+.18;y<H-.08;y+=.28) A.cyl(g,.014,.34,'zingue',x,y,W/2+.06,'Barreau',[0,0,Math.PI/2],8); }
  if(o.toit==='capots'){ const k=3, w=L/k; for(let i=0;i<k;i++) [-1,1].forEach(s=>{ const q=A.groupe(g); q.position.set((i+.5)*w,H+.02,s*(W/2-.08)); q.rotation.x=s*.24; A.galet(q,w-.05,.05,W/2-.04,.015,C,0,.0,-s*(W/4-.04),'Capot relevable'); A.boite(q,w-.3,.03,.06,F,0,.035,-s*(W/4),'Raidisseur de capot'); A.galet(q,.3,.03,.03,.01,'zingue',0,.05,-s*.1,'Poignée de capot'); }); }
  if(o.toit==='ferme'){ A.galet(g,L-.02,.07,W-.1,.02,C,L/2,H+.05,0,'Couvercle hydraulique'); for(let i=1;i<6;i++) A.boite(g,.1,.05,W-.16,F,i*L/6,H+.1,0,'Raidisseur de couvercle'); [-1,1].forEach(s=>{ const v=A.verin(g,.035,'Vérin de couvercle'); v.pose2([.3,H*.55,s*(W/2+.03)],[.95,H+.02,s*(W/2+.03)],.42); }); }
  return g; }
// Benne à chaînes : trapèze, abouts en pente, quatre tourillons
function benneChaines3D(A,o){ const T=A.T, g=A.groupe(), L=o.L, W=o.W, H=o.H, C=o.couleur||'rouge', F='rougeF', y0=.1, a=Math.min(L*.24,H*.72), hx=L/2, ep=.04, inc=.06, S=new T.Shape(); S.moveTo(-hx,H); S.lineTo(hx,H); S.lineTo(hx-a,y0); S.lineTo(-hx+a,y0); S.closePath();
  const ang=Math.atan2(a,H-y0), sl=Math.hypot(a,H-y0);
  [-1,1].forEach(s=>{ const q=A.plaque(g,S,ep,C,0,0,s*(W/2-.08)-(s>0?ep:0),'Paroi latérale'); A.boite(g,ep,sl,W-.2,C,s*(hx-a/2-.01),y0+(H-y0)/2,0,'About en pente',[0,0,-s*ang]); [-.3,.3].forEach(z=>A.galet(g,.07,sl-.1,.1,.02,F,s*(hx-a/2+.035),y0+(H-y0)/2-.01,z*W,'Raidisseur d\'about',[0,0,-s*ang]));
    A.galet(g,L+.1,.12,.12,.03,C,0,H-.03,s*(W/2-.06),'Lisse haute'); A.galet(g,.12,.12,W,.03,C,s*(hx-.0),H-.03,0,'Lisse haute');
    const nb=Math.round((L-2*a)/.5)+1, nv=nervure(T,H-y0-.12,.14,.06); for(let i=0;i<nb;i++){ const w=L-2*a-.1, r=A.pose(g,nv,C,-w/2+i*w/(nb-1),y0+.02,s*(W/2-.08),'Nervure en tôle pliée'); if(s>0) r.rotation.y=Math.PI; } A.galet(g,L-2*a+2*a*.42,.08,.07,.02,F,0,y0+(H-y0)*.42,s*(W/2-.03),'Ceinture');
    A.boite(g,L-2*a+.1,.1,.12,'sombre',0,.05,s*(W/2-.4),'Patin'); [-1,1].forEach(f=>{ const x=f*L*.3; A.galet(g,.3,.26,.03,.03,'sombre',x,H-.26,s*(W/2-.005),'Platine de tourillon'); A.cyl(g,.05,.16,'inox',x,H-.26,s*(W/2+.06),'Tourillon : la chaîne s\'y accroche',[Math.PI/2,0,0]); A.cyl(g,.085,.025,'acier',x,H-.26,s*(W/2+.14),'Tourillon',[Math.PI/2,0,0]); }); for(let i=0;i<4;i++) A.boite(g,.13,.08,.012,i%2?'blanc':'feu',hx-.32-i*.13,H-.03,s*(W/2+.004),'Bande réfléchissante'); });
  A.boite(g,L-2*a+.04,.04,W-.2,'gris',0,y0,0,'Plancher'); g.lug=[L*.3,H-.26,W/2+.09]; return g; }

const cadre3=(T,x0,x1,y0,y1,w)=>{ const c=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,w)); c.position.set((x0+x1)/2,(y0+y1)/2,0); c.updateMatrixWorld(); return c; };
const doux=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
// aller-retour avec pauses : 0 = chargée sur le camion, 1 = posée
const manoeuvre=(t,D)=>{ const u=(t/D)%1; return u<.1?0:u<.48?doux((u-.1)/.38):u<.62?1:u<1?doux(1-(u-.62)/.38):0; };

// ----- Ampliroll : le bras tire le caisson sur les galets arrière, l'incline, puis le pose -----
function ampliroll3D(b){ return (T,M)=>{ const A=chantier(T,M), g=new T.Group(), G=A.groupe(g), Lb=b.L, vl=b.vl, k=vl?.62:1, L=vl?5.4:Math.max(7.6,Lb+2.2), hk=vl?1:1.57;
  let hc; if(vl){ hc=.74; legerPorteur3D(A,G,L); } else { porteur3D(A,G,{L,ar:[L-2.75,L-1.4]}); hc=1.02; }
  const yr=hc+.17, xR=L-.12, xP=L-(vl?.75:1.15), yP=hc+.08, rz=vl?.4:.53;   // R : galets arrière ; P : axe du bras
  [-1,1].forEach(s=>{ A.boite(G,L-(vl?2.2:2.75),.13,.1,'noir',(L+(vl?2.0:2.55))/2,hc+.07,s*(rz-.14),'Faux-châssis'); A.cyl(G,.11,.16,'gris',xR,yr-.11,s*rz,'Galet arrière',[Math.PI/2,0,0]); A.boite(G,.3,.26,.04,'noir',xR-.05,hc,s*(rz-.12),'Chape de galet'); });
  const c=caisson3D(A,{L:Lb,W:b.W,H:b.H,toit:b.toit,hk}); g.add(c);
  const poutre=A.tige(g,vl?.24:.34,'sombre','Bras principal',vl?.16:.24), pot=A.tige(g,vl?.2:.28,'sombre','Potence',vl?.14:.2), cro=A.pose(g,new T.TorusGeometry(vl?.07:.1,vl?.025:.04,10,22,Math.PI*1.5),'jaune',0,0,0,'Crochet'), v=[-1,1].map(s=>A.verin(g,vl?.055:.085,'Vérin principal')), v2=A.verin(g,vl?.045:.07,'Vérin de potence');
  const x0=xR-Lb+.1, bras0=xP-(x0-.16), R2=Math.hypot; const S={};
  const pose=u=>{ const e1=doux(u/.22), e2=Math.max(0,(u-.16)/.84), rec=e1*(vl?.45:.9), bl=bras0-rec; // recul de la potence, puis rotation autour de P
    const h0=yr+hk-yP, ray=R2(bl,h0), a0=Math.atan2(h0,-bl), yFin=hk-yP, aF=Math.asin(Math.max(-1,Math.min(1,yFin/ray))), a=a0+(aF-a0)*e2, hx=xP+ray*Math.cos(a), hy=yP+ray*Math.sin(a);
    // le caisson passe par le crochet et repose sur les galets, ou sur le sol par l'arrière
    const lx=-.16, ly=hk, loc=(f,px,py)=>[hx+(px-lx)*Math.cos(f)-(py-ly)*Math.sin(f),hy+(px-lx)*Math.sin(f)+(py-ly)*Math.cos(f)];
    const dx=xR-hx, dy=yr-hy, D=R2(dx,dy); let f=D>hk?Math.atan2(dy,dx)+Math.asin(Math.min(1,hk/D)):0; if(u<.001) f=0; // ligne de roulement tangente aux galets
    const bas=q=>loc(q,Lb,0)[1]; if(hx>xR-.05||bas(f)<0){ let lo=-1.45, hi=.6; for(let i=0;i<34;i++){ const m=(lo+hi)/2; if(bas(m)<0) lo=m; else hi=m; } const fs=(lo+hi)/2; f=hx>xR-.05?fs:Math.max(f,fs); }
    const o=loc(f,0,0); c.position.set(o[0],Math.max(0,o[1]),0); c.rotation.z=f;
    const da=a-a0, rot=(x,y)=>[xP+(x)*Math.cos(da)-(y)*Math.sin(da),yP+(x)*Math.sin(da)+(y)*Math.cos(da),0], c1=rot(-bl-.1,.06), h1=[hx-.0,hy,0];
    poutre.entre([xP,yP,0],c1); pot.entre(c1,[hx-Math.cos(da)*.1,hy-Math.sin(da)*.1,0]); cro.position.set(hx,hy,0); cro.rotation.z=da+Math.PI*.35;
    const at=rot(-bl*.5,0), pi=[xP-bl*(vl?.86:.8)+rec*.4,hc-(vl?.05:.02),0]; v.forEach((q,i)=>{ const s=(i?1:-1)*(vl?.17:.25); q.pose2([pi[0],pi[1],s],[at[0],at[1],s],vl?.9:1.5); }); const p2=rot(-bl*.55,.02), p3=rot(-bl-.04,(hy>0?1:1)*.55); v2.pose2(p2,p3,vl?.6:1); S.u=u; };
  pose(1); const xm=c.position.x+Lb+.4; pose(0);
  return {group:g,parts:null,cadre:cadre3(T,-.2,L+.4,0,vl?2.5:3.35,2.7),cadreMvt:[-.2,xm,0,vl?3.4:5.6,2.8],pose,sol:0}; }; }
// ----- Multibenne : deux bras relèvent la benne par ses chaînes et la passent derrière le camion -----
function multibenne3D(b){ return (T,M)=>{ const A=chantier(T,M), g=new T.Group(), G=A.groupe(g), L=6.5; porteur3D(A,G,{L,ar:[L-1.75]}); const hc=1.02, yd=hc+.16, Wb=b.W, zb=1.12, c=benneChaines3D(A,{L:b.L,W:b.W,H:b.H}); g.add(c);
  [-1,1].forEach(s=>{ A.boite(G,L-2.5,.15,.14,'noir',(L+2.4)/2,hc+.08,s*.42,'Faux-châssis'); A.boite(G,L-2.6,.04,.6,'gris',(L+2.5)/2,yd-.02,s*.74,'Plateau de pose'); }); for(let x=2.7;x<L-.1;x+=.7) A.boite(G,.1,.1,2.1,'noir',x,hc+.09,0,'Traverse de plateau');
  // grille de cabine
  [-1,1].forEach(s=>A.boite(G,.08,1.35,.08,'noir',2.42,yd+.67,s*.95,'Grille de protection')); [.1,.5,.95,1.35].forEach(y=>A.boite(G,.06,.06,1.9,'noir',2.42,yd+y,0,'Grille de protection'));
  const xP=L-.55, yP=yd+.12, xb0=2.75+b.L/2, x0=xb0-xP, hang=Math.max(.75,2.35-b.H*.55), Hy=yd+b.H-.26+hang-yP, R=Math.hypot(x0,Hy), a0=Math.atan2(Hy,x0), yF=b.H-.26+hang-yP, aF=Math.asin(Math.min(.98,yF/R));
  const bras=[-1,1].map(s=>({s,b1:A.tige(g,.17,'jaune','Bras de levage',.27),b2:A.tige(g,.16,'jaune','Bras de levage',.24),v:A.verin(g,.075,'Vérin de levage'),ch:[0,1].map(()=>A.tige(g,.018,'acier','Chaîne')),t:A.cyl(g,.09,.3,'sombre',0,0,s*zb,'Tête de bras',[Math.PI/2,0,0])})), bq=[-1,1].map(s=>({s,p:A.boite(g,.13,1,.13,'jaune',L-.02,.6,s*(zb+.0),'Béquille stabilisatrice'),t:A.galet(g,.34,.06,.28,.02,'noir',L-.02,.05,s*zb,'Patin de béquille')}));
  [-1,1].forEach(s=>{ A.boite(G,.36,.4,.08,'noir',xP,yP-.12,s*zb,'Chaise d\'articulation'); A.cyl(G,.1,.24,'acier',xP,yP,s*zb,'Axe d\'articulation',[Math.PI/2,0,0]); A.boite(G,.4,.14,.4,'noir',xP,hc,s*.86,'Console'); });
  const lug=c.lug, pose=u=>{ const a=a0+(aF-a0)*u, tx=xP+R*Math.cos(a), ty=yP+R*Math.sin(a), bal=Math.sin(u*Math.PI)*.0; c.position.set(tx,Math.max(0,ty-hang-(b.H-.26)),0); c.rotation.z=bal; const da=a-a0, cx=x0*.62, cy=Hy*.42, co=[xP+cx*Math.cos(da)-cy*Math.sin(da),yP+cx*Math.sin(da)+cy*Math.cos(da)], mi=[xP+cx*.62*Math.cos(da)-cy*.62*Math.sin(da),yP+cx*.62*Math.sin(da)+cy*.62*Math.cos(da)];
    bras.forEach(q=>{ const z=q.s*zb; q.b1.entre([xP,yP,z],[co[0],co[1],z]); q.b2.entre([co[0],co[1],z],[tx,ty,z]); q.t.position.set(tx,ty,z); q.v.pose2([2.95,yd-.0,q.s*1.0],[mi[0],mi[1],q.s*1.0],1.45); q.ch.forEach((h,i)=>h.entre([tx,ty,z],[c.position.x+(i?1:-1)*lug[0],c.position.y+lug[1],q.s*lug[2]])); });
    const e=Math.min(1,u*8); bq.forEach(q=>{ const h=.55+.42*e; q.p.scale.y=h; q.p.position.y=1.02-h/2; q.t.position.y=1.0-h; }); };
  pose(0); return {group:g,cadre:cadre3(T,-.2,L+.3,0,yP+R*Math.sin(a0)+.2,2.8),cadreMvt:[-.2,xP+R+b.L*.3,0,yP+R+.2,2.9],pose}; }; }
// ----- Utilitaire 3,5 t : cabine à capot court, benne basculante -----
function legerPorteur3D(A,G,L){ const T=A.T, W=2.0, r=.35, C='rouge', b=.1, xe=.86, xr=L-1.05;
  const pr=[[.06,.42,.08],[0,.92,.12],[.18,1.16,.16],[.66,1.3,.12],[1.2,2.06,.2],[1.5,2.2,.25],[2.0,2.2,.12],[2.02,.52,.06]], q=poly(T,pr,.1).getPoints(8), s=new T.Shape(); while(q.length>4&&q[q.length-1].x<1.6) q.pop(); s.moveTo(q[0].x,q[0].y); q.slice(1).forEach(p=>s.lineTo(p.x,p.y)); s.lineTo(xe+.43,.44); for(let i=0;i<=12;i++){ const a=Math.asin(.09/.44)+(Math.PI-2*Math.asin(.09/.44))*i/12; s.lineTo(xe+.44*Math.cos(a),r+.44*Math.sin(a)); } s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:W-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:.05,bevelSegments:4,curveSegments:8}); g.translate(0,0,-(W-2*b)/2); A.pose(G,g,C,0,0,0,'Cabine');
  const inc=(sh,ep,m,xa,ya,xb,yb,d,nom)=>{ const an=Math.atan2(xb-xa,yb-ya), w=A.plaque(G,sh,ep,m,(xa+xb)/2-Math.cos(an)*d,(ya+yb)/2+Math.sin(an)*d,0,nom); w.rotation.order='YXZ'; w.rotation.y=-Math.PI/2; w.rotation.x=-an; return w; };
  inc(rrect(T,W-.2,.93,.1),.01,'noir',.66,1.3,1.2,2.06,.052,'Joint de pare-brise'); inc(rrect(T,W-.3,.85,.09),.012,'vitre',.66,1.3,1.2,2.06,.062,'Pare-brise'); A.galet(G,.3,.3,W+.02,.08,'noir',.09,.46,0,'Pare-chocs'); A.plaque(G,rrect(T,1.0,.2,.05),.02,'noir',-.055,.86,0,'Calandre',[0,-Math.PI/2,0]); A.galet(G,.03,.025,.9,.01,'inox',-.08,.87,0,'Jonc'); A.boite(G,.02,.11,.5,'blanc',-.07,.48,0,'Plaque');
  [-1,1].forEach(z=>{ A.galet(G,.24,.2,.3,.06,'phare',.05,.92,z*(W/2-.17),'Phare'); A.cyl(G,.05,.03,'phare',-.055,.44,z*(W/2-.3),'Antibrouillard',[0,0,Math.PI/2]);
    const F=(sh,ep,m,d,nom)=>A.plaque(G,sh,ep,m,0,0,z>0?W/2+d:-W/2-d-ep,nom), P=e=>poly(T,[[.98+e,1.32],[1.28+e,2.08-e],[1.94-e,2.08-e],[1.94-e,.56+e],[1.36,.56+e],[1.1+e,.9]],.06); F(P(-.012),.006,'noir',-.001,'Joint de porte'); F(P(0),.012,C,0,'Porte'); F(poly(T,[[1.04,1.36],[1.32,2.0],[1.88,2.0],[1.88,1.33]],.05),.012,'vitre',.006,'Vitre de porte'); A.galet(G,.14,.035,.03,.01,'noir',1.8,1.22,z*(W/2+.02),'Poignée');
    A.galet(G,.1,.3,.2,.04,'noir',.98,1.5,z*(W/2+.17),'Rétroviseur'); roue3D(A,G,r,.22,xe,r,z*(W/2-.12),z,'Pneu avant'); roue3D(A,G,r,.2,xr,r,z*(W/2-.1),z,'Pneu arrière'); roue3D(A,G,r,.2,xr,r,z*(W/2-.33),z,'Pneu arrière, jumelé'); gardeBoue3D(A,G,r+.07,.45,xr,r,z*(W/2-.22),.1*Math.PI,.9*Math.PI);
    A.boite(G,L-2.0,.16,.06,'noir',(L+2.0)/2,.66,z*.38,'Longeron de châssis'); A.galet(G,.05,.12,.3,.02,'feu',L+.01,.62,z*(W/2-.25),'Feu arrière'); });
  A.cyl(G,.06,1.7,'sombre',xe,r,0,'Essieu avant',[Math.PI/2,0,0]); A.cyl(G,.07,1.6,'sombre',xr,r,0,'Pont arrière',[Math.PI/2,0,0]); A.galet(G,.06,.09,1.7,.02,'noir',L-.02,.46,0,'Barre anti-encastrement'); A.galet(G,.8,.26,.34,.05,'noir',2.7,.5,-.72,'Réservoir'); A.galet(G,.12,.07,.3,.02,'orange',1.7,2.26,0,'Gyrophare'); }
function basculante3D(b){ return (T,M)=>{ const A=chantier(T,M), g=new T.Group(), G=A.groupe(g), Lb=b.L, W=b.W+.06, L=2.2+Lb; legerPorteur3D(A,G,L); const Bn=A.groupe(g), yb=.86, H=b.H; Bn.position.set(L+.02,yb,0); // charnière à l'arrière
  const X=x=>x-Lb; A.boite(Bn,Lb,.05,W,'gris',X(Lb/2),.09,0,'Plancher de benne'); [-1,1].forEach(s=>{ A.boite(Bn,Lb,.09,.07,'noir',X(Lb/2),.03,s*.38,'Longeron de benne'); const n=4; A.boite(Bn,Lb-.08,H,.035,'rouge',X(Lb/2),.11+H/2,s*(W/2-.02),'Ridelle latérale'); [.06,H-.04].forEach(y=>A.galet(Bn,Lb-.06,.06,.06,.015,'rouge',X(Lb/2),.11+y,s*(W/2-.0),'Bord de ridelle')); for(let i=1;i<n;i++) A.galet(Bn,.07,H-.1,.05,.015,'rouge',X(i*Lb/n),.11+H/2,s*(W/2-.0),'Raidisseur'); [0,Lb].forEach(x=>A.galet(Bn,.08,H+.06,.08,.015,'noir',X(x),.12+H/2,s*(W/2-.02),'Poteau')); [.2,.5,.8].forEach(f=>A.cyl(Bn,.02,.12,'acier',X(f*Lb),.1,s*(W/2+.02),'Charnière de ridelle',[0,0,Math.PI/2],10)); });
  A.boite(Bn,.035,H,W-.1,'rouge',X(Lb),.11+H/2,0,'Porte arrière'); A.boite(Bn,.035,H,W-.1,'rouge',X(0),.11+H/2,0,'Ridelle avant'); for(let i=0;i<5;i++){ A.boite(Bn,.05,.9,.03,'noir',X(0)-.03,H+.5,-.7+i*.35,'Grille de protection'); } A.boite(Bn,.05,.05,1.6,'noir',X(0)-.03,H+.95,0,'Grille de protection'); [-1,1].forEach(s=>A.galet(Bn,.05,.1,.06,.015,'zingue',X(Lb)+.035,.11+H*.75,s*(W/2-.14),'Verrou'));
  const ve=[0,1,2].map(i=>A.tige(g,.085-.018*i,i?'inox':'sombre','Vérin télescopique')); const pose=u=>{ const a=u*.86; Bn.rotation.z=-a; const lx=-Lb*.62, p=[L+.02+lx*Math.cos(-a)-0,yb+lx*Math.sin(-a),0], q=[L+.02-Lb*.5,.5,0]; ve.forEach((v,i)=>{ const f=k=>q.map((w,j)=>w+(p[j]-w)*k); v.entre(f(i/3),f((i+1)/3)); }); };
  pose(0); return {group:g,cadre:cadre3(T,-.2,L+.3,0,2.45,2.3),cadreMvt:[-.2,L+1.2,0,3.6,2.5],pose}; }; }
// ----- Grue auxiliaire : repliée derrière la cabine, ou déployée -----
function grue3D(){ return (T,M)=>{ const A=chantier(T,M), g=new T.Group(), G=A.groupe(g), L=8.2; porteur3D(A,G,{L,ar:[L-2.55,L-1.2]}); const hc=1.02, xG=2.62, x0=3.25;
  A.boite(G,L-x0,.1,2.46,'bois',(L+x0)/2,hc+.2,0,'Plateau'); A.boite(G,L-x0,.1,2.5,'noir',(L+x0)/2,hc+.11,0,'Cadre de plateau'); [-1,1].forEach(s=>{ for(let i=0;i<3;i++){ const w=(L-x0)/3; A.galet(G,w-.05,.42,.04,.015,'inox',x0+(i+.5)*w,hc+.45,s*1.23,'Ridelle'); A.boite(G,.06,.46,.06,'noir',x0+i*w,hc+.45,s*1.23,'Poteau'); } }); A.galet(G,.04,.42,2.4,.015,'inox',L-.02,hc+.45,0,'Ridelle arrière'); A.boite(G,.05,1.0,2.4,'inox',x0+.02,hc+.72,0,'Panneau avant');
  A.galet(G,.62,.34,1.2,.05,'noir',xG,hc+.2,0,'Embase de grue'); A.galet(G,.34,.24,2.46,.04,'jaune',xG,hc-.0,0,'Poutre de stabilisateurs'); const bq=[-1,1].map(s=>({s,o:A.galet(G,.24,.17,1,.03,'jaune',xG,hc,0,'Extension de stabilisateur'),p:A.boite(G,.13,1,.13,'inox',xG,.6,0,'Vérin de stabilisateur'),t:A.cyl(G,.2,.05,'noir',xG,.03,0,'Patin')})); A.galet(G,.3,.5,.36,.04,'noir',xG+.02,hc+.55,-.98,'Commandes');
  const To=A.groupe(g); To.position.set(xG,hc+.38,0); A.cyl(To,.27,.24,'noir',0,.1,0,'Couronne d\'orientation'); A.galet(To,.4,1.5,.46,.06,'jaune',0,.9,0,'Colonne'); const B1=A.tige(To,.3,'jaune','Flèche',.34), B2=A.tige(To,.24,'jaune','Bras articulé',.28), E=[.19,.15,.11].map(w=>A.tige(To,w,'blanc','Extension télescopique',w)), v1=A.verin(To,.085,'Vérin de levage'), v2=A.verin(To,.07,'Vérin d\'articulation'), cab=A.tige(To,.012,'noir','Câble'), cr=A.pose(To,new T.TorusGeometry(.09,.03,10,22,Math.PI*1.5),'orange',0,0,0,'Crochet'), po=A.galet(To,.12,.2,.12,.03,'noir',0,0,0,'Tête de crochet');
  const l1=2.35, l2=2.1, pose=u=>{ const e1=doux(u*1.6), e2=doux((u-.2)*1.4), e3=doux((u-.45)*1.9), a1=-1.45+e1*2.15, a2=a1+Math.PI*(1-e2)*.985-.38*e2, ext=3.3*e3, p0=[.05,1.62,0], sw=(a,l,p)=>[p[0]+Math.cos(a)*l,p[1]+Math.sin(a)*l,0]; const rep=1-e1;
    // repliée : flèche couchée le long de la colonne, bras rabattu contre elle
    const p1=sw(a1+rep*.0,l1*(1-.35*rep),p0), p2=sw(a2,l2*(1-.42*rep),p1), z=rep*.34; To.rotation.y=-(e3*.75+rep*Math.PI/2); B1.entre([p0[0],p0[1],0],p1); B2.entre([p1[0],p1[1],z],[p2[0],p2[1],z]); let p=p2; E.forEach((q,i)=>{ const n=sw(a2,.12+ext/3,p); q.entre([p[0],p[1],z],[n[0],n[1],z]); p=n; });
    v1.pose2([.24,.55,0],sw(a1,l1*.34*(1-.3*rep),p0),.8); v2.pose2(sw(a1,l1*.45,p0).map((v,i)=>i===1?v+.24:v),sw(a2,l2*.22,p1).map((v,i)=>i===1?v+.22*(1-rep):v),.75); const cb=.25+1.3*e3; cab.entre([p[0],p[1],z],[p[0],p[1]-cb,z]); po.position.set(p[0],p[1]-cb,z); cr.position.set(p[0],p[1]-cb-.2,z);
    const s=Math.min(1,u*4); bq.forEach(q=>{ q.o.position.z=q.s*(.75+1.05*s); q.p.position.z=q.t.position.z=q.s*(1.18+1.05*s); const h=.62+.36*s; q.p.scale.y=h; q.p.position.y=1.0-h/2; q.t.position.y=1.0-h+.02; }); };
  pose(0); return {group:g,cadre:cadre3(T,-.2,L+.3,0,3.4,2.8),cadreMvt:[-.2,L+1.4,0,6.4,5],pose}; }; }
// Benne seule, posée au sol
function benneSeule3D(b){ return (T,M)=>{ const A=chantier(T,M), g=new T.Group(), c=b.sys==='multi'?benneChaines3D(A,b):caisson3D(A,Object.assign({hk:b.vl?1:1.57},b)); if(b.sys!=='multi') c.position.x=-b.L/2; g.add(c); return {group:g}; }; }
