// ---------- Visionneuse des bennes et camions : le dessin d'abord, les commandes dessous ----------
const VUES_CAM=[['iso','Iso',[-38,18]],['cote','Côté',[0,2]],['av','Avant',[-90,4]],['ar','Arrière',[90,8]],['haut','Dessus',[0,89]]];
const VUES_BEN=[['iso','Iso',[38,24]],['cote','Côté',[0,2]],['av','Avant',[-90,6]],['ar','Arrière',[90,6]],['haut','Dessus',[0,89]]];
function benFiche(b){ const d={sys:b.sys,L:b.ext[0]/1000,W:b.ext[1]/1000,H:b.ext[2]/1000,vl:b.cls==='vl'}; if(b.id==='a15f') d.toit='ferme'; if(b.id==='a15om') d.toit='capots'; return d; }
function benViewer(host,b){
  const d=benFiche(b), fixe=b.sys==='fixe', cam=b.sys==='amp'?ampliroll3D:b.sys==='multi'?multibenne3D:basculante3D, noms=fixe?[['camion','Le camion'],['mvt','La bascule']]:[['benne','La benne'],['camion','Sur le camion'],['mvt','La dépose']];
  visionneuse(host,{noms,cle:'benQuoi',dessin:()=>benSVG(b),scene:q=>q==='benne'?{fabrique:benneSeule3D(d),vues:VUES_BEN}:{fabrique:cam(d),vues:VUES_CAM,mvt:q==='mvt',duree:fixe?9:16}}); }
function visionneuse(host,o){
  let quoi=store(o.cle), v3=null, face='iso', plat=store('benMode')==='2d'&&!!o.dessin; if(!o.noms.some(x=>x[0]===quoi)) quoi=o.noms[0][0];
  host.innerHTML='<div class="cvstage"><div class="cv3 rel"></div><div class="cv2" hidden></div><p class="cvpart" aria-live="polite" hidden></p></div>'+
    '<div class="seg cvquoi" role="radiogroup" aria-label="Ce qu\'on montre">'+o.noms.map(x=>'<button type="button" role="radio" data-q="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>'+
    '<div class="cvbar"><div class="chips cvfaces" role="tablist" aria-label="Vues"></div><div class="cvzoom"><button type="button" class="pzb" data-a="zo" aria-label="Dézoomer">−</button><button type="button" class="pzb" data-a="zi" aria-label="Zoomer">+</button></div></div>';
  const $=s=>host.querySelector(s), st=$('.cv3'), s2=$('.cv2'), part=$('.cvpart'), fc=$('.cvfaces'); let S=null;
  function paint(){ if(v3){ v3.dispose(); v3=null; } st.textContent=''; part.hidden=true; S=o.scene(quoi); host.querySelectorAll('[data-q]').forEach(x=>x.setAttribute('aria-checked',x.dataset.q===quoi)); store(o.cle,quoi);
    if(!plat){ const m0=S.fabrique; v3=scene3D(st,{ratio:.66,hmin:230,phmin:-20,vue:S.vues[0][2],nom:'Vue 3D',zoom:false,touche:p=>{ part.hidden=!p; part.textContent=p||''; },
        fabrique:(T,M)=>{ const m=m0(T,M); if(S.mvt&&m.pose){ const c=m.cadreMvt; m.cadre=cadre3(T,c[0],c[1],c[2],c[3],c[4]); m.anime=t=>m.pose(manoeuvre(t,S.duree)); m.depart=S.duree*(matchMedia('(prefers-reduced-motion: reduce)').matches?.3:.06); } return m; }}); }
    st.hidden=!v3; s2.hidden=!!v3; if(!v3&&o.dessin) s2.innerHTML=(plat?'':'<p class="hint">La 3D ne s\'affiche pas ici ('+esc(pourquoiPas3D())+') : le dessin la remplace.</p>')+o.dessin();
    $('.cvzoom').hidden=!v3; fc.innerHTML=(v3?S.vues:[]).map(f=>'<button type="button" class="chip" role="tab" data-f="'+f[0]+'" aria-selected="'+(f[0]===face)+'">'+f[1]+'</button>').join('')+(o.dessin?'<button type="button" class="chip" data-plat="1" aria-pressed="'+plat+'">Dessin coté</button>':''); }
  host.addEventListener('click',e=>{ const q=e.target.closest('[data-q]'), f=e.target.closest('[data-f]'), a=e.target.closest('[data-a]'), p=e.target.closest('[data-plat]');
    if(q&&q.dataset.q!==quoi||q&&plat){ quoi=q.dataset.q; plat=false; store('benMode','3d'); face='iso'; paint(); } else if(p){ plat=!plat; store('benMode',plat?'2d':'3d'); face='iso'; paint(); }
    else if(f&&v3){ face=f.dataset.f; const w=S.vues.filter(x=>x[0]===face)[0][2]; v3.vue(w[0],w[1],1); fc.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-selected',x.dataset.f===face)); } else if(a&&v3) v3.zoom(a.dataset.a==='zi'?1.3:1/1.3); });
  paint(); }
// Une seule ligne qui défile ; la flèche l'ouvre sur plusieurs lignes
function rangee(ch,nom){ const w=el('<div class="r1"></div>'), b=el('<button type="button" class="r1b" aria-label="'+nom+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg></button>'); ch.parentNode.insertBefore(w,ch); w.append(ch,b);
  const pose=on=>{ w.classList.toggle('plein',on); b.setAttribute('aria-expanded',on); if(!on) montre(); }, montre=()=>{ const s=ch.querySelector('[aria-pressed="true"]'); if(s&&!w.classList.contains('plein')) ch.scrollLeft=Math.max(0,s.offsetLeft-ch.offsetLeft-(ch.clientWidth-s.offsetWidth)/2); }; b.onclick=()=>pose(!w.classList.contains('plein')); pose(false); requestAnimationFrame(montre); w.montre=()=>{ pose(false); montre(); }; return w; }
