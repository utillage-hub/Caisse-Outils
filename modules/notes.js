// ---------- Notes : son expérience, posée là où elle sert ----------
// Une note : { id, f fonction, k clé d'onglet, o onglet, s passage, c type d'opération, e fiche ouverte (nuance, profilé…), t texte, d créée, m modifiée }
// Sans f : note générale. L'ordre du tableau est l'ordre choisi. Clé « notes » du localStorage, donc sauvegardée sur le NAS avec le reste.
const NOTES=(()=>{
  let N=null, plie='', tri=store('notesTri')||'lieu', cherche_='', filtre='';
  const lire=()=>{ if(!N){ try{ N=JSON.parse(store('notes')||'[]')||[]; }catch(e){ N=[]; } } return N; };
  const garder=()=>{ let bon=true; try{ localStorage.setItem('notes',JSON.stringify(N)); }catch(e){ bon=false; toast('Plus de place : la note n\'est pas enregistrée.'); } IDX=null; IDX_MOTS=null; bande(); return bon; };
  const net=x=>x.replace(/\s+/g,' ').trim(), titre=x=>{ const c=x.cloneNode(true); c.querySelectorAll('.ftnb,.past,svg,small').forEach(y=>y.remove()); return net(c.textContent); };
  const lieu=(n,court)=>{ if(!n.f) return 'Note générale'; const f=FNP[n.f]; return (court?[]:[f?f.n:n.f]).concat([n.o,n.c,n.e,n.s].filter(Boolean)).join(' › ')||'Toute la rubrique'; };
  const quand=t=>{ const d=new Date(t), a=new Date(), j=Math.round((new Date(a.getFullYear(),a.getMonth(),a.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5); return j<=0?'aujourd\'hui':j===1?'hier':d.toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:d.getFullYear()===a.getFullYear()?undefined:'numeric'}); };
  const onglet=()=>{ const b=document.querySelector('#view .subnav:not([hidden]) button[aria-selected="true"]:not([hidden])'); return b?{k:cleDe(b),o:titre(b)}:{k:'',o:''}; };
  function cleDe(b){ const c=[].find.call(b.attributes,a=>/^data-(?!rg)/.test(a.name)); return c?c.value:''; }
  const meme=(n,p)=>n.f===p.f&&(n.k||'')===(p.k||'')&&(n.o||'')===(p.o||'')&&(n.s||'')===(p.s||'')&&(n.c||'')===(p.c||'')&&(n.e||'')===(p.e||'');
  // Tout ce à quoi une note peut se rattacher sur l'écran ouvert, du plus précis au plus large
  function lieux(e,f0){ const f=COQ.f; if(e) return [{f:f0,e},{f:f0},{}]; if(!f||f.id==='notes') return [{}]; const g={f:f.id}, o=onglet(), b=o.o?Object.assign({},g,o):g, L=[];
    const c=document.querySelector('#view .ccsub .chip.on'); if(c&&c.offsetParent) L.push(Object.assign({},b,{c:titre(c)}));
    L.push(b); if(o.o) L.push(g);
    const vu={}; document.querySelectorAll('#view h2,#view summary').forEach(x=>{ if(L.length>16||!x.offsetParent||x.closest('.nobande')) return; const s=titre(x); if(!s||vu[s]||s===o.o||s===f.n||s.length>70) return; vu[s]=1; L.push(Object.assign({},b,{s})); });
    L.push({}); return L; }
  const libelle=p=>!p.f?'Rien de précis (note générale)':p.e?p.e:p.c?p.c+' ('+p.o+')':p.s?'« '+p.s+' »':p.o?'L\'onglet « '+p.o+' »':'Toute la rubrique « '+((FNP[p.f]||{}).n||'')+' »';

  // ----- écrire -----
  const IC=ic24('<path d="M5 3.500h14v12l-5 5H5z"/><path d="M14 20.500v-5h5M8.500 8h7M8.500 11.500h5"/>'), IC_MIC=ic24('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>');
  const ligne=(n,court)=>'<div class="noz"><button type="button" class="nol" data-no="'+n.id+'" aria-expanded="'+(plie===n.id)+'"><b'+(plie===n.id?' class="ent"':'')+'>'+esc(n.t)+'</b><i>'+esc(lieu(n,court))+' · '+quand(n.m||n.d)+'</i></button>'+(plie===n.id?'<div class="noa">'+(n.f&&FNP[n.f]?'<button type="button" class="btn solid" data-nq="aller">Aller à cet endroit</button>':'')+'<button type="button" class="btn" data-nq="modifier">Modifier</button><button type="button" class="btn" data-nq="partager">Partager</button><button type="button" class="btn" data-nq="suppr">Supprimer</button></div>':'')+'</div>';
  function ouvrir(o){ o=o||{}; closeHelp(); const n=o.note, L=n?[n].concat(lieux().filter(p=>!meme(p,n))):lieux(o.e,o.f), f=o.f?FNP[o.f]:COQ.f&&COQ.f.id!=='notes'?COQ.f:null, br=!n&&store('noteBrouillon')||'';
    if(n&&n.f&&!L.some(p=>!p.f)) L.push({});
    const m=el('<div class="hmodal nom" role="dialog" aria-modal="true" aria-labelledby="noT"><div class="hbox"><button type="button" class="hx" aria-label="Fermer">×</button><h3 id="noT">'+(n?'Modifier la note':'Mes notes'+(f?' · '+esc(f.n):''))+'</h3>'+
      '<textarea id="noTxt" rows="4" aria-label="Ta note" placeholder="Un réglage qui marche, un piège, une astuce…">'+esc(n?n.t:br)+'</textarea>'+
      '<label class="ccf" for="noLieu"><span class="ccl">Cette note porte sur</span><select id="noLieu">'+L.map((p,i)=>'<option value="'+i+'">'+esc(n&&!i?lieu(n):libelle(p))+'</option>').join('')+'</select></label>'+
      '<div class="nob">'+(window.NB&&NB.listen?'<button type="button" class="btn" data-nq="dicter">'+IC_MIC+'Dicter</button>':'')+'<button type="button" class="ftgo" data-nq="garder">Enregistrer</button></div><div class="nolst"></div></div></div>');
    const T=m.querySelector('#noTxt'), z=m.querySelector('.nolst'), fin=()=>{ m.remove(); if(o.retour) o.retour(); };
    const liste=()=>{ if(n||!f){ z.innerHTML=''; return; } const o_=o.e?{}:onglet(), ici=x=>o.e?x.e===o.e:!o_.o||x.o===o_.o, A=lire().filter(x=>x.f===f.id), a=A.filter(ici), b=A.filter(x=>!ici(x)); z.innerHTML=(a.length?a.map(x=>ligne(x,1)).join(''):'')+(b.length?'<h4>'+(a.length?'Ailleurs dans':'Dans')+' cette rubrique</h4>'+b.map(x=>ligne(x,1)).join(''):''); };
    T.addEventListener('input',()=>{ if(!n) store('noteBrouillon',T.value); });
    m.addEventListener('click',e=>{ if(e.target===m||e.target.closest('.hx')){ fin(); return; } const q=e.target.closest('[data-nq]'), q0=q&&q.dataset.nq;
      if(q0==='garder'){ const t=T.value.trim(); if(!t){ T.focus(); toast('Écris d\'abord ta note.'); return; } const p=L[+m.querySelector('#noLieu').value], ha=Date.now(), P={f:p.f,k:p.k,o:p.o,s:p.s,c:p.c,e:p.e};
        if(n) Object.assign(n,P,{t,m:ha}); else lire().unshift(Object.assign({id:'n'+ha.toString(36)+Math.random().toString(36).slice(2,5)},P,{t,d:ha,m:ha}));
        if(!garder()){ if(!n) N.shift(); return; } if(!n) store('noteBrouillon',''); haptic('ok'); toast('Note enregistrée.'); fin(); page(); return; }
      if(q0==='dicter'){ window.__nbEcoute=t=>{ if(t){ T.value=(T.value.trim()?T.value.trim()+' ':'')+t; T.dispatchEvent(new Event('input')); } }; NB.listen(); return; }
      agir(e,liste); });
    m.addEventListener('keydown',e=>{ if(e.key==='Escape') fin(); });
    document.body.appendChild(m); liste(); if(n||innerWidth>=900||!z.children.length) T.focus({preventScroll:true}); else m.querySelector('.hx').focus({preventScroll:true}); }
  // Un toucher sur une note : elle s'ouvre, puis ses gestes
  function agir(e,redessine){ const l=e.target.closest('[data-no]'); if(l){ plie=plie===l.dataset.no?'':l.dataset.no; haptic('key'); redessine(); return true; }
    const q=e.target.closest('.noa [data-nq]'); if(!q) return false; const n=lire().find(x=>x.id===plie); if(!n) return true; const q0=q.dataset.nq;
    if(q0==='aller') aller_(n); if(q0==='modifier') ouvrir({note:n}); if(q0==='partager') sortir('Note de la Caisse à Outils',texte(n));
    if(q0==='suppr'){ if(q.dataset.sur!=='1'){ q.dataset.sur='1'; q.classList.add('ftsur'); q.textContent='Supprimer ?'; setTimeout(()=>{ if(q.isConnected){ q.dataset.sur=''; q.classList.remove('ftsur'); q.textContent='Supprimer'; } },3500); return true; } N.splice(N.indexOf(n),1); plie=''; garder(); toast('Note supprimée.'); redessine(); }
    return true; }
  // Retour à l'endroit exact : fonction, onglet, type d'opération, fiche ou passage surligné
  function aller_(n){ closeHelp(); aller(n.f); const b=[].find.call(document.querySelectorAll('#view .subnav button'),x=>n.k&&cleDe(x)===n.k&&!x.hidden)||[].find.call(document.querySelectorAll('#view .subnav button'),x=>n.o&&titre(x)===n.o); if(b&&b.getAttribute('aria-selected')!=='true') b.click();
    if(n.c){ const c=[].find.call(document.querySelectorAll('#view .ccsub .chip'),x=>titre(x)===n.c); if(c) c.click(); }
    if(n.e){ const h=buildIdx().find(x=>x.tool===(FNP[n.f]||{}).o&&(x.t===n.e||x.t.indexOf(n.e+' (')===0||x.t.split(' · ').indexOf(n.e)>=0)); if(h) h.fn(); }
    if(n.s) setTimeout(()=>{ const x=[].find.call(document.querySelectorAll('#view h2,#view summary'),y=>titre(y)===n.s); if(!x) return; for(let d=x.closest('details');d;d=d.parentElement.closest('details')) d.open=true; scrollBy({top:x.getBoundingClientRect().top-innerHeight*.25,behavior:Socle.calme()?'auto':'smooth'}); x.classList.add('trouve'); setTimeout(()=>x.classList.remove('trouve'),2600); },220); }
  const texte=n=>n.t+'\n('+lieu(n)+')';
  function sortir(nom,t){ if(window.NB&&NB.share) NB.share(nom,t); else if(navigator.share) navigator.share({title:nom,text:t}).catch(e=>{ if(e&&e.name!=='AbortError') clipCopy(t); }); else clipCopy(t); }

  // ----- sur l'écran où elle sert : une ligne sous les onglets, et le compte dans l'en-tête -----
  function bande(){ const b=document.getElementById('hNo'), f=COQ.f, v=document.getElementById('view'); if(!b||!v) return; v.querySelectorAll('.nobande').forEach(x=>x.remove()); b.hidden=!f||f.id==='notes'; if(b.hidden) return;
    const A=lire().filter(n=>n.f===f.id); b.innerHTML=IC+(A.length?'<b>'+(A.length>9?'9+':A.length)+'</b>':''); b.setAttribute('aria-label',A.length?A.length+(A.length>1?' notes':' note')+' sur '+f.n:'Ajouter une note sur '+f.n);
    if(f.id==='calc'||f.id==='per') return;   // ces écrans remplissent la hauteur : le compte suffit
    const o=onglet(), L=A.filter(n=>!n.e&&(!n.o||n.o===o.o)); if(!L.length) return;
    const x=el('<button type="button" class="nobande" aria-label="Voir mes notes ici"><i>'+IC+'</i><span>'+esc(L[0].t)+'</span>'+(L.length>1?'<b>+ '+(L.length-1)+'</b>':'')+'</button>'), s=v.querySelector('.subnav:not([hidden])'), h=v.querySelector('.usihead'); x.onclick=()=>ouvrir();
    if(s) s.after(x); else if(h&&h.parentNode===v) h.after(x); else v.prepend(x); }
  document.addEventListener('click',e=>{ if(e.target.closest&&e.target.closest('#view .subnav button')) setTimeout(bande,0); });

  // ----- toutes les notes -----
  let hote=null;
  function page(){ if(!hote||!hote.isConnected) return; const A=lire(), z=hote.querySelector('.nopage'), mots=nrm(cherche_).split(/\s+/).filter(Boolean), dom=n=>n.f&&FNP[n.f]?FNP[n.f].t:'';
    const doms=[...new Set(A.map(dom))]; if(filtre&&doms.indexOf(filtre)<0) filtre=''; const L=A.filter(n=>(!filtre||dom(n)===filtre)&&mots.every(w=>nrm(n.t+' '+lieu(n)).indexOf(w)>=0));
    hote.querySelector('.nooutils').hidden=!A.length; hote.querySelector('.nofil').innerHTML=doms.length>1?['',...doms.filter(Boolean)].map(d=>'<button type="button" class="chip" data-nd="'+d+'" aria-pressed="'+(filtre===d)+'">'+(d?esc(tirNom(d)):'Toutes')+'</button>').join(''):''; hote.querySelectorAll('[data-nt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.nt===tri));
    if(!A.length){ z.innerHTML='<div class="ftvide">'+IC+'<b>Aucune note</b><p>Dans n\'importe quelle rubrique, touche ce dessin en haut à droite pour y noter ton expérience. Tout se retrouve ici.</p></div>'; return; }
    if(!L.length){ z.innerHTML='<p class="hint">Aucune note ne correspond.</p>'; return; }
    if(tri==='date'){ z.innerHTML='<div class="nogr">'+L.slice().sort((a,b)=>(b.m||b.d)-(a.m||a.d)).map(n=>ligne(n)).join('')+'</div>'; return; }
    const G={}; L.forEach(n=>{ const k=n.f&&FNP[n.f]?n.f:''; (G[k]=G[k]||[]).push(n); }); const K=['',...FN.map(f=>f.id)].filter(k=>G[k]);
    z.innerHTML=K.map(k=>'<section class="nogr" data-ng="'+k+'"><h3>'+(k?fnIc(FNP[k])+'<span>'+esc(FNP[k].n)+'<small>'+esc(tirNom(FNP[k].t))+'</small></span>':IC+'<span>Notes générales</span>')+'</h3>'+G[k].map(n=>ligne(n,1)).join('')+'</section>').join('');
    if(!mots.length) z.querySelectorAll('.nogr').forEach(g=>Socle.deplacable(g,{attribut:'data-no2',sens:'grille',vibrer:()=>buzz(),fin:O=>{ const S=O.map(i=>N.find(n=>n.id===i)).filter(Boolean), P=S.map(n=>N.indexOf(n)).sort((a,b)=>a-b); P.forEach((p,i)=>{ N[p]=S[i]; }); garder(); }})); z.querySelectorAll('.noz').forEach(x=>x.setAttribute('data-no2',x.firstChild.dataset.no)); }
  function monter(v){ plie=''; cherche_=''; filtre='';
    hote=el('<section class="card nocard"><h2>Mes notes</h2><button type="button" class="ftgo" data-nq="neuve">Écrire une note</button><div class="nooutils"><input type="search" class="noch" placeholder="Chercher dans mes notes" aria-label="Chercher dans mes notes"><div class="chips mfam nofil" role="group" aria-label="Domaine"></div><div class="seg ftnet" role="group" aria-label="Classer"><button type="button" data-nt="lieu">Par rubrique</button><button type="button" data-nt="date">Récentes</button></div></div><div class="nopage"></div><button type="button" class="ftefface nopart" data-nq="tout">Partager toutes mes notes</button></section>'); v.append(hote);
    hote.querySelector('.noch').addEventListener('input',e=>{ cherche_=e.target.value; page(); });
    hote.addEventListener('click',e=>{ const t=e.target.closest('[data-nt]'), d=e.target.closest('[data-nd]'), q=e.target.closest('[data-nq]'); if(t){ tri=t.dataset.nt; store('notesTri',tri); page(); return; } if(d){ filtre=d.dataset.nd; page(); return; } if(q&&q.dataset.nq==='neuve'){ ouvrir(); return; }
      if(q&&q.dataset.nq==='tout'){ if(!lire().length){ toast('Aucune note à partager.'); return; } sortir('Mes notes',['',...FN.map(f=>f.id)].map(k=>{ const G=N.filter(n=>(n.f&&FNP[n.f]?n.f:'')===k); return G.length?(k?FNP[k].n.toUpperCase():'NOTES GÉNÉRALES')+'\n'+G.map(n=>'- '+n.t+(k&&lieu(n,1)!=='Toute la rubrique'?' ('+lieu(n,1)+')':'')).join('\n'):''; }).filter(Boolean).join('\n\n')); return; }
      agir(e,page); }); page(); }
  // Dans une fiche ouverte (nuance, profilé, élément) : ses notes, et de quoi en ajouter une
  function fiche(box,f,e,retour){ const L=lire().filter(n=>n.f===f&&n.e===e), t=box.querySelector('h3'), x=el('<div class="nofiche"><button type="button" class="btn">'+(L.length?'Mes notes sur ':'Ajouter une note sur ')+esc(e)+'</button></div>'); x.lastChild.onclick=ev=>{ ev.stopPropagation(); ouvrir({e,f,retour}); }; box.append(x); if(L.length) ((t.parentElement!==box&&t.closest('.perhd'))||t).after(el('<div class="nofiche">'+L.map(n=>'<p>'+IC+'<span>'+esc(n.t)+'</span></p>').join('')+'</div>')); }
  return { ouvrir, monter, bande, fiche, liste:lire, lieu, voir:n=>{ plie=n.id; aller('notes'); plie=n.id; page(); requestAnimationFrame(()=>{ const x=document.querySelector('[data-no="'+n.id+'"]'); if(x) x.scrollIntoView({block:'center'}); }); } };
})();
