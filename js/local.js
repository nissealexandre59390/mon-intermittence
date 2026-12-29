/* Stockage local : tout est dans IndexedDB, sur cet appareil.
   La synchro (js/sync.js) est facultative et n'envoie que des données chiffrées.
   fiches   : { chemin, data, maj, suppr }   (les suppressions sont gardées comme repères pour la synchro)
   fichiers : { id, blob, name, type, size, maj }                                                             */
(function(){
'use strict';
const NOM='mon-intermittence',VER=2;let _db=null;const cache=new Map(),ecoute=new Set();
const canal='BroadcastChannel'in self?new BroadcastChannel('mon-intermittence'):null;
const req=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const fini=t=>new Promise((ok,ko)=>{t.oncomplete=()=>ok();t.onerror=()=>ko(t.error);t.onabort=()=>ko(t.error||new Error('annulé'))});
function ouvrir(){if(_db)return _db;_db=new Promise((ok,ko)=>{const r=indexedDB.open(NOM,VER);
  r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('fiches'))d.createObjectStore('fiches',{keyPath:'chemin'});if(!d.objectStoreNames.contains('fichiers'))d.createObjectStore('fichiers',{keyPath:'id'});if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta')};
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>ko(r.error);r.onblocked=()=>setTimeout(()=>{if(r.readyState!=='done')ko(Object.assign(new Error('Une ancienne version de l\'appli est encore ouverte. Ferme-la complètement, avec ses onglets, puis réessaie.'),{bloque:true}))},4000)});_db.catch(()=>{_db=null});return _db}
async function charger(){const d=await ouvrir();const L=await req(d.transaction('fiches').objectStore('fiches').getAll());cache.clear();for(const f of L)cache.set(f.chemin,f)}
let pret=null;const init=()=>pret||(pret=charger());
const copie=x=>JSON.parse(JSON.stringify(x));
function prevenir(){for(const f of ecoute)f()}
async function ecrire(recs){const d=await ouvrir(),t=d.transaction('fiches','readwrite'),s=t.objectStore('fiches');for(const r of recs)s.put(r);await fini(t);for(const r of recs)cache.set(r.chemin,r);prevenir();canal&&canal.postMessage('maj')}
if(canal)canal.onmessage=async()=>{await charger();prevenir()};
const hasard=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('');
const maintenant=()=>new Date().toISOString();

/* même interface que la base de l'appli Claude, pour garder le même code d'affichage */
const doc=chemin=>({id:chemin.split('/').pop(),
  set:async data=>{await init();data=copie(data);await ecrire([{chemin,data,maj:maintenant(),suppr:false}])},
  delete:async()=>{await init();await ecrire([{chemin,data:null,maj:maintenant(),suppr:true}])},
  onSnapshot:(cb,err)=>{const f=()=>{const r=cache.get(chemin);cb({exists:!!(r&&!r.suppr),data:()=>r&&!r.suppr?copie(r.data):undefined})};init().then(()=>{ecoute.add(f);f()}).catch(err||(()=>{}))}});
const db={doc,collection:nom=>({doc:id=>doc(nom+'/'+(id||hasard())),
  onSnapshot:(cb,err)=>{const f=()=>{const L=[];for(const r of cache.values())if(!r.suppr&&r.chemin.startsWith(nom+'/'))L.push({id:r.chemin.slice(nom.length+1),data:()=>copie(r.data)});cb({docs:L,metadata:{fromCache:false}})};init().then(()=>{ecoute.add(f);f()}).catch(err||(()=>{}))}})};

const docsDe=r=>{if(!r||r.suppr||!r.data)return[];if(r.chemin.startsWith('missions/'))return r.data.docs||[];if(r.chemin.startsWith('corbeille/'))return r.data.quoi==='doc'?(r.data.d?[r.data.d]:[]):(r.data.m&&r.data.m.docs)||[];return[]};
const cite=id=>{for(const r of cache.values())if(docsDe(r).some(d=>d.id===id))return true;return false};
const TYPES=/^(application\/pdf|image\/(jpeg|png|webp|heic|gif))$/;
const fichiers={
  upload:async f=>{const id=hasard()+hasard().slice(0,12),type=TYPES.test(f.type)?f.type:/\.pdf$/i.test(f.name||'')?'application/pdf':'application/octet-stream';
    const blob=new Blob([await f.arrayBuffer()],{type}),d=await ouvrir(),t=d.transaction('fichiers','readwrite');t.objectStore('fichiers').put({id,blob,name:f.name||'document',type,size:blob.size,maj:maintenant()});
    try{await fini(t)}catch(e){throw{code:e&&e.name==='QuotaExceededError'?'quota_exceeded':'ecriture',message:'écriture impossible'}}
    return{id,contentType:type,sizeBytes:blob.size}},
  /* un document joint à deux prestas n'est effacé que lorsque plus aucune ne le cite */
  delete:async id=>{await init();if(cite(id))return;const d=await ouvrir(),t=d.transaction('fichiers','readwrite');t.objectStore('fichiers').delete(id);await fini(t)}};
async function blob(id){const d=await ouvrir();const r=await req(d.transaction('fichiers').objectStore('fichiers').get(String(id)));return r?r.blob:null}
async function idsFichiers(){const d=await ouvrir();return new Set(await req(d.transaction('fichiers').objectStore('fichiers').getAllKeys()))}

const telecharger={save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data]),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),120000);return{status:'saved'}}};

/* ---- import d'une sauvegarde ---- */
const STATUTS=['option','confirmee','travaillee','indispo','ft'],DATE=/^\d{4}-\d\d-\d\d$/;
async function lireSauvegarde(file){let zip;try{zip=await JSZip.loadAsync(file)}catch(_){throw new Error('Ce fichier n\'est pas un .zip lisible.')}
  const f=zip.file('donnees.json');if(!f)throw new Error('Ce .zip n\'est pas une sauvegarde de l\'appli : il manque « donnees.json ». Utilise le bouton « Sauvegarde complète » des Réglages.');
  let j;try{j=JSON.parse(await f.async('string'))}catch(_){throw new Error('La sauvegarde est abîmée. Refais l\'export.')}
  if(j.format!=='mon-intermittence'||!Array.isArray(j.missions))throw new Error('Ce fichier ne vient pas de « Mon intermittence ».');
  if(j.version>1)throw new Error('Cette sauvegarde vient d\'une version plus récente de l\'appli. Mets d\'abord l\'appli à jour.');
  return{zip,j}}
async function importer({zip,j},{remplacer=false,suivi=()=>{}}={}){await init();
  const la=remplacer?new Set():await idsFichiers(),L=(j.documents||[]).filter(o=>o&&/^[\w-]{1,80}$/.test(o.id)),R={fiches:0,gardees:0,ecartees:0,docs:0,docsDeja:0,manquants:(j.manquants||[]).map(o=>o.name)};
  let n=0;const d=await ouvrir();
  for(const o of L){n++;if(la.has(o.id)){R.docsDeja++;continue}suivi(`Document ${n} sur ${L.length}…`);
    const e=zip.file(o.path);if(!e){R.manquants.push(o.name);continue}
    const buf=await e.async('arraybuffer');if(o.size&&buf.byteLength!==o.size){R.manquants.push(o.name);continue}
    const type=TYPES.test(o.type)?o.type:/\.pdf$/i.test(o.name)?'application/pdf':'application/octet-stream';
    const t=d.transaction('fichiers','readwrite');t.objectStore('fichiers').put({id:o.id,blob:new Blob([buf],{type}),name:o.name,type,size:buf.byteLength,maj:maintenant()});
    try{await fini(t)}catch(x){throw new Error(x&&x.name==='QuotaExceededError'?'Plus assez de place sur cet appareil pour tous les documents. Tes données d\'avant n\'ont pas changé.':'Un document n\'a pas pu être écrit. Tes données d\'avant n\'ont pas changé.')}R.docs++}
  suivi('Enregistrement des prestas…');
  const recs=[],ids=new Set();
  for(const m of j.missions){const id=String(m&&m.id||'');if(!/^[\w-]{1,80}$/.test(id)||!STATUTS.includes(m.statut)||!DATE.test(m.debut)||(m.fin&&!DATE.test(m.fin))){R.ecartees++;continue}
    const data=copie(m);delete data.id;
    /* AEM reçue, mais un seul fichier au nom non reconnaissable : c'est elle */
    if(data.aem&&Array.isArray(data.docs)){const k=x=>x.kind||Lecture.typeDe(x.name,''),inc=data.docs.filter(x=>!k(x));if(inc.length===1&&!data.docs.some(x=>k(x)==='aem'))inc[0].kind='aem'}
    const chemin='missions/'+id,ici=cache.get(chemin);ids.add(chemin);
    if(!remplacer&&ici&&(ici.suppr?ici.maj:(ici.data.maj||''))>(data.maj||'')){R.gardees++;continue}
    recs.push({chemin,data,maj:remplacer?maintenant():data.maj||j.exporteLe||maintenant(),suppr:false});R.fiches++}
  if(remplacer)for(const r of cache.values())if(r.chemin.startsWith('missions/')&&!r.suppr&&!ids.has(r.chemin))recs.push({chemin:r.chemin,data:null,maj:maintenant(),suppr:true});
  const conf=(nom,cle,val)=>{const c='config/'+nom,ici=cache.get(c),v=val||{};recs.push({chemin:c,data:{[cle]:remplacer||!ici||ici.suppr?v:Object.assign({},v,ici.data[cle]||{})},maj:maintenant(),suppr:false})};
  conf('acronymes','map',j.acronymes);conf('alias','map',j.alias);conf('rappels','ignore',j.rappelsIgnores);
  if(remplacer)for(const r of cache.values())if(r.chemin.startsWith('corbeille/')&&!r.suppr)recs.push({chemin:r.chemin,data:null,maj:maintenant(),suppr:true});
  for(const c of j.corbeille||[]){const id=String(c&&c.id||'');if(!/^[\w-]{1,80}$/.test(id)||!c.m||!DATE.test(c.m.debut||''))continue;const chemin='corbeille/'+id,ici=cache.get(chemin);if(!remplacer&&ici)continue;const data=copie(c);delete data.id;recs.push({chemin,data,maj:maintenant(),suppr:false})}
  if(j.modeles&&j.modeles.m){const c='config/modeles',ici=cache.get(c),v=ici&&!ici.suppr&&!remplacer?ici.data:{};recs.push({chemin:c,data:{m:Object.assign({},j.modeles.m,v.m||{}),man:Object.assign({},j.modeles.man||{},v.man||{}),f:Object.assign({},j.modeles.f||{},v.f||{}),dec:Object.assign({},j.modeles.dec||{},v.dec||{})},maj:maintenant(),suppr:false})}
  const s=cache.get('config/settings');if(j.reglages&&(remplacer||!s||s.suppr||!s.data.anniv))recs.push({chemin:'config/settings',data:copie(j.reglages),maj:maintenant(),suppr:false});
  await ecrire(recs);
  if(remplacer){const garde=new Set(L.map(o=>o.id));for(const id of await idsFichiers())if(!garde.has(id))await fichiers.delete(id)}
  return R}

/* ---- accès utilisés par la synchro ---- */
async function meta(cle,val){const d=await ouvrir();if(val===undefined)return req(d.transaction('meta').objectStore('meta').get(cle));const t=d.transaction('meta','readwrite');val===null?t.objectStore('meta').delete(cle):t.objectStore('meta').put(val,cle);await fini(t)}
const toutes=async()=>{await init();return[...cache.values()]};
/* la version la plus récente gagne ; à date égale, un départage identique sur tous les appareils */
async function fusionner(recs){await init();const ok=[],vieux=new Set();
  for(const r of recs){if(!r||!/^(missions|config|corbeille)\/[\w-]{1,80}$/.test(r.chemin)||typeof r.maj!=='string')continue;
    if(!r.suppr){if(!r.data||typeof r.data!=='object')continue;if(r.chemin.startsWith('missions/')&&(!STATUTS.includes(r.data.statut)||!DATE.test(r.data.debut)||(r.data.fin&&!DATE.test(r.data.fin))))continue}
    const i=cache.get(r.chemin);if(i&&(i.maj>r.maj||(i.maj===r.maj&&JSON.stringify([i.suppr,i.data])>=JSON.stringify([!!r.suppr,r.data]))))continue;
    for(const d of docsDe(i))vieux.add(d.id);
    ok.push({chemin:r.chemin,data:r.suppr?null:r.data,maj:r.maj,suppr:!!r.suppr})}
  if(ok.length)await ecrire(ok);for(const id of vieux)await fichiers.delete(id);return ok.length}
async function lireFichier(id){const d=await ouvrir();return req(d.transaction('fichiers').objectStore('fichiers').get(id))}
async function poserFichier(o){const type=TYPES.test(o.type)?o.type:'application/octet-stream',d=await ouvrir(),t=d.transaction('fichiers','readwrite');t.objectStore('fichiers').put({id:o.id,blob:new Blob([o.octets],{type}),name:o.name,type,size:o.octets.byteLength,maj:maintenant()});await fini(t)}
const surChangement=f=>ecoute.add(f);

async function espace(){let e={};try{e=await navigator.storage.estimate()}catch(_){}let p=false;try{p=await navigator.storage.persisted()}catch(_){}return{utilise:e.usage||0,garanti:p,fichiers:(await idsFichiers()).size}}
const garantir=async()=>{try{return await navigator.storage.persist()}catch(_){return false}};
self.Local={docsDe,meta,toutes,fusionner,lireFichier,poserFichier,surChangement,blob,idsFichiers,lireSauvegarde,importer,espace,garantir,init};
self.claude={use:async n=>{if(n==='db'){try{await init()}catch(_){return null}return db}return n==='assets'?fichiers:n==='downloads'?telecharger:n==='sample'?{local:true}:null}};
})();
