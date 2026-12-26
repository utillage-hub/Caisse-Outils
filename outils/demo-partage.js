/* Page d'essai seulement : un faux téléphone, pour voir l'écran du partage vivre. Jamais dans l'application. */
(function(){ if(window.NB||window.NBTransfert) return; window.FT_DEMO=1;
  var A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', h=function(n,s){ var r='',i; for(i=0;i<n;i++) r+=s[Math.floor(Math.random()*s.length)]; return r; };
  var E={actif:false,c:{},app:[],bannis:0,t:0,wifi:{possible:true,etat:'ferme',nom:'',motDePasse:'',clients:0,raison:''},fic:[{nom:'Plan bride A15.pdf',taille:482133,date:3},{nom:'Photo atelier.jpg',taille:2811904,date:2}],j:[],code:'',secret:''};
  function neuf(){ E.code=h(6,'0123456789'); E.secret=h(43,A); } function dit(t){ E.j.unshift(new Date().toTimeString().slice(0,5)+' '+t); }
  function arrive(nom,ip,ms,tour){ setTimeout(function(){ if(!E.actif||E.tour!==tour||E.app.some(function(x){return x.nom===nom;})) return; E.app.push({id:h(16,A),nom:nom,ip:ip,etat:E.c.renforce||E.c.accord?'attente':'ok',chiffres:h(6,'0123456789'),la:true}); dit(nom+' veut se relier.'); if(E.c.renforce) E.secret=h(43,A); },ms); }
  var P={
    ftpDispo:function(){return '1';},
    ftpDemarrer:function(j){ E.c=JSON.parse(j); E.actif=true; E.app=[]; E.j=[]; E.tour=Date.now(); E.t=Date.now(); neuf(); dit('Partage ouvert.'); var d=E.c.reseau==='direct'; arrive('Téléphone Android (Chrome)',d?'192.168.49.21':'192.168.1.35',d&&!E.c.internet?9000:5000,E.tour); if(!d) arrive('PC Windows (Edge)','192.168.1.42',14000,E.tour); return '{"ok":true}'; },
    ftpArreter:function(){ E.actif=false; E.app=[]; E.wifi.etat='ferme'; E.wifi.clients=0; },
    ftpEtat:function(){ return JSON.stringify({actif:E.actif,port:E.actif&&E.c.ftp?2121:0,portWeb:E.actif?2122:0,adresses:[E.wifi.etat==='ouvert'?'192.168.49.1':'192.168.1.20'],dossier:'démonstration',prive:true,ecriture:true,recus:0,envoyes:0,connectes:E.app.filter(function(x){return x.etat==='ok';}).length,fermeDans:E.actif&&E.c.minutes?E.c.minutes:-1,securite:'inconnu',wifi:E.wifi,
      acces:E.actif?{renforce:!!E.c.renforce,code:E.c.renforce?'':E.code,secret:E.secret,appareils:E.app}:null,manque:[],erreur:null,fichiers:E.fic,journal:E.j,ls:{active:false}}); },
    ftpAppareil:function(j){ var o=JSON.parse(j), x=E.app.filter(function(a){return a.id===o.id;})[0]; if(!x) return; if(o.quoi==='accepter'){ x.etat='ok'; dit(x.nom+' accepté.'); } else { E.app=E.app.filter(function(a){return a!==x;}); dit(x.nom+(o.quoi==='bannir'?' banni.':' déconnecté.')); if(o.quoi==='bannir') neuf(); } },
    ftpAssocier:function(t){ if(!/^CP1\./.test(t)) return null; arrive('PC (code lu à l\'écran)','192.168.1.50',800,E.tour); return '1'; },
    ftpMotDePasse:function(){ return h(10,'abcdefghjkmnpqrstuvwxyz23456789'); },
    ftpWifi:function(q){ if(q==='ouvrir'){ E.wifi.etat='ouvre'; setTimeout(function(){ if(E.wifi.etat!=='ouvre') return; E.wifi.etat='ouvert'; E.wifi.nom='DIRECT-'+h(2,'abcdefgh')+'-Partage'; E.wifi.motDePasse=h(12,'abcdefghjkmnpqrstuvwxyz23456789'); setTimeout(function(){ if(E.wifi.etat==='ouvert') E.wifi.clients=1; },5500); },1500); } else if(q==='fermer'){ E.wifi.etat='ferme'; E.wifi.clients=0; } },
    ftpAjouter:function(){ var i=document.createElement('input'); i.type='file'; i.multiple=true; i.onchange=function(){ [].forEach.call(i.files,function(f){ E.fic.unshift({nom:f.name,taille:f.size,date:Date.now()}); }); if(window.__ftpAjout) window.__ftpAjout(i.files.length); }; i.click(); },
    ftpSupprimer:function(n){ E.fic=E.fic.filter(function(f){return f.nom!==n;}); return '1'; }, ftpOuvrir:function(){return null;}, ftpPartager:function(){}, ftpTester:function(){return '[]';}, lsRechercher:function(){}, lsRepondre:function(){}, ftpcLister:function(){}, ftpcEnvoyer:function(){} };
  window.NBTransfert=P; })();
