// ---------- La vis en 3D : vraies proportions ISO 4014/4017 (tête H) et ISO 4762 (CHC), filet hélicoïdal à droite ----------
// v : {d, P, s (clé), k (hauteur de tête), L, b (longueur filetée), chc:{s,dk}, m (écrou), rond:[d1,d2,h], marque, matiere}
function marque3D(T,t,fond,sous){ const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'); x.fillStyle=fond; x.fillRect(0,0,256,256); x.fillStyle='rgba(20,22,26,.62)'; x.textAlign='center'; x.textBaseline='middle'; x.font='700 '+(t.length>4?50:66)+'px sans-serif'; x.fillText(t,128,sous?112:128); if(sous){ x.font='600 30px sans-serif'; x.fillText(sous,128,168); }
  const q=new T.CanvasTexture(c); if('encoding' in q) q.encoding=T.sRGBEncoding; q.center.set(.5,.5); q.rotation=-Math.PI/2; return q; }
function teteH3D(T,s,k,m,tex){ // prisme à six pans, chanfrein à 30° : l'arrondi des arêtes vient de l'intersection avec le cône
  const g=new T.Group(), rc=s*.475, N=12, a=[], tan=Math.tan(Math.PI/6), rh=t=>{ const q=((t+Math.PI/6)%(Math.PI/3)+Math.PI/3)%(Math.PI/3)-Math.PI/6; return s/2/Math.cos(q); };
  const cote=[], cone=[]; for(let f=0;f<6;f++) for(let i=0;i<N;i++){ const t0=f*Math.PI/3-Math.PI/6+i/N*Math.PI/3, t1=t0+Math.PI/3/N, r0=s/2/Math.cos((i/N-.5)*Math.PI/3), r1=s/2/Math.cos(((i+1)/N-.5)*Math.PI/3), z0=k-(r0-rc)*tan, z1=k-(r1-rc)*tan;
    const A=[r0*Math.cos(t0),0,-r0*Math.sin(t0)],B=[r1*Math.cos(t1),0,-r1*Math.sin(t1)],C=[B[0],z1,B[2]],D=[A[0],z0,A[2]],E=[rc*Math.cos(t0),k,-rc*Math.sin(t0)],F=[rc*Math.cos(t1),k,-rc*Math.sin(t1)]; cote.push(...A,...B,...C,...A,...C,...D); cone.push(...D,...C,...F,...D,...F,...E); }
  const geo=p=>{ const q=new T.BufferGeometry(); q.setAttribute('position',new T.Float32BufferAttribute(p,3)); q.computeVertexNormals(); return q; };
  const h=new T.Mesh(geo(cote),m); h.userData.part='Tête hexagonale : la clé prend sur deux pans opposés'; const c=new T.Mesh(geo(cone),m); c.userData.part='Chanfrein à 30°';
  const d=new T.Mesh(new T.CircleGeometry(rc,48),tex?mat3D({color:'#ffffff',map:tex,metalness:.75,roughness:.4}):m); d.rotation.x=-Math.PI/2; d.position.y=k; d.userData.part='Marquage : classe et fabricant';
  const f=new T.Mesh(new T.CircleGeometry(s*.5,48),m); f.rotation.x=Math.PI/2; f.position.y=.001; f.userData.part='Face d\'appui'; g.add(h,c,d,f); return g; }
function vis3D(v){ return (T,M)=>{
  const g=new T.Group(), d=v.d, P=v.P, L=v.L, b=Math.min(v.b||L,L), r=d/2, r3=(d-1.226869*P)/2, matN=v.matiere||'zingue', m=M(matN), G=new T.Group(), dbl=M(matN,{side:T.DoubleSide});
  const add=(geo,part,x)=>{ const q=new T.Mesh(geo,m); q.position.y=x||0; q.userData.part=part; G.add(q); return q; };
  // axe vertical pendant la construction : la face d'appui est en y=0, la tige descend
  let k=v.k;
  if(v.chc){ k=d; const R=v.chc.dk/2, s=v.chc.s/2/Math.cos(Math.PI/6), S=new T.Shape(); S.absarc(0,0,R*.955,0,2*Math.PI); const H=new T.Path(); for(let i=0;i<6;i++){ const a=i*Math.PI/3; H[i?'lineTo':'moveTo'](s*Math.cos(a),s*Math.sin(a)); } H.closePath(); S.holes.push(H);
    const J=72, sh=new T.Shape(); for(let i=0;i<J*2;i++){ const a=i*Math.PI/J, q=i%2?R:R*.975; sh[i?'lineTo':'moveTo'](q*Math.cos(a),q*Math.sin(a)); } sh.closePath(); sh.holes.push(H);
    const g1=new T.ExtrudeGeometry(sh,{depth:k*.9,bevelEnabled:false}); g1.rotateX(-Math.PI/2); add(g1,'Tête cylindrique moletée'); const g2=new T.ExtrudeGeometry(S,{depth:k*.1,bevelEnabled:false}); g2.rotateX(-Math.PI/2); add(g2,'Tête cylindrique',k*.9);
    const fo=new T.Mesh(new T.CircleGeometry(s*.99,6),M('noir')); fo.rotation.x=-Math.PI/2; fo.position.y=k*.48; fo.userData.part='Six pans creux : clé Allen'; G.add(fo); const fb=add(new T.CylinderGeometry(R*.97,R*.94,k*.04,48),'Face d\'appui',k*.01); fb.userData.part='Face d\'appui'; }
  else { G.add(teteH3D(T,v.s,k,m,v.marque?marque3D(T,v.marque,matN==='noir'?'#55585c':'#c9d2d6',v.sous):null)); add(new T.CylinderGeometry(v.s*.47,v.s*.47,d*.03,64),'Embase d\'appui',-d*.015); }
  add(new T.LatheGeometry([[r*1.16,0],[r*1.03,-d*.05],[r,-d*.12],[r,-(L-b)-.001]].map(p=>new T.Vector2(p[0],p[1])).reverse(),64),L-b>d*.3?'Tige lisse':'Congé sous tête');
  // filetage : crête et fond, bout chanfreiné
  const hf=b, tour=Math.round(hf/P), geo=surfaceFilet(T,r,r3,P,hf,false,{forme:(q,th,y)=>Math.min(q,r3*.97+(y)*.9,y>hf-P*.9&&L-b>d*.3?r:9e9)}); const f=new T.Mesh(geo,dbl); f.position.y=-L; f.userData.part='Filetage : une rampe enroulée à 60°'; G.add(f);
  const bout=new T.Mesh(new T.CircleGeometry(r3*.97,40),m); bout.rotation.x=Math.PI/2; bout.position.y=-L; bout.userData.part='Bout chanfreiné : il guide la vis dans le trou'; G.add(bout);
  if(L-b<=d*.3) add(new T.CylinderGeometry(r*.99,r*.99,P*.9,40),'Fin de filet',-P*.45);
  // rondelle et écrou, écartés pour qu'on les voie
  if(v.m){ const e=teteH3D(T,v.s,v.m,m,null); e.children.forEach(q=>{ if(/Tête|Marquage/.test(q.userData.part)) q.userData.part='Écrou hexagonal'; if(q.userData.part==='Face d\'appui') q.userData.part='Écrou hexagonal'; }); const trou=new T.Mesh(new T.CircleGeometry(r*1.04,40),M('noir')); e.children[2].visible=false; const an=new T.Mesh(new T.RingGeometry(r*1.04,v.s*.475,48,1),m); an.rotation.x=-Math.PI/2; an.position.y=v.m; an.userData.part='Écrou hexagonal'; e.add(an); e.position.y=-L+b*.3; e.rotation.x=Math.PI; e.position.y+=v.m; G.add(e); }
  if(v.rond){ const S=new T.Shape(); S.absarc(0,0,v.rond[1]/2,0,2*Math.PI); const H=new T.Path(); H.absarc(0,0,v.rond[0]/2,0,2*Math.PI); S.holes.push(H); const q=new T.ExtrudeGeometry(S,{depth:v.rond[2],bevelEnabled:false,curveSegments:40}); q.rotateX(-Math.PI/2); add(q,'Rondelle plate',-L+b*.3+v.m*1.35); }
  G.rotation.z=Math.PI/2; g.add(G);   // tête à gauche : l'axe passe à l'horizontale
  const c=v.d/10, x=y=>-y, dk=v.chc?v.chc.dk/2:v.s/2/Math.cos(Math.PI/6), z=r;
  const cadre=new T.Mesh(new T.BoxGeometry(L+k+d*.8,dk*2+d*1.1,dk*2)); cadre.position.set((L-k)/2,d*.1,0); cadre.updateMatrixWorld();
  return {group:g,cadre,cotes:()=>[{k:"d",t:v.t.d==="d"?"d":"d = "+v.t.d,a:[L-b*.28,-r,z*1.15],b:[L-b*.28,r,z*1.15],dx:30,dy:0,fixe:1},{k:'P',t:'pas '+v.t.P,a:[L-b*.55,r*1.25,0],b:[L-b*.55+P,r*1.25,0],dy:-9,fixe:1},{k:'k',t:v.t.k,a:[-k,dk*1.15,0],b:[0,dk*1.15,0],dy:-8,fixe:1},{k:'s',t:(!v.t.s?'clé':v.chc?'clé Allen ':'clé ')+v.t.s,a:[-k*1.02,0,v.chc?-v.chc.s/2:-v.s/2*1.0],b:[-k*1.02,0,v.chc?v.chc.s/2:v.s/2*1.0],dy:v.chc?44:52,dx:-10,fixe:1},{k:'L',t:'L',a:[0,-dk*1.12,0],b:[L,-dk*1.12,0],dy:13,fixe:1},{k:'b',t:'partie filetée',a:[L-b,r*1.9,0],b:[L,r*1.9,0],dy:-7}] }; }; }

// Tête vue de dessus, à l'échelle : six pans réguliers
function teteHsvg(t){ const P=[0,1,2,3,4,5].map(i=>{ const a=i*Math.PI/3+Math.PI/6; return (60+50*Math.cos(a)).toFixed(1)+' '+(58+50*Math.sin(a)).toFixed(1); }).join(' L');
  return '<svg viewBox="0 0 120 116" role="img" aria-label="Tête hexagonale vue de dessus, marquée '+t+'"><path d="M'+P+'Z" fill="var(--chip)" stroke="var(--fg)" stroke-width="2.200" stroke-linejoin="round"/><circle cx="60" cy="58" r="41.500" fill="none" stroke="var(--fg)" stroke-width="1.200" opacity=".55"/><text x="60" y="66" text-anchor="middle" font-size="26" font-weight="700" fill="var(--fg)">'+t+'</text></svg>'; }
// Profil ISO 68-1 : triangle de 60°, crête coupée à H/8, fond à H/4
function profilISOsvg(){ const p=92, H=p*.866, y0=30, n=3, yc=y0+H/8, yf=y0+H*7/8, ym=y0+H/2; let d='M20 150 L20 '+(yf-4).toFixed(1); const X=i=>40+i*p; let v='';
  for(let i=0;i<n;i++){ const x=X(i); v+=' L'+(x+p/8-p/8*0).toFixed(1)+' '+yf.toFixed(1)+' L'+(x+p/2-p/16).toFixed(1)+' '+yc.toFixed(1)+' L'+(x+p/2+p/16).toFixed(1)+' '+yc.toFixed(1)+' L'+(x+p-p/8).toFixed(1)+' '+yf.toFixed(1); }
  d+=v+' L330 '+(yf-4).toFixed(1)+' L330 150 Z'; const c1=X(0)+p/2, c2=X(1)+p/2, L=(a,b,t,x,y,an)=>'<path class="k" d="'+a+'"/>'+(t?'<text x="'+x+'" y="'+y+'" text-anchor="'+(an||'middle')+'">'+t+'</text>':'');
  return '<svg class="visprof" viewBox="0 0 452 170" role="img" aria-label="Profil du filet métrique : 60 degrés"><path class="m" d="'+d+'"/>'+L('M'+c1+' 22 H'+c2+' M'+c1+' 16 V34 M'+c2+' 16 V34','','pas P',(c1+c2)/2,15)+
   '<path class="k" d="M'+(X(1)+p*.13)+' '+yf+' L'+(X(1)+p*.13+22)+' '+(yf-38)+' M'+(X(1)-p*.13)+' '+yf+' L'+(X(1)-p*.13-22)+' '+(yf-38)+' M'+(X(1)-p*.13-15)+' '+(yf-26)+' A34 34 0 0 1 '+(X(1)+p*.13+15)+' '+(yf-26)+'"/><text x="'+X(1)+'" y="'+(yf-38)+'" text-anchor="middle">60°</text>'+
   L('M300 '+yc+' H352','','d : sommet',356,yc+4,'start')+L('M20 '+ym+' H352','','d2 : flancs',356,ym+4,'start').replace('class="k"','class="k t"')+L('M318 '+yf+' H352','','d3 : fond',356,yf+4,'start')+'<text x="172" y="142" text-anchor="middle" class="b">corps de la vis</text></svg>'; }
