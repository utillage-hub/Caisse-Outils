// ---------- Scène 3D commune : lumière d'atelier, ombres, rotation au doigt, cotes ----------
// Sert aux vis, aux animations de coupe, aux bennes et aux camions. Repli : make3D() renvoie null, l'appelant garde son dessin.
// fabrique(T,mat) renvoie {group, anime(t), cotes(), duree} ; la caméra tourne, la scène reste fixe dans le monde.
const MAT3={ // couleur, métal, rugosité
  acier:['#c9ced3',.9,.32], rapide:['#aeb4ba',.95,.26], sombre:['#3a3f45',.75,.45], noir:['#17181b',.2,.7], tin:['#e2b04a',.95,.28], carbure:['#50555c',.8,.38],
  piece:['#b9c1c8',.85,.42], brut:['#7d7a78',.55,.72], coupe:['#ffb384',.05,.75], copeau:['#d8c08a',.95,.25], bleu:['#6f8fb8',.95,.25], pneu:['#1c1d1f',0,.92],
  jante:['#d3d8dc',.8,.35], vitre:['#1d2a33',.4,.08], blanc:['#f3f1ee',.1,.42], rouge:['#b50f28',.12,.36], rougeF:['#7f0a1d',.15,.45], jaune:['#e59a00',.1,.38], gris:['#8a9097',.5,.5],
  bois:['#8b6b4a',0,.85], sol:['#d9d3d0',0,.95], feu:['#e0202a',.1,.25], orange:['#ff8a1f',.1,.3], phare:['#eef4f8',.3,.12], zingue:['#cdd6da',.85,.36], inox:['#dfe3e6',.95,.22], laiton:['#d9b55b',.95,.3]
};
// les couleurs sont données telles qu'on les voit : le calcul de lumière les veut linéaires
const teinte3D=(T,h)=>{ const c=new T.Color(h); return moderne3D()&&c.convertSRGBToLinear?c.convertSRGBToLinear():c; };
function matieres3D(T){ const c={}; return (n,o)=>{ const k=n+(o?JSON.stringify(o):''); if(c[k]) return c[k]; const m=MAT3[n]||[n,.2,.5];
  c[k]=mat3D(Object.assign({color:teinte3D(T,m[0]),metalness:m[1],roughness:m[2]},o)); if(o&&o.clippingPlanes) c[k].clippingPlanes=o.clippingPlanes; return c[k]; }; }
// Une pièce sombre avec trois néons : c'est elle qu'on voit se refléter dans le métal
function reflets3D(T,ren){
  if(!moderne3D()||!T.PMREMGenerator) return null;
  try{ const s=new T.Scene(), G=new T.BoxGeometry(1,1,1), pose=(c,i,x,y,z,a,b,d)=>{ const m=new T.Mesh(G,new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.BackSide})); m.position.set(x,y,z); m.scale.set(a,b,d); s.add(m); return m; };
    pose('#8d8a92',.62,0,0,0,20,14,20); [[-5,6,2,3,.1,9],[4,6.4,-2,2.4,.1,9],[9.4,1,3,.1,7,4],[-9.4,0,-3,.1,6,5],[0,1,9.4,9,3,.1]].forEach((p,i)=>{ const m=pose('#ffffff',i<2?7:3.2,...p); m.material.side=T.FrontSide; });
    pose('#3b3036',.5,0,-6.8,0,20,.1,20).material.side=T.FrontSide;
    const p=new T.PMREMGenerator(ren), r=p.fromScene(s,.035).texture; p.dispose(); return r; }catch(_){ return null; }
}
function scene3D(host,o){
  const T=window.THREE; if(!T) return null; const ren=make3D(); if(!ren) return null;
  const joli=moderne3D(), scene=new T.Scene(), mat=matieres3D(T); let m;
  ren.localClippingEnabled=true; if(joli){ ren.shadowMap.enabled=true; ren.shadowMap.type=T.PCFSoftShadowMap; ren.toneMapping=T.ACESFilmicToneMapping; ren.toneMappingExposure=.98; }
  try{ m=o.fabrique(T,mat); }catch(e){ try{ console.error(e); ren.dispose(); }catch(_){} return null; }
  const fini=()=>{ try{ ren.dispose(); ren.forceContextLoss&&ren.forceContextLoss(); }catch(_){} };
  scene.add(m.group); const env=reflets3D(T,ren); if(env) scene.environment=env;
  const bb=new T.Box3().setFromObject(m.cadre||m.group), centre=bb.getCenter(new T.Vector3()), dim=bb.getSize(new T.Vector3()), rad=dim.length()/2;
  scene.add(new T.HemisphereLight(0xffffff,0x4a3b44,env?.16:.75));
  const d=new T.DirectionalLight(0xffffff,env?1.0:.95); d.position.copy(centre).add(new T.Vector3(.7,1.5,1).multiplyScalar(rad*1.6)); d.target.position.copy(centre); scene.add(d,d.target);
  if(joli){ d.castShadow=true; d.shadow.mapSize.set(1024,1024); const c=d.shadow.camera; c.left=c.bottom=-rad*1.25; c.right=c.top=rad*1.25; c.near=.1; c.far=rad*5; d.shadow.bias=-.0006; d.shadow.normalBias=rad*.004; d.shadow.radius=3;
    m.group.traverse(x=>{ if(x.isMesh&&!x.userData.sansOmbre){ x.castShadow=true; x.receiveShadow=true; } });
    if(o.sol!==false){ const s=new T.Mesh(new T.PlaneGeometry(rad*8,rad*8),new T.ShadowMaterial({opacity:.22})); s.rotation.x=-Math.PI/2; s.position.y=bb.min.y-.002*rad; s.receiveShadow=true; scene.add(s); } }
  const cam=new T.OrthographicCamera(-1,1,1,-1,.01,rad*20), v0=o.vue||[35,22], st={th:v0[0],ph:v0[1],zoom:1};
  const cv=ren.domElement; cv.className='c3d'; cv.style.touchAction=o.zoom===false?'pan-y':'none'; cv.style.cursor='grab'; cv.setAttribute('role','img'); cv.setAttribute('aria-label',(o.nom||'Vue 3D')+'. Glisse pour tourner.');
  host.appendChild(cv);
  // cotes : traits fins et étiquettes posés par-dessus, dans le sens de la vue
  const S=(n,a)=>{ const e=document.createElementNS('http://www.w3.org/2000/svg',n); for(const k in a) e.setAttribute(k,a[k]); return e; };
  let ov=null, sel=''; if(m.cotes){ ov=S('svg',{class:'c3cotes','aria-hidden':'true'}); host.appendChild(ov); }
  let W=0,H=0;
  function cadre(){ const a=W/H, th=st.th*Math.PI/180, ph=st.ph*Math.PI/180; // cadrage serré : on projette les 8 coins
    let x=0,y=0; if(o.serre!==false){ const r=[Math.cos(th),0,-Math.sin(th)], u=[-Math.sin(ph)*Math.sin(th),Math.cos(ph),-Math.sin(ph)*Math.cos(th)];
      for(let i=0;i<8;i++){ const p=[(i&1?1:-1)*dim.x/2,(i&2?1:-1)*dim.y/2,(i&4?1:-1)*dim.z/2]; x=Math.max(x,Math.abs(p[0]*r[0]+p[2]*r[2])); y=Math.max(y,Math.abs(p[0]*u[0]+p[1]*u[1]+p[2]*u[2])); } } else x=y=rad;
    const g=o.marge||1.08; let hh=Math.max(y*g,x*g/a); cam.top=hh; cam.bottom=-hh; cam.left=-hh*a; cam.right=hh*a; }
  function place(){ const th=st.th*Math.PI/180, ph=Math.max(-89.5,Math.min(89.5,st.ph))*Math.PI/180, R=rad*6; cadre();
    cam.position.set(R*Math.cos(ph)*Math.sin(th),R*Math.sin(ph),R*Math.cos(ph)*Math.cos(th)).add(centre); cam.lookAt(centre); cam.zoom=st.zoom; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
  const pr=new T.Vector3(), P=a=>{ pr.set(a[0],a[1],a[2]).project(cam); return [(pr.x+1)/2*W,(1-pr.y)/2*H]; };
  function cotes(){ if(!ov) return; const L=m.cotes(); let h='';
    L.forEach(c=>{ const a=P(c.a), b=c.b?P(c.b):a, on=c.k===sel, dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, ux=dx/l, uy=dy/l; if(!on&&!c.fixe) return;
      const f=(p,s)=>'M'+(p[0]+s*ux*7-uy*3.5).toFixed(1)+' '+(p[1]+s*uy*7+ux*3.5).toFixed(1)+'L'+p[0].toFixed(1)+' '+p[1].toFixed(1)+'L'+(p[0]+s*ux*7+uy*3.5).toFixed(1)+' '+(p[1]+s*uy*7-ux*3.5).toFixed(1);
      const tx=Math.max(16,Math.min(W-16,(a[0]+b[0])/2+(c.dx||0))), ty=Math.max(14,Math.min(H-8,(a[1]+b[1])/2+(c.dy||0)));
      h+='<g class="'+(on?'on':'')+'" data-s="'+c.k+'">'+(c.b?'<path d="M'+a.map(v=>v.toFixed(1)).join(' ')+'L'+b.map(v=>v.toFixed(1)).join(' ')+(c.sens?'':f(a,1))+f(b,-1)+'"/>':'')+'<text x="'+tx.toFixed(1)+'" y="'+ty.toFixed(1)+'" text-anchor="middle">'+c.t+'</text></g>'; });
    ov.innerHTML=h; }
  function draw(){ if(!W) return; place(); ren.render(scene,cam); cotes(); }
  function resize(){ W=host.clientWidth; if(!W) return; H=Math.round(Math.max(o.hmin||200,Math.min(o.hmax||520,W*(o.ratio||.62)))); ren.setSize(W,H,false); cv.style.width='100%'; cv.style.height=H+'px'; if(ov){ ov.setAttribute('viewBox','0 0 '+W+' '+H); } draw(); }
  // --- gestes
  let drag=null, pinch=null, tw=0, hl=null; const calme=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function eclaire(x){ if(hl){ hl.material=hl.userData.mat0; hl=null; } if(x){ x.userData.mat0=x.material; x.material=x.material.clone(); x.material.emissive=new T.Color('#ff7a2f'); x.material.emissiveIntensity=.55; hl=x; } draw(); }
  function go(th,ph,z){ const a={th:st.th,ph:st.ph,z:st.zoom}, dt=((th-a.th)%360+540)%360-180, zz=z==null?a.z:z; cancelAnimationFrame(tw); if(calme){ st.th=th; st.ph=ph; st.zoom=zz; draw(); return; }
    const t0=performance.now(); (function f(t){ const p=Math.max(0,Math.min(1,(t-t0)/360)), e=1-Math.pow(1-p,3); st.th=a.th+dt*e; st.ph=a.ph+(ph-a.ph)*e; st.zoom=a.z+(zz-a.z)*e; draw(); if(p<1) tw=requestAnimationFrame(f); })(t0); }
  cv.addEventListener('pointerdown',e=>{ if(pinch) return; drag={x:e.clientX,y:e.clientY,th:st.th,ph:st.ph,b:false,id:e.pointerId}; });
  cv.addEventListener('pointermove',e=>{ if(!drag||pinch||e.pointerId!==drag.id) return; const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(!drag.b&&Math.hypot(dx,dy)>6){ drag.b=true; try{ cv.setPointerCapture(e.pointerId); }catch(_){} } if(drag.b){ cancelAnimationFrame(tw); st.th=drag.th-dx*.45; if(o.zoom!==false||e.pointerType==='mouse') st.ph=Math.max(o.phmin==null?-89:o.phmin,Math.min(89,drag.ph+dy*.35)); draw(); } });
  cv.addEventListener('pointerup',e=>{ if(drag&&!drag.b&&!pinch&&o.touche){ const r=cv.getBoundingClientRect(), ray=new T.Raycaster(); ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},cam);
      const h=ray.intersectObjects(m.parts||m.group.children,true).filter(x=>x.object.userData.part)[0]; eclaire(h?h.object:null); o.touche(h?h.object.userData.part:null); } drag=null; });
  cv.addEventListener('pointercancel',()=>{ drag=null; });
  if(o.zoom!==false){ const Z=z=>{ st.zoom=Math.max(.6,Math.min(6,z)); draw(); }, D=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
    cv.addEventListener('wheel',e=>{ if(!e.ctrlKey&&!e.shiftKey&&!o.molette) return; e.preventDefault(); Z(st.zoom*Math.exp(-e.deltaY*.0018)); },{passive:false});
    cv.addEventListener('touchstart',e=>{ if(e.touches.length===2){ pinch={d:D(e.touches)||1,z:st.zoom}; drag=null; e.preventDefault(); } },{passive:false});
    cv.addEventListener('touchmove',e=>{ if(pinch&&e.touches.length===2){ e.preventDefault(); Z(pinch.z*D(e.touches)/pinch.d); } },{passive:false});
    cv.addEventListener('touchend',e=>{ if(e.touches.length<2) setTimeout(()=>{ pinch=null; },50); }); }
  // --- temps : ne tourne que si on voit la scène
  let vis=true, fige=!!o.fige||calme, t=m.depart||0, av=0, mort=false;
  const io=window.IntersectionObserver?new IntersectionObserver(E=>{ vis=E[E.length-1].isIntersecting; }):null; if(io) io.observe(host);
  const ro=new ResizeObserver(resize); ro.observe(host);
  const finir=()=>{ if(mort) return; mort=true; ro.disconnect(); if(io) io.disconnect(); cancelAnimationFrame(tw); fini(); };
  if(m.anime) m.anime(t); resize();
  // la 3D marche-t-elle vraiment ici ? On relit cinq bandes de l'image, pas seulement le centre
  const peint=()=>{ if(!W) return true; try{ const c=ren.getContext(), w=cv.width, h=cv.height, px=new Uint8Array(w*4); for(let i=1;i<10;i++){ c.readPixels(0,Math.floor(h*i/10),w,1,c.RGBA,c.UNSIGNED_BYTE,px); for(let k=0;k<px.length;k+=4) if(px[k+3]>8&&px[k]+px[k+1]+px[k+2]>40) return true; } MOTIF3D='rendu vide'; return false; }catch(_){ return true; } };
  if(!peint()&&(draw(),!peint())){ finir(); cv.remove(); if(ov) ov.remove(); return null; }
  (function boucle(n){ if(mort) return; if(!host.isConnected){ finir(); return; } requestAnimationFrame(boucle); const dt=Math.min(.05,(n-av)/1000||0); av=n; if(m.anime&&vis&&!fige&&document.visibilityState!=='hidden'){ t+=dt; m.anime(t); draw(); } })(0);
  return { vue:(a,b,z)=>go(a,b,z), turn:(a,b)=>go(st.th+a,Math.max(-89,Math.min(89,st.ph+b))), zoom:f=>go(st.th,st.ph,Math.max(.6,Math.min(6,st.zoom*f))), reset:()=>{ eclaire(null); go(v0[0],v0[1],1); },
    fige:b=>{ fige=b; }, cote:k=>{ sel=k; draw(); }, dispose:()=>{ finir(); cv.remove(); if(ov) ov.remove(); }, etat:x=>{ if(x!=null){ t=x; if(m.anime) m.anime(t); draw(); } return t; }, objet:m };
}
// ----- briques communes -----
// Outil à goujures : axe vertical, bout en bas (y=0), corps jusqu'à Lb, queue au-dessus. Hélice à droite.
function outilHelice(T,M,o){
  const R=o.R, N=o.N, Lb=o.Lb, Ls=o.Ls, tanP=o.pointe?Math.tan(o.pointe/2*Math.PI/180):0, pas=o.helice?2*Math.PI*R/Math.tan(o.helice*Math.PI/180):1e9, fin=moderne3D(), J=fin?48*N:24*N, K=fin?150:70, per=2*Math.PI/N, prof=[], zl=o.zl||.08, zd=o.zd||.45, rl=(o.rl||.955)*R, rw=(o.ame||.2)*R;
  for(let j=0;j<J;j++){ const th=j/J*2*Math.PI, u=(th%per)/per; let r; if(u<zl) r=R; else if(u<zd) r=rl; else { const t=(u-zd)/(1-zd), s=t<.55?Math.pow(Math.sin(Math.PI/2*t/.55),1.1):Math.pow(Math.cos(Math.PI/2*(t-.55)/.45),.75); r=rl-(rl-rw)*s; } prof.push([th,r]); }
  const base=r=>tanP?r/tanP:0, sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x), TR=o.sortie||R*1.6, P=[], I=[], rang=K+1, M2=o.pointe?(fin?10:6):1;
  const pt=(y,r,th)=>{ const a=th+y/pas*2*Math.PI; P.push(r*Math.cos(a),y,-r*Math.sin(a)); };
  for(let m=M2;m>=1;m--) prof.forEach(p=>{ const r=p[1]*(1-m/M2)+1e-4; pt(tanP?base(r):o.creux?o.creux*(R-r):0,r,p[0]); });
  for(let k=0;k<=K;k++) prof.forEach(p=>{ const y0=base(p[1]), y=y0+(Lb-y0)*k/K, f=sm((Lb-y)/TR), r=R+(p[1]-R)*f; pt(y,r,p[0]); });
  for(let k=0;k<M2+rang-1;k++) for(let j=0;j<J;j++){ const a=k*J+j,b=k*J+(j+1)%J,c=a+J,d=b+J; I.push(a,b,c,b,d,c); }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals();
  const G=new T.Group(), corps=new T.Mesh(g,M(o.mat||'rapide',{side:T.DoubleSide})); G.add(corps); corps.userData.part=o.nom||'Outil';
  const q=new T.Mesh(new T.LatheGeometry([[0,Lb],[R*(o.queue||1),Lb],[R*(o.queue||1),Lb+Ls-R*.12],[R*(o.queue||1)-R*.12,Lb+Ls],[0,Lb+Ls]].map(p=>new T.Vector2(p[0],p[1])),fin?64:32),M(o.matQ||'acier')); q.userData.part='Queue'; G.add(q);
  return G;
}
// Porte-outil : pince, collerette et cône, au-dessus de y
function porteOutil3D(T,M,R,y,h){ const g=new T.Mesh(new T.LatheGeometry([[R*1.02,y],[R*1.9,y+.05*h],[R*2.15,y+.12*h],[R*2.15,y+.42*h],[R*2.6,y+.44*h],[R*2.6,y+.5*h],[R*2.4,y+.53*h],[R*2.6,y+.56*h],[R*2.6,y+.62*h],[R*2,y+.64*h],[R*1.6,y+h],[0,y+h]].map(p=>new T.Vector2(p[0],p[1])),48),M('sombre')); g.userData.part='Porte-outil'; return g; }
// Copeau : ruban enroulé
function copeau3D(T,r,tours,larg,ep){ const n=Math.round(14*tours), P=[],I=[]; for(let i=0;i<=n;i++){ const a=i/n*tours*2*Math.PI, q=r*(1-.12*i/n), y=i/n*tours*larg*1.25; [[q,y],[q,y+larg]].forEach(p=>P.push(p[0]*Math.cos(a),p[1],p[0]*Math.sin(a))); if(i<n){ const k=i*2; I.push(k,k+1,k+2,k+1,k+3,k+2); } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return g; }
// Rainures de coupe : une texture fine, étirée autour de l'axe, pour voir la pièce tourner
function strie3D(T,clair,fort,n){ const c=document.createElement('canvas'); c.width=256; c.height=64; const x=c.getContext('2d'); x.fillStyle=clair; x.fillRect(0,0,256,64); let s=7; const al=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  for(let i=0;i<(n||180);i++){ x.globalAlpha=.06+.2*al(); x.fillStyle=al()>.5?fort:'#ffffff'; x.fillRect(al()*256,al()*64,2+al()*26,1); } x.globalAlpha=1; const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; if('encoding' in t) t.encoding=T.sRGBEncoding; return t; }
