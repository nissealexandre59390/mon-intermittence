/* Synchro entre tes appareils par une « boîte de passage » Firestore.
   - Tout est chiffré ici (AES-GCM 256) avant l'envoi. La clé n'existe que sur tes appareils : elle passe
     dans le QR code, après le « # » du lien, une partie que les navigateurs n'envoient jamais aux serveurs.
   - Chaque changement attend dans la boîte de l'appareil destinataire, qui l'efface dès qu'il l'a enregistré. */
(function(){
'use strict';
const VERSION=2,TRANCHE=900000,LOT=550000,te=new TextEncoder(),td=new TextDecoder();
let C=null,cle=null,etat={txt:'',err:false,occupe:false},fin=null,relance=false,minuteur=0;const vues=new Set();
const b64=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const deb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const url64=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),deurl=s=>deb64(s.replace(/-/g,'+').replace(/_/g,'/'));
const alea=n=>crypto.getRandomValues(new Uint8Array(n)),ident=n=>Array.from(alea(n),b=>'abcdefghijklmnopqrstuvwxyz234567'[b&31]).join('');
const dire=(txt,err)=>{etat.txt=txt;etat.err=!!err;for(const f of vues)f()};
const sauver=()=>Local.meta('sync',C);
async function charger(relire){if(C&&!relire)return C;C=await Local.meta('sync')||null;if(C)cle=await crypto.subtle.importKey('raw',deurl(C.cle),'AES-GCM',false,['encrypt','decrypt']);return C}

/* chaque message est lié à son emplacement : déplacé ou recopié ailleurs, il devient illisible */
async function chiffrer(u,lieu){const iv=alea(12),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:te.encode(lieu)},cle,u)),r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return r}
const dechiffrer=async(u,lieu)=>new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:te.encode(lieu)},cle,u.subarray(12)));

/* ---- Firestore (API REST) ---- */
class Souci extends Error{}
async function api(methode,chemin,q,corps,c){c=c||C;const u=new URL(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(c.projet)}/databases/(default)/documents/espaces/${c.espace}/${chemin}`);
  if(c.api)u.searchParams.set('key',c.api);for(const[k,v]of q||[])u.searchParams.append(k,v);let r;
  for(let essai=0;;essai++){const stop=new AbortController(),mt=setTimeout(()=>stop.abort(),corps&&JSON.stringify(corps).length>200000?90000:20000);try{r=await fetch(u,{signal:stop.signal,method:methode,headers:corps?{'Content-Type':'application/json'}:undefined,body:corps?JSON.stringify(corps):undefined,cache:'no-store',referrerPolicy:'origin'})}catch(_){r=null}clearTimeout(mt);
    if(r&&r.status<500)break;if(essai>=2)throw new Souci(r?'Firebase ne répond pas, nouvel essai plus tard.':navigator.onLine?'Firebase est injoignable, nouvel essai plus tard.':'Pas de connexion : la synchro reprendra au retour du réseau.');await new Promise(x=>setTimeout(x,800*(essai+1)))}
  if(r.ok)return r.json();let e={};try{e=(await r.json()).error||{}}catch(_){}
  if(r.status===404&&methode!=='DELETE'){if(/database/i.test(e.message||''))throw new Souci('La base Firestore n\'existe pas encore dans ce projet Firebase.');return null}
  if(r.status===404)return null;
  if(r.status===403)throw new Souci(/has not been used|disabled/i.test(e.message||'')?'La base Firestore n\'est pas encore créée dans ce projet Firebase.':'Firebase refuse l\'accès : les règles de sécurité ne sont pas encore publiées, ou pas les bonnes.');
  if(r.status===429)throw new Souci('Limite gratuite de Firebase atteinte pour aujourd\'hui. La synchro reprendra demain.');
  if(r.status===400&&/api key/i.test(e.message||''))throw new Souci('La clé « apiKey » n\'est pas reconnue par Firebase.');
  throw new Souci('Firebase a refusé la demande ('+r.status+').')}
const lister=async(coll,champs)=>{const L=[];let t='';do{const q=[['pageSize','300'],...champs.map(c=>['mask.fieldPaths',c])];if(t)q.push(['pageToken',t]);const r=await api('GET',coll,q);for(const d of(r&&r.documents)||[])L.push({id:d.name.split('/').pop(),f:d.fields||{}});t=(r&&r.nextPageToken)||''}while(t);return L};
const poser=async(coll,id,octets,plus)=>api('PATCH',coll+'/'+id,null,{fields:Object.assign({c:{bytesValue:b64(await chiffrer(octets,coll+'/'+id))}},plus||{})});
const prendre=async(coll,id)=>{const d=await api('GET',coll+'/'+id);return d&&d.fields&&d.fields.c?dechiffrer(deb64(d.fields.c.bytesValue),coll+'/'+id):null};
const oter=(coll,id)=>api('DELETE',coll+'/'+id);
const boite=dev=>'b_'+dev;

/* ---- un tour de synchro ---- */
const cites=recs=>{const S=new Set();for(const r of recs)for(const d of Local.docsDe(r))S.add(d.id);return S};
async function annoncer(force){if(!force&&C.annonce&&C.v===VERSION&&Date.now()-C.annonce<6*36e5)return;await poser('appareils',C.moi,te.encode(JSON.stringify({nom:C.nom,vu:Date.now(),v:VERSION})));C.annonce=Date.now();C.v=VERSION;await sauver()}
async function appareils(){const L=await lister('appareils',['c']),o=[];for(const d of L){if(!/^[a-z2-7]{16}$/.test(d.id))continue;try{const j=JSON.parse(td.decode(await dechiffrer(deb64(d.f.c.bytesValue),'appareils/'+d.id)));o.push({id:d.id,nom:String(j.nom).slice(0,40),vu:+j.vu||0,v:+j.v||1})}catch(_){}}return o}
async function recevoir(){const B=boite(C.moi),L=await lister(B,['n']);let recu=0;
  for(const m of L.filter(x=>x.id.startsWith('a_'))){let j=null;try{const u=await prendre(B,m.id);j=u&&JSON.parse(td.decode(u))}catch(e){if(e instanceof Souci)throw e}
    if(j&&/^[a-z2-7]{16}$/.test(j.de)){recu+=await Local.fusionner(j.fiches||[]);const S=C.su[j.de]=C.su[j.de]||{f:{},d:null};for(const r of j.fiches||[])if(r&&r.chemin)S.f[r.chemin]=r.maj;
      const D=new Set(S.d||[]);for(const i of j.docs||[])D.add(i);for(const i of j.manque||[])D.delete(i);S.d=[...D];await sauver()}
    await oter(B,m.id)}
  const G=new Map();for(const m of L){const x=/^f_([\w-]{1,80})_(\d+)$/.exec(m.id);if(!x)continue;const g=G.get(x[1])||{n:0,t:new Map()};g.n=+((m.f.n||{}).integerValue||0);g.t.set(+x[2],m.id);G.set(x[1],g)}
  let k=0;const la=await Local.idsFichiers(),T=[...G].filter(([,g])=>g.n>0&&g.t.size>=g.n);
  for(const[id,g]of T){k++;if(!la.has(id)){dire(`Réception des documents : ${k} sur ${T.length}…`);const P=[];let tete=null,casse=false;
      for(let i=0;i<g.n&&!casse;i++){try{const u=await prendre(B,g.t.get(i));if(!u){casse=true;break}const l=u[0]*256+u[1];if(!i)tete=JSON.parse(td.decode(u.subarray(2,2+l)));P.push(u.subarray(2+l))}catch(e){if(e instanceof Souci)throw e;casse=true}}
      if(!casse&&tete){const o=new Uint8Array(await new Blob(P).arrayBuffer());if(o.length===tete.size){await Local.poserFichier({id,octets:o,name:tete.name,type:tete.type});recu++}}}
    for(const d of g.t.values())await oter(B,d)}
  return recu}
async function envoyer(autres){let n=0;
  for(const a of autres){const S=C.su[a.id]=C.su[a.id]||{f:{},d:null},recs=await Local.toutes(),B=boite(a.id),ici=await Local.idsFichiers(),cit=cites(recs);
    /* un appareil pas encore mis à jour ne connaît pas la corbeille : elle attendra qu'il le soit */
    const F=recs.filter(r=>S.f[r.chemin]!==r.maj&&(a.v>=2||!r.chemin.startsWith('corbeille/'))).sort((x,y)=>(y.chemin.startsWith('corbeille/')?1:0)-(x.chemin.startsWith('corbeille/')?1:0)),bonjour=!S.bonjour,mq=[...cit].filter(i=>!ici.has(i)).sort().join(),redem=mq&&S.mq!==mq;
    if(F.length||bonjour||redem){S.mq=mq;const lots=[[]];let t=0;for(const r of F){const l=JSON.stringify(r).length*1.2;if(t+l>LOT){lots.push([]);t=0}lots[lots.length-1].push(r);t+=l}
      const docs=[...ici].filter(i=>cit.has(i)),manque=[...cit].filter(i=>!ici.has(i));
      for(let i=0;i<lots.length;i++){await poser(B,'a_'+String(Date.now()).padStart(14,'0')+'_'+String(i).padStart(3,'0')+'_'+ident(6),te.encode(JSON.stringify({de:C.moi,fiches:lots[i],docs:i?[]:docs,manque:i?[]:manque})));for(const r of lots[i])S.f[r.chemin]=r.maj;n+=lots[i].length;S.bonjour=true;await sauver()}}
    /* on attend de savoir quels documents l'autre a déjà avant d'en envoyer */
    if(!S.d)continue;const sien=new Set(S.d),D=[...cit].filter(i=>ici.has(i)&&!sien.has(i));let k=0;
    for(const id of D){k++;dire(`Envoi des documents : ${k} sur ${D.length}…`);const f=await Local.lireFichier(id);if(!f)continue;const u=new Uint8Array(await f.blob.arrayBuffer()),N=Math.max(1,Math.ceil(u.length/TRANCHE));
      for(let i=0;i<N;i++){const h=i?new Uint8Array(0):te.encode(JSON.stringify({name:String(f.name).slice(0,300),type:f.type,size:u.length})),p=u.subarray(i*TRANCHE,(i+1)*TRANCHE),m=new Uint8Array(2+h.length+p.length);m[0]=h.length>>8;m[1]=h.length&255;m.set(h,2);m.set(p,2+h.length);await poser(B,`f_${id}_${i}`,m,{n:{integerValue:String(N)}})}
      S.d.push(id);n++;await sauver()}}
  return n}
async function tour(){if(!await charger(true))return;
  dire('Synchronisation…');const L=await appareils();if(!L.some(a=>a.id===C.moi)){await oublier();dire('Cet appareil a été retiré de la synchro. Ses données sont toujours là.',true);return}
  await annoncer();
  const recu=await recevoir();const autres=L.filter(a=>a.id!==C.moi);const env=await envoyer(autres);C.autres=autres;C.derniere=Date.now();await sauver();
  dire(!autres.length?'En attente du deuxième appareil.':recu||env?`À jour : ${recu} reçu${recu>1?'s':''}, ${env} envoyé${env>1?'s':''}.`:'À jour.')}
function synchro(){if(etat.occupe){relance=true;return fin}etat.occupe=true;
  const go=()=>tour().catch(e=>dire(e instanceof Souci?e.message:'La synchro a échoué, nouvel essai plus tard.',true));
  return fin=(navigator.locks?navigator.locks.request('mi-sync',go):go()).finally(()=>{etat.occupe=false;for(const f of vues)f();if(relance){relance=false;bientot(1500)}})}
function bientot(ms){clearTimeout(minuteur);minuteur=setTimeout(()=>{if(C&&navigator.onLine)synchro()},ms)}

/* ---- association ---- */
const nomIci=()=>/Android/i.test(navigator.userAgent)?'Téléphone Android':/iPhone|iPad/i.test(navigator.userAgent)?'iPhone':/Windows/i.test(navigator.userAgent)?'PC Windows':'Ordinateur';
function lireConfig(t){const v=k=>{const m=new RegExp('["\']?'+k+'["\']?\\s*:\\s*["\']([^"\']+)["\']').exec(t);return m?m[1].trim():''};const projet=v('projectId'),api=v('apiKey');
  if(!/^[a-z0-9][a-z0-9-]{3,40}$/.test(projet)||!/^[\w-]{20,80}$/.test(api))throw new Souci('Je ne retrouve pas « projectId » et « apiKey » dans ce texte. Copie tout le bloc firebaseConfig.');return{projet,api}}
async function rejoindre(o){const N={projet:o.projet,api:o.api,espace:o.espace,cle:o.cle,moi:ident(16),nom:nomIci(),su:{},autres:[]};
  cle=await crypto.subtle.importKey('raw',deurl(N.cle),'AES-GCM',false,['encrypt','decrypt']);const avant=C;C=N;
  try{await Local.meta('essai',1)}catch(e){C=avant;cle=null;throw new Souci(e&&e.bloque?e.message:'Cet appareil ne peut pas enregistrer l\'association.')}
  try{await annoncer(true)}catch(e){C=avant;cle=null;throw e}await sauver()}
const creer=async t=>{const c=lireConfig(t);await rejoindre(Object.assign(c,{espace:ident(32),cle:url64(alea(32))}))};
const lien=()=>location.origin+location.pathname+'#lien='+[C.projet,C.api,C.espace,C.cle].join('.');
function lireLien(t){const m=/#?lien=([a-z0-9-]{4,41})\.([\w-]{20,80})\.([a-z2-7]{32})\.([\w-]{43})(?![\w-])/.exec(String(t));return m?{projet:m[1],api:m[2],espace:m[3],cle:m[4]}:null}
async function oublier(){await Local.meta('sync',null);C=null;cle=null}
async function retirer(id){for(const m of await lister(boite(id),['n']))await oter(boite(id),m.id);await oter('appareils',id);if(C.su[id])delete C.su[id];C.autres=(C.autres||[]).filter(a=>a.id!==id);await sauver()}
async function quitter(){await charger();if(C){await retirer(C.moi);await oublier()}dire('')}

/* lien reçu par QR code : retiré tout de suite de la barre d'adresse */
let attente=null;const capter=()=>{const l=/^#lien=/.test(location.hash)?lireLien(location.hash):null;if(/^#lien=/.test(location.hash)){history.replaceState(null,'',location.pathname);attente=l||'abime';for(const f of vues)f()}};
capter();addEventListener('hashchange',capter);
charger().then(c=>{for(const f of vues)f();if(c)bientot(800)}).catch(()=>{});
Local.surChangement(()=>{if(C)etat.occupe?relance=true:bientot(3000)});
addEventListener('online',()=>bientot(1500));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')bientot(500);else if(C&&navigator.onLine&&minuteur)synchro()});
setInterval(()=>{if(document.visibilityState==='visible')bientot(0)},60000);
self.Sync={synchro,creer,rejoindre,lireLien,lien,retirer,quitter,surVue:f=>vues.add(f),get config(){return C},get etat(){return etat},prendreLien:()=>{const a=attente;attente=null;return a}};
})();
