{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{if(!s)return null;const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const addM=(d,n)=>new Date(d.getFullYear(),d.getMonth()+n,d.getDate());
const dd=s=>{const d=pd(s);return d?pad(d.getDate())+'/'+pad(d.getMonth()+1):''};
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const MOISL=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const eur=n=>Math.round(n||0).toLocaleString('fr-FR')+' €';
const num=n=>Math.round((n||0)*10)/10;
const STAT={option:'Option',confirmee:'Confirmée',travaillee:'Travaillée',indispo:'Indispo'};const FT='FRANCE TRAVAIL';
const NW=m=>m.statut==='indispo'||m.statut==='ft';
const COL={valide:'var(--ok)',attente:'var(--wait)',confirmee:'var(--teal)',option:'var(--opt)',indispo:'var(--ind)'};
const LAB={valide:'Validées (AEM)',attente:'AEM manquante',confirmee:'Confirmées',option:'Options'};

let syncForm=()=>{};
let M=[], S={anniv:'',objectif:507,hj:8}, db=null, sample=null, downloads=null, assets=null, A={}, AL={}, IGN={}, oldOpen=false, view='accueil', cur=new Date(), dispo=false, calMode='plan', filt='tous', loaded=false, draft=null;
cur=new Date(cur.getFullYear(),cur.getMonth(),1);

const cat=m=>m.statut==='ft'?'ft':m.statut==='indispo'?'indispo':m.statut==='travaillee'?(m.aem?'valide':'attente'):m.statut;
let per='0';try{per=localStorage.getItem('per3')||({prec:'-1',cours:'0',suiv:'1'}[localStorage.getItem('per2')]||'0')}catch(_){}
const KS=[-2,-1,0,1];if(!/^-?\d$/.test(per))per='0';
function perBounds(k){const a=pd(S.anniv);if(!a)return null;let s,e;k=+k;
  if(k===0){s=addM(a,-12);e=a}else if(k<0){e=(k===-1&&pd(S.annivPrev))||addM(a,12*k);s=addM(e,-12)}else{s=k===1?a:((k===2&&pd(S.annivNext))||addM(a,12*(k-1)));e=(k===1&&pd(S.annivNext))||addM(s,12)}
  return{s,e}}
function perHas(k){const b=perBounds(k);if(!b)return false;return M.some(m=>{if(m.statut==='indispo')return false;const f=pd(m.fin||m.debut);return f>b.s&&f<=b.e})}
const KLIST=()=>[-4,-3,-2,-1,0,1,2].filter(k=>k===0||perHas(k));
function perName(k){const b=perBounds(k);if(!b)return'';const s1=new Date(b.s);s1.setDate(s1.getDate()+1);return s1.getFullYear()+'/'+b.e.getFullYear()}
const gShow=()=>Array.isArray(S.gshow)?S.gshow:['valide','attente','confirmee','option'];
function perHours(k){const b=perBounds(k);if(!b)return 0;let s=0;for(const m of M){if(m.statut!=='travaillee')continue;const f=pd(m.fin||m.debut);if(f>b.s&&f<=b.e)s+= +m.heures||0}return s}
function perso(){const P=S.perso;if(!P||!P.mode||P.mode==='none')return null;if(P.mode==='h')return P.h>0?{h:P.h,lab:'Objectif perso'}:null;const h=perHours(P.k);return h>0?{h,lab:'Comme '+perName(P.k)}:null}
function period(){const b=perBounds(per);if(!b)return null;const s=b.s,e=b.e;
  const s1=new Date(s);s1.setDate(s1.getDate()+1);return{start:s,end:e,droits:true,label:'du '+dd(iso(s1))+'/'+s1.getFullYear()+' au '+dd(iso(e))+'/'+e.getFullYear(),name:'Intermittence '+iso(s1)+' au '+iso(e)}}
function spanDays(d,f){const out=[];let x=pd(d),e=pd(f||d);if(!x)return out;if(!e||e<x)e=x;for(let i=0;x<=e&&i<400;i++){out.push(iso(x));x=new Date(x.getFullYear(),x.getMonth(),x.getDate()+1)}return out}
function workDays(m){if(Array.isArray(m.dates)&&m.dates.length)return[...m.dates].sort();const w=spanDays(m.debut,m.fin);return m.nuit&&w.length>1?w.slice(0,-1):w}
const declOn=k=>M.filter(m=>!NW(m)&&declDiff(m)&&declDays(m).includes(k));
const declDiff=m=>Array.isArray(m.decl)&&m.decl.length>0&&m.statut!=='ft'&&declDays(m).join()!==workDays(m).join();
function declDays(m){if(Array.isArray(m.decl)&&m.decl.length){const s=new Set();for(const r of m.decl)for(const d of spanDays(r.d,r.f))s.add(d);return[...s].sort()}return workDays(m)}
function rangesTxt(days){if(!days||!days.length)return'';const out=[];let a=days[0],b=days[0];for(let i=1;i<=days.length;i++){const d=days[i],nx=iso(new Date(pd(b).getFullYear(),pd(b).getMonth(),pd(b).getDate()+1));if(d===nx){b=d;continue}out.push(a===b?dd(a):dd(a)+'→'+dd(b));a=b=d}return out.join(', ')}
const inPer=(m,p)=>{if(!p)return true;const f=pd(m.fin||m.debut);return f>p.start&&f<=p.end};
function monthsOf(p){const out=[];if(!p){for(let i=11;i>=0;i--){const t=today();out.push(new Date(t.getFullYear(),t.getMonth()-i,1))}return out}
  const s=new Date(p.start);s.setDate(s.getDate()+1);let d=new Date(s.getFullYear(),s.getMonth(),1);while(d<=p.end){out.push(d);d=new Date(d.getFullYear(),d.getMonth()+1,1)}return out}
function perSel(id,light){if(loaded&&!KLIST().includes(+per))per='0';$(id).innerHTML=KLIST().map(k=>`<button type="button" data-per="${k}" aria-pressed="${+per===k}">${perName(k)}${k===0?' · en cours':''}</button>`).join('');$(id).classList.toggle('light',!!light)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-per]');if(!b)return;per=b.dataset.per;try{localStorage.setItem('per3',per)}catch(_){}renderAll();snap()});

function totals(){const p=period(),t={valide:0,attente:0,confirmee:0,option:0,brut:0,jours:0,brutSur:0,emp:new Set(),n:0,docs:0,sansDoc:0,ftNet:0,ftBrut:0,ftJ:0,ftN:0};
  for(const m of M){if(m.statut==='indispo'||!inPer(m,p))continue;if(m.statut==='ft'){if(FTX.has(m.id))continue;t.ftNet+= +m.net||0;t.ftBrut+= +m.brut||0;t.ftJ+= +m.jours||0;t.ftN++;t.docs+=(m.docs||[]).length;continue}const c=cat(m);t[c]+= +m.heures||0;t.n++;const nd=(m.docs||[]).length;t.docs+=nd;if(!nd)t.sansDoc++;if(c==='confirmee'){t.confB=(t.confB||0)+(+m.brut||0);t.confN=(t.confN||0)+1}if(c!=='option'){t.brutSur+= +m.brut||0}else{t.optB=(t.optB||0)+(+m.brut||0);t.optN=(t.optN||0)+1}if(c==='valide'||c==='attente'){t.brut+= +m.brut||0;t.jours+= +m.jours||0;if(m.employeur)t.emp.add(m.employeur)}}
  return t}

/* ---------- rendering ---------- */
let FTX=new Set(),FTC=[],ftBusy=false;
const ftKey=m=>String(m.fin||m.debut||'').slice(0,7),ftSame=(a,b)=>(+a.jours||0)===(+b.jours||0)&&Math.abs((+a.brut||0)-(+b.brut||0))<.01&&Math.abs((+a.net||0)-(+b.net||0))<.01;
function ftGroups(){const G={};for(const m of M)if(m.statut==='ft')(G[ftKey(m)]??=[]).push(m);return Object.entries(G).filter(([,L])=>L.length>1)}
function computeFTX(){FTX=new Set();FTC=[];for(const[k,L]of ftGroups()){if(L.every(x=>ftSame(x,L[0])))continue;FTC.push([k,L]);const keep=[...L].sort((a,b)=>String(b.maj||'').localeCompare(String(a.maj||'')))[0];for(const x of L)if(x!==keep)FTX.add(x.id)}}
async function ftMerge(keep,others){const docs=[...(keep.docs||[])];for(const o of others)for(const d of o.docs||[])if(!docs.some(x=>x.id===d.id))docs.push(d);
  const r=Object.assign({},keep,{docs,paye:keep.paye||(others.find(o=>o.paye)||{}).paye||''});if(!(await saveM(r)))return false;for(const o of others)await delM(o.id,true);return true}
async function autoMergeFT(){if(ftBusy||!db)return;const G=ftGroups().filter(([,L])=>L.every(x=>ftSame(x,L[0])));if(!G.length)return;ftBusy=true;
  try{for(const[,L]of G){const s=[...L].sort((a,b)=>(b.paye?1:0)-(a.paye?1:0)||String(a.maj||'').localeCompare(String(b.maj||'')));await ftMerge(s[0],s.slice(1))}toast(G.length+' paiement(s) France Travail en double regroupé(s).')}finally{ftBusy=false}}
function ftAlertHTML(){return FTC.map(([k,L])=>{const[y,mo]=k.split('-');return `<div class="card ftal"><b>France Travail ${MOISL[+mo-1]} ${y} : deux montants différents</b><p class="small mute" style="margin:2px 0 8px">Choisis celui à garder. En attendant, seul le plus récent est compté. Les documents des deux sont gardés.</p>${L.map(m=>`<div class="ti"><span>${m.jours||0} j · ${eur(m.brut)} brut · <b>${eur(m.net)} net</b>${m.paye?' · payé le '+dd(m.paye):''}<br><small class="mute">${esc((m.docs||[]).map(d=>d.name).join(', ')||'sans document')}</small></span>${(m.docs||[]).length?`<button type="button" class="btn2" data-ftv="${esc(m.id)}">Voir</button>`:'<span></span>'}<button type="button" class="btn" data-ftk="${esc(m.id)}" data-ftg="${esc(k)}">Garder</button></div>`).join('')}</div>`}).join('')}
function renderAll(){CALC=null;majCouleurs();computeFTX();const fa=ftAlertHTML();$('ftAlert').innerHTML=fa;$('ftAlert2').innerHTML=fa;renderHdr();if(view==='accueil')renderHome();if(view==='agenda')renderCal();if(view==='contrats'){renderList();renderDocsTab();renderBlocs()}if(view==='prevision')renderPrev();if(view==='reglages')renderSet()}
function renderHdr(){const a=pd(S.anniv);$('hdrDate').textContent=a?'Date anniv. '+dd(S.anniv)+'/'+a.getFullYear():'';}

function renderHome(){const vide=loaded&&!M.length;$('bienvenue').hidden=!vide;$('hw').hidden=vide&&!S.anniv;document.querySelector('.hero').hidden=vide&&!S.anniv;perSel('perSel');const t=totals(),o=+S.objectif||507,p=period(),dr=true;
  const trav=t.valide+t.attente,tot=trav+t.confirmee+t.option;
  const fut=+per>0;
  {const G=gShow(),K=['valide','attente','confirmee','option'].filter(k=>G.includes(k)),SH={valide:'validées',attente:'AEM manquantes',confirmee:'confirmées',option:'options'};
   const lab=!K.length?'Aucune catégorie cochée':K.length===1&&K[0]==='valide'?'Heures validées':'Heures '+K.map(k=>SH[k]).join(' + ');
   $('perLabel').textContent=p?lab+' '+p.label:lab+' (renseigne ta date anniversaire dans Réglages)';$('hValide').textContent=num(K.reduce((s,k)=>s+t[k],0));$('ofTxt').textContent='/ '+o+' h'}
  const GS=gShow(),totS=['valide','attente','confirmee','option'].filter(k=>GS.includes(k)).reduce((s,k)=>s+t[k],0);
  const PS=perso(),top=Math.max(o,PS?PS.h:0),scale=totS>=top?Math.max(totS,1):top*1.03;
  $('gauge').innerHTML=['valide','attente','confirmee','option'].filter(k=>GS.includes(k)).map(k=>`<i data-g="${k}" style="width:${t[k]/scale*100}%;background:${k==='valide'?'#2fbf6c':k==='attente'?'rgba(255,255,255,.6)':k==='confirmee'?'#4fc3cc':'rgba(70,20,5,.45)'}"></i>`).join('')+(o<scale?`<span class="mark" style="left:${o/scale*100}%"></span>`:'')+(PS&&PS.h<scale?`<span class="mark perso" style="left:${PS.h/scale*100}%"></span>`:'');
  $('legend').innerHTML=[['valide','#2fbf6c'],['attente','rgba(255,255,255,.6)'],['confirmee','#4fc3cc'],['option','rgba(70,20,5,.45)']].map(([k,c])=>`<span class="lg${GS.includes(k)?'':' off'}"><button type="button" class="gchk" data-gt="${k}" aria-pressed="${GS.includes(k)}" aria-label="Afficher ${LAB[k]} sur la jauge" style="--c:${c}"></button><span data-g="${k}">${LAB[k]} ${num(t[k])} h ›</span></span>`).join('')+`<span data-g="obj"><b style="background:var(--gaf)"></b>Objectif ${o} h ›</span>`+(PS?`<span data-g="perso"><b style="background:#ffd76a"></b>${esc(PS.lab)} ${num(PS.h)} h ›</span>`:'');
  const a=p?p.end:null,jr=a?Math.round((a-today())/864e5):null,ea=a?dd(iso(a))+'/'+a.getFullYear():'';let v;
  $('kManque').parentElement.classList.toggle('ok',+per===0&&!PS&&t.valide>=o);
  if(+per<0&&p){$('kJours').textContent=t.jours;$('kJoursL').textContent='jours travaillés';$('kManque').textContent=t.emp.size;$('kManqueL').textContent='employeurs';
    v=`Période ${p.label} : ${num(t.valide)} h validées`+(t.valide>=o?' (objectif atteint)':` (il manquait ${num(o-t.valide)} h)`)+`, ${num(trav)} h travaillées sur ${t.jours} jours chez ${t.emp.size} employeurs, pour ${eur(t.brut)} brut.`+(t.attente?` Dont ${num(t.attente)} h sans AEM.`:'')+(S.annivPrev||+per<-1?'':' Dates calculées à partir de ta date anniversaire actuelle : tu peux les corriger dans Réglages.')}
  else if(fut&&p){const sur=trav+t.confirmee;$('kJours').textContent=jr;$('kJoursL').textContent='jours jusqu\'à la fin de la période';$('kManque').textContent=num(Math.max(0,o-sur));$('kManqueL').textContent='heures encore à trouver';
    v=`Pour l'instant : ${num(t.confirmee)} h confirmées et ${num(t.option)} h en option, pour ${eur(t.brutSur)} brut prévus (hors options). `+(sur>=o?'Les 507 h sont déjà couvertes par tes prestas confirmées.':sur+t.option>=o?'Les 507 h passent si tes options se confirment.':`Il manque ${num(o-sur)} h d'ici le ${ea}.`)+(S.annivNext?'':' Fin de période estimée à 12 mois après ta date anniversaire actuelle.')}
  else if(dr){$('kJours').textContent=jr==null?'–':jr;$('kJoursL').textContent='jours avant ta date anniversaire';
    const manq=Math.max(0,o-t.valide);$('kManque').textContent=num(manq);$('kManqueL').textContent=manq?'heures qui manquent (validées)':'heures qui manquent : objectif atteint';
    const sur=trav+t.confirmee;
    if(!a)v='Renseigne ta date anniversaire dans Réglages pour voir où tu en es.';
    else if(t.valide>=o)v=`Objectif atteint : ${num(t.valide)} h validées, soit ${num(t.valide-o)} h d'avance. Pense à demander ton renouvellement à l'approche du ${ea}.`;
    else if(sur>=o)v=`Avec les prestas déjà faites ou confirmées (${num(sur)} h), tu atteins l'objectif. Il reste des AEM à récupérer.`;
    else if(sur+t.option>=o)v=`Il te faut tes options pour passer : ${num(sur)} h sûres + ${num(t.option)} h en option.`;
    else v=`Il manque ${num(o-sur)} h, soit environ ${Math.ceil((o-sur)/Math.max(1,jr/30.4))} h par mois d'ici le ${ea}.`}
  renderTodo();
  {const cb=t.confB||0,ob=t.optB||0,tot=t.brut+t.ftBrut;
  $('rev').innerHTML=`<div class="card rsec"><div class="rtit">Salaires bruts</div><div class="r3"><div data-st="salaires"><span class="small mute">Travaillés ›</span><b>${eur(t.brut)}</b></div><div data-st="confirmees"><span class="small mute">À venir${t.confN?' · '+t.confN:''} ›</span><b>${eur(cb)}</b></div><div data-st="options"><span class="small mute">En option${t.optN?' · '+t.optN:''} ›</span><b>${eur(ob)}</b></div></div></div>
   <div class="rrow"><div class="card rsec" data-st="ft"><div class="rtit">France Travail${t.ftJ?' · '+t.ftJ+' j':''} ›</div><b>${t.ftN?eur(t.ftNet)+' net':'aucun paiement saisi'}</b>${t.ftN?`<span class="small mute"> · ${eur(t.ftBrut)} brut</span>`:''}</div>
   <div class="card rsec" data-st="total"><div class="rtit">Total brut ›</div><div class="small mute" style="margin:-2px 0 4px">salaires travaillés + France Travail</div><b>${eur(tot)}</b>${cb||ob?`<div class="small mute">${cb?'à venir : '+eur(tot+cb):''}${cb&&ob?'<br>':''}${ob?'avec les options : '+eur(tot+cb+ob):''}</div>`:''}</div></div>`}
  $('verdict').textContent=v;$('verdict').hidden=!v||/^Objectif atteint/.test(v);
  $('dlInfo').textContent=p?`${t.n} prestas ${p.label} : ${t.docs} document${t.docs>1?'s':''} joint${t.docs>1?'s':''}`+(t.sansDoc?`, ${t.sansDoc} presta${t.sansDoc>1?'s':''} sans document.`:'.'):'Renseigne ta date anniversaire dans Réglages.';
  $('dlZip').disabled=!p||!t.docs;
  renderBars(p);renderDeclFT();renderSauv();
  const nx=M.filter(m=>!NW(m)&&pd(m.fin||m.debut)>=today()).sort((x,y)=>x.debut.localeCompare(y.debut)).slice(0,6);
  $('next').innerHTML=nx.length?nx.map(rowHTML).join(''):'<p class="mute">Aucune presta à venir. Ajoute-les dans l\'agenda.</p>';
}
function rowHTML(m){const c=cat(m),d=pd(m.debut);if(c==='ft')return `<button class="row" data-id="${esc(m.id)}"><span class="d">${MOIS[pd(m.fin||m.debut).getMonth()]}<small>${pd(m.fin||m.debut).getFullYear()}</small></span><span><span class="e">France Travail</span><span class="small mute">${m.jours||0} j indemnisés · ${dd(m.debut)} → ${dd(m.fin||m.debut)}${m.docs&&m.docs.length?' · '+m.docs.length+' doc.':''}</span></span><span class="r"><span class="pill s-ft">Allocation</span><br><span class="small mute">${eur(m.net||m.brut)} ${m.net?'net':'brut'}</span></span></button>`;
  return `<button class="row" data-id="${esc(m.id)}"><span class="d">${pad(d.getDate())} ${MOIS[d.getMonth()]}<small>${m.fin&&m.fin!==m.debut?'→ '+dd(m.fin):d.getFullYear()}</small></span><span><span class="e">${esc(m.employeur||(c==='indispo'?'Indispo':'Sans nom'))}</span>${m.titre?`<span class="tt">${esc(m.titre)}</span>`:''}<span class="small mute">${c==='indispo'?esc(m.note||''):num(m.heures)+' h · '+(m.jours||0)+' j'+(m.nuit?' · ☾ de nuit':'')+(m.statut==='travaillee'?' '+KINDS.map(([k])=>`<span class="kb ${hasKind(m,k)?'on':''}${k==='bp'&&calc3().et.get(m.id)==='ecart'?' al':''}">${KSHORT[k]}${k==='bp'&&calc3().et.has(m.id)?(calc3().et.get(m.id)==='ok'?' ✓':' ⚠'):''}</span>`).join(''):(m.docs&&m.docs.length?' · '+m.docs.length+' doc.':''))+((()=>{const dl=declDays(m);return dl&&Array.isArray(m.decl)&&m.decl.length&&dl.join()!==workDays(m).join()?' · déclaré '+dl.length+' j':''})())}</span></span><span class="r"><span class="pill s-${c}">${c==='valide'?'AEM ✓':c==='attente'?'AEM manquante':STAT[m.statut]}</span><br><span class="small mute">${c==='indispo'?'':eur(m.brut)}</span></span></button>`}

function dayMap(y,mo){const map={};const first=new Date(y,mo,1),last=new Date(y,mo+1,0);
  for(const m of M){if(m.statut==='ft')continue;let a=pd(m.debut),b=pd(m.fin||m.debut);if(b<first||a>new Date(y,mo+1,7)||b<new Date(y,mo,-7))continue;
    const ds=Array.isArray(m.dates)&&m.dates.length?m.dates.map(pd):null;
    for(let d=new Date(a);d<=b;d.setDate(d.getDate()+1)){if(ds&&!ds.some(x=>+x===+d))continue;(map[iso(d)]??=[]).push(m.nuit&&+d===+b&&+b>+a?Object.assign({},m,{_fin:true}):m)}}
  return map}
function renderCal(){setTimeout(()=>{const b=document.querySelector('#calModes [data-cm=decl]');if(b)b.classList.toggle('hasdot',!!window._anyDiff)},0);const y=cur.getFullYear(),mo=cur.getMonth();$('calTitle').textContent=MOISL[mo]+' '+y;if(calMode==='decl')return renderDeclCal(y,mo);
  const map=dayMap(y,mo),start=new Date(y,mo,1);const off=(start.getDay()+6)%7;start.setDate(1-off);
  let h=['L','M','M','J','V','S','D'].map(x=>`<div class="dow">${x}</div>`).join('');const t=iso(today());
  let free=0,busy=0,opt=0,ind=0;window._anyDiff=false;
  for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);if(i>=35&&d.getMonth()!==mo)break;const k=iso(d),ev=map[k]||[],inM=d.getMonth()===mo;
    const main=ev.filter(m=>!m._fin),work=main.filter(m=>m.statut!=='indispo'),half=ev.length&&!main.length;const dl=declOn(k),dif=dl.length>0,difOut=dl.filter(m=>!workDays(m).includes(k));if(dif&&inM)window._anyDiff=true;
    if(inM){if(!main.length)free++;else if(work.some(m=>m.statut!=='option'))busy++;else if(work.length)opt++;else ind++}
    const dcls=!ev.length?'free':half?'free half':work.some(m=>m.statut!=='option')?'busy':work.length?'busy optd':'busy indd';
    h+=`<button class="day${inM?'':' out'}${k===t?' today':''}${ev.length===1?' solo':''} ${dcls}" data-day="${k}"><span class="n">${d.getDate()}${dif?`<i class="ddot${difOut.length?' out':''}" title="${esc(difOut.length?'Jour déclaré pour '+difOut.map(m=>m.employeur+' ('+dd(m.debut)+' → '+dd(m.fin||m.debut)+')').join(', ')+', hors des jours bloqués':'Jour déclaré')}"></i>`:''}</span>${ev.slice(0,3).map(m=>{const c=cat(m);return `<span class="ev s-${c}${m._fin?' fin':''}">${m._fin?'↳ fin de nuit':(m.nuit?'☾ ':'')+esc(acr(m.employeur)||(m.employeur||STAT[m.statut]).slice(0,14))}</span>`}).join('')}${ev.length>3?`<span class="small">+${ev.length-3}</span>`:''}</button>`}
  $('cal').innerHTML=h;$('cal').classList.toggle('dispo',dispo);
  const hrs=M.filter(m=>!NW(m)&&(pd(m.fin||m.debut).getMonth()===mo&&pd(m.fin||m.debut).getFullYear()===y)).reduce((s,m)=>s+(+m.heures||0),0);
  $('msum').innerHTML=[[busy,'jours pris'],[opt,'jours en option'],[free,'jours libres'],[num(hrs),'heures ce mois']].map(([n,l])=>`<div class="card"><b class="big">${n}</b><span class="small mute">${l}</span></div>`).join('');
}

function renderDeclCal(y,mo){const W={},D={},U=new Set(),first=new Date(y,mo,1);
  for(const m of M){if(NW(m)||m.statut==='option')continue;const b=pd(m.fin||m.debut);if(b<new Date(y,mo,-40)||pd(m.debut)>new Date(y,mo+1,40))continue;
    const w=workDays(m),dl=declDays(m);for(const d of w)(W[d]??=[]).push(m);if(dl)for(const d of dl)(D[d]??=[]).push(m);else U.add(m.id)}
  const start=new Date(y,mo,1);start.setDate(1-(start.getDay()+6)%7);const t=iso(today());
  let h=['L','M','M','J','V','S','D'].map(x=>`<div class="dow">${x}</div>`).join(''),nd=0,nw=0,diff=0;
  for(let i=0;i<42;i++){const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);if(i>=35&&d.getMonth()!==mo)break;const k=iso(d),inM=d.getMonth()===mo,dm=D[k]||[],wm=W[k]||[];
    const onlyW=wm.filter(m=>!dm.includes(m)),onlyD=dm.filter(m=>!wm.includes(m));if(inM){if(dm.length)nd++;if(wm.length)nw++;if(onlyW.length||onlyD.length)diff++}
    const tag=(m,cls,txt)=>`<span class="ev ${cls}">${txt}${esc(acr(m.employeur)||(m.employeur||'').slice(0,12))}</span>`;
    h+=`<button class="day${inM?'':' out'}${k===t?' today':''}${dm.length?' decl':''}" data-day="${k}"><span class="n">${d.getDate()}</span>${dm.slice(0,2).map(m=>tag(m,'s-'+cat(m)+(wm.includes(m)?'':' dpure'),wm.includes(m)?'':'D ')).join('')}${onlyW.slice(0,2).map(m=>tag(m,'wnd',U.has(m.id)?'? ':'')).join('')}</button>`}
  $('cal').innerHTML=h;$('cal').classList.remove('dispo');
  const und=M.filter(m=>U.has(m.id)&&workDays(m).some(d=>pd(d).getMonth()===mo&&pd(d).getFullYear()===y)).length;
  $('msum').innerHTML=[[nd,'jours déclarés'],[nw,'jours travaillés'],[diff,'jours qui diffèrent']].map(([n,l])=>`<div class="card"><b class="big">${n}</b><span class="small mute">${l}</span></div>`).join('')+`<p class="small mute" style="flex-basis:100%;margin:4px 0 0">Plein : jour déclaré et travaillé. « D » : déclaré mais pas travaillé. Barré : travaillé mais pas déclaré. Sans déclaration différente, les jours déclarés sont les jours bloqués.</p>`}
function todoFor(y,mo){const out=[],key=y+'-'+pad(mo+1),inMo=d=>d.startsWith(key);
  for(const m of M)if(m.statut==='confirmee'&&workDays(m).some(inMo))out.push({k:'conf:'+m.id,t:`${m.employeur||'Sans nom'} (${rangesTxt(workDays(m).filter(inMo))}) : presta passée, encore « confirmée »`,m});
  for(const x of manquants().R)if(x.mois===key)out.push({k:x.k,t:`${DT[x.kind]} : ${x.m.employeur||'Sans nom'} (${rangesTxt(workDays(x.m).filter(inMo))})`,m:x.m,kind:x.kind});
  if(!M.some(m=>m.statut==='ft'&&inMo(m.fin||m.debut)))out.push({k:'ft:'+key,t:`Relevé de situation France Travail de ${MOISL[mo]}`,ft:{debut:iso(new Date(y,mo,1)),fin:iso(new Date(y,mo+1,0))}});
  return out.filter(x=>!IGN[x.k])}
function renderTodo(){const box=$('todo'),t=today(),pm=new Date(t.getFullYear(),t.getMonth()-1,1),list=todoFor(pm.getFullYear(),pm.getMonth());
  const old=[];for(let i=2;i<=4;i++){const d=new Date(t.getFullYear(),t.getMonth()-i,1);for(const x of todoFor(d.getFullYear(),d.getMonth()))old.push(Object.assign(x,{mo:d}))}
  if(!list.length&&!old.length){box.hidden=true;return}box.hidden=false;
  const it=x=>`<div class="ti"><span>${esc(x.t)}${x.mo?` <small class="mute">· ${MOIS[x.mo.getMonth()]}</small>`:''}</span><button type="button" class="btn2" data-todo="${esc(x.k)}">Ajouter</button><button type="button" class="del" data-ign="${esc(x.k)}" aria-label="Ignorer">Ignorer</button></div>`;
  box.innerHTML=`<h3>Documents à ajouter pour ${MOISL[pm.getMonth()]}${t.getDate()>=10&&list.length?' · c\'est le moment':''}</h3>`+(list.length?list.map(it).join(''):'<p class="small mute" style="margin:0">Tout est à jour pour ce mois.</p>')+
    (old.length?`<button type="button" class="btn2" id="oldT" style="margin-top:8px;width:100%">${oldOpen?'Masquer':'Voir'} les 3 mois d'avant (${old.length})</button>${oldOpen?old.map(it).join(''):''}`:'');
  box._items=[...list,...old]}
$('todo').addEventListener('click',async e=>{const box=$('todo');if(e.target.id==='oldT'){oldOpen=!oldOpen;renderTodo();return}
  const a=e.target.closest('[data-todo]'),g=e.target.closest('[data-ign]');
  if(a){const x=(box._items||[]).find(i=>i.k===a.dataset.todo);if(!x)return;if(x.ft)openFT(x.ft);else if(x.kind)ajouterDirect(x.m,x.kind);else openForm(Object.assign({},x.m,x.k.startsWith('conf:')?{statut:'travaillee'}:{}))}
  if(g){const k=g.dataset.ign;IGN[k]=true;renderTodo();try{await db.doc('config/rappels').set({ignore:Object.assign({},IGN)})}catch(_){delete IGN[k];renderTodo();toast('Pas pu enregistrer.')}}});
document.addEventListener('click',async e=>{const v=e.target.closest('[data-ftv]'),k=e.target.closest('[data-ftk]');
  if(v){const m=M.find(x=>x.id===v.dataset.ftv);if(m&&m.docs&&m.docs[0])openViewer(m.docs[0],()=>closeSheet(true));return}
  if(k){const L=M.filter(x=>x.statut==='ft'&&ftKey(x)===k.dataset.ftg),keep=L.find(x=>x.id===k.dataset.ftk);if(!keep)return;k.disabled=true;
    if(await ftMerge(keep,L.filter(x=>x!==keep)))toast('Paiement gardé, les documents sont regroupés.');else{k.disabled=false;toast('Pas pu enregistrer.')}}});
function renderList(){const q=($('q').value||'').toLowerCase(),t=today();
  const F={tous:()=>true,avenir:m=>pd(m.fin||m.debut)>=t,sansaem:m=>m.statut==='travaillee'&&!m.aem,options:m=>m.statut==='option',indispo:m=>m.statut==='indispo',ft:m=>m.statut==='ft',docs:m=>!!(m.docs&&m.docs.length),incomplet:m=>m.statut==='travaillee'&&hasKind(m,'aem')&&KINDS.some(([k])=>!hasKind(m,k))};
  F.sansaem=m=>m.statut==='travaillee'&&!hasKind(m,'aem');
  $('chips').innerHTML=[['tous','Tout'],['avenir','À venir'],['sansaem','AEM manquante'],['incomplet','Autres docs manquants'],['docs','Avec documents'],['options','Options'],['ft','France Travail'],['indispo','Indispos']].map(([k,l])=>`<button data-f="${k}" aria-pressed="${filt===k}">${l} (${M.filter(F[k]).length})</button>`).join('');
  const L=M.filter(F[filt]).filter(m=>!q||(m.employeur||'').toLowerCase().includes(q)||(m.note||'').toLowerCase().includes(q)).sort((a,b)=>b.debut.localeCompare(a.debut));
  let h='',last='';for(const m of L){const d=pd(m.debut),k=d.getFullYear()+'-'+d.getMonth();
    if(k!==last){const inM=x=>{const e=pd(x.debut);return e.getFullYear()===d.getFullYear()&&e.getMonth()===d.getMonth()},sub=L.filter(x=>inM(x)&&!NW(x)),fts=L.filter(x=>inM(x)&&x.statut==='ft'&&!FTX.has(x.id));
      const parts=[];if(sub.length)parts.push(`${num(sub.reduce((s,x)=>s+(+x.heures||0),0))} h · ${eur(sub.reduce((s,x)=>s+(+x.brut||0),0))} brut`);if(fts.length)parts.push(`FT ${fts.reduce((s,x)=>s+(+x.jours||0),0)} j · ${eur(fts.reduce((s,x)=>s+(+x.net||0),0))} net`);
      h+=`<div class="mhead"><span>${MOISL[d.getMonth()]} ${d.getFullYear()}</span><span>${parts.join(' · ')}</span></div>`;last=k}
    h+=rowHTML(m)}
  if(filt==='incomplet'&&L.length){const miss={};for(const m of L)for(const[k,l]of KINDS)if(!hasKind(m,k))miss[l]=(miss[l]||0)+1;h=`<p class="small mute" style="margin:6px 0">Pour info, rien d'urgent : ${Object.entries(miss).map(([l,n])=>n+' '+l.toLowerCase()).join(', ')} à ranger.</p>`+h}
  if(filt==='ft'&&L.length){const V=L.filter(x=>!FTX.has(x.id));h=`<div class="card" style="display:flex;justify-content:space-between;gap:10px;margin:6px 0"><span><b>${V.length} mois</b> · ${V.reduce((s,x)=>s+(+x.jours||0),0)} j indemnisés</span><span><b>${eur(V.reduce((s,x)=>s+(+x.net||0),0))} net</b> <small class="mute">(${eur(V.reduce((s,x)=>s+(+x.brut||0),0))} brut)</small></span></div>`+h}
  $('clist').innerHTML=h?`<div class="list">${h}</div>`:'<p class="mute">Rien ici pour l\'instant.</p>'}

let st={mode:'inter',k:0,y:today().getFullYear(),mo:today().getMonth()};
function stBounds(){if(st.mode==='inter'){const b=perBounds(st.k);if(!b)return null;const s1=new Date(b.s);s1.setDate(s1.getDate()+1);return{D:iso(s1),F:iso(b.e)}}
  if(st.mode==='annee')return{D:st.y+'-01-01',F:st.y+'-12-31'};return{D:iso(new Date(st.y,st.mo,1)),F:iso(new Date(st.y,st.mo+1,0))}}
let stc={on:true,mode:null,k:null,y:null,mo:null},shInc={c:false,o:false};
const planVals=m=>{const j=+m.jours||workDays(m).length||1;return{h:+m.heures||j*(+S.hj||8),b:+m.brut||j*(+S.tj||250)}};
function stcDefault(){if(stc.mode===st.mode)return;stc.mode=st.mode;stc.k=st.k-1;stc.y=st.y-1;stc.mo=st.mo}
const stLabel=()=>st.mode==='inter'?perName(st.k):st.mode==='annee'?String(st.y):MOISL[st.mo]+' '+st.y;
function stPrev(){stcDefault();if(!stc.on)return null;
  if(st.mode==='inter'){const b=perBounds(stc.k);if(!b)return null;const s1=new Date(b.s);s1.setDate(s1.getDate()+1);return{D:iso(s1),F:iso(b.e),lab:perName(stc.k)}}
  if(st.mode==='annee')return{D:stc.y+'-01-01',F:stc.y+'-12-31',lab:String(stc.y)};return{D:iso(new Date(stc.y,stc.mo,1)),F:iso(new Date(stc.y,stc.mo+1,0)),lab:MOISL[stc.mo]+' '+stc.y}}
function renderCmpCtl(){stcDefault();const Y=socYears();let yo='';for(let y=Math.max(Y.b,today().getFullYear()+1);y>=Y.a;y--)yo+=`<option${y===stc.y?' selected':''}>${y}</option>`;
  const KL=KLIST().filter(k=>k!==st.k);if(st.mode==='inter'&&!KL.includes(stc.k)&&KL.length)stc.k=KL.includes(st.k-1)?st.k-1:KL[0];
  const sel=st.mode==='inter'&&!KL.length?'<span class="small mute">aucune autre période</span>':st.mode==='inter'?`<select id="cK">${KL.map(k=>`<option value="${k}"${k===stc.k?' selected':''}>${perName(k)}</option>`).join('')}</select>`
    :st.mode==='annee'?`<select id="cY">${yo}</select>`:`<select id="cM">${MOISL.map((m,i)=>`<option value="${i}"${i===stc.mo?' selected':''}>${m}</option>`).join('')}</select><select id="cY">${yo}</select>`;
  $('shCmp').innerHTML=`<label class="check"><input type="checkbox" id="iC"${shInc.c?' checked':''}> + Confirmées</label><label class="check"><input type="checkbox" id="iO"${shInc.o?' checked':''}> + Options</label><span class="cmsep"></span><label class="check"><input type="checkbox" id="cOn"${stc.on?' checked':''}> Comparer avec</label><div class="cms"${stc.on?'':' hidden'}>${sel}</div>`}
$('shCmp').addEventListener('change',e=>{const t=e.target;if(t.id==='iC')shInc.c=t.checked;if(t.id==='iO')shInc.o=t.checked;if(t.id==='cOn')stc.on=t.checked;if(t.id==='cK')stc.k=+t.value;if(t.id==='cY')stc.y=+t.value;if(t.id==='cM')stc.mo=+t.value;renderCmpCtl();const B=stBounds();if(B)renderShare(B)});
function renderStatsTop(){for(const b of $('stM').children)b.setAttribute('aria-pressed',b.dataset.stm===st.mode);
  $('stW1').hidden=st.mode!=='inter';$('stW2').hidden=st.mode==='inter';$('stMoW').hidden=st.mode!=='mois';
  const KL=KLIST();if(!KL.includes(st.k))st.k=0;$('stK').innerHTML=KL.map(k=>`<button type="button" data-stk="${k}" aria-pressed="${k===st.k}">${perName(k)}${k===0?' (en cours)':''}</button>`).join('');
  const Y=socYears();let yo='';for(let y=Math.max(Y.b,today().getFullYear()+1);y>=Y.a;y--)yo+=`<option${y===st.y?' selected':''}>${y}</option>`;$('stY').innerHTML=yo;
  $('stMo').innerHTML=MOISL.map((m,i)=>`<option value="${i}"${i===st.mo?' selected':''}>${m}</option>`).join('');
  const B=stBounds();if(!B){$('stDates').textContent='Renseigne ta date anniversaire dans Réglages.';$('stH').innerHTML='';$('shC').innerHTML='';return}
  const fd=s=>dd(s)+'/'+s.slice(0,4);$('stDates').textContent='Du '+fd(B.D)+' au '+fd(B.F);
  const H={effectue:0,confirmee:0,option:0},N={effectue:0,confirmee:0,option:0};
  for(const m of M){if(NW(m))continue;const f=m.fin||m.debut;if(f<B.D||f>B.F)continue;const k=m.statut==='travaillee'?'effectue':m.statut==='confirmee'?'confirmee':m.statut==='option'?'option':null;if(!k)continue;H[k]+=k==='effectue'?(+m.heures||0):planVals(m).h;N[k]++}
  const o=+S.objectif||507,isI=st.mode==='inter',t1=H.effectue,t2=t1+H.confirmee,t3=t2+H.option;
  const obj=v=>isI?`<span class="stobj ${v>=o?'ok':''}">${v>=o?'✓ ':''}${num(v)} / ${o} h</span>`:'';
  const pl=n=>n+' presta'+(n>1?'s':'');
  renderShare(B);$('stH').innerHTML=`<div class="card stc"><div class="stt">Effectuées</div><div class="stbig">${num(t1)} h</div></div>
   <div class="card stc"><div class="stt">Prévues <span class="std">au ${fd(B.F)}</span></div><div class="stadd">+ ${num(H.confirmee)} h <span class="stl">confirmées</span></div><div class="sttot">Total : <b>${num(t2)} h</b></div></div>
   <div class="card stc"><div class="stt">Avec options</div><div class="stadd">+ ${num(H.option)} h <span class="stl">en option</span></div><div class="sttot">Total : <b>${num(t3)} h</b></div></div>`}
$('stM').addEventListener('click',e=>{const b=e.target.closest('[data-stm]');if(!b)return;st.mode=b.dataset.stm;renderStatsTop()});
$('stK').addEventListener('click',e=>{const b=e.target.closest('[data-stk]');if(!b)return;st.k=+b.dataset.stk;renderStatsTop()});
$('stY').onchange=()=>{st.y=+$('stY').value;renderStatsTop()};$('stMo').onchange=()=>{st.mo=+$('stMo').value;renderStatsTop()};
let shm='h';
let shHide=new Set(['__FT']),shSel=-1,SH={V:[],tot:0};
const shFmt=v=>shm==='h'?num(v)+' h':eur(v);
function shCenter(){const{V,tot}=SH,c=shSel>=0?V[shSel]:null;
  if(!tot)return`<text x="130" y="135" text-anchor="middle" class="sht2">rien d'affiché</text>`;
  if(c)return`<text x="130" y="112" text-anchor="middle" class="sht3">${esc(c.lab.length>16?c.lab.slice(0,15)+'…':c.lab)}</text><text x="130" y="142" text-anchor="middle" class="sht1">${shFmt(c.v)}</text><text x="130" y="164" text-anchor="middle" class="sht2">${Math.round(c.v/tot*100)} %${c.ft&&c.j?' · '+c.j+' j':''}</text>`;
  return`<text x="130" y="128" text-anchor="middle" class="sht1">${shFmt(tot)}</text><text x="130" y="152" text-anchor="middle" class="sht2">${shm==='h'?'heures au total':'brut au total'}</text>`}
function shAgg(B){const by={};for(const m of M){const f=m.fin||m.debut;if(f<B.D||f>B.F)continue;if(m.statut==='ft'){const o=by['__FT']??={h:0,b:0,j:0};o.b+= +m.brut||0;o.j+= +m.jours||0;continue}
  const pl=(m.statut==='confirmee'&&shInc.c)||(m.statut==='option'&&shInc.o);if(m.statut!=='travaillee'&&!pl)continue;const e=m.employeur||'Sans nom';const o=by[e]??={h:0,b:0,ph:0,pb:0,eh:0,eb:0,ch:0,cb:0,oh:0,ob:0};if(pl){const v=planVals(m),q=m.statut==='confirmee'?'c':'o';o.h+=v.h;o.b+=v.b;o.ph+=v.h;o.pb+=v.b;o[q+'h']+=v.h;o[q+'b']+=v.b}else{const hh=+m.heures||0,bb=+m.brut||0;o.h+=hh;o.b+=bb;o.eh+=hh;o.eb+=bb}}return by}
function renderShare(B){renderCmpCtl();const by=shAgg(B);
  const P=stPrev(),pby=P?shAgg(P):{},pv=o=>!o?0:shm==='h'?(o.h||0):(o.b||0);
  const ALL=Object.entries(by).map(([e,o])=>({e,ft:e==='__FT',v:shm==='h'?(e==='__FT'?0:o.h):o.b,j:o.j||0,hh:o.h||0,bb:o.b||0,ehh:o.eh??o.h??0,ebb:o.eb??o.b??0,pp:shm==='h'?(o.ph||0):(o.pb||0),pe:shm==='h'?(o.eh||0):(o.eb||0),pc:shm==='h'?(o.ch||0):(o.cb||0),po:shm==='h'?(o.oh||0):(o.ob||0),pv:e==='__FT'&&shm==='h'?0:pv(pby[e])})).filter(x=>x.ft?shm!=='h':x.v>0).sort((a,b)=>(a.ft?1:0)-(b.ft?1:0)||b.v-a.v);
  ALL.forEach((x,i)=>{x.col=socCol(x.e);x.lab=x.ft?'France Travail':(acr(x.e)||x.e);x.na=x.ft&&shm==='h'});
  const V=ALL.filter(x=>!shHide.has(x.e)&&!x.na&&x.v>0),tot=V.reduce((s,x)=>s+x.v,0);SH={V,tot};shSel=-1;
  const ptot=Object.entries(pby).filter(([e])=>!shHide.has(e)&&!(e==='__FT'&&shm==='h')).reduce((s,[,o])=>s+pv(o),0);
  const evo=(v,p)=>!p?(v?'<span class="evn">nouveau</span>':''):(()=>{const d=Math.round((v-p)/p*100);return `<span class="${d>=0?'evp':'evm'}">${d>0?'+':''}${d} %</span>`})();
  if(!ALL.length){$('shC').innerHTML='<p class="small mute">Aucune presta effectuée sur cette période.</p>';return}
  let a=-Math.PI/2,arcs='';const R=118,r=74,cx=130,cy=130;
  const arcP=(a,a2)=>{if(a2-a>=Math.PI*2-1e-4)return`M${cx} ${cy-R}A${R} ${R} 0 1 1 ${cx-.01} ${cy-R}L${cx-.01} ${cy-r}A${r} ${r} 0 1 0 ${cx} ${cy-r}Z`;const p=(t,rr)=>[(cx+rr*Math.cos(t)).toFixed(2),(cy+rr*Math.sin(t)).toFixed(2)],lg=a2-a>Math.PI?1:0,[x1,y1]=p(a,R),[x2,y2]=p(a2,R),[x3,y3]=p(a2,r),[x4,y4]=p(a,r);return`M${x1} ${y1}A${R} ${R} 0 ${lg} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${lg} 0 ${x4} ${y4}Z`};
  V.forEach((x,i)=>{const a2=a+x.v/tot*Math.PI*2,mid=(a+a2)/2,dx=(Math.cos(mid)*10).toFixed(1),dy=(Math.sin(mid)*10).toFixed(1);
    const parts=x.ft?[[x.v,1]]:[[x.pe,1],[x.pc,.5],[x.po,.25]];let b=a;
    for(const[v,op]of parts){if(!(v>0))continue;const e2=b+v/tot*Math.PI*2;arcs+=`<path d="${arcP(b,e2)}" style="fill:${x.col};fill-opacity:${op};--dx:${dx}px;--dy:${dy}px" data-si="${i}"/>`;b=e2}
    a=a2});
  $('shC').innerHTML=`<svg viewBox="0 0 260 260" class="shd" role="img" aria-label="Répartition par société">${arcs}<g id="shCen">${shCenter()}</g></svg>
   <div class="shl">${ALL.map(x=>{const off=shHide.has(x.e)||x.na,vi=V.indexOf(x);return `<button type="button" class="shr${off?' off':''}" data-se="${esc(x.e)}"${vi>=0?` data-si="${vi}"`:''}${x.na?' disabled':''}><b style="background:${off?'transparent':x.col};border-color:${x.col}"></b><span class="she">${esc(x.lab)}</span><span class="shv">${x.na?'pas d\'heures':shFmt(x.v)}</span><span class="shp">${!off&&tot?Math.round(x.v/tot*100)+' %':''}</span>${x.pp&&!x.ft?`<span class="shparts">${[['Effectué',x.pe,1],['Confirmé',x.pc,.5],['Option',x.po,.25]].filter(q=>q[1]>0).map(q=>`<span><i style="background:${x.col};opacity:${q[2]}"></i>${q[0]} ${shFmt(q[1])}</span>`).join('')}</span>`:''}<span class="shx">${!x.ft&&x.ehh?eur(x.ebb/x.ehh*8)+' / 8 h':''}${P&&!x.na?`${!x.ft&&x.hh?' · ':''}${esc(P.lab)} : ${x.pv?shFmt(x.pv):'—'} → ${evo(x.v,x.pv)}`:''}</span></button>`}).join('')}</div>
   ${P?`<table class="shct"><tr><th></th><th>${esc(P.lab)}</th><th>${esc(stLabel())}</th><th>Évolution</th></tr><tr><td>Total ${shm==='h'?'heures':'brut'}</td><td>${shFmt(ptot)}</td><td><b>${shFmt(tot)}</b></td><td>${evo(tot,ptot)}${ptot?'<br><span class="small mute">'+(tot-ptot>=0?'+':'−')+shFmt(Math.abs(tot-ptot))+'</span>':''}</td></tr></table>`:''}`}
function shPick(i){if(i===shSel)return;shSel=i;
  for(const el of $('shC').querySelectorAll('path[data-si]')){const k=+el.dataset.si;el.classList.toggle('on',k===i);el.classList.toggle('dim',i>=0&&k!==i)}
  for(const el of $('shC').querySelectorAll('.shr')){el.classList.toggle('on',i>=0&&el.dataset.si!==undefined&&+el.dataset.si===i)}
  const g=document.getElementById('shCen');if(g)g.innerHTML=shCenter()}
$('shC').addEventListener('mouseover',e=>{if(!matchMedia('(hover:hover)').matches)return;const s=e.target.closest('[data-si]');shPick(s?+s.dataset.si:-1)});
$('shC').addEventListener('mouseleave',()=>shPick(-1));
$('shC').addEventListener('click',e=>{const row=e.target.closest('[data-se]');if(row){const k=row.dataset.se;if(shHide.has(k))shHide.delete(k);else shHide.add(k);const B=stBounds();if(B)renderShare(B);return}
  const s=e.target.closest('path[data-si]');shPick(s?(+s.dataset.si===shSel?-1:+s.dataset.si):-1)});
$('shM').addEventListener('click',e=>{const b=e.target.closest('[data-shm]');if(!b)return;shm=b.dataset.shm;for(const x of $('shM').children)x.setAttribute('aria-pressed',x===b);const B=stBounds();if(B)renderShare(B)});
function renderPrev(){renderStatsTop();perSel('perSel2',true);const p=period(),o=+S.objectif||507,dr=true;if(!p){$('proj').innerHTML='<p class="card">Renseigne ta date anniversaire dans Réglages.</p>';$('ptab').innerHTML='';return}
  const months=monthsOf(p);
  let cs=0;const rows=months.map(d=>{const r={valide:0,attente:0,confirmee:0,option:0,brut:0,ft:0};for(const m of M){if(m.statut==='indispo'||!inPer(m,p))continue;const f=pd(m.fin||m.debut);if(f.getFullYear()===d.getFullYear()&&f.getMonth()===d.getMonth()){if(m.statut==='ft'){if(!FTX.has(m.id))r.ft+= +m.net||+m.brut||0;continue}r[cat(m)]+= +m.heures||0;r.brut+= +m.brut||0}}cs+=r.valide+r.attente+r.confirmee;r.cs=cs;return r});
  let opt=0;rows.forEach(r=>{opt+=r.option;r.co=r.cs+opt});
  const t=totals(),ok=v=>dr&&v>=o?'ok':'';
  $('ptab').innerHTML=`<tr><th>Mois</th><th>Validées</th><th>AEM manquante</th><th>Confirmées</th><th>Options</th><th>Cumul sûr</th><th>+ options</th><th>Brut</th><th>France Travail</th></tr>`+rows.map((r,i)=>`<tr><td>${MOIS[months[i].getMonth()]} ${String(months[i].getFullYear()).slice(2)}</td><td>${num(r.valide)||''}</td><td>${num(r.attente)||''}</td><td>${num(r.confirmee)||''}</td><td>${num(r.option)||''}</td><td class="${ok(r.cs)}">${num(r.cs)}</td><td class="${ok(r.co)}">${num(r.co)}</td><td>${eur(r.brut)}</td><td>${r.ft?eur(r.ft):''}</td></tr>`).join('')+`<tr class="tot"><td>Total</td><td>${num(t.valide)}</td><td>${num(t.attente)}</td><td>${num(t.confirmee)}</td><td>${num(t.option)}</td><td>${num(t.valide+t.attente+t.confirmee)}</td><td>${num(t.valide+t.attente+t.confirmee+t.option)}</td><td>${eur(rows.reduce((s,r)=>s+r.brut,0))}</td><td>${eur(t.ftNet||t.ftBrut)}</td></tr>`;
  const hit=rows.findIndex(r=>r.cs>=o),fin='au '+dd(iso(p.end))+'/'+p.end.getFullYear();
  const items=[['Heures sûres '+fin,num(t.valide+t.attente+t.confirmee)+' h'],['Avec les options',num(t.valide+t.attente+t.confirmee+t.option)+' h'],...(dr?[['507 h atteintes (cumul sûr)',hit>=0?MOISL[months[hit].getMonth()]+' '+months[hit].getFullYear():'pas encore']]:[['Jours travaillés',String(t.jours)]]),['Brut '+(dr?'prévu sur la période':p.label)+' (hors options)',eur(t.brutSur)],['France Travail (net versé)',t.ftN?eur(t.ftNet)+' · '+t.ftJ+' j':'rien saisi']];
  $('proj').innerHTML=items.map(([l,v])=>`<div class="card"><span>${l}</span><b class="big">${esc(v)}</b></div>`).join('');
  renderSoc();$('pnote').textContent=true?'Période de 12 mois qui finit à ta date anniversaire. Les heures sont rangées au mois de fin du contrat. « Cumul sûr » = validées + AEM manquantes + confirmées.':'Année civile, de janvier à décembre. Les heures sont rangées au mois de fin du contrat.'}

let soc=null;
function socYears(){let a=YR0(),b=a;for(const m of M){const y=+String(m.debut||'').slice(0,4);if(y){a=Math.min(a,y);b=Math.max(b,y)}}return{a,b:Math.max(b,YR0()+1)}}
const YR0=()=>today().getFullYear();
function renderSoc(){const t=today();if(!soc){const pm=new Date(t.getFullYear(),t.getMonth()-1,1);soc={mode:'mois',mo:pm.getMonth(),y:pm.getFullYear(),k:0,d:iso(new Date(t.getFullYear(),0,1)),f:iso(t)}}
  for(const b of $('socM').children)b.setAttribute('aria-pressed',b.dataset.sm===soc.mode);
  $('socW1').hidden=soc.mode!=='mois'&&soc.mode!=='annee';$('socMo').parentElement.hidden=soc.mode!=='mois';$('socW2').hidden=soc.mode!=='inter';$('socW3').hidden=soc.mode!=='periode';
  const Y=socYears();$('socMo').innerHTML=MOISL.map((m,i)=>`<option value="${i}"${i===soc.mo?' selected':''}>${m}</option>`).join('');
  let yo='';for(let y=Y.b;y>=Y.a;y--)yo+=`<option${y===soc.y?' selected':''}>${y}</option>`;$('socY').innerHTML=yo;
  const KL=KLIST();if(!KL.includes(+soc.k))soc.k=0;$('socK').innerHTML=KL.map(k=>`<button type="button" data-sk="${k}" aria-pressed="${k===+soc.k}">${perName(k)}</button>`).join('');
  {const b=perBounds(soc.k);if(b){const s1=new Date(b.s);s1.setDate(s1.getDate()+1);$('socKd').textContent=`Du ${dd(iso(s1))}/${s1.getFullYear()} au ${dd(iso(b.e))}/${b.e.getFullYear()}`+(+soc.k===0?' (en cours)':'')}}
  if(soc.mode==='mois'){soc.d=iso(new Date(soc.y,soc.mo,1));soc.f=iso(new Date(soc.y,soc.mo+1,0))}
  else if(soc.mode==='annee'){soc.d=soc.y+'-01-01';soc.f=soc.y+'-12-31'}
  else if(soc.mode==='inter'){const b=perBounds(soc.k);if(b){const s1=new Date(b.s);s1.setDate(s1.getDate()+1);soc.d=iso(s1);soc.f=iso(b.e)}}
  if(document.activeElement!==$('socD'))$('socD').value=soc.d;if(document.activeElement!==$('socF'))$('socF').value=soc.f;
  const D=soc.d,F=soc.f<soc.d?soc.d:soc.f,R={};let ftN=0,ftB=0,ftJ=0,cut=false;
  for(const m of M){if(m.statut==='indispo'||m.statut==='option')continue;
    if(m.statut==='ft'){const e=m.fin||m.debut;if(e>=D&&e<=F&&!FTX.has(m.id)){ftN+= +m.net||0;ftB+= +m.brut||0;ftJ+= +m.jours||0}continue}
    const w=workDays(m);if(!w.length)continue;const inn=w.filter(x=>x>=D&&x<=F).length;if(!inn)continue;const fr=inn/w.length;if(fr<1)cut=true;
    const r=R[m.employeur||'Sans nom']??={n:0,j:0,h:0,b:0,conf:0};r.n++;r.j+=(+m.jours||w.length)*fr;r.h+=(+m.heures||0)*fr;r.b+=(+m.brut||0)*fr;if(m.statut==='confirmee')r.conf+=(+m.brut||0)*fr}
  const rows=Object.entries(R).sort((a,b)=>b[1].b-a[1].b),tot=rows.reduce((s,[,r])=>s+r.b,0);
  $('socT').innerHTML=`<tr><th>Société</th><th>Prestas</th><th>Jours</th><th>Heures</th><th>Brut</th><th>Part</th></tr>`+(rows.length?rows.map(([e,r])=>`<tr><td>${esc(e)}${r.conf?' <small class="mute">(dont '+eur(r.conf)+' prévus)</small>':''}</td><td>${r.n}</td><td>${num(r.j)}</td><td>${num(r.h)}</td><td>${eur(r.b)}</td><td>${tot?Math.round(r.b/tot*100)+' %':''}</td></tr>`).join(''):'<tr><td colspan="6" class="mute" style="text-align:left">Aucune presta sur ces dates.</td></tr>')+
    `<tr class="tot"><td>Total salaires</td><td>${rows.reduce((s,[,r])=>s+r.n,0)}</td><td>${num(rows.reduce((s,[,r])=>s+r.j,0))}</td><td>${num(rows.reduce((s,[,r])=>s+r.h,0))}</td><td>${eur(tot)}</td><td></td></tr>`+
    (ftN||ftB?`<tr><td>France Travail <small class="mute">(${ftJ} j indemnisés)</small></td><td></td><td></td><td></td><td>${eur(ftNet(ftN,ftB))}</td><td></td></tr>`:'');
  $('socN').textContent=`Du ${dd(D)}/${D.slice(0,4)} au ${dd(F)}/${F.slice(0,4)}. Montants bruts, prestas travaillées et confirmées (sans les options).`+(cut?' Une presta à cheval sur les dates est comptée au prorata de ses jours.':'')+(ftN||ftB?' France Travail : net versé, pour les mois dont la fin tombe dans ces dates.':'')}
const ftNet=(n,b)=>n||b;
$('socM').addEventListener('click',e=>{const b=e.target.closest('[data-sm]');if(!b)return;soc.mode=b.dataset.sm;renderSoc();snap()});
$('socMo').onchange=()=>{soc.mo=+$('socMo').value;renderSoc()};$('socY').onchange=()=>{soc.y=+$('socY').value;renderSoc()};$('socK').addEventListener('click',e=>{const b=e.target.closest('[data-sk]');if(!b)return;soc.k=+b.dataset.sk;renderSoc()});
$('socD').onchange=()=>{soc.mode='periode';soc.d=$('socD').value||soc.d;renderSoc()};$('socF').onchange=()=>{soc.mode='periode';soc.f=$('socF').value||soc.f;renderSoc()};
function suggestAcr(e){const w=norm(e).length?String(e).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().split(/[^A-Z0-9]+/).filter(x=>x&&!/^(SAS|SARL|EURL|SA|ET|DE|DU|LA|LE|LES|DES)$/.test(x)):[];const i=w.map(x=>x[0]).join('');return(i.length>=3?i:(w.join('')).slice(0,4)).slice(0,5)}
const acr=e=>A[e]||'';
function renderAcr(){const box=$('acrList');if(box.contains(document.activeElement))return;const E=employers();
  box.innerHTML=E.length?E.map((e,i)=>`<div class="acr"><label for="acr${i}">${esc(e)}<small>${M.filter(m=>m.employeur===e).length} presta(s)</small></label><input id="acr${i}" data-emp="${esc(e)}" value="${esc(acr(e))}" placeholder="${esc(suggestAcr(e))}" maxlength="5" autocapitalize="characters" autocomplete="off"><button type="button" class="btn2 mrg" data-merge="${esc(e)}">Regrouper</button></div>`).join(''):'<p class="small mute">Aucune société pour l\'instant.</p>'}
$('acrList').addEventListener('click',e=>{const b=e.target.closest('[data-merge]');if(!b)return;const from=b.dataset.merge,others=employers().filter(x=>x!==from),cnt=M.filter(m=>m.employeur===from).length;
  openSheet(`<h2>Regrouper ${esc(from)}</h2><p>Ses ${cnt} presta(s) passeront sous le nom choisi. Les prochaines AEM au nom de « ${esc(from)} » y seront rangées aussi.</p><div class="fld"><label for="mTo">Avec</label><select id="mTo">${others.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div><p class="small" id="mMsg"></p><div class="fbtn"><button class="btn2" id="mNo">Annuler</button><button class="btn" id="mOk">Regrouper</button></div>`);
  $('mNo').onclick=()=>closeSheet();$('mOk').onclick=async()=>{const to=$('mTo').value;if(!to)return;$('mOk').disabled=true;let bad=0;
    for(const m of M.filter(x=>x.employeur===from)){$('mMsg').innerHTML='<span class="spin"></span>Mise à jour…';if(!(await saveM(Object.assign({},m,{employeur:to}))))bad++}
    AL[from]=to;for(const k in AL)if(AL[k]===from)AL[k]=to;if(A[from]&&!A[to])A[to]=A[from];delete A[from];
    try{await db.doc('config/alias').set({map:Object.assign({},AL)});await db.doc('config/acronymes').set({map:Object.assign({},A)})}catch(_){bad++}
    if(bad){$('mMsg').textContent=bad+' mise(s) à jour en échec : réessaie.';$('mOk').disabled=false}else{closeSheet(true);toast(`${from} regroupé avec ${to}.`)}}});
let acrT;$('acrList').addEventListener('input',e=>{const el=e.target.closest('[data-emp]');if(!el)return;const v=el.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(el.value!==v)el.value=v;const emp=el.dataset.emp,msg=$('acrMsg');
  if(v&&(v.length<3||v.length>5)){msg.textContent='Un acronyme fait de 3 à 5 lettres ou chiffres.';return}
  const dup=v&&Object.entries(A).find(([k,x])=>x===v&&k!==emp);msg.textContent=dup?`Attention : ${v} est déjà utilisé pour ${dup[0]}.`:'';
  if(v)A[emp]=v;else delete A[emp];clearTimeout(acrT);acrT=setTimeout(async()=>{if(!db)return;try{await db.doc('config/acronymes').set({map:Object.assign({},A)});if(!dup)msg.textContent='Enregistré.'}catch(_){msg.textContent='Pas pu enregistrer.'}},700)});

function renderSet(){renderAcr();infoStockage();if(document.activeElement&&document.activeElement.closest('#v-reglages .set > .card:not(#acrCard)'))return;$('sAnniv').value=S.anniv||'';$('sPrev').value=S.annivPrev||'';$('sNext').value=S.annivNext||'';$('sObj').value=S.objectif||507;{const P=S.perso||{mode:'none'};$('sPerso').value=P.mode||'none';$('sPersoW1').hidden=P.mode!=='per';$('sPersoW2').hidden=P.mode!=='h';$('sPersoH').value=P.h||'';$('sPersoK').innerHTML=[-4,-3,-2,-1].filter(perHas).map(k=>`<option value="${k}" ${+P.k===k?'selected':''}>${perName(k)} (${num(perHours(k))} h)</option>`).join('')||'<option value="-1">Aucune période passée</option>'}$('sHj').value=S.hj||8;$('sTj').value=S.tj||250}

/* ---------- navigation ---------- */
function go(v){if(v==='prevision'&&document.documentElement.classList.contains('simple'))v=view==='prevision'?'accueil':view;view=v;for(const s of document.querySelectorAll('main>section'))s.hidden=s.id!=='v-'+v;for(const b of $('nav').children)b.toggleAttribute('aria-current',b.dataset.v===v),b.dataset.v===v&&b.setAttribute('aria-current','page');
  $('vtitle').textContent={accueil:'Mon intermittence',agenda:'Planning',contrats:'Documents',prevision:'Stats',reglages:'Réglages'}[v];
  if(location.hash.slice(1)!==v)history.replaceState(null,'','#'+v);scrollTo(0,0);renderAll();snap()}
$('nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.v)});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h&&h!==view&&$('v-'+h))go(h)});

/* ---------- sheet / form ---------- */
function openSheet(html){$('panel').innerHTML=html;$('sheet').hidden=false;document.body.style.overflow='hidden';const f=$('panel').querySelector('input,select,button');f&&f.focus({preventScroll:true})}
function closeSheet(saved){if(!saved&&draft&&draft._new&&draft._new.length&&assets)for(const id of draft._new)assets.delete(id).catch(()=>{});$('sheet').hidden=true;$('panel').innerHTML='';document.body.style.overflow='';draft=null;snap();renderAll()}
const sticky=()=>!$('panel').querySelector('#dl');
$('sheet').addEventListener('click',e=>{if(e.target===$('sheet')&&!sticky())closeSheet()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden&&!sticky())closeSheet()});

function employers(){return[...new Set(M.filter(m=>m.statut!=='ft').map(m=>m.employeur).filter(Boolean))].sort()}
function openForm(m){if(m&&m.statut==='ft')return openFT(m);const n=!m||!m.id;m=Object.assign({statut:'confirmee',debut:iso(today()),fin:'',heures:'',jours:'',brut:'',employeur:'',poste:'',aem:false,note:''},m||{});m.docs=[...(m.docs||[])];m.decl=[...(m.decl||[])];draft=m;
  openSheet(`<h2>${n?'Nouvelle presta':'Modifier'}</h2>
  <div class="seg" id="fSeg">${Object.entries(STAT).map(([k,l])=>`<button type="button" data-s="${k}" aria-pressed="${m.statut===k}">${l}</button>`).join('')}</div>
  <form id="frm">
  <div class="fld" id="wEmp"><label for="fEmp">Employeur</label><input id="fEmp" value="${esc(m.employeur)}" autocomplete="off" placeholder="Écris un nom ou choisis ci-dessous"><div class="empsug" id="empSug"></div></div>
  <div class="fld"><label for="fTit">Titre (facultatif)</label><input id="fTit" value="${esc(m.titre||'')}" placeholder="ex. Concert Zénith, tournage clip…" autocomplete="off"></div>
  <div class="f2 fld"><div><label for="fDeb">Début</label><input type="date" id="fDeb" value="${esc(m.debut)}" required></div><div><label for="fFin">Fin</label><input type="date" id="fFin" value="${esc(m.fin||m.debut)}"></div></div>
  <div class="f3 fld" id="wNum"><div><label for="fJ">Jours</label><input type="number" id="fJ" inputmode="decimal" value="${esc(m.jours)}"></div><div><label for="fH">Heures</label><input type="number" id="fH" inputmode="decimal" step="0.5" value="${esc(m.heures)}"></div><div><label for="fB">Brut €</label><input type="text" id="fB" inputmode="text" autocomplete="off" value="${esc(m.brut)}" placeholder="ex. 270*8"><small class="mute" id="fBcalc" style="display:block;min-height:1em"></small></div></div>
  <div class="fld" id="wPoste"><label for="fPoste">Poste</label><input id="fPoste" value="${esc(m.poste)}"></div>
  <label class="check" id="wNuit"><input type="checkbox" id="fNuit" ${m.nuit?'checked':''}> ☾ De nuit (finit le lendemain matin, compte 1 jour)</label>
  <label class="check" id="wAem"><input type="checkbox" id="fAem" ${m.aem?'checked':''}> AEM reçue</label>
  <button type="button" class="btn2" id="fDeclOpen" style="width:100%;margin-bottom:10px">Déclaration différente des jours bloqués</button>
  <div class="fld" id="wDecl"><label>Jours déclarés</label><div id="fDecl"></div>
    <div id="wDeclNew"><div class="f2"><div><label for="fDd" class="small">Du</label><input type="date" id="fDd"></div><div><label for="fDf" class="small">Au</label><input type="date" id="fDf"></div></div>
    <button type="button" class="btn" id="fDeclAdd" style="width:100%;margin-top:6px">Valider cette période</button></div>
    <div class="fbtn" style="margin-top:6px"><button type="button" class="btn2" id="fDeclMore" style="flex:1">+ Ajouter une période</button><button type="button" class="btn2" id="fDeclSame" style="flex:1">Revenir à identique</button></div></div>
  <div class="fld" id="wDocs"><label>Documents</label><div id="fDocs" class="docs"></div><input type="file" id="fFile" accept="application/pdf,image/*" hidden><p class="small" id="fDocMsg"></p></div>
  <div class="fld"><label for="fNote">Note</label><textarea id="fNote" rows="2">${esc(m.note)}</textarea></div>
  <p class="small" id="fMsg"></p>
  <div class="fbtn">${n?'':'<button type="button" class="del" id="fDel">Supprimer</button>'}<button type="button" class="btn2" id="fCancel">Annuler</button><button class="btn" id="fSave">Enregistrer</button></div>
  </form>`);
  const sync=syncForm=()=>{const s=draft.statut;const op=s==='option';$('wEmp').hidden=s==='indispo';$('wNum').hidden=$('wPoste').hidden=$('wNuit').hidden=s==='indispo'||op;$('wDecl').hidden=s==='indispo'||op||!(draft.decl&&draft.decl.length)&&!draft._declOpen;$('fDeclOpen').hidden=s==='indispo'||op||!$('wDecl').hidden;$('wAem').hidden=s!=='travaillee';$('wDocs').hidden=s==='indispo';if(typeof renderDocs==='function'&&$('fDocs'))renderDocs()};sync();
  const nextDay=s=>{const d=pd(s);d.setDate(d.getDate()+1);return iso(d)};
  $('fNuit').onchange=()=>{const deb=$('fDeb').value;if(!deb)return;if($('fNuit').checked){if(!$('fFin').value||$('fFin').value===deb)$('fFin').value=nextDay(deb);if(!$('fJ').value)$('fJ').value=1}else if($('fFin').value===nextDay(deb))$('fFin').value=deb;Object.assign(draft,readForm());snap()};
  $('fSeg').onclick=e=>{const b=e.target.closest('button');if(!b)return;draft.statut=b.dataset.s;for(const x of $('fSeg').children)x.setAttribute('aria-pressed',x===b);if(b.dataset.s==='option'&&!$('fH').value&&!(fB&&fB.value))autoFill();if(b.dataset.s==='travaillee'&&pd($('fDeb').value)>today())$('fMsg').textContent='Cette date est dans le futur.';sync()};
  $('fDeb').onchange=()=>{if(!$('fFin').value||$('fFin').value<$('fDeb').value)$('fFin').value=$('fDeb').value;if(draft.statut==='option'&&!$('fJ').dataset.touched){$('fJ').value='';autoFill()}};
  const fB=document.getElementById('fB')||document.querySelector('#panel input[id^=fB]');
  const autoFill=()=>{let j=+$('fJ').value;if(!j&&$('fDeb').value){const w=spanDays($('fDeb').value,$('fFin').value||$('fDeb').value);j=$('fNuit').checked&&w.length>1?w.length-1:w.length;if(draft.statut==='option'&&!$('fJ').dataset.touched)$('fJ').value=j}
    if(!$('fH').dataset.touched&&j)$('fH').value=j*(+S.hj||8);if(draft.statut==='option'&&fB&&!fB.dataset.touched&&j)fB.value=j*(+S.tj||250);Object.assign(draft,readForm());snap()};
  $('fJ').oninput=()=>{$('fJ').dataset.touched=1;autoFill()};
  $('fH').oninput=()=>{$('fH').dataset.touched=1};if(fB){fB.addEventListener('input',()=>{fB.dataset.touched=1;const v=fB.value;$('fBcalc').textContent=/[+\-*/x×÷:]/.test(v.replace(/^-/,''))?(isNaN(calc(v))?'calcul incomplet':'= '+eur(calc(v))):''});
    const fin=()=>{const v=calc(fB.value);if(fB.value&&!isNaN(v)&&String(v)!==fB.value){fB.value=v;$('fBcalc').textContent='';Object.assign(draft,readForm());snap()}};fB.addEventListener('blur',fin);fB.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();fin()}})}
  if(n&&draft.statut==='option')autoFill();
  $('fFin').addEventListener('change',()=>{if(draft.statut==='option'&&!$('fJ').dataset.touched){$('fJ').value='';autoFill()}});
  $('panel').addEventListener('input',()=>{Object.assign(draft,readForm());snap()});
  $('fCancel').onclick=()=>closeSheet();
  {const fr={};for(const x of M)if(x.employeur&&x.statut!=='ft'){const v=x.debut||'';if(!(x.employeur in fr)||v>fr[x.employeur])fr[x.employeur]=v}
   const all=Object.keys(fr).sort((a,b)=>fr[b].localeCompare(fr[a]));
   const sug=()=>{const q=norm($('fEmp').value);const L=(q?all.filter(e=>norm(e).includes(q)||norm(A[e]||'').includes(q)):all).filter(e=>e!==$('fEmp').value).slice(0,q?8:10);
     $('empSug').innerHTML=L.map(e=>`<button type="button" data-emp="${esc(e)}">${esc(e)}</button>`).join('')};
   sug();$('fEmp').addEventListener('input',sug);
   $('empSug').onclick=e=>{const b=e.target.closest('[data-emp]');if(!b)return;$('fEmp').value=b.dataset.emp;Object.assign(draft,readForm());snap();sug()}}
  renderDocs();renderDecl();
  $('fDeclAdd').onclick=()=>{const d=$('fDd').value,f=$('fDf').value||d;if(!d){$('fDd').focus();return}Object.assign(draft,readForm());(draft.decl??=[]).push({d,f:f<d?d:f,src:'manuel'});draft.decl.sort((x,y)=>x.d.localeCompare(y.d));$('fDd').value=$('fDf').value='';draft._declAdding=false;renderDecl();snap()};
  $('fDeclMore').onclick=()=>{draft._declAdding=true;renderDecl();$('fDd').focus()};
  $('fDeclSame').onclick=()=>{Object.assign(draft,readForm());draft.decl=[];draft._declOpen=false;renderDecl();sync();snap()};
  $('fDeclOpen').onclick=()=>{draft._declOpen=true;sync();renderDecl();$('fDd').focus()};
  $('fDecl').onclick=e=>{const b=e.target.closest('[data-dr]');if(!b)return;draft.decl.splice(+b.dataset.dr,1);renderDecl();snap()};
  $('fDeb').addEventListener('change',renderDecl);$('fFin').addEventListener('change',renderDecl);$('fNuit').addEventListener('change',renderDecl);
  const voirCf=()=>{const L=aVerifier(Object.assign({},draft,readForm()));$('fMsg').innerHTML=L.length?'<span class="warn">Déjà pris : '+esc(conflitTxt(L))+'.</span>':'';$('fSave').textContent='Enregistrer'};for(const x of['fDeb','fFin','fNuit'])$(x).addEventListener('change',()=>setTimeout(voirCf,0));if(n)voirCf();
  $('fFile').onchange=()=>{const f=$('fFile').files[0];$('fFile').value='';if(f)attachToForm(f,addKind)};
  $('fDocs').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.add){addKind=b.dataset.add;$('fFile').click();return}const i=+b.dataset.i;const d=draft.docs[i];if(b.dataset.a==='voir'){Object.assign(draft,readForm());openViewer(d,()=>openForm(draft))}else if(b.dataset.a==='ret'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Sûr ?';return}draft.docs.splice(i,1);(draft._new||[]).includes(d.id)?assets.delete(d.id).catch(()=>{}):(draft._removed??=[]).push(d);renderDocs();snap()}};
  if($('fDel'))$('fDel').onclick=async()=>{if($('fDel').dataset.c){await delM(m.id);closeSheet()}else{$('fDel').dataset.c=1;$('fDel').textContent='Confirmer ?'}};
  $('frm').onsubmit=async e=>{e.preventDefault();const r=Object.assign({},m,readForm(),{statut:draft.statut});if(!r.debut){$('fMsg').textContent='Il faut une date de début.';return}if(r.fin<r.debut)r.fin=r.debut;{const L=aVerifier(r),q=L.map(x=>x.m.id).join()+r.debut+r.fin;if(L.length&&draft._cf!==q){draft._cf=q;$('fMsg').innerHTML='<span class="warn">Déjà pris : '+esc(conflitTxt(L))+'.</span>';$('fSave').textContent='Enregistrer quand même';return}}if(r.statut!=='travaillee')r.aem=false;if(r.statut==='indispo')r.nuit=false;r.employeur=matchEmp(r.employeur);$('fSave').disabled=true;const rem=draft._removed||[];const ok=await saveM(r);if(ok){await jeterDocs(rem,r);closeSheet(true)}else{$('fSave').disabled=false;$('fMsg').textContent='Pas pu enregistrer. Réessaie.'}};
}
async function readFTDoc(f){const r=await lire(f);return r.type==='ft'?r.docs:[]}
function openFT(m){const t=today(),d0=new Date(t.getFullYear(),t.getMonth()-1,1),d1=new Date(t.getFullYear(),t.getMonth(),0),n=!m||!m.id;
  m=Object.assign({statut:'ft',employeur:FT,debut:iso(d0),fin:iso(d1),jours:'',brut:'',net:'',paye:'',note:'',docs:[]},m||{});m.docs=[...(m.docs||[])];draft=m;
  openSheet(`<h2>${n?'Paiement France Travail':'Modifier le paiement'}</h2><form id="ftf">
  <div class="f2 fld"><div><label for="tDeb">Période du</label><input type="date" id="tDeb" value="${esc(m.debut)}" required></div><div><label for="tFin">au</label><input type="date" id="tFin" value="${esc(m.fin||m.debut)}"></div></div>
  <div class="f3 fld"><div><label for="tJ">Jours indemnisés</label><input type="number" id="tJ" inputmode="decimal" value="${esc(m.jours)}"></div><div><label for="tB">Brut €</label><input type="number" id="tB" step="0.01" inputmode="decimal" value="${esc(m.brut)}"></div><div><label for="tN">Net versé €</label><input type="number" id="tN" step="0.01" inputmode="decimal" value="${esc(m.net)}"></div></div>
  <div class="fld"><label for="tP">Payé le</label><input type="date" id="tP" value="${esc(m.paye)}"></div>
  <div class="fld"><label for="fNote">Note</label><textarea id="fNote" rows="2">${esc(m.note)}</textarea></div>
  <div class="fld"><label>Documents (avis de paiement, relevé)</label><div id="fDocs" class="docs"></div><button type="button" class="btn2" id="fAttach" style="width:100%">+ Joindre un document France Travail</button><input type="file" id="fFile" accept="application/pdf,image/*" hidden><p class="small" id="fDocMsg"></p><div id="ftMore"></div></div>
  <p class="small mute">Ces montants ne comptent pas dans tes heures : ils s'ajoutent à tes revenus de la période.</p><p class="small" id="fMsg"></p>
  <div class="fbtn">${n?'':'<button type="button" class="del" id="fDel">Supprimer</button>'}<button type="button" class="btn2" id="fCancel">Annuler</button><button class="btn" id="fSave">Enregistrer</button></div></form>`);
  const rd=()=>({debut:$('tDeb').value,fin:$('tFin').value||$('tDeb').value,jours:+$('tJ').value||0,brut:+$('tB').value||0,net:+$('tN').value||0,paye:$('tP').value,note:$('fNote').value.trim(),docs:draft.docs||[]});
  renderDocs();$('panel').addEventListener('input',()=>{Object.assign(draft,rd());snap()});
  $('fDocs').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i,d=draft.docs[i];if(b.dataset.a==='voir'){Object.assign(draft,rd());openViewer(d,()=>openFT(draft))}else if(b.dataset.a==='ret'){if(!b.dataset.c){b.dataset.c=1;b.textContent='Sûr ?';return}draft.docs.splice(i,1);(draft._new||[]).includes(d.id)?assets.delete(d.id).catch(()=>{}):(draft._removed??=[]).push(d);renderDocs();snap()}};
  $('fAttach').onclick=()=>$('fFile').click();
  $('fFile').onchange=async()=>{const f=$('fFile').files[0];$('fFile').value='';if(!f)return;const msg=$('fDocMsg');msg.innerHTML='<span class="spin"></span>Envoi du fichier…';let d;
    try{d=await uploadDoc(f)}catch(e){msg.textContent='Le fichier n\'a pas pu être envoyé.';return}
    Object.assign(draft,rd());(draft.docs??=[]).push(d);(draft._new??=[]).push(d.id);renderDocs();snap();if(!sample){msg.textContent='Document joint. Complète les montants à la main.';return}
    msg.innerHTML='<span class="spin"></span>Lecture du document…';
    try{const L=await readFTDoc(f);if(!L.length){msg.textContent='Document joint, mais aucun paiement lisible : complète à la main.';return}
      const a=L[0];$('tDeb').value=a.debut;$('tFin').value=a.fin||a.debut;if(+a.jours)$('tJ').value=+a.jours;if(+a.brut)$('tB').value=+a.brut;if(+a.net)$('tN').value=+a.net;if(a.paye)$('tP').value=a.paye;Object.assign(draft,rd());snap();
      msg.textContent='Paiement lu'+(L.length>1?` : le document contient ${L.length} périodes, la première est dans le formulaire`:'')+'. Vérifie puis enregistre.';
      if(L.length>1){$('ftMore').innerHTML=`<button type="button" class="btn" id="ftAll" style="width:100%">Enregistrer les ${L.length} périodes</button>`;$('ftAll').onclick=async()=>{$('ftAll').disabled=true;let ok=0;for(const x of L){if(await saveM({statut:'ft',employeur:FT,debut:x.debut,fin:x.fin||x.debut,jours:+x.jours||0,brut:+x.brut||0,net:+x.net||0,paye:x.paye||'',note:'',docs:[d],heures:0,aem:false}))ok++}closeSheet(true);toast(ok+' paiement(s) France Travail enregistré(s).')}}}
    catch(e){msg.textContent='Document joint, mais lecture impossible. Complète à la main.'}};
  $('fCancel').onclick=()=>closeSheet();
  if($('fDel'))$('fDel').onclick=async()=>{if($('fDel').dataset.c){await delM(m.id);closeSheet(true)}else{$('fDel').dataset.c=1;$('fDel').textContent='Confirmer ?'}};
  $('ftf').onsubmit=async e=>{e.preventDefault();const r=Object.assign({},m,rd(),{statut:'ft',employeur:FT,heures:0,aem:false});if(!r.debut){$('fMsg').textContent='Il faut une période.';return}if(r.fin<r.debut)r.fin=r.debut;$('fSave').disabled=true;const rem=draft._removed||[];if(await saveM(r)){await jeterDocs(rem,r);closeSheet(true)}else{$('fSave').disabled=false;$('fMsg').textContent='Pas pu enregistrer. Réessaie.'}}}
function renderDecl(){const box=$('fDecl');if(!box)return;{const has=(draft.decl||[]).length>0;$('wDeclNew').hidden=has&&!draft._declAdding;$('fDeclMore').hidden=!has||!!draft._declAdding}const tmp=Object.assign({},draft,{debut:$('fDeb').value,fin:$('fFin').value,nuit:$('fNuit').checked,aem:$('fAem').checked});const R=draft.decl||[],w=workDays(tmp),dl=declDays(tmp);
  box.innerHTML=(R.length?`<div class="docs">${R.map((r,i)=>`<div class="doc"><span class="dn">${r.d===r.f?dd(r.d):'du '+dd(r.d)+' au '+dd(r.f)}<small>${spanDays(r.d,r.f).length} j · ${r.src==='aem'?'d\'après l\'AEM':r.src==='identique'?'identique au travail':'saisi'}${r.h?' · '+num(r.h)+' h':''}</small></span><span></span><button type="button" class="del" data-dr="${i}" aria-label="Retirer cette période">✕</button></div>`).join('')}</div>`:'')+
  `<p class="small ${dl&&dl.length!==w.length?'warn':'mute'}" style="margin:4px 0 8px">${dl?`${dl.length} jour${dl.length>1?'s':''} déclaré${dl.length>1?'s':''} pour ${w.length} jour${w.length>1?'s':''} travaillé${w.length>1?'s':''}`+(R.length?'':' : identique aux jours bloqués. Ajoute une période pour déclarer autrement.'):''}</p>`}
const KINDS=[['aem','AEM'],['bp','Bulletin de paie'],['ctt','Contrat'],['cs','Congés spectacles']],KSHORT={aem:'AEM',bp:'BP',ctt:'CTT',cs:'CS'};
function docKind(d){if(d.kind)return d.kind;const n=String(d.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  if(/\[AEM\]|(^|[^A-Z])AEM|ATTESTATION/.test(n))return'aem';if(/T#U00E9L|^TELECHARG/.test(n))return'bp';if(/\[BP\]|BULLETIN|PAIE|_BUL_|^BP-|TELECHARGEMENT/.test(n))return'bp';if(/\[CS\]|CONGE|CERTIFICAT|^CS-|-CS\./.test(n))return'cs';if(/\[CTT\]|CONTRAT|CONT_|CDDU/.test(n))return'ctt';return'autre'}
const hasKind=(m,k)=>(m.docs||[]).some(d=>kindOf(d)===k);
let addKind='aem';
function renderDocs(){if(draft.statut==='ft')return renderDocsFlat();const L=draft.docs||[];
  if(draft.statut==='confirmee'){const C=L.filter(d=>docKind(d)==='ctt'),O=L.filter(d=>docKind(d)!=='ctt');const one=d=>{const i=L.indexOf(d);return `<div class="doc"><span class="dn">${esc(d.name||'Document')}<small>${/pdf/.test(d.type)?'PDF':'Photo'}</small></span><button type="button" class="btn2" data-a="voir" data-i="${i}">Voir</button><button type="button" class="del" data-a="ret" data-i="${i}">Retirer</button></div>`};
    $('fDocs').innerHTML=`<div class="dk"><div class="dkh"><b>Contrat</b><span class="dks ${C.length?'ok':''}">${C.length?'✓':''}</span><button type="button" class="btn2" data-add="ctt">+ Ajouter</button></div>${C.map(one).join('')}</div>`+(O.length?`<div class="dk"><div class="dkh"><b>Autres documents</b></div>${O.map(one).join('')}</div>`:'')+`<button type="button" class="btn2" data-add="auto" style="width:100%">+ Ajouter un autre document</button>`;return}
  if(draft.statut==='option'){$('fDocs').innerHTML=L.map((d,i)=>`<div class="doc"><span class="dn">${esc(d.name||'Document')}<small>${/pdf/.test(d.type)?'PDF':'Photo'}</small></span><button type="button" class="btn2" data-a="voir" data-i="${i}">Voir</button><button type="button" class="del" data-a="ret" data-i="${i}">Retirer</button></div>`).join('')+`<button type="button" class="btn2" data-add="auto" style="width:100%">+ Joindre un document (facultatif)</button>`;return}
  const one=(d)=>{const i=L.indexOf(d);return `<div class="doc"><span class="dn">${esc(d.name||'Document')}<small>${/pdf/.test(d.type)?'PDF':'Photo'}${d.at?' · ajouté le '+dd(d.at.slice(0,10)):''}</small></span><button type="button" class="btn2" data-a="voir" data-i="${i}">Voir</button><button type="button" class="del" data-a="ret" data-i="${i}">Retirer</button></div>`};
  $('fDocs').innerHTML=[...KINDS,['autre','Autres']].map(([k,l])=>{const D=L.filter(d=>docKind(d)===k);if(k==='autre'&&!D.length)return'';
    return `<div class="dk"><div class="dkh"><b>${l}</b>${k==='aem'?'<small class="mute">important</small>':''}<span class="dks ${D.length?'ok':''}">${D.length?'✓':'manquant'}</span><button type="button" class="btn2" data-add="${k}">+ Ajouter</button></div>${D.map(one).join('')}</div>`}).join('')}
function renderDocsFlat(){const L=draft.docs||[];$('fDocs').innerHTML=L.length?L.map((d,i)=>`<div class="doc"><span class="dn">${esc(d.name||'Document')}<small>${/pdf/.test(d.type)?'PDF':'Photo'}${d.at?' · ajouté le '+dd(d.at.slice(0,10)):''}</small></span><button type="button" class="btn2" data-a="voir" data-i="${i}">Voir</button><button type="button" class="del" data-a="ret" data-i="${i}">Retirer</button></div>`).join(''):'<p class="small mute" style="margin:0 0 8px">Aucun document joint.</p>'}
async function uploadDoc(f){if(!assets)throw{code:'no_assets'};const r=await assets.upload(f);return{id:r.id,name:f.name,type:r.contentType||f.type,size:r.sizeBytes||f.size,at:new Date().toISOString()}}
async function attachToForm(f,kind){kind=kind||'aem';const auto=kind==='auto';const msg=$('fDocMsg');msg.innerHTML='<span class="spin"></span>Envoi du fichier…';
  let d;try{d=await uploadDoc(f)}catch(e){msg.textContent=e&&e.code==='no_assets'?'Joindre un fichier n\'est pas possible ici.':'Le fichier n\'a pas pu être envoyé'+(e&&e.message?' : '+e.message:'.');return}
  if(!auto)d.kind=kind;Object.assign(draft,readForm());(draft.docs??=[]).push(d);(draft._new??=[]).push(d.id);renderDocs();snap();
  if(auto){msg.textContent='Document joint. Pense à enregistrer.';return}
  if(kind!=='aem'){msg.textContent=KINDS.find(x=>x[0]===kind)[1]+' joint. Pense à enregistrer.';return}
  if(!sample){msg.textContent='Fichier joint. Pense à cocher « AEM reçue » et à enregistrer.';return}
  msg.innerHTML='<span class="spin"></span>Lecture de l\'AEM…';
  try{const L=await readDoc(f);const a=L.find(x=>x.type==='aem')||L[0];if(!a){msg.textContent='Fichier joint, mais rien de lisible : complète à la main.';return}
    const old={h:$('fH').value,b:$('fB').value};const H0=+a.heures||(+a.cachets||0)*12,keep=!!(draft.id||$('fEmp').value)&&$('fDeb').value;
    if(!keep){if(a.debut)$('fDeb').value=a.debut;if(a.fin||a.debut)$('fFin').value=a.fin||a.debut}
    let H=H0,B=+a.brut||0,J=+a.jours||0;
    if(a.type==='aem'&&a.debut){draft.decl=(draft.decl||[]).filter(r=>!(r.src==='aem'&&r.d===a.debut&&r.f===(a.fin||a.debut))&&r.src!=='identique');draft.decl.push({d:a.debut,f:a.fin||a.debut,src:'aem',h:H0,b:B,j:J,doc:d.id});draft.decl.sort((x,y)=>x.d.localeCompare(y.d));
      const A2=draft.decl.filter(r=>r.src==='aem');if(A2.length>1){H=A2.reduce((s,r)=>s+(+r.h||0),0);B=A2.reduce((s,r)=>s+(+r.b||0),0);J=A2.reduce((s,r)=>s+(+r.j||0),0)}}
    if(H)$('fH').value=H,$('fH').dataset.touched=1;if(J)$('fJ').value=J;if(B)$('fB').value=B;if(!$('fPoste').value&&a.poste)$('fPoste').value=a.poste;if(!$('fEmp').value&&a.employeur)$('fEmp').value=matchEmp(a.employeur);
    if(a.type==='aem'){draft.statut='travaillee';for(const x of $('fSeg').children)x.setAttribute('aria-pressed',x.dataset.s==='travaillee');$('fAem').checked=true;$('wAem').hidden=false;$('wEmp').hidden=$('wNum').hidden=$('wPoste').hidden=$('wNuit').hidden=false}
    Object.assign(draft,readForm());snap();
    renderDecl();syncForm();const ch=[];if(old.h&&+old.h!==H&&H)ch.push(`heures ${old.h} → ${H}`);if(old.b&&+old.b!==B&&B)ch.push(`brut ${old.b} → ${B} €`);if(keep&&a.debut)ch.push('jours déclarés : '+(a.debut===(a.fin||a.debut)?dd(a.debut):dd(a.debut)+' au '+dd(a.fin)));
    msg.textContent=(a.type==='aem'?'AEM lue':'Document lu ('+a.type+')')+(L.length>1?` (${L.length} contrats dans le fichier, j'ai pris le premier)`:'')+(ch.length?' : '+ch.join(', '):'')+'. Vérifie puis enregistre.'}
  catch(e){msg.textContent='Fichier joint, mais lecture impossible'+(e&&e.code==='rate_limited'?' (trop de demandes, réessaie plus tard)':'')+'. Complète à la main.'}}
async function openViewer(d,back){openSheet(`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><button class="btn2" id="vBack">‹ Retour</button><a class="btn2" id="vOpen" href="#" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:10px;text-decoration:none;font-weight:600">Ouvrir à part</a></div><h2 style="font-size:20px;overflow-wrap:anywhere">${esc(d.name||'Document')}</h2><div id="vBody"><p class="small"><span class="spin"></span>Chargement…</p></div>`);
  $('vBack').onclick=()=>back?back():closeSheet();
  const body=$('vBody'),B=await Local.blob(d.id);if(!B){body.innerHTML='<p>Ce fichier n\'est pas sur cet appareil. Il était peut-être absent de la sauvegarde importée.</p>';$('vOpen')&&$('vOpen').remove();return}const url=URL.createObjectURL(B);setTimeout(()=>URL.revokeObjectURL(url),600000);if($('vOpen'))$('vOpen').href=url;
  try{if(/pdf/.test(d.type)){const doc=await ouvrirPdf(B);body.innerHTML='';const W=body.clientWidth||340;
      const P0=Math.min(+d.page||1,doc.numPages),ord=[P0,...Array.from({length:Math.min(doc.numPages,12)},(_,j)=>j+1).filter(j=>j!==P0)];
      if(P0>1)body.insertAdjacentHTML('beforeend',`<p class="small mute">Page ${P0} (celle de cette presta) en premier, puis les autres.</p>`);
      for(const i of ord){const pg=await doc.getPage(i);const v0=pg.getViewport({scale:1}),sc=Math.min(3,W/v0.width*(devicePixelRatio||1));const vp=pg.getViewport({scale:sc});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;c.className='pg';body.appendChild(c);await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise}
      if(doc.numPages>12)body.insertAdjacentHTML('beforeend','<p class="small mute">Seules les 12 premières pages sont affichées : ouvre-le à part pour le reste.</p>')}
    else{body.innerHTML='';const im=new Image();im.className='pg';im.alt=d.name||'';im.src=url;body.appendChild(im)}}
  catch(e){body.innerHTML='<p>Aperçu impossible ici. Utilise « Ouvrir à part ».</p>'}}
function readForm(){return{employeur:$('fEmp').value.trim(),titre:$('fTit').value.trim(),debut:$('fDeb').value,fin:$('fFin').value||$('fDeb').value,jours:+$('fJ').value||0,heures:+$('fH').value||0,brut:calc($('fB').value)||0,poste:$('fPoste').value.trim(),aem:$('fAem').checked,nuit:$('fNuit').checked,docs:(draft&&draft.docs)||[],decl:(draft&&draft.decl)||[],note:$('fNote').value.trim()}}

function openDay(k){const ev=dayMap(pd(k).getFullYear(),pd(k).getMonth())[k]||[],d=pd(k);
  openSheet(`<h2>${['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'][d.getDay()]} ${d.getDate()} ${MOISL[d.getMonth()]}</h2>${(()=>{const o=declOn(k).filter(m=>!workDays(m).includes(k));return o.length?`<p class="dnote"><i class="ddot out"></i> Jour déclaré pour ${o.map(m=>`<b>${esc(m.employeur)}</b>${m.titre?' ('+esc(m.titre)+')':''}, presta du ${dd(m.debut)} au ${dd(m.fin||m.debut)}`).join(' ; ')}. Il est en dehors des jours bloqués.</p>`:''})()}<div class="list" id="dl">${ev.length?ev.map(rowHTML).join(''):'<p class="mute">Journée libre.</p>'}</div><div class="fbtn"><button class="btn2" id="dInd">Marquer indispo</button><button class="btn" id="dAdd">+ Presta ce jour</button></div>`);
  $('dAdd').onclick=()=>openForm({debut:k,fin:k,statut:pd(k)<today()?'travaillee':'confirmee'});
  $('dInd').onclick=()=>openForm({debut:k,fin:k,statut:'indispo'});
  $('dl').onclick=e=>{const b=e.target.closest('[data-id]');if(b)openForm(M.find(m=>m.id===b.dataset.id))}}

document.addEventListener('click',e=>{const r=e.target.closest('main [data-id]');if(r){openForm(M.find(m=>m.id===r.dataset.id));return}const d=e.target.closest('[data-day]');if(d)openDay(d.dataset.day);const f=e.target.closest('[data-f]');if(f){filt=f.dataset.f;renderList()}});
$('prevM').onclick=()=>{cur=new Date(cur.getFullYear(),cur.getMonth()-1,1);renderCal();snap()};
$('nextM').onclick=()=>{cur=new Date(cur.getFullYear(),cur.getMonth()+1,1);renderCal();snap()};
$('todayM').onclick=()=>{const t=today();cur=new Date(t.getFullYear(),t.getMonth(),1);renderCal();snap()};
$('calModes').onclick=e=>{const b=e.target.closest('[data-cm]');if(!b)return;calMode=b.dataset.cm;dispo=calMode==='dispo';for(const x of $('calModes').querySelectorAll('[data-cm]'))x.setAttribute('aria-pressed',x===b);renderCal();snap()};
$('addAg').onclick=()=>openForm({});$('addFT').onclick=()=>openFT({});$('addMan').onclick=()=>openForm({statut:'travaillee'});
$('q').oninput=renderList;

/* ---------- employer matching ---------- */
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\b(SAS|SARL|EURL|SA|SASU|STE|SOCIETE)\b/g,'').replace(/[^A-Z0-9]/g,'');
function lev(a,b){const d=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return d[b.length]}
function matchEmp(name){const n=norm(name);if(!n)return name;const al=Object.entries(AL).find(([k])=>norm(k)===n);if(al)return al[1];let best=null,bs=0;for(const e of employers()){const m=norm(e);if(!m)continue;let s=m===n?1:(m.length>3&&n.length>3&&(m.includes(n)||n.includes(m)))?.9:1-lev(m,n)/Math.max(m.length,n.length);if(s>bs){bs=s;best=e}}return bs>=.75?best:name.toUpperCase()}

/* ---------- data ---------- */
let _pdfP=null;
function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>ko(new Error('script'));document.head.appendChild(s)})}
function ensurePdf(){if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);if(!_pdfP)_pdfP=(async()=>{await loadScript('vendor/pdf.min.js');window.pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';return window.pdfjsLib})().catch(e=>{_pdfP=null;throw e});return _pdfP}
async function ouvrirPdf(blob){const lib=await ensurePdf();return lib.getDocument({data:await blob.arrayBuffer(),isEvalSupported:false,standardFontDataUrl:'vendor/standard_fonts/'}).promise}
async function saveM(m){const r=Object.assign({},m);const id=r.id||(db?db.collection('missions').doc().id:'off-'+Date.now().toString(36)+Math.random().toString(36).slice(2,7));delete r.id;delete r._new;delete r._removed;delete r._cf;delete r._fin;delete r._declOpen;delete r._declAdding;delete r._pending;r.maj=new Date().toISOString();
  if(!db){toast('Stockage indisponible sur cet appareil.');return false}
  try{await db.doc('missions/'+id).set(r);return id}catch(e){console.warn(e);toast('Pas pu enregistrer sur cet appareil : la mémoire est peut-être pleine.');return false}}
async function delM(id,direct){const m=M.find(x=>x.id===id);try{if(m&&!direct){const c=JSON.parse(JSON.stringify(m));await jeter({quoi:'presta',m:c})}await db.doc('missions/'+id).delete();if(m&&!direct)toast('Mis à la corbeille (en bas de Documents).');if(direct)for(const d of (m&&m.docs)||[])await assets.delete(d.id)}catch(e){toast('Pas pu supprimer.')}}
let setT;function saveS(){clearTimeout(setT);setT=setTimeout(async()=>{if(!db)return;try{await db.doc('config/settings').set({anniv:S.anniv,annivPrev:S.annivPrev||'',annivNext:S.annivNext||'',objectif:+S.objectif||507,hj:+S.hj||8,tj:+S.tj||250,gshow:gShow(),perso:S.perso||{mode:'none'}})}catch(e){toast('Réglages non enregistrés.')}},600)}
$('sAnniv').onchange=()=>{S.anniv=$('sAnniv').value;saveS();renderHdr()};
$('sPrev').onchange=()=>{S.annivPrev=$('sPrev').value;saveS()};
$('sNext').onchange=()=>{S.annivNext=$('sNext').value;saveS()};
$('sObj').oninput=()=>{S.objectif=+$('sObj').value||507;saveS()};
const setPerso=()=>{S.perso={mode:$('sPerso').value,k:+$('sPersoK').value||-1,h:+$('sPersoH').value||0};$('sPersoW1').hidden=S.perso.mode!=='per';$('sPersoW2').hidden=S.perso.mode!=='h';saveS();renderHome()};
$('sPerso').onchange=setPerso;$('sPersoK').onchange=setPerso;$('sPersoH').oninput=setPerso;
$('sHj').oninput=()=>{S.hj=+$('sHj').value||8;saveS()};$('sTj').oninput=()=>{S.tj=+$('sTj').value||250;saveS()};
function toast(t){const n=$('loadnote');n.textContent=t;n.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>{if(loaded)n.style.display='none'},5000)}

/* ---------- AEM import ---------- */
$('addAem').onclick=()=>$('file').click();
$('file').onchange=()=>{const f=[...$('file').files];$('file').value='';if(f.length)importFiles(f)};
const drop=$('drop');['dragover','dragenter'].forEach(x=>drop.addEventListener(x,e=>{e.preventDefault();drop.classList.add('on')}));['dragleave','drop'].forEach(x=>drop.addEventListener(x,e=>{e.preventDefault();drop.classList.remove('on')}));
drop.addEventListener('drop',e=>{const f=[...e.dataTransfer.files].filter(x=>/pdf|image/.test(x.type));if(f.length)importFiles(f)});

async function lire(f){if(!/pdf/.test(f.type)&&!/\.pdf$/i.test(f.name||''))return{type:Lecture.typeDe(f.name,''),docs:[],texte:'',vide:true};const doc=await ouvrirPdf(f);try{return await Lecture.lirePdf(doc,f.name)}finally{doc.destroy()}}


async function readDoc(f){const r=await lire(f);return r.type==='aem'?r.docs:[]}
async function importFiles(files){
  if(!sample){openSheet(`<h2>Lecture automatique indisponible</h2><p>La lecture des AEM ne marche pas ici. Utilise la saisie à la main.</p><div class="fbtn"><button class="btn" id="okc">D'accord</button></div>`);$('okc').onclick=()=>{closeSheet();openForm({statut:'travaillee'})};return}
  openSheet(`<h2>Lecture des documents</h2><div id="impLog"></div>`);const log=t=>{const p=document.createElement('p');p.className='small';p.innerHTML=t;$('impLog').appendChild(p);return p};
  const found=[];
  for(const f of files){const p=log(`<span class="spin"></span>${esc(f.name)}`);
    try{const list=await readDoc(f);let doc=null;if(list.length&&assets){try{doc=await uploadDoc(f)}catch(_){}}
      for(const a of list){a.doc=doc&&Object.assign({},doc,{kind:a.type==='bulletin'?'bp':a.type==='contrat'?'ctt':'aem'});if(a.numero&&found.some(x=>x.numero===a.numero))continue;if(found.some(x=>x.debut===a.debut&&x.fin===a.fin&&norm(x.employeur)===norm(a.employeur)))continue;a.src=f.name;found.push(a)}
      p.textContent=`${f.name} : ${list.length?list.length+' trouvée(s)':'rien de lisible'}`}
    catch(e){p.textContent=`${f.name} : lecture impossible${e&&e.code==='rate_limited'?' (trop de demandes, réessaie dans un moment)':e&&e.code==='not_granted'?' (autorisation refusée)':''}`;if(e&&(e.code==='rate_limited'||e.code==='not_granted'))break}}
  if(!found.length){log('Aucune donnée trouvée. Tu peux saisir à la main.');$('impLog').insertAdjacentHTML('beforeend',`<div class="fbtn"><button class="btn2" id="ic">Fermer</button><button class="btn" id="im">Saisie à la main</button></div>`);$('ic').onclick=closeSheet;$('im').onclick=()=>openForm({statut:'travaillee'});return}
  reviewImport(found)}

function findMatch(a){const ad=pd(a.debut),af=pd(a.fin||a.debut),ne=norm(matchEmp(a.employeur));
  const L=M.filter(m=>!NW(m)&&pd(m.debut)<=af&&pd(m.fin||m.debut)>=ad);return L.find(m=>norm(m.employeur)===ne)||L.find(m=>empSame(m.employeur,a.employeur))}
function reviewImport(list){const items=list.map(a=>{const emp=matchEmp(a.employeur||'');const mt=findMatch({...a,employeur:emp});return{a:{employeur:emp,debut:a.debut,fin:a.fin||a.debut,heures:+a.heures||(+a.cachets||0)*12||0,jours:+a.jours||0,brut:+a.brut||0,poste:a.poste||'',type:a.type||'aem',doc:a.doc||null},mt,on:true}});
  openSheet(`<h2>Vérifie avant d'enregistrer</h2><p class="small mute">Corrige si besoin. Les AEM passent en « Travaillée · AEM reçue ».</p><div id="imps">${items.map((it,i)=>{const a=it.a,m=it.mt;return `<div class="imp" data-i="${i}"><div class="tag">${m?`Met à jour : ${esc(m.employeur)} du ${dd(m.debut)} (${num(m.heures)} h → ${num(a.heures)} h)`:'Nouveau contrat'}${a.type!=='aem'?' · '+esc(a.type)+' (pas une AEM)':''}</div>
    <label class="check" style="min-height:32px"><input type="checkbox" class="iOn" checked> Enregistrer</label>
    <div class="fld"><label>Employeur</label><input class="iEmp" value="${esc(a.employeur)}"></div>
    <div class="f2 fld"><div><label>${m?'Déclaré du':'Début'}</label><input type="date" class="iDeb" value="${esc(a.debut)}"></div><div><label>${m?'au':'Fin'}</label><input type="date" class="iFin" value="${esc(a.fin)}"></div></div>${m?`<p class="small mute" style="margin:-4px 0 8px">Les jours travaillés de la presta (${esc(rangesTxt(workDays(m)))}) ne changent pas.</p>`:''}
    <div class="f3"><div><label>Jours</label><input type="number" class="iJ" value="${esc(a.jours)}"></div><div><label>Heures</label><input type="number" class="iH" value="${esc(a.heures)}"></div><div><label>Brut €</label><input type="number" class="iB" step="0.01" value="${esc(a.brut)}"></div></div></div>`}).join('')}</div>
    <p class="small" id="iMsg"></p><div class="fbtn"><button class="btn2" id="iCancel">Annuler</button><button class="btn" id="iSave">Enregistrer</button></div>`);
  $('iCancel').onclick=closeSheet;
  $('iSave').onclick=async()=>{$('iSave').disabled=true;let n=0,bad=0;
    for(const el of document.querySelectorAll('#imps .imp')){const it=items[+el.dataset.i];if(!el.querySelector('.iOn').checked)continue;const q=c=>el.querySelector(c).value;
      const base=it.mt?Object.assign({},it.mt):{note:'Ajouté depuis '+(it.a.type==='aem'?'une AEM':'un '+it.a.type)};
      const D=q('.iDeb'),F=q('.iFin')||D,isA=it.a.type==='aem';let hh=+q('.iH')||0,bb=+q('.iB')||0,jj=+q('.iJ')||0;
      const r=Object.assign(base,{employeur:matchEmp(q('.iEmp').trim()),statut:'travaillee',aem:isA?true:!!(it.mt&&it.mt.aem)});
      if(!it.mt){r.debut=D;r.fin=F}
      if(isA&&D){r.decl=(r.decl||[]).filter(x=>!(x.src==='aem'&&x.d===D&&x.f===F)&&x.src!=='identique');r.decl.push({d:D,f:F,src:'aem',h:hh,b:bb,j:jj,doc:it.a.doc?it.a.doc.id:null});r.decl.sort((x,y)=>x.d.localeCompare(y.d));const A2=r.decl.filter(x=>x.src==='aem');if(A2.length>1){hh=A2.reduce((s,x)=>s+(+x.h||0),0);bb=A2.reduce((s,x)=>s+(+x.b||0),0);jj=A2.reduce((s,x)=>s+(+x.j||0),0)}}
      Object.assign(r,{heures:hh,brut:bb,jours:jj});
      if(!r.poste&&it.a.poste)r.poste=it.a.poste;
      if(it.a.doc){r.docs=[...(r.docs||[])];if(!r.docs.some(x=>x.id===it.a.doc.id))r.docs.push(it.a.doc)}
      (await saveM(r))?n++:bad++}
    if(bad){$('iMsg').textContent=`${n} enregistré(s), ${bad} en échec.`;$('iSave').disabled=false}else{closeSheet(true);toast(n+' contrat(s) enregistré(s).')}}}

/* ---------- exports ---------- */
async function save(filename,data){if(!downloads){$('exMsg').textContent='Le téléchargement n\'est pas disponible ici.';return}try{await downloads.save({filename,data});$('exMsg').textContent='Fichier prêt : '+filename}catch(e){$('exMsg').textContent='Téléchargement annulé.'}}
$('exIcs').onclick=()=>{const t=today(),ev=M.filter(m=>m.statut!=='ft'&&pd(m.fin||m.debut)>=t);const f=s=>s.replace(/-/g,'');const nx=s=>{const d=pd(s);d.setDate(d.getDate()+1);return iso(d).replace(/-/g,'')};const e=s=>String(s||'').replace(/[\\,;]/g,x=>'\\'+x).replace(/\n/g,'\\n');
  const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mon intermittence//FR',...ev.flatMap(m=>['BEGIN:VEVENT','UID:'+m.id+'@intermittence','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;VALUE=DATE:'+f(m.debut),'DTEND;VALUE=DATE:'+nx(m.fin||m.debut),'SUMMARY:'+e((m.employeur||STAT[m.statut])+(m.nuit?' (nuit)':'')+(m.statut==='option'?' (option)':m.statut==='indispo'?' (indispo)':'')),'DESCRIPTION:'+e([STAT[m.statut],m.heures?m.heures+' h':'',m.brut?m.brut+' € brut':'',m.note].filter(Boolean).join(' · ')),'END:VEVENT']),'END:VCALENDAR'].join('\r\n');
  save('prestas.ics',out)};
$('exCsv').onclick=()=>{const c=s=>'"'+String(s??'').replace(/"/g,'""')+'"';const rows=[['Début','Fin','Employeur','Statut','AEM reçue','Jours','Heures','Brut','Poste','Note'],...[...M].sort((a,b)=>a.debut.localeCompare(b.debut)).map(m=>[m.debut,m.fin,m.employeur,STAT[m.statut],m.aem?'oui':'non',m.jours,m.heures,String(m.brut||0).replace('.',','),m.poste,m.note])];save('contrats.csv','\ufeff'+rows.map(r=>r.map(c).join(';')).join('\r\n'))};

function loadZip(){return Promise.resolve(window.JSZip)}
const safe=s=>String(s||'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/\s+/g,' ').trim().replace(/^\.+/,'').slice(0,80)||'Sans nom';
$('dlZip').onclick=async()=>{const p=period(),msg=$('dlMsg'),btn=$('dlZip');if(!p)return;
  if(!downloads){msg.textContent='Le téléchargement n\'est pas disponible ici.';return}
  const list=M.filter(m=>m.statut!=='indispo'&&inPer(m,p)).sort((a,b)=>a.debut.localeCompare(b.debut));
  const withDocs=list.filter(m=>(m.docs||[]).length);if(!withDocs.length){msg.textContent='Aucun document joint sur cette période.';return}
  btn.disabled=true;msg.innerHTML='<span class="spin"></span>Préparation…';
  try{const JSZip=await loadZip();const zip=new JSZip(),root=zip.folder(safe(p.name)),used=new Set(),seenId=new Set();let n=0,fail=0;const total=withDocs.reduce((s,m)=>s+m.docs.length,0);
    for(const m of withDocs){const f=pd(m.fin||m.debut),mdir=f.getFullYear()+'/'+pad(f.getMonth()+1)+' - '+MOISL[f.getMonth()],edir=safe(m.employeur);
      for(const d of m.docs){const sk=mdir+'/'+edir+'/'+d.id;if(seenId.has(sk))continue;seenId.add(sk);msg.innerHTML=`<span class="spin"></span>Document ${n+fail+1} sur ${total}…`;
        try{const b=await Local.blob(d.id);if(!b)throw 0;
          let nm=safe(d.name||('document'+(/pdf/.test(d.type)?'.pdf':'.jpg')));const base=mdir+'/'+edir+'/';let k=nm,i=2;while(used.has(base+k)){k=nm.replace(/(\.[^.]*)?$/,` (${i++})$1`)}used.add(base+k);
          root.file(base+k,b);n++}catch(_){fail++}}}
    const c=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
    root.file('Récapitulatif.csv','\ufeff'+[['Début','Fin','Employeur','Statut','AEM reçue','Jours','Heures','Brut','Documents'],...list.map(m=>[m.debut,m.fin,m.employeur,STAT[m.statut],m.aem?'oui':'non',m.jours,m.heures,String(m.brut||0).replace('.',','),(m.docs||[]).length])].map(r=>r.map(c).join(';')).join('\r\n'));
    const miss=list.filter(m=>!(m.docs||[]).length);if(miss.length)root.file('Documents manquants.txt',miss.map(m=>`${dd(m.debut)}${m.fin&&m.fin!==m.debut?' au '+dd(m.fin):''} ${pd(m.debut).getFullYear()} · ${m.employeur||''} · ${STAT[m.statut]}`).join('\r\n'));
    msg.innerHTML='<span class="spin"></span>Création du dossier…';
    const blob=await zip.generateAsync({type:'blob'});
    try{await downloads.save({filename:safe(p.name)+'.zip',data:blob});msg.textContent=`Dossier prêt : ${n} document${n>1?'s':''}`+(fail?`, ${fail} n'ont pas pu être ajoutés.`:'.')+(miss.length?` ${miss.length} presta(s) sans document, listées dans le dossier.`:'')}
    catch(e){msg.textContent=e&&e.code==='declined'?'Téléchargement annulé.':e&&e.code==='host_unavailable'?'L\'appli ne peut pas enregistrer de fichier ici : ouvre-la dans un navigateur ou sur ordinateur.':e&&e.code==='too_large'?'Le dossier est trop gros : essaie une période plus courte.':'Téléchargement impossible.'}}
  catch(e){msg.textContent='Le dossier n\'a pas pu être créé. Réessaie.'}
  btn.disabled=false};

/* ---------- hot reload state ---------- */
function snap(){window.claude?.hot?.snapshot?.(()=>({view,per,calMode,cur:iso(cur),draft:draft&&!$('sheet').hidden?draft:null}))}
function boot(d){d=d||{};if(d.cur)cur=pd(d.cur);if(d.per!=null&&/^-?\d$/.test(String(d.per)))per=String(d.per);if(d.calMode){calMode=d.calMode;dispo=calMode==='dispo';setTimeout(()=>{for(const x of $('calModes').querySelectorAll('[data-cm]'))x.setAttribute('aria-pressed',x.dataset.cm===calMode)},0)}const h=location.hash.slice(1);go(d.view||($('v-'+h)?h:'accueil'));if(d.draft)setTimeout(()=>d.draft.statut==='ft'?openFT(d.draft):openForm(d.draft),300)}

/* ---------- onglet Documents (nouveau) ---------- */
const DT={aem:'AEM',bp:'Bulletin de paie',ctt:'Contrat',cs:'Congés spectacles',ft:'France Travail',autre:'Autre'};
const DTS={aem:'AEM',bp:'Bulletin',ctt:'Contrat',cs:'Congés',ft:'France Travail',autre:'Autre'};
let dFilt='tous';
const ovl=(a1,b1,a2,b2)=>pd(a1)<=pd(b2)&&pd(b1)>=pd(a2);
const minD=(a,b)=>!a?b:!b?a:(a<b?a:b),maxD=(a,b)=>!a?b:!b?a:(a>b?a:b);

function openAddDocs(){
  openSheet(`<h2>Ajouter des documents</h2><p class="small mute">Tu peux en choisir plusieurs. Les AEM et les relevés France Travail en PDF sont lus sur cet appareil. Les contrats, bulletins et congés spectacles sont seulement joints à la bonne presta. Photos et scans : joints aussi, chiffres à recopier.</p>
  <button class="btn" id="adPick" style="width:100%">Choisir des fichiers (PDF, photos ou .zip)</button><input type="file" id="adFile" accept="application/pdf,image/*,.zip,application/zip" multiple hidden><button class="btn2" id="adDir" style="width:100%;margin-top:8px">Choisir un dossier entier (sur ordinateur)</button><input type="file" id="adDirIn" webkitdirectory multiple hidden>
  <div id="adDrop" class="addrop">Ou dépose tes fichiers ici</div>
  <div class="fbtn"><button class="btn2" id="adMan">Saisie à la main</button><button class="btn2" id="adX">Fermer</button></div>`);
  $('adPick').onclick=()=>$('adFile').click();$('adX').onclick=()=>closeSheet();$('adMan').onclick=()=>openForm({statut:'travaillee'});
  $('adFile').onchange=()=>{const f=[...$('adFile').files];$('adFile').value='';if(f.length)analyse(f)};
  $('adDir').onclick=()=>$('adDirIn').click();$('adDirIn').onchange=()=>{const f=[...$('adDirIn').files];$('adDirIn').value='';if(f.length)analyse(f)};
  const z=$('adDrop');['dragover','dragenter'].forEach(x=>z.addEventListener(x,e=>{e.preventDefault();z.classList.add('on')}));['dragleave','drop'].forEach(x=>z.addEventListener(x,e=>{e.preventDefault();z.classList.remove('on')}));
  z.addEventListener('drop',e=>{const f=[...e.dataTransfer.files];if(f.length)analyse(f)})}

const okType=f=>/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name)||/^image\//.test(f.type)||/\.(jpe?g|png|heic|webp)$/i.test(f.name);
async function expandFiles(files){const out=[],skip=[];for(const f of files){if(/\.zip$/i.test(f.name)||/zip/.test(f.type)){try{const JSZip=await loadZip();const z=await JSZip.loadAsync(f);
      for(const e of Object.values(z.files)){if(e.dir||/(^|\/)(__MACOSX|\.)/.test(e.name))continue;const nm=e.name.split('/').pop();if(!/\.(pdf|jpe?g|png|webp|heic)$/i.test(nm)){skip.push(nm);continue}
        const b=await e.async('blob');out.push(new File([b],nm,{type:/\.pdf$/i.test(nm)?'application/pdf':/\.png$/i.test(nm)?'image/png':/\.webp$/i.test(nm)?'image/webp':'image/jpeg'}))}}catch(_){skip.push(f.name+' (zip illisible)')}}
    else if(okType(f))out.push(/\.pdf$/i.test(f.name)&&!f.type?new File([f],f.name,{type:'application/pdf'}):f);else if(!/^\./.test(f.name))skip.push(f.name)}
  return{out,skip}}
async function analyse(files0){draft=null;
  if(!assets){openSheet(`<h2>Ajout impossible ici</h2><p>Joindre des fichiers n'est pas disponible ici.</p><div class="fbtn"><button class="btn" id="okc">D'accord</button></div>`);$('okc').onclick=()=>closeSheet();return}
  openSheet(`<h2>Analyse des documents</h2><div id="anLog"></div>`);const log=t=>{const p=document.createElement('p');p.className='small';p.innerHTML=t;$('anLog').appendChild(p);return p};
  const{out:files,skip}=await expandFiles(files0);if(skip.length)log(`Ignoré${skip.length>1?'s':''} (format non pris en charge) : ${skip.slice(0,6).map(esc).join(', ')}${skip.length>6?' et '+(skip.length-6)+' autres':''}. Seuls les PDF et les photos sont acceptés.`);
  const E=[],up=[];let nDup=0;
  for(const f of files){const p=log(`<span class="spin"></span>${esc(f.name)}`);let doc=null;await new Promise(r=>setTimeout(r,0));
    const same=M.find(m=>(m.docs||[]).some(d=>d.name===f.name&&+d.size===f.size));
    if(same){nDup++;p.textContent=`${f.name} : déjà dans l'appli (${same.statut==='ft'?'France Travail':same.employeur} du ${dd(same.debut)}), ignoré.`;continue}
    try{doc=await uploadDoc(f);up.push(doc.id)}catch(e){p.textContent=`${f.name} : envoi impossible${e&&e.code==='too_large'?' (fichier trop lourd)':e&&e.code==='quota_exceeded'?' (espace de stockage plein)':e&&e.code==='unsupported_type'?' (format refusé)':''}.`;continue}
    let lu=null,why='';try{lu=await lire(f);if(!lu.docs.length&&!lu.vide&&(lu.type==='aem'||!lu.type)){const x=await lireAem(f,'');if(x.docs.length)lu=Object.assign(x,{type:'aem'})}}catch(e){why=e&&e.name==='PasswordException'?' (PDF protégé par un mot de passe)':e&&/InvalidPDF/i.test(String(e.name))?' (PDF abîmé)':' (illisible)'}
    const list=lu?lu.docs:[];
    if(!list.length){let ty=(lu&&lu.type)||Lecture.typeDe(f.name,'')||'autre';if(ty==='ft')ty='autre';E.push({type:ty,doc,src:f.name,texte:lu?lu.texte:'',nonLu:ty==='aem',lisible:!!(lu&&!lu.vide)});
      p.textContent=`${f.name} : ${ty==='aem'?(lu&&lu.vide?'AEM scannée ou en photo':'AEM')+', chiffres à remplir à la main':ty==='autre'?'pas reconnu'+why+', à rattacher à la main':DTS[ty]}`;continue}
    const seen=new Set();for(const a of list){const k=a.type+'|'+(a.numero||'')+'|'+a.debut+'|'+a.fin+'|'+norm(a.employeur);if(seen.has(k))continue;seen.add(k);E.push(Object.assign(a,{doc,src:f.name}))}
    p.textContent=`${f.name} : ${[...seen].map(k=>DTS[k.split('|')[0]]).join(', ')}`}
  if(!E.length){log(nDup===files.length?'Tous ces documents sont déjà dans l\'appli : rien à ajouter.':'Aucun fichier n\'a pu être ajouté.');$('anLog').insertAdjacentHTML('beforeend',`<div class="fbtn"><button class="btn2" id="ic">Fermer</button></div>`);$('ic').onclick=()=>closeSheet();return}
  /* contrats, bulletins, congés : aucun montant lu, on cherche seulement la presta dont ils citent l'employeur et les dates */
  const connues=[...M.filter(m=>!NW(m)),...E.filter(e=>e.type==='aem'&&e.debut).map(e=>({employeur:matchEmp(e.employeur),debut:e.debut,fin:e.fin||e.debut}))];
  for(const e of E)if(!e.debut&&e.type!=='autre'){const r=Lecture.retrouve(e.src,e.texte,connues,A);if(r){e.employeur=r.employeur;e.debut=r.debut;e.fin=r.fin||r.debut}delete e.texte}
  review(group(E),up)}

function empSame(a,b){const x=norm(a),y=norm(b);if(!x||!y)return false;if(x===y)return true;const s=x.length<y.length?x:y,l=s===x?y:x;return s.length>=4&&l.startsWith(s)}
function group(E){const G=[],rest=[];
  for(const e of E){
    if(e.type==='ft'&&e.debut){const mo=(e.fin||e.debut).slice(0,7);let g=G.find(x=>x.kind==='ft'&&x.mo===mo);
      if(!g){g={kind:'ft',mo,target:M.find(m=>m.statut==='ft'&&(m.fin||m.debut||'').slice(0,7)===mo)||null,items:[]};G.push(g)}
      g.items.push(e);continue}
    if(e.type!=='aem'||!e.debut){rest.push(e);continue}
    const emp=matchEmp(e.employeur||''),fin=e.fin||e.debut;e.emp=emp;
    const mt=findMatch({employeur:emp,debut:e.debut,fin});
    let g=mt&&G.find(x=>x.target&&x.target.id===mt.id);
    if(!g){g={kind:'presta',target:mt||null,emp:mt?mt.employeur:emp,debut:e.debut,fin,items:[]};G.push(g)}
    g.items.push(e)}
  for(const e of rest){
    if(!e.debut||e.type==='autre'||e.type==='ft'){G.push({kind:'presta',items:[e],target:null,orphan:true});continue}
    const emp=matchEmp(e.employeur||''),fin=e.fin||e.debut;e.emp=emp;
    const byDate=G.filter(x=>x.kind==='presta'&&!x.orphan&&ovl(x.target?x.target.debut:x.debut,x.target?(x.target.fin||x.target.debut):x.fin,e.debut,fin));
    let gs=byDate.filter(x=>empSame(x.emp,emp));if(!gs.length&&!norm(emp)&&byDate.length===1)gs=byDate;
    if(0)G.filter(x=>x.kind==='presta'&&!x.orphan&&(!emp||norm(x.emp)===norm(emp))&&ovl(x.target?x.target.debut:x.debut,x.target?(x.target.fin||x.target.debut):x.fin,e.debut,fin));
    if(gs.length){const inside=gs.filter(x=>x.debut>=e.debut&&x.fin<=fin);const best=gs.find(x=>e.debut>=x.debut&&fin<=x.fin);
      if(best)best.items.push(e);else(inside.length?inside:gs).forEach(x=>x.items.push(e));continue}
    const mt=findMatch({employeur:emp,debut:e.debut,fin});
    let g=mt&&G.find(x=>x.target&&x.target.id===mt.id);
    if(!g&&mt){g={kind:'presta',target:mt,emp:mt.employeur,debut:mt.debut,fin:mt.fin||mt.debut,items:[]};G.push(g)}
    if(g)g.items.push(e);else G.push({kind:'presta',items:[e],target:null,orphan:true,docOnly:true})}
  for(const g of G)prefill(g);
  return G.sort((a,b)=>(a.orphan?1:0)-(b.orphan?1:0)||(a.debut||a.mo||'').localeCompare(b.debut||b.mo||''))}

function isDupItem(g,e){const t=g.target;if(!t)return false;
  if(e.type==='aem'&&!e.nonLu)return(t.decl||[]).some(x=>x.src==='aem'&&x.d===e.debut&&x.f===(e.fin||e.debut)&&Math.abs((+x.h||0)-(+e.heures||0))<.01&&Math.abs((+x.b||0)-(+e.brut||0))<.01);
  if(g.kind==='ft')return hasKind(t,'ft')||(t.docs||[]).length>0&&Math.abs((+t.net||0)-(+e.net||0))<.01&&Math.abs((+t.brut||0)-(+e.brut||0))<.01;
  return (t.docs||[]).some(d=>e.doc&&(d.id===e.doc.id||(d.name===e.doc.name&&+d.size===+e.doc.size)))}
function prefill(g){g.dup=g.items.map(e=>isDupItem(g,e));g.on=g.dup.map(d=>!d);g.allDup=g.dup.every(Boolean);g.types=g.items.map(e=>e.type);
  if(g.kind==='ft'){const e=g.items.find(x=>x.jours||x.brut||x.net)||g.items[0],t=g.target||{};
    g.v={debut:e.debut||t.debut||g.mo+'-01',fin:e.fin||t.fin||'',jours:+e.jours||+t.jours||0,brut:+e.brut||+t.brut||0,net:+e.net||+t.net||0,paye:e.paye||t.paye||''};return}
  const t=g.target,A=g.items.filter(x=>x.type==='aem'),S=A.filter(x=>!x.nonLu);
  const dj=t&&S.length?(t.decl||[]).filter(x=>x.src==='aem'&&x.h!=null&&!S.some(e=>x.d===e.debut&&(x.f||x.d)===(e.fin||e.debut))):[],dk={heures:'h',jours:'j',brut:'b'};g.dj={h:0,j:0,b:0};for(const x of dj)for(const k of['h','j','b'])g.dj[k]+= +x[k]||0;
  const sum=k=>S.reduce((s,x)=>s+(+x[k]||0),0)+(g.dj[dk[k]]||0);
  g.v={titre:(t&&t.titre)||'',employeur:t?t.employeur:(g.emp||''),debut:t?t.debut:(g.debut||''),fin:t?(t.fin||t.debut):(g.fin||''),
    jours:S.length?sum('jours'):(t?+t.jours||0:0),heures:S.length?sum('heures'):(t?+t.heures||0:0),brut:S.length?sum('brut'):(t?+t.brut||0:0),
    poste:(t&&t.poste)||(g.items.find(x=>x.poste)||{}).poste||''};
  g.changes=!!S.length;g.warn=aemWarn(g)}
function aemWarn(g){const v=g.v,W=[];if(!g.items.some(x=>x.type==='aem'))return W;if(g.items.some(x=>x.nonLu))W.push(g.items.some(x=>x.nonLu&&x.lisible)?'Présentation inconnue : montre à l\'appli où lire, ou recopie les chiffres':'AEM sans texte lisible (scan ou photo) : recopie les chiffres depuis l\'aperçu');
  if(!v.heures)W.push('Heures non lues');if(!v.brut)W.push('Salaire brut non lu');if(!v.jours)W.push('Jours non lus');
  if(v.debut&&v.fin&&v.fin<v.debut)W.push('La date de fin est avant la date d\'embauche');
  if(v.debut&&v.fin){const n=Math.round((pd(v.fin)-pd(v.debut))/864e5)+1;if(v.jours>n)W.push(`${v.jours} jours pour une période de ${n} jour${n>1?'s':''} ?`)}
  if(v.jours&&v.heures&&Math.abs(v.heures-v.jours*(+S.hj||8))>v.jours*4)W.push(`${num(v.heures)} h pour ${v.jours} jour${v.jours>1?'s':''} ?`);
  if(v.heures&&v.brut){const rates=M.filter(m=>m.statut==='travaillee'&&norm(m.employeur)===norm(v.employeur)&&m.heures>0&&m.brut>0).map(m=>m.brut/m.heures).sort((a,b)=>a-b);
    if(rates.length>=2){const med=rates[Math.floor(rates.length/2)],r=v.brut/v.heures;if(r>med*1.4||r<med*.6)W.push(`Taux inhabituel : ${eur(r*8)} / 8 h (d'habitude ${eur(med*8)})`)}}
  return W}

let SESS=new Map();
function candidates(g){const ref=g.items.find(x=>x.debut)||{},emp=(g.items.find(x=>x.employeur)||{}).employeur||'';const d=ref.debut?pd(ref.debut):null;
  const all=new Map();for(const m of M)if(!NW(m))all.set(m.id,m);for(const[id,m]of SESS)all.set(id,m);
  let L=[...all.values()];if(d)L=L.filter(m=>SESS.has(m.id)||Math.abs(pd(m.debut)-d)<120*864e5);
  const sc=m=>(SESS.has(m.id)?0:1)*2+(emp&&empSame(m.employeur,emp)?0:1);
  return L.sort((a,b)=>sc(a)-sc(b)||(d?Math.abs(pd(a.debut)-d)-Math.abs(pd(b.debut)-d):b.debut.localeCompare(a.debut))).slice(0,60)}

const PVC=new Map();
async function previewInto(el,d,pn){if(!el)return;if(!d){el.innerHTML='<span class="small mute">Pas d\'aperçu.</span>';return}pn=pn||1;const ck=d.id+'#'+pn;el.dataset.id=ck;
  const put=src=>{if(el.dataset.id===ck)el.innerHTML=(pn>1?`<span class="pvp">page ${pn}</span>`:'')+`<img src="${src}" alt="Aperçu du document">`};
  if(PVC.has(ck))return put(PVC.get(ck));
  const B=await Local.blob(d.id);if(!B){if(el.dataset.id===ck)el.innerHTML='<span class="small mute">Fichier absent de cet appareil.</span>';return}if(!/pdf/.test(d.type)){PVC.set(ck,URL.createObjectURL(B));return put(PVC.get(ck))}
  try{const doc=await ouvrirPdf(B);const pg=await doc.getPage(Math.min(pn,doc.numPages));const vp=pg.getViewport({scale:1.6});
    const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;const u=c.toDataURL('image/jpeg',.85);PVC.set(ck,u);put(u)}
  catch(_){if(el.dataset.id===ck)el.innerHTML='<span class="small mute">Aperçu indisponible : utilise « Voir ».</span>'}}
function review(G,up,retour){let i=0;const used=new Set();
  const finish=async(msg)=>{for(const id of up)if(!used.has(id))assets.delete(id).catch(()=>{});closeSheet(true);toast(msg);for(const g of G)g.items.forEach((e,k)=>{if(g.on[k]&&g.types[k]==='bp'&&e.doc&&used.has(e.doc.id))AVAL.add(e.doc.id)});setTimeout(analyserFond,400);if(retour)setTimeout(retour,150)};
  let saved=0,skipped=0;
  const show=()=>{if(i>=G.length)return finish(`${saved} carte(s) enregistrée(s)${skipped?', '+skipped+' ignorée(s)':''}.`);
    const g=G[i],v=g.v,isFT=g.kind==='ft';
    const head=isFT?(g.target?`Paiement France Travail déjà saisi · ${MOISL[+g.mo.slice(5)-1]} ${g.mo.slice(0,4)}`:`Nouveau paiement France Travail · ${MOISL[+g.mo.slice(5)-1]} ${g.mo.slice(0,4)}`)
      :g.orphan?'Document non rattaché':g.target?`Presta déjà dans ton planning · ${esc(STAT[g.target.statut]||'')}`:'Nouvelle presta';
    const nmOf=m=>`${SESS.has(m.id)?'★ ':''}${esc(m.employeur)}${m.titre?' – '+esc(m.titre):''} · ${dd(m.debut)}${m.fin&&m.fin!==m.debut?'→'+dd(m.fin):''} ${m.debut.slice(0,4)}`;
    const opts=isFT?'':`<div class="fld"><label>Rattacher à</label><select id="rT">${''}${g.docOnly&&!g.target?'<option value="__skip" selected>Choisis la presta à laquelle le joindre…</option>':''}<option value="">Nouvelle presta</option>${candidates(g).map(m=>`<option value="${esc(m.id)}" ${g.target&&g.target.id===m.id?'selected':''}>${nmOf(m)}</option>`).join('')}${g.orphan&&!g.docOnly?'<option value="__skip">Ne pas rattacher (ignorer)</option>':''}</select></div>`;
    openSheet(`<div class="rvtop"><span class="small mute">Carte ${i+1} / ${G.length}</span><button class="btn2" id="rTrust">Faire confiance : tout valider</button></div>
    <h2 style="margin-top:6px">${head}</h2>${g.warn&&g.warn.length?`<div class="rvwarn"><b>À vérifier</b>${g.warn.map(w=>'<div>• '+esc(w)+'</div>').join('')}</div>`:''}${g.allDup?'<p class="small" style="background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px">Ces documents semblent <b>déjà enregistrés</b> pour cette presta (mêmes dates et mêmes montants). Ils sont décochés : tu peux ignorer cette carte.</p>':g.dup.some(Boolean)?'<p class="small mute">Les documents marqués « déjà là » sont décochés.</p>':''}
    ${g.items.some(x=>x.nonLu&&x.lisible)?'<button type="button" class="btn2" id="rAp" style="width:100%;margin-bottom:8px">Montrer à l\'appli où lire</button>':''}<div class="rvprev"><div class="rvpt" id="rvTabs">${g.items.map((e,k)=>`<button type="button" data-pv="${k}" aria-pressed="${k===(g.pv??0)}">${DTS[g.types[k]]||'Doc'}${g.items.filter((x,j)=>g.types[j]===g.types[k]).length>1?' '+(g.items.slice(0,k+1).filter((x,j)=>g.types[j]===g.types[k]).length):''}</button>`).join('')}<button type="button" id="rvBig" class="rvbig">Agrandir</button></div><div class="rvpi" id="rvImg"><span class="small mute">Chargement…</span></div></div>
    <div class="rvdocs">${g.items.map((e,k)=>`<div class="rvd"><label class="check" style="min-height:32px;flex:none"><input type="checkbox" class="rOn" data-k="${k}" ${g.on[k]?'checked':''}></label><span class="dn">${esc(e.src)}${g.dup[k]?' <small class="mute">· déjà là</small>':''}</span><select class="rTy" data-k="${k}">${Object.entries(DT).map(([t,l])=>`<option value="${t}" ${g.types[k]===t?'selected':''}>${l}</option>`).join('')}</select><button type="button" class="btn2 rV" data-k="${k}">Voir</button></div>`).join('')}</div>
    ${opts}
    ${isFT?`<div class="f2 fld"><div><label>Période du</label><input type="date" id="rDeb" value="${esc(v.debut)}"></div><div><label>au</label><input type="date" id="rFin" value="${esc(v.fin)}"></div></div>
      <div class="f3 fld"><div><label>Jours</label><input type="number" id="rJ" value="${esc(v.jours)}"></div><div><label>Brut €</label><input type="number" step="0.01" id="rB" value="${esc(v.brut)}"></div><div><label>Net €</label><input type="number" step="0.01" id="rN" value="${esc(v.net)}"></div></div>
      <div class="fld"><label>Payé le</label><input type="date" id="rP" value="${esc(v.paye)}"></div>`
    :g.docOnly&&!g.target&&!g.wantNew?`<p class="small mute">Ce document ne remplit pas de presta : choisis ci-dessus celle à laquelle le joindre. Sans choix, il ne sera pas enregistré.</p>`:`<div id="rFields"><div class="fld"><label>Employeur</label><input id="rEmp" value="${esc(v.employeur)}"></div>
      <div class="fld"><label>Titre (facultatif)</label><input id="rTit" value="${esc(v.titre||'')}" placeholder="ex. Concert Zénith, salon ExCel London…" autocomplete="off"></div>
      <div class="f2 fld"><div><label>Début</label><input type="date" id="rDeb" value="${esc(v.debut)}"></div><div><label>Fin</label><input type="date" id="rFin" value="${esc(v.fin)}"></div></div>
      <div class="f3 fld"><div><label>Jours</label><input type="number" id="rJ" value="${esc(v.jours)}"></div><div><label>Heures</label><input type="number" id="rH" value="${esc(v.heures)}"></div><div><label>Brut €</label><input type="number" step="0.01" id="rB" value="${esc(v.brut)}"></div></div>
      ${g.target&&g.changes?`<p class="small mute" style="margin:-4px 0 8px">Avant : ${num(g.target.jours)} j · ${num(g.target.heures)} h · ${eur(g.target.brut)}. Les jours bloqués au planning ne changent pas.</p>`:''}</div>`}
    <p class="small" id="rMsg"></p>
    <div class="fbtn"><button class="btn2" id="rSkip">Ignorer</button><button class="btn" id="rOk">Valider${i<G.length-1?' et suivant':''}</button></div>`);
    const read=()=>{g.on=[...document.querySelectorAll('.rOn')].map(x=>x.checked);g.types=[...document.querySelectorAll('.rTy')].map(x=>x.value);const q=id=>$(id)?$(id).value:'';
      if(isFT)Object.assign(v,{debut:q('rDeb'),fin:q('rFin')||q('rDeb'),jours:+q('rJ')||0,brut:+q('rB')||0,net:+q('rN')||0,paye:q('rP')});
      else{const tv=q('rT');g.skip=tv==='__skip';if(g.docOnly&&tv===''&&!g.wantNew){g.wantNew=true;return true}if(!g.skip){const nt=tv?(M.find(m=>m.id===tv)||SESS.get(tv)||null):null;if((nt&&nt.id)!==(g.target&&g.target.id)){g.target=nt;g.orphan=false;if(nt)Object.assign(v,{employeur:nt.employeur,debut:nt.debut,fin:nt.fin||nt.debut});if(!g.changes&&nt)Object.assign(v,{jours:+nt.jours||0,heures:+nt.heures||0,brut:+nt.brut||0});return true}}
        Object.assign(v,{titre:q('rTit').trim(),employeur:q('rEmp'),debut:q('rDeb'),fin:q('rFin')||q('rDeb'),jours:+q('rJ')||0,heures:+q('rH')||0,brut:+q('rB')||0})}};
    if($('rT'))$('rT').onchange=()=>{if(read())show()};
    if($('rAp'))$('rAp').onclick=()=>{read();const it=g.items.find(x=>x.nonLu&&x.lisible);openApprendre(it.doc,'aem',{employeur:v.employeur||(g.target&&g.target.employeur)||'',debut:v.debut},e=>{if(e){Object.assign(it,e,{nonLu:false});if(!g.target){const mt=findMatch({employeur:matchEmp(e.employeur),debut:e.debut,fin:e.fin});if(mt){g.target=mt;g.orphan=false}g.emp=matchEmp(e.employeur);g.debut=e.debut;g.fin=e.fin}prefill(g)}show()})};
    document.querySelectorAll('.rV').forEach(b=>b.onclick=()=>{read();openViewer(g.items[+b.dataset.k].doc,show)});
    if(g.pv==null){const ai=g.items.findIndex((e,k)=>g.types[k]==='aem');g.pv=ai<0?0:ai}
    const loadPv=()=>{for(const b of $('rvTabs').querySelectorAll('[data-pv]'))b.setAttribute('aria-pressed',+b.dataset.pv===g.pv);const it=g.items[g.pv];previewInto($('rvImg'),it&&it.doc,it&&+it.page||1)};
    $('rvTabs').onclick=ev=>{const b=ev.target.closest('[data-pv]');if(b){g.pv=+b.dataset.pv;loadPv()}};
    $('rvBig').onclick=()=>{const el=$('rvImg');el.classList.toggle('big');$('rvBig').textContent=el.classList.contains('big')?'Réduire':'Agrandir'};loadPv();
    $('rSkip').onclick=()=>{skipped++;i++;show()};
    $('rOk').onclick=async()=>{read();if(g.skip){skipped++;i++;return show()}$('rOk').disabled=true;const r=await saveGroup(g,used);if(r===true){saved++;const sm=g.savedId&&SESS.get(g.savedId);if(sm&&g.kind==='presta')for(const g2 of G.slice(i+1))if(g2.docOnly&&!g2.target&&g2.items.some(e=>e.debut&&ovl(sm.debut,sm.fin||sm.debut,e.debut,e.fin||e.debut)&&(!norm(e.employeur)||empSame(sm.employeur,e.employeur)))){g2.target=sm;g2.orphan=false;g2.v={titre:sm.titre||'',employeur:sm.employeur,debut:sm.debut,fin:sm.fin||sm.debut,jours:+sm.jours||0,heures:+sm.heures||0,brut:+sm.brut||0,poste:sm.poste||''};g2.changes=false}i++;show()}else{$('rMsg').textContent=r;$('rOk').disabled=false}};
    $('rTrust').onclick=async()=>{read();$('rTrust').disabled=true;$('rOk').disabled=true;$('rMsg').innerHTML='<span class="spin"></span>Enregistrement de tout…';let bad=0,orph=0;
      let warnLeft=[];for(;i<G.length;i++){const h=G[i];if(h.skip||(h.allDup&&h!==g)){skipped++;continue}if(h!==g&&h.warn&&h.warn.length){warnLeft.push(h);continue}if(h.orphan&&!h.target){if(h!==g){warnLeft.push(h);continue}orph++;skipped++;continue}const r=await saveGroup(h,used);r===true?saved++:bad++;const sm=r===true&&h.savedId&&SESS.get(h.savedId);if(sm&&h.kind==='presta')for(const g2 of G.slice(i+1))if(g2.docOnly&&!g2.target&&g2.items.some(e=>e.debut&&ovl(sm.debut,sm.fin||sm.debut,e.debut,e.fin||e.debut)&&(!norm(e.employeur)||empSame(sm.employeur,e.employeur)))){g2.target=sm;g2.orphan=false;g2.v={titre:sm.titre||'',employeur:sm.employeur,debut:sm.debut,fin:sm.fin||sm.debut,jours:+sm.jours||0,heures:+sm.heures||0,brut:+sm.brut||0,poste:sm.poste||''};g2.changes=false}}
      if(warnLeft.length){G.splice(0,G.length,...warnLeft);i=0;toast(`${saved} carte(s) enregistrée(s). ${warnLeft.length} carte(s) à vérifier avant d'enregistrer.`);return show()}
      finish(`${saved} carte(s) enregistrée(s)${bad?', '+bad+' en échec':''}${orph?', '+orph+' document(s) non reconnu(s) laissé(s) de côté':''}.`)};
  };
  show()}

async function saveGroup(g,used){const v=g.v,docs=g.items.map((e,k)=>g.on[k]&&e.doc?Object.assign({},e.doc,{kind:g.types[k]},+e.page>1?{page:+e.page}:{}):null).filter(Boolean);
  if(g.kind==='ft'){if(!v.debut)return'Indique la période.';const r=Object.assign({},g.target||{statut:'ft',employeur:FT,note:''},{debut:v.debut,fin:v.fin||v.debut,jours:v.jours,brut:v.brut,net:v.net,paye:v.paye});
    r.docs=[...(r.docs||[])];for(const d of docs)if(!r.docs.some(x=>x.id===d.id))r.docs.push(d);
    if(!(await saveM(r)))return'Pas pu enregistrer, réessaie.';docs.forEach(d=>used.add(d.id));return true}
  if(!v.employeur.trim()||!v.debut)return'Indique au moins l\'employeur et la date de début.';
  const t=g.target,r=Object.assign({},t||{note:'Ajouté depuis tes documents'});
  r.employeur=matchEmp(v.employeur.trim());if(!t){r.debut=v.debut;r.fin=v.fin||v.debut}
  const kinds=g.types.filter((x,k)=>g.on[k]);const hasA=kinds.includes('aem'),passed=pd(v.fin||v.debut)<today();
  if(hasA||kinds.includes('bp')||(passed&&(!t||t.statut==='confirmee'||t.statut==='option')))r.statut='travaillee';else if(!t)r.statut='confirmee';
  if(hasA){r.aem=true;const D=v.debut,F=v.fin||v.debut;const A=g.items.filter((e,k)=>g.on[k]&&g.types[k]==='aem');
    r.decl=(r.decl||[]).filter(x=>x.src!=='identique'&&!(x.src==='aem'&&A.some(e=>x.d===(e.debut||D)&&x.f===(e.fin||e.debut||F))));
    if(A.length===1){const q=g.dj||{h:0,j:0,b:0};r.decl.push({d:A[0].debut||D,f:A[0].fin||A[0].debut||F,src:'aem',h:Math.max(0,v.heures-q.h),b:Math.max(0,Math.round((v.brut-q.b)*100)/100),j:Math.max(0,v.jours-q.j),doc:A[0].doc?A[0].doc.id:null})}
    else for(const e of A)r.decl.push({d:e.debut||D,f:e.fin||e.debut||F,src:'aem',h:+e.heures||0,b:+e.brut||0,j:+e.jours||0,doc:e.doc?e.doc.id:null});
    r.decl.sort((x,y)=>x.d.localeCompare(y.d))}
  Object.assign(r,{heures:v.heures,brut:v.brut,jours:v.jours});if(!r.poste&&v.poste)r.poste=v.poste;if(v.titre)r.titre=v.titre;
  r.docs=[...(r.docs||[])];for(const d of docs)if(!r.docs.some(x=>x.id===d.id))r.docs.push(d);
  const sid=await saveM(r);if(!sid)return'Pas pu enregistrer, réessaie.';docs.forEach(d=>used.add(d.id));SESS.set(sid,Object.assign({},r,{id:sid}));g.savedId=sid;return true}

function allDocs(){const L=[],seen=new Map();
  for(const m of M)for(const d of m.docs||[]){if(seen.has(d.id)){seen.get(d.id).ms.push(m);continue}const k=m.statut==='ft'?'ft':docKind(d);const o={d,ms:[m],k:DT[k]?k:'autre'};seen.set(d.id,o);L.push(o)}
  return L.sort((a,b)=>(b.ms[0].debut||'').localeCompare(a.ms[0].debut||''))}
let dp=null;
function dpRender(){const t=today();if(!dp){const pm=new Date(t.getFullYear(),t.getMonth()-1,1);dp={mode:'mois',mo:pm.getMonth(),y:pm.getFullYear(),k:0,d:iso(new Date(t.getFullYear(),0,1)),f:iso(t)}}
  for(const b of $('dpM').children)b.setAttribute('aria-pressed',b.dataset.dm===dp.mode);
  $('dpW1').hidden=dp.mode!=='mois'&&dp.mode!=='annee';$('dpMo').parentElement.hidden=dp.mode!=='mois';$('dpW2').hidden=dp.mode!=='inter';$('dpW3').hidden=dp.mode!=='periode';
  const Y=socYears();$('dpMo').innerHTML=MOISL.map((m,i)=>`<option value="${i}"${i===dp.mo?' selected':''}>${m}</option>`).join('');
  let yo='';for(let y=Y.b;y>=Y.a;y--)yo+=`<option${y===dp.y?' selected':''}>${y}</option>`;$('dpY').innerHTML=yo;
  const KL=KLIST();if(!KL.includes(+dp.k))dp.k=0;$('dpK').innerHTML=KL.map(k=>`<button type="button" data-dk2="${k}" aria-pressed="${k===+dp.k}">${perName(k)}</button>`).join('');
  {const b=perBounds(dp.k);if(b){const s1=new Date(b.s);s1.setDate(s1.getDate()+1);$('dpKd').textContent=`Du ${dd(iso(s1))}/${s1.getFullYear()} au ${dd(iso(b.e))}/${b.e.getFullYear()}`+(+dp.k===0?' (en cours)':'')}}
  if(dp.mode==='mois'){dp.d=iso(new Date(dp.y,dp.mo,1));dp.f=iso(new Date(dp.y,dp.mo+1,0))}
  else if(dp.mode==='annee'){dp.d=dp.y+'-01-01';dp.f=dp.y+'-12-31'}
  else if(dp.mode==='inter'){const b=perBounds(dp.k);if(b){const s1=new Date(b.s);s1.setDate(s1.getDate()+1);dp.d=iso(s1);dp.f=iso(b.e)}}
  if(document.activeElement!==$('dpD'))$('dpD').value=dp.d;if(document.activeElement!==$('dpF'))$('dpF').value=dp.f;
  return{D:dp.d,F:dp.f<dp.d?dp.d:dp.f}}
const inPerD=(m,D,F)=>m.statut==='ft'?((m.fin||m.debut)>=D&&(m.fin||m.debut)<=F):(m.debut<=F&&(m.fin||m.debut)>=D);
function renderDocsTab(){const q=norm($('dQ').value||''),P=dpRender(),L=allDocs().filter(o=>o.ms.some(m=>inPerD(m,P.D,P.F)));
  const C={tous:L.length};for(const o of L)C[o.k]=(C[o.k]||0)+1;
  $('dChips').innerHTML=[['tous','Tout'],['aem','AEM'],['bp','Bulletins'],['ctt','Contrats'],['cs','Congés spect.'],['ft','France Travail'],['autre','Autres']].filter(([k])=>k==='tous'||C[k]).map(([k,l])=>`<button data-dk="${k}" aria-pressed="${dFilt===k}">${l} <small>${C[k]||0}</small></button>`).join('');
  const F=L.filter(o=>(dFilt==='tous'||o.k===dFilt)&&(!q||norm(o.ms.map(m=>m.employeur).join(' ')+' '+(o.d.name||'')).includes(q)));
  if(!F.length){$('dList').innerHTML=`<p class="small mute" style="margin:16px 0">${L.length?'Aucun document pour ce filtre.':'Aucun document sur cette période.'}</p>`;return}
  let h='',cy='',cm='';
  for(const o of F){const m=o.ms[0],d0=pd(m.fin&&m.statut==='ft'?m.fin:m.debut),y=String(d0.getFullYear()),mo=MOISL[d0.getMonth()];
    if(y!==cy){h+=`<h3 class="dy">${y}</h3>`;cy=y;cm=''}if(mo!==cm){h+=`<div class="dm">${mo}</div>`;cm=mo}
    const who=m.statut==='ft'?'France Travail':o.ms.map(x=>x.employeur).join(', ');
    h+=`<button class="dr" data-doc="${esc(o.d.id)}"><span class="dt t-${o.k}">${DTS[o.k]}</span><span class="dw"><b>${esc(who)}</b><small>${m.statut==='ft'?'période '+dd(m.debut)+'→'+dd(m.fin||m.debut):dd(m.debut)+(m.fin&&m.fin!==m.debut?' → '+dd(m.fin):'')} · ${esc(o.d.name||'')}</small></span><span class="mute">›</span></button>`}
  $('dList').innerHTML=h}

$('docAdd').onclick=openAddDocs;
const mmaa=s=>s.slice(5,7)+'-'+s.slice(2,4);
function docDate(d,m){if(m.statut==='ft')return m.fin||m.debut;const x=(m.decl||[]).find(r=>r.doc===d.id&&r.d);return x?x.d:m.debut}
let zipT=new Set(['aem','bp','ctt','cs','ft','autre']);
$('dZip').onclick=()=>{const P=dpRender(),fd=s=>s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
  openSheet(`<h2>Télécharger les documents</h2><p class="small mute">Du ${fd(P.D)} au ${fd(P.F)}. Quels documents veux-tu dans le dossier ?</p>
  <div class="ztypes" id="dZT">${[['aem','AEM'],['bp','Bulletins de paie'],['ctt','Contrats'],['cs','Congés spectacles'],['ft','France Travail'],['autre','Autres']].map(([k,l])=>`<label class="check"><input type="checkbox" value="${k}" ${zipT.has(k)?'checked':''}> ${l}</label>`).join('')}</div>
  <p class="small" id="dZipMsg2"></p><div class="fbtn"><button class="btn2" id="zX">Fermer</button><button class="btn" id="zGo">Télécharger</button></div>`);
  $('zX').onclick=()=>closeSheet();$('zGo').onclick=()=>{zipT=new Set([...document.querySelectorAll('#dZT input:checked')].map(x=>x.value));doZip($('dZipMsg2'),$('zGo'))}};
async function doZip(msg,btn){const P=dpRender();
  if(!downloads){msg.textContent='Le téléchargement n\'est pas disponible ici.';return}
  const fd=s=>s.slice(8,10)+'-'+s.slice(5,7)+'-'+s.slice(2,4);
  const rootName=dp.mode==='mois'?mmaa(P.D):dp.mode==='annee'?String(dp.y):dp.mode==='inter'?'Intermittence '+String(perName(dp.k)).replace(/\//g,'-'):'Du '+fd(P.D)+' au '+fd(P.F);
  const T=zipT;if(!T.size){msg.textContent='Coche au moins un type de document.';return}
  const items=[],seen=new Set();
  for(const m of M){if(m.statut==='indispo')continue;for(const d of m.docs||[]){{const k0=m.statut==='ft'?'ft':docKind(d);if(!T.has(DT[k0]?k0:'autre'))continue}const dt=docDate(d,m);if(!dt||dt<P.D||dt>P.F)continue;
    const emp=m.statut==='ft'?'FRANCE TRAVAIL':safe(m.employeur),dir=(dp.mode==='mois'?'':mmaa(dt)+'/')+emp+'/',k=dir+d.id;if(seen.has(k))continue;seen.add(k);items.push({d,dir})}}
  if(!items.length){msg.textContent='Aucun document de ces types sur cette période.';return}
  btn.disabled=true;msg.innerHTML='<span class="spin"></span>Préparation…';
  try{const JSZip=await loadZip();const zip=new JSZip(),root=zip.folder(safe(rootName)),used=new Set();let n=0,fail=0;
    items.sort((a,b)=>a.dir.localeCompare(b.dir));
    for(const it of items){msg.innerHTML=`<span class="spin"></span>Document ${n+fail+1} sur ${items.length}…`;
      try{const b=await Local.blob(it.d.id);if(!b)throw 0;
        const nm=safe(it.d.name||('document'+(/pdf/.test(it.d.type)?'.pdf':'.jpg')));let k=nm,i=2;while(used.has(it.dir+k))k=nm.replace(/(\.[^.]*)?$/,` (${i++})$1`);used.add(it.dir+k);root.file(it.dir+k,b);n++}catch(_){fail++}}
    msg.innerHTML='<span class="spin"></span>Création du dossier…';const blob=await zip.generateAsync({type:'blob'});
    try{await downloads.save({filename:safe(rootName)+'.zip',data:blob});msg.textContent=`Dossier « ${rootName} » prêt : ${n} document${n>1?'s':''}`+(fail?`, ${fail} n'ont pas pu être ajoutés.`:'.')}
    catch(e){msg.textContent=e&&e.code==='declined'?'Téléchargement annulé.':e&&e.code==='host_unavailable'?'L\'appli ne peut pas enregistrer de fichier ici : ouvre-la dans un navigateur ou sur ordinateur.':e&&e.code==='too_large'?'Le dossier est trop gros : essaie une période plus courte.':'Téléchargement impossible.'}}
  catch(e){msg.textContent='Le dossier n\'a pas pu être créé. Réessaie.'}
  btn.disabled=false}
$('dpM').addEventListener('click',e=>{const b=e.target.closest('[data-dm]');if(!b)return;dp.mode=b.dataset.dm;renderDocsTab()});
$('dpMo').onchange=()=>{dp.mo=+$('dpMo').value;renderDocsTab()};$('dpY').onchange=()=>{dp.y=+$('dpY').value;renderDocsTab()};
$('dpK').addEventListener('click',e=>{const b=e.target.closest('[data-dk2]');if(!b)return;dp.k=+b.dataset.dk2;renderDocsTab()});
$('dpD').onchange=()=>{dp.d=$('dpD').value||dp.d;renderDocsTab()};$('dpF').onchange=()=>{dp.f=$('dpF').value||dp.f;renderDocsTab()};$('dQ').oninput=renderDocsTab;
$('dChips').onclick=e=>{const b=e.target.closest('[data-dk]');if(b){dFilt=b.dataset.dk;renderDocsTab()}};
$('dList').onclick=e=>{const b=e.target.closest('[data-doc]');if(!b)return;const o=allDocs().find(x=>x.d.id===b.dataset.doc);if(o)openViewer(o.d,()=>closeSheet())};

const GDESC={valide:'Prestas travaillées dont tu as l\'AEM : ces heures comptent pour tes 507 h.',attente:'Prestas travaillées dont l\'AEM n\'est pas encore arrivée : elles compteront une fois l\'AEM ajoutée.',confirmee:'Prestas à venir confirmées : pas encore travaillées.',option:'Prestas en option : pas encore confirmées.'};
function openGauge(k){const p=period(),o=+S.objectif||507,t=totals();
  if(k==='perso'){const PS=perso();if(!PS)return;const fait=t.valide+t.attente,sur=fait+t.confirmee;
    openSheet(`<h2>${esc(PS.lab)} : ${num(PS.h)} h</h2><p class="small mute">${S.perso.mode==='per'?'Les heures travaillées sur la période '+perName(S.perso.k)+'.':'Ton objectif personnel.'} Tu peux le changer dans Réglages.</p>
    <div class="card"><p style="margin:0">Travaillées sur ${p?'la période '+esc(p.label):'la période'} : <b>${num(fait)} h</b><br>Avec les confirmées : <b>${num(sur)} h</b><br>Options : <b>${num(t.option)} h</b></p></div>
    <p>${fait>=PS.h?`Objectif atteint : ${num(fait-PS.h)} h de plus.`:`Il te manque ${num(PS.h-fait)} h`+(sur>=PS.h?', mais tes prestas confirmées suffisent.':`, et ${num(PS.h-sur)} h en comptant les confirmées.`)}</p>
    <div class="fbtn"><button class="btn" id="gX">Fermer</button></div>`);$('gX').onclick=()=>closeSheet();return}
  if(k==='obj'){const sur=t.valide+t.attente+t.confirmee;openSheet(`<h2>Objectif ${o} h</h2><p>Il te faut ${o} h validées sur ta période${p?' '+esc(p.label):''} pour ouvrir de nouveaux droits.</p>
    <div class="card"><p style="margin:0">Validées : <b>${num(t.valide)} h</b><br>AEM manquante : <b>${num(t.attente)} h</b><br>Confirmées : <b>${num(t.confirmee)} h</b><br>Options : <b>${num(t.option)} h</b></p></div>
    <p>${t.valide>=o?'Objectif atteint avec les heures validées.':`Il manque ${num(o-t.valide)} h validées`+(sur>=o?', mais tes prestas faites ou confirmées suffisent.':sur+t.option>=o?', il te faut tes options.':`, et ${num(o-sur)} h même en comptant les confirmées.`)}</p>
    <div class="fbtn"><button class="btn" id="gX">Fermer</button></div>`);$('gX').onclick=()=>closeSheet();return}
  const L=M.filter(m=>m.statut!=='indispo'&&m.statut!=='ft'&&inPer(m,p)&&cat(m)===k).sort((a,b)=>a.debut.localeCompare(b.debut));
  const H=L.reduce((s,m)=>s+(+m.heures||0),0),B=L.reduce((s,m)=>s+(+m.brut||0),0);
  openSheet(`<h2>${LAB[k]}</h2><p class="small mute">${GDESC[k]}</p><p><b>${num(H)} h</b> · ${L.length} presta${L.length>1?'s':''} · ${eur(B)} brut</p>
    <div id="gL">${L.length?L.map(m=>`<button class="dr" data-gm="${esc(m.id)}"><span class="dw"><b>${esc(m.employeur||'Sans nom')}</b><small>${dd(m.debut)}${m.fin&&m.fin!==m.debut?' → '+dd(m.fin):''}/${m.debut.slice(0,4)} · ${num(m.jours)} j</small></span><span style="text-align:right;white-space:nowrap"><b>${num(m.heures)} h</b><br><small class="mute">${eur(m.brut)}</small></span></button>`).join(''):'<p class="small mute">Aucune presta dans cette catégorie sur la période.</p>'}</div>
    <div class="fbtn"><button class="btn" id="gX">Fermer</button></div>`);
  $('gX').onclick=()=>closeSheet();$('gL').onclick=e=>{const b=e.target.closest('[data-gm]');if(b)openForm(M.find(m=>m.id===b.dataset.gm))}}
$('gauge').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(b)return openGauge(b.dataset.g);const t=totals(),PS=perso(),tt=t.valide+t.attente+t.confirmee+t.option;if(PS&&tt>=(+S.objectif||507))openGauge('perso');else openGauge('obj')});
$('legend').addEventListener('click',e=>{const tg=e.target.closest('[data-gt]');if(tg){const k=tg.dataset.gt,G=gShow();S.gshow=G.includes(k)?G.filter(x=>x!==k):[...G,k];saveS();renderHome();return}const b=e.target.closest('[data-g]');if(b)openGauge(b.dataset.g)});

function applyTheme(t){if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t);else document.documentElement.removeAttribute('data-theme');
  for(const b of $('sTheme').children)b.setAttribute('aria-pressed',b.dataset.th===(t||'auto'))}
{let t='auto';try{t=localStorage.getItem('mi-theme')||'auto'}catch(_){}applyTheme(t)}
$('sTheme').addEventListener('click',e=>{const b=e.target.closest('[data-th]');if(!b)return;try{localStorage.setItem('mi-theme',b.dataset.th)}catch(_){}applyTheme(b.dataset.th)});

function calc(s){s=String(s??'').trim().replace(/\s/g,'').replace(/,/g,'.').replace(/[x×X]/g,'*').replace(/÷|:/g,'/').replace(/€/g,'');if(!s)return 0;
  if(!/^[\d.+\-*/()]+$/.test(s))return NaN;let i=0;const num=()=>{if(s[i]==='('){i++;const v=add();if(s[i]===')')i++;return v}if(s[i]==='-'){i++;return-num()}const m=/^\d*\.?\d+|^\d+\.?/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0])};
  const mul=()=>{let v=num();while(s[i]==='*'||s[i]==='/'){const o=s[i++],w=num();v=o==='*'?v*w:v/w}return v};const add=()=>{let v=mul();while(s[i]==='+'||s[i]==='-'){const o=s[i++],w=mul();v=o==='+'?v+w:v-w}return v};
  try{const v=add();return i===s.length&&isFinite(v)?Math.round(v*100)/100:NaN}catch(_){return NaN}}

let BARS=null;
function showBubble(seg,x,y){const bb=$('bubble');bb.innerHTML=bubbleHTML(+seg.parentElement.dataset.bi,seg.dataset.k);bb.hidden=false;
  const w=bb.offsetWidth,hh=bb.offsetHeight,W=innerWidth,H=innerHeight;let left=x+14,top=y+14;if(left+w>W-8)left=x-w-14;if(left<8)left=8;if(top+hh>H-8)top=y-hh-14;if(top<8)top=8;bb.style.left=left+'px';bb.style.top=top+'px'}
const hideBubble=()=>{$('bubble').hidden=true};
$('bars').addEventListener('mousemove',e=>{const s=e.target.closest('[data-k]');if(s)showBubble(s,e.clientX,e.clientY);else hideBubble()});
$('bars').addEventListener('mouseleave',hideBubble);
$('bars').addEventListener('click',e=>{const s=e.target.closest('[data-k]');if(s){e.stopPropagation();showBubble(s,e.clientX,e.clientY)}else hideBubble()});
document.addEventListener('click',e=>{if(!e.target.closest('#bars'))hideBubble()});addEventListener('scroll',hideBubble,true);

const STATS_TARGET={};
document.addEventListener('click',e=>{const c=e.target.closest('#v-accueil [data-st]');if(!c)return;go('prevision');const t=STATS_TARGET[c.dataset.st];const el=t&&document.getElementById(t);(el||$('v-prevision')).scrollIntoView({behavior:'smooth',block:'start'})});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('#v-accueil [data-st]')){e.preventDefault();e.target.click()}});

function dayState(k,map){const ev=(map[k]||[]).filter(m=>!m._fin);if(ev.some(m=>m.statut==='confirmee'||m.statut==='travaillee'||m.statut==='indispo'))return'pris';if(ev.some(m=>m.statut==='option'))return'option';return'libre'}
function openExportDispo(){const t=today(),e=new Date(t.getFullYear(),t.getMonth()+3,0);
  openSheet(`<h2>Exporter mes disponibilités</h2><p class="small mute">Une image avec un calendrier : vert = libre, orange = option, rouge = pris (presta confirmée ou indispo). Aucun nom de société n'apparaît.</p>
  <div class="persel light" id="exMode" style="margin-bottom:10px"><button type="button" data-xm="mois" aria-pressed="true">Par mois</button><button type="button" data-xm="dates" aria-pressed="false">Par dates</button></div>
  <div id="exW1"><p class="small mute" style="margin:0 0 6px">Touche les mois à mettre sur l'image.</p><div class="exmo" id="exMo">${Array.from({length:12},(_,i)=>{const m=new Date(t.getFullYear(),t.getMonth()+i,1);return `<button type="button" data-mo="${iso(m)}" aria-pressed="${i<3}">${MOISL[m.getMonth()]}${m.getFullYear()!==t.getFullYear()||m.getMonth()===0?' '+m.getFullYear():''}</button>`}).join('')}</div></div>
  <div id="exW2" hidden><div class="f2 fld"><div><label for="exD">Du</label><input type="date" id="exD" value="${iso(t)}"></div><div><label for="exF">Au</label><input type="date" id="exF" value="${iso(e)}"></div></div>
  <div class="persel light" id="exQ" style="margin-bottom:10px"><button type="button" data-q="1">1 mois</button><button type="button" data-q="2">2 mois</button><button type="button" data-q="3">3 mois</button><button type="button" data-q="6">6 mois</button></div></div>
  <p class="small" id="exMsg"></p><div class="fbtn"><button class="btn2" id="exX">Fermer</button><button class="btn" id="exGo">Créer l'image</button></div>`);
  $('exX').onclick=()=>closeSheet();
  $('exQ').onclick=ev=>{const b=ev.target.closest('[data-q]');if(!b)return;const d=pd($('exD').value)||t;$('exF').value=iso(new Date(d.getFullYear(),d.getMonth()+ +b.dataset.q,d.getDate()-1))};
  let xm='mois';$('exMode').onclick=ev=>{const b=ev.target.closest('[data-xm]');if(!b)return;xm=b.dataset.xm;for(const x of $('exMode').children)x.setAttribute('aria-pressed',x===b);$('exW1').hidden=xm!=='mois';$('exW2').hidden=xm!=='dates'};
  $('exMo').onclick=ev=>{const b=ev.target.closest('[data-mo]');if(b)b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')};
  $('exGo').onclick=async()=>{let D,F,months=[],sub='';
    if(xm==='mois'){const S=[...$('exMo').querySelectorAll('[aria-pressed=true]')].map(b=>b.dataset.mo).sort();if(!S.length){$('exMsg').textContent='Choisis au moins un mois.';return}
      months=S.map(pd);D=S[0];const l=months[months.length-1];F=iso(new Date(l.getFullYear(),l.getMonth()+1,0));
      const nm=m=>MOISL[m.getMonth()]+' '+m.getFullYear();sub=months.length===1?nm(months[0]):months.length===2?nm(months[0])+' et '+nm(months[1]):nm(months[0])+' à '+nm(l)}
    else{D=$('exD').value;F=$('exF').value;if(!D||!F||F<D){$('exMsg').textContent='Choisis une date de début et une date de fin après le début.';return}
      for(let m=new Date(pd(D).getFullYear(),pd(D).getMonth(),1);m<=pd(F);m=new Date(m.getFullYear(),m.getMonth()+1,1))months.push(m)}
    if(months.length>12){$('exMsg').textContent='12 mois au maximum.';return}
    $('exMsg').innerHTML='<span class="spin"></span>Création de l\'image…';
    try{const blob=await drawDispo(D,F,months,sub);const name='Disponibilites au '+dd(iso(t)).replace(/\//g,'-')+'-'+t.getFullYear()+'.png';
      if(!downloads){$('exMsg').textContent='Le téléchargement n\'est pas disponible ici.';return}
      await downloads.save({filename:name,data:blob});$('exMsg').textContent='Image enregistrée : '+name}
    catch(err){$('exMsg').textContent=err&&err.code==='declined'?'Téléchargement annulé.':err&&err.code==='host_unavailable'?'L\'appli ne peut pas enregistrer de fichier ici : ouvre-la dans un navigateur ou sur ordinateur.':'L\'image n\'a pas pu être créée.'}}}
async function drawDispo(D,F,months,sub){const cols=months.length===1?1:2,rows=Math.ceil(months.length/cols),MW=560,MH=470,pad=40,top=150,leg=70;
  const W=cols*MW+(cols+1)*pad-((cols-1)*0),H=top+rows*MH+(rows-1)*30+leg+pad;const s=months.length>6?2.5:3,c=document.createElement('canvas');c.width=Math.round(W*s);c.height=Math.round(H*s);const g=c.getContext('2d');g.scale(s,s);g.imageSmoothingQuality='high';
  const C={libre:'#2fa866',option:'#f0962e',pris:'#d8392b'},F1='-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
  g.fillStyle='#0c0a09';g.fillRect(0,0,W,H);const gr=g.createLinearGradient(0,0,0,110);gr.addColorStop(0,'#a8321f');gr.addColorStop(1,'#d9572f');g.fillStyle=gr;g.fillRect(0,0,W,110);
  const t=today();g.fillStyle='#fff';g.font='700 40px '+F1;g.textBaseline='middle';g.fillText('Disponibilités au '+dd(iso(t))+'/'+t.getFullYear(),pad,56);
  g.font='22px '+F1;g.globalAlpha=.9;g.fillText(sub||('du '+dd(D)+'/'+D.slice(0,4)+' au '+dd(F)+'/'+F.slice(0,4)),pad,92);g.globalAlpha=1;
  months.forEach((m,i)=>{const x0=pad+(i%cols)*(MW+pad),y0=top+Math.floor(i/cols)*(MH+30);const map=dayMap(m.getFullYear(),m.getMonth());
    g.fillStyle='#1a1412';g.strokeStyle='#3a2a24';g.lineWidth=2;g.beginPath();g.roundRect(x0,y0,MW,MH,18);g.fill();g.stroke();
    g.fillStyle='#f5ede6';g.font='700 28px '+F1;g.textAlign='left';const mt=MOISL[m.getMonth()]+' '+m.getFullYear();g.fillText(mt.charAt(0).toUpperCase()+mt.slice(1),x0+24,y0+40);
    const cw=(MW-32)/7;g.font='600 18px '+F1;g.fillStyle='#9c8c82';g.textAlign='center';['L','M','M','J','V','S','D'].forEach((d,j)=>g.fillText(d,x0+16+cw*j+cw/2,y0+82));
    const off=(m.getDay()+6)%7,n=new Date(m.getFullYear(),m.getMonth()+1,0).getDate();
    for(let d=1;d<=n;d++){const p=off+d-1,cx=x0+16+cw*(p%7)+cw/2,cy=y0+125+Math.floor(p/7)*58,k=iso(new Date(m.getFullYear(),m.getMonth(),d));
      const inR=k>=D&&k<=F&&k>=iso(today());g.beginPath();g.arc(cx,cy,24,0,Math.PI*2);
      if(inR){g.fillStyle=C[dayState(k,map)];g.fill();g.fillStyle='#fff'}else{g.fillStyle='#2a201c';g.fill();g.fillStyle='#6b5d55'}
      g.font='700 19px '+F1;g.fillText(String(d),cx,cy+1)}});
  const ly=H-pad-leg/2+10;g.textAlign='left';g.font='22px '+F1;let lx=pad;
  for(const[k,l]of[['libre','Disponible'],['option','Option'],['pris','Pris']]){g.fillStyle=C[k];g.beginPath();g.arc(lx+14,ly,14,0,Math.PI*2);g.fill();g.fillStyle='#f5ede6';g.fillText(l,lx+38,ly+1);lx+=38+g.measureText(l).width+44}
  return await new Promise(r=>c.toBlob(r,'image/png'))}
$('expDispo').onclick=openExportDispo;

/* ---------- sauvegarde complète (format « mon-intermittence » v1) ---------- */
$('bkGo').onclick=async()=>{const msg=$('bkMsg'),btn=$('bkGo');
  if(!downloads){msg.textContent='Le téléchargement n\'est pas disponible ici : ouvre l\'appli dans un navigateur, sur ordinateur.';return}
  if(!M.length){msg.textContent='Rien à exporter pour l\'instant.';return}
  btn.disabled=true;msg.innerHTML='<span class="spin"></span>Préparation…';
  try{const JSZip=await loadZip(),zip=new JSZip(),missions=M.map(m=>{const r=JSON.parse(JSON.stringify(m));delete r._pending;delete r._fin;return r}),docs=new Map(),used=new Set();
    for(const m of [...missions].sort((a,b)=>a.debut.localeCompare(b.debut)))for(const d of m.docs||[]){if(docs.has(d.id))continue;
      const dt=docDate(d,m)||m.debut,dir='documents/'+String(dt).slice(0,7)+'/'+safe(m.statut==='ft'?'FRANCE TRAVAIL':m.employeur)+'/',nm=safe(d.name||('document'+(/pdf/.test(d.type)?'.pdf':'.jpg')));
      let k=dir+nm,i=2;while(used.has(k.toLowerCase()))k=dir+nm.replace(/(\.[^.]*)?$/,` (${i++})$1`);used.add(k.toLowerCase());docs.set(d.id,{id:d.id,name:d.name||nm,type:d.type||'',size:0,path:k})}
    for(const c of COR)for(const d of c.quoi==='presta'?c.m.docs||[]:[c.d]){if(docs.has(d.id))continue;const nm=safe(d.name||'document');let k='documents/corbeille/'+nm,i=2;while(used.has(k.toLowerCase()))k='documents/corbeille/'+nm.replace(/(\.[^.]*)?$/,` (${i++})$1`);used.add(k.toLowerCase());docs.set(d.id,{id:d.id,name:d.name||nm,type:d.type||'',size:0,path:k})}
    const L=[...docs.values()],manquants=[];let n=0,pos=0;
    const un=async o=>{for(let t=0;t<3;t++){try{const b=await Local.blob(o.id);if(!b)return false;o.size=b.size;if(!o.type)o.type=b.type;zip.file(o.path,b);return true}catch(_){await new Promise(x=>setTimeout(x,600*(t+1)))}}return false};
    await Promise.all(Array.from({length:4},async()=>{while(pos<L.length){const o=L[pos++];if(!(await un(o)))manquants.push(o);n++;msg.innerHTML=`<span class="spin"></span>Document ${n} sur ${L.length}…`}}));
    const dedans=L.filter(o=>!manquants.includes(o));
    zip.file('donnees.json',JSON.stringify({format:'mon-intermittence',version:1,exporteLe:new Date().toISOString(),missions,reglages:S,acronymes:A,alias:AL,rappelsIgnores:IGN,corbeille:COR,modeles:MOD,documents:dedans,manquants:manquants.map(o=>({id:o.id,name:o.name,path:o.path}))},null,1));
    msg.innerHTML='<span class="spin"></span>Création du fichier…';
    const blob=await zip.generateAsync({type:'blob',compression:'STORE'},x=>{msg.innerHTML=`<span class="spin"></span>Création du fichier… ${Math.round(x.percent)} %`});
    const t=today(),name='Mon intermittence - sauvegarde '+iso(t)+'.zip';
    await downloads.save({filename:name,data:blob});if(!manquants.length)noterSauv();
    msg.textContent=`Sauvegarde prête : ${missions.length} fiches et ${dedans.length} documents (${Math.round(blob.size/1048576)} Mo).`+(manquants.length?` Attention, ${manquants.length} document(s) n'ont pas pu être copiés : ${manquants.slice(0,5).map(o=>o.name).join(', ')}${manquants.length>5?'…':''}. Relance l'export.`:'')}
  catch(e){msg.textContent=e&&e.code==='declined'?'Téléchargement annulé.':e&&e.code==='host_unavailable'?'L\'appli ne peut pas enregistrer de fichier ici : ouvre-la dans un navigateur, sur ordinateur.':e&&e.code==='too_large'?'Fichier trop gros pour cet appareil : fais l\'export sur ordinateur.':'La sauvegarde n\'a pas pu être créée. Réessaie.'}
  btn.disabled=false};


/* ---------- import, affichage, installation, mises à jour ---------- */
const mo=o=>o<1048576?Math.max(1,Math.round(o/1024))+' Ko':Math.round(o/1048576).toLocaleString('fr-FR')+' Mo';
async function infoStockage(){const e=await Local.espace().catch(()=>null);if(!e)return;$('stInfo').textContent=`Sur cet appareil : ${M.length} fiche${M.length>1?'s':''}, ${e.fichiers} document${e.fichiers>1?'s':''}, ${mo(e.utilise)}.`+(e.garanti?'':' Installe l\'appli pour que le navigateur ne puisse pas effacer ces données s\'il manque de place.')}
function choisirSauvegarde(){const i=document.createElement('input');i.type='file';i.accept='.zip,application/zip';i.onchange=()=>i.files[0]&&ouvrirSauvegarde(i.files[0]);i.click()}
async function ouvrirSauvegarde(f){openSheet('<h2>Importer une sauvegarde</h2><p id="imMsg" role="status"><span class="spin"></span>Ouverture du fichier…</p><div id="imAct"></div>');
  const msg=t=>{const e=$('imMsg');if(e)e.innerHTML='<span class="spin"></span>'+esc(t)},fermer='<div class="fbtn"><button class="btn" id="imX">Fermer</button></div>';
  const erreur=e=>{$('imMsg').textContent=e&&e.message||'Import impossible.';$('imAct').innerHTML=fermer;$('imX').onclick=()=>closeSheet()};
  let L;try{L=await Local.lireSauvegarde(f)}catch(e){return erreur(e)}
  const j=L.j,q=j.exporteLe?new Date(j.exporteLe):null;
  const lancer=async remplacer=>{$('imAct').innerHTML='';msg('Import en cours…');Local.garantir();let r;try{r=await Local.importer(L,{remplacer,suivi:msg})}catch(e){return erreur(e)}
    const v=r.manquants;$('imMsg').innerHTML=`<b>Import terminé.</b><br>${r.fiches} fiche(s) et ${r.docs} document(s) ajoutés`+(r.docsDeja?`, ${r.docsDeja} document(s) déjà là`:'')+'.'+(r.gardees?`<br>${r.gardees} fiche(s) plus récentes sur cet appareil ont été gardées.`:'')+(r.ecartees?`<br>${r.ecartees} fiche(s) illisibles écartées.`:'')+(v.length?`<br>${v.length} document(s) absents de la sauvegarde : ${v.slice(0,5).map(esc).join(', ')}${v.length>5?'…':''}`:'');
    $('imAct').innerHTML=fermer;$('imX').onclick=()=>{closeSheet();go('accueil')}};
  $('imMsg').innerHTML=`Sauvegarde${q&&!isNaN(q)?' du '+q.toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):''} : <b>${j.missions.length} fiches</b> et <b>${(j.documents||[]).length} documents</b>.`;
  if(!M.length){$('imAct').innerHTML='<div class="fbtn"><button class="btn2" id="imN">Annuler</button><button class="btn" id="imF">Importer</button></div>'}
  else $('imAct').innerHTML=`<p class="small">Cet appareil contient déjà ${M.length} fiches.<br><b>Fusionner</b> : ajoute ce qui manque et garde la version la plus récente de chaque fiche.<br><b>Tout remplacer</b> : efface ce qui est ici et reprend exactement la sauvegarde.</p><div class="fbtn"><button class="btn2" id="imN">Annuler</button><button class="del" id="imR">Tout remplacer</button><button class="btn" id="imF">Fusionner</button></div>`;
  $('imN').onclick=()=>closeSheet();$('imF').onclick=()=>lancer(false);if($('imR'))$('imR').onclick=()=>{const b=$('imR');if(!b.dataset.c){b.dataset.c=1;b.textContent='Sûr ? Tout effacer ici';return}lancer(true)}}
$('imGo').onclick=choisirSauvegarde;$('imGo0').onclick=choisirSauvegarde;
const majVue=()=>{for(const b of $('sVue').children)b.setAttribute('aria-pressed',b.dataset.vue===Vue.pref());if(document.documentElement.classList.contains('simple')){if(calMode==='decl')$('calModes').querySelector('[data-cm=plan]').click();if(view==='prevision')go('accueil')}};
$('sVue').onclick=e=>{const b=e.target.closest('[data-vue]');if(b)Vue.mettre(b.dataset.vue)};addEventListener('vue',majVue);majVue();
let inviter=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();inviter=e;$('installer').hidden=false});addEventListener('appinstalled',()=>{$('installer').hidden=true;Local.garantir()});
$('installer').onclick=async()=>{if(!inviter)return;inviter.prompt();await inviter.userChoice;inviter=null;$('installer').hidden=true};
if('serviceWorker'in navigator){const avait=!!navigator.serviceWorker.controller;let relance=false;
  navigator.serviceWorker.register('sw.js').then(r=>{const propose=()=>{if(!r.waiting||!navigator.serviceWorker.controller)return;const b=$('offbar');b.hidden=false;b.innerHTML='Nouvelle version prête. <button type="button" id="majGo" style="min-height:30px;padding:0 12px;margin-left:6px;background:#fff;color:#1d1820;font-size:13px">Mettre à jour</button>';$('majGo').onclick=()=>{relance=true;r.waiting.postMessage('activer')}};
    propose();r.addEventListener('updatefound',()=>{const n=r.installing;n&&n.addEventListener('statechange',()=>{if(n.state==='installed')propose()})})}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(avait&&relance)location.reload()})}

/* ---------- synchronisation ---------- */
const REGLES=`rules_version = '2';
service cloud.firestore {
  match /databases/{base}/documents {
    match /espaces/{espace}/{boite}/{message} {
      allow read, write: if espace.matches('^[a-z2-7]{32}$')
        && boite.matches('^(appareils|b_[a-z2-7]{16})$');
    }
  }
}`;
const quand=t=>{const d=new Date(t),h=pad(d.getHours())+':'+pad(d.getMinutes());return iso(d)===iso(new Date())?h:pad(d.getDate())+'/'+pad(d.getMonth()+1)+' à '+h};
function dessinerSync(){const c=Sync.config,e=Sync.etat,b=$('syBody');if(b.contains(document.activeElement)&&document.activeElement.dataset.c)return;
  if(!c){b.innerHTML=`<p class="small mute" style="margin:4px 0 10px">Tes changements passent d'un appareil à l'autre dès qu'ils ont Internet. Ils sont chiffrés avant l'envoi et effacés d'Internet dès que l'autre appareil les a reçus.</p><button class="btn" id="syOn" style="width:100%">Activer sur cet appareil</button><p class="small mute" style="margin:8px 0 0">Si c'est déjà activé sur ton autre appareil, affiche là-bas le QR code et scanne-le avec celui-ci. <button type="button" id="syColle" style="min-height:0;padding:0;background:none;text-decoration:underline;font-size:13px">Coller un lien</button></p>${e.txt?`<p class="small ${e.err?'warn':''}">${esc(e.txt)}</p>`:''}`;$('syOn').onclick=activerSync;$('syColle').onclick=collerLien;return}
  b.innerHTML=`<p class="small ${e.err?'warn':''}" role="status" style="margin:4px 0 10px">${e.occupe?'<span class="spin"></span>':''}${esc(e.txt||'Activée.')}${c.derniere&&!e.occupe?' <span class="mute">Dernière synchro : '+quand(c.derniere)+'.</span>':''}</p>
   <div class="docs"><div class="doc"><span class="dn">${esc(c.nom)}<small>cet appareil</small></span></div>${(c.autres||[]).map(a=>`<div class="doc"><span class="dn">${esc(a.nom)}<small>vu ${quand(a.vu)}</small></span><span></span><button type="button" class="del" data-sr="${esc(a.id)}">Retirer</button></div>`).join('')}</div>
   <button class="btn" id="syQr" style="width:100%">Associer un appareil</button><div class="fbtn" style="margin-top:8px"><button class="btn2" id="syNow" style="flex:1"${e.occupe?' disabled':''}>Synchroniser</button><button class="btn2" id="syOff" style="flex:1">Désactiver ici</button></div>`;
  $('syQr').onclick=montrerQr;$('syNow').onclick=()=>Sync.synchro();
  const sur=(x,f)=>async()=>{if(!x.dataset.c){x.dataset.c=1;x.textContent='Sûr ?';return}x.disabled=true;try{await f()}catch(er){toast(er.message||'Impossible pour l\'instant.')}x.blur();dessinerSync()};
  $('syOff').onclick=sur($('syOff'),()=>Sync.quitter());for(const x of b.querySelectorAll('[data-sr]'))x.onclick=sur(x,()=>Sync.retirer(x.dataset.sr))}
function activerSync(){openSheet(`<h2>Activer la synchronisation</h2><p class="small">À faire une seule fois, sur un seul appareil. Il te faut un projet Firebase gratuit avec une base Firestore.</p>
  <p class="small"><b>1.</b> Dans Firestore → « Règles », remplace tout par ce texte puis publie :</p><textarea id="syR" rows="6" readonly style="font:12px/1.4 monospace">${esc(REGLES)}</textarea><button type="button" class="btn2" id="syRc" style="width:100%;margin:6px 0 14px">Copier les règles</button>
  <p class="small"><b>2.</b> Colle ici le bloc « firebaseConfig » :</p><textarea id="syC" rows="5" placeholder="const firebaseConfig = { apiKey: …" style="font:12px/1.4 monospace"></textarea>
  <p class="small warn" id="syM" role="status"></p><div class="fbtn"><button class="btn2" id="syX">Annuler</button><button class="btn" id="syG">Tester et activer</button></div>`);
  $('syX').onclick=()=>closeSheet();$('syRc').onclick=async()=>{try{await navigator.clipboard.writeText(REGLES)}catch(_){$('syR').select();document.execCommand('copy')}$('syRc').textContent='Règles copiées'};
  $('syG').onclick=async()=>{$('syG').disabled=true;$('syM').innerHTML='<span class="spin"></span>Test de la connexion…';try{await Sync.creer($('syC').value);closeSheet();dessinerSync();montrerQr();Sync.synchro()}catch(e){$('syM').textContent=e.message||'Activation impossible.';$('syG').disabled=false}}}
function montrerQr(){const l=Sync.lien();const q=qrcode(0,'M');q.addData(l);q.make();
  openSheet(`<h2>Associer un appareil</h2><p class="small">Sur ton téléphone, ouvre l'appareil photo, vise ce code et touche le lien. L'appli s'ouvre et te demande de confirmer.</p><div style="background:#fff;border-radius:12px;padding:8px;max-width:320px;margin:0 auto">${q.createSvgTag({cellSize:4,margin:16,scalable:true})}</div>
  <p class="small warn">Ce code donne accès à toutes tes données : ne le montre et ne l'envoie à personne.</p><div class="fbtn"><button class="btn2" id="syL">Copier le lien</button><button class="btn" id="syX">Terminé</button></div>`);
  $('syX').onclick=()=>closeSheet();$('syL').onclick=async()=>{try{await navigator.clipboard.writeText(l);$('syL').textContent='Lien copié'}catch(_){$('syL').textContent='Copie impossible'}}}
function collerLien(){openSheet(`<h2>Coller un lien</h2><p class="small">Le lien vient de « Associer un appareil », sur ton autre appareil.</p><textarea id="syT" rows="4"></textarea><p class="small warn" id="syM"></p><div class="fbtn"><button class="btn2" id="syX">Annuler</button><button class="btn" id="syG">Continuer</button></div>`);
  $('syX').onclick=()=>closeSheet();$('syG').onclick=()=>{const o=Sync.lireLien($('syT').value);if(!o){$('syM').textContent='Ce lien est incomplet.';return}confirmerLien(o)}}
function confirmerLien(o){const d=o!=='abime'&&Sync.config;
  openSheet(o==='abime'?`<h2>Lien incomplet</h2><p>Affiche de nouveau le QR code sur ton autre appareil et rescanne-le.</p><div class="fbtn"><button class="btn" id="syX">Fermer</button></div>`
  :d?`<h2>Déjà associé</h2><p>${d.espace===o.espace?'Cet appareil est déjà synchronisé avec l\'autre.':'Cet appareil est déjà associé ailleurs. Désactive d\'abord la synchro dans Réglages.'}</p><div class="fbtn"><button class="btn" id="syX">Fermer</button></div>`
  :`<h2>Associer cet appareil ?</h2><p>Ses prestas et ses documents seront mis en commun avec l'autre appareil, dans les deux sens. N'accepte que si c'est <b>toi</b> qui viens d'afficher ce code sur ton propre appareil.</p><p class="small warn" id="syM" role="status"></p><div class="fbtn"><button class="btn2" id="syX">Annuler</button><button class="btn" id="syG">Associer</button></div>`);
  $('syX').onclick=()=>closeSheet();if($('syG'))$('syG').onclick=async()=>{$('syG').disabled=true;$('syM').innerHTML='<span class="spin"></span>Connexion…';try{await Sync.rejoindre(o);Local.garantir();closeSheet();go('reglages');$('syCard').scrollIntoView({block:'center'});Sync.synchro()}catch(e){$('syM').textContent=e.message||'Association impossible.';$('syG').disabled=false}}}
const vueSync=()=>{dessinerSync();const l=Sync.prendreLien();if(l)setTimeout(()=>confirmerLien(l),400)};Sync.surVue(vueSync);vueSync();

/* ---------- couleurs stables par société : les 8 plus grosses, toutes périodes ---------- */
let COLS=new Map(),CALC=null;
function majCouleurs(){const t={};for(const m of M)if(!NW(m)&&m.statut!=='option'&&m.employeur)t[m.employeur]=(t[m.employeur]||0)+(+m.brut||0);COLS=new Map(Object.entries(t).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,8).map(([e],i)=>[e,i+1]))}
const socCol=e=>e==='__FT'?'var(--cft)':COLS.has(e)?`var(--c${COLS.get(e)})`:'var(--c0)';

/* ---------- graphique mois par mois ---------- */
let gr={u:'h',p:'statut',ft:true};try{gr=Object.assign(gr,JSON.parse(localStorage.getItem('mi-graph')||'{}'))}catch(_){}
const grFmt=v=>gr.u==='h'?num(v)+' h':eur(v);
function renderBars(p){const months=monthsOf(p),petit=innerWidth<720,ST={valide:'Validées (AEM)',attente:'AEM manquante',confirmee:'Confirmées',option:'Options'};
  for(const b of $('grU').children)b.setAttribute('aria-pressed',b.dataset.gu===gr.u);for(const b of $('grP').children)b.setAttribute('aria-pressed',b.dataset.gp===gr.p);$('grFt').checked=gr.ft;$('grFtW').hidden=gr.u==='h';
  const val=m=>{const q=m.statut==='confirmee'||m.statut==='option'?planVals(m):{h:+m.heures||0,b:+m.brut||0};return gr.u==='h'?q.h:q.b};
  const data=months.map(d=>{const S=new Map();let tot=0;
    for(const m of M){if(m.statut==='indispo'||!inPer(m,p))continue;const f=pd(m.fin||m.debut);if(f.getFullYear()!==d.getFullYear()||f.getMonth()!==d.getMonth())continue;
      if(m.statut==='ft'){if(gr.u==='h'||!gr.ft||FTX.has(m.id))continue;const v=+m.brut||0;if(!v)continue;const s=S.get('ft')||{o:99,lab:'France Travail',col:socCol('__FT'),op:1,v:0,net:0,j:0,L:{}};s.v+=v;s.net+= +m.net||0;s.j+= +m.jours||0;S.set('ft',s);tot+=v;continue}
      const v=val(m);if(!v)continue;const c=cat(m),e=m.employeur||'Sans nom';tot+=v;let k,s;
      if(gr.p==='statut'){k=c;s=S.get(k)||{o:['valide','attente','confirmee','option'].indexOf(c),lab:ST[c],col:COL[c],op:1,v:0,L:{}}}
      else{const n=COLS.get(e)||50,q=c==='confirmee'?1:c==='option'?2:0;k=n+'-'+q;s=S.get(k)||{o:n+q/10,soc:n,lab:n===50?'Autres sociétés':e,col:n===50?'var(--c0)':socCol(e),op:[1,.55,.3][q],st:['','confirmé','en option'][q],v:0,L:{}}}
      s.v+=v;s.L[e]=(s.L[e]||0)+v;S.set(k,s)}
    return{tot,segs:[...S.values()].sort((a,b)=>a.o-b.o)}});
  const mx=Math.max(gr.u==='h'?40:500,...data.map(r=>r.tot))*1.18;
  /* sur petit écran, les blocs trop fins rejoignent « Autres sociétés » ; le détail reste au toucher */
  if(gr.p==='soc'&&petit)for(const r of data){const fin=r.segs.filter(s=>s.soc&&s.soc!==50&&s.v<mx*.035);if(fin.length<2)continue;let a=r.segs.find(s=>s.soc===50&&s.op===1);if(!a){a={o:50,soc:50,lab:'Autres sociétés',col:'var(--c0)',op:1,v:0,L:{}};r.segs.push(a)}for(const s of fin){a.v+=s.v;for(const e in s.L)a.L[e]=(a.L[e]||0)+s.L[e]}r.segs=r.segs.filter(s=>!fin.includes(s)).sort((x,y)=>x.o-y.o)}
  BARS={months,data};const gc=`grid-template-columns:repeat(${months.length},minmax(0,1fr))`;$('bars').style.cssText=gc;$('blab').style.cssText=gc;
  const court=v=>gr.u==='h'?num(v):petit?(v/1000).toFixed(1).replace('.',',')+'k':Math.round(v).toLocaleString('fr-FR')+' €';
  $('bars').innerHTML=data.map((r,i)=>`<div class="bar" data-bi="${i}">${r.segs.map((s,j)=>`<i data-k="${j}" style="height:calc(${s.v/mx*100}% - 2px)"><b style="background:${s.col};opacity:${s.op}"></b></i>`).join('')}${r.tot?`<span class="bv">${court(r.tot)}</span>`:''}</div>`).join('');
  $('blab').innerHTML=months.map(d=>`<span>${MOIS[d.getMonth()].replace('.','').slice(0,4)}</span>`).join('');
  const vus=new Map();for(const r of data)for(const s of r.segs){const k=s.soc||s.lab;if(!vus.has(k))vus.set(k,s)}
  $('grL').innerHTML=[...vus.values()].sort((a,b)=>a.o-b.o).map(s=>`<span><i style="background:${s.col}"></i>${esc(s.soc&&s.soc!==50?acr(s.lab)||s.lab:s.lab)}</span>`).join('')+(gr.p==='soc'&&data.some(r=>r.segs.some(s=>s.op<1))?'<span class="mute">plus clair : confirmé, puis option</span>':'')}
function bubbleHTML(i,k){const r=BARS.data[i],d=BARS.months[i],s=r.segs[k];if(!s)return'';const L=Object.entries(s.L).sort((a,b)=>b[1]-a[1]);
  return `<div class="bbh"><b style="background:${s.col}"></b>${esc(s.lab)}${s.st?' · '+s.st:''} · ${MOISL[d.getMonth()]} ${d.getFullYear()}</div><div class="bbt">${grFmt(s.v)}</div>`+(s.net!=null?`<div class="bbl"><span>Net versé</span><span>${eur(s.net)}</span></div><div class="bbl"><span>Jours indemnisés</span><span>${s.j}</span></div>`:L.length>1||s.lab!==(L[0]||[])[0]?L.map(([e,v])=>`<div class="bbl"><span>${esc(acr(e)||e)}</span><span>${grFmt(v)}</span></div>`).join(''):'')+`<div class="bbl mute"><span>Part du mois</span><span>${Math.round(s.v/r.tot*100)} %</span></div>`}
$('barsC').addEventListener('click',e=>{const u=e.target.closest('[data-gu]'),q=e.target.closest('[data-gp]');if(u)gr.u=u.dataset.gu;if(q)gr.p=q.dataset.gp;if(u||q){try{localStorage.setItem('mi-graph',JSON.stringify(gr))}catch(_){}hideBubble();renderBars(period())}});
$('grFt').onchange=()=>{gr.ft=$('grFt').checked;try{localStorage.setItem('mi-graph',JSON.stringify(gr))}catch(_){}renderBars(period())};

/* ---------- lecture en arrière-plan des AEM et bulletins déjà rangés ---------- */
const LV=4;let LECT={},MOD={m:{},man:{}},COR=[],SAV=null,anaEnCours=false,anaReste=0;const AVAL=new Set();
const mig=()=>{MOD.m=MOD.m||{};MOD.man=MOD.man||{};MOD.f=MOD.f||{};MOD.dec=MOD.dec||{}};
/* MOD.f : présentations validées, par société ; MOD.dec : découpage corrigé à la main, par document.
   Un modèle de bulletin ne sert que pour sa société ; ceux de l'ancienne version (sans v:2) sont ignorés. */
const modBp=emp=>Object.values(MOD.m).find(m=>m.type==='bp'&&m.v===2&&empSame(m.emp,emp));
const cleF=(emp,sig)=>norm(emp)+'|'+sig;
const kindOf=d=>{const k=docKind(d);return k==='autre'&&LECT[d.id]&&LECT[d.id].t?LECT[d.id].t:k};
const modelesPour=(type,emp,texte)=>{const t=norm(texte);return Object.values(MOD.m).filter(m=>m.type===type&&((emp&&empSame(m.emp,emp))||(m.txt&&norm(m.txt).length>=3&&t.includes(norm(m.txt)))))};
const modSig=emp=>{const m=modBp(emp),n=norm(emp);return(m?m.id:'')+Object.keys(MOD.f).filter(k=>k.startsWith(n+'|')&&MOD.f[k].une).sort().join()};
async function pagesDe(blob){const doc=await ouvrirPdf(blob),P=[];try{for(let i=1;i<=Math.min(doc.numPages,40);i++){const pg=await doc.getPage(i),v=pg.getViewport({scale:1});P.push(Lecture.mots((await pg.getTextContent()).items,v.width,v.height));pg.cleanup()}}finally{doc.destroy()}return P}
async function lireDoc(d,emp){const k=docKind(d);if(!/pdf/.test(d.type)&&!/\.pdf$/i.test(d.name||''))return{v:LV,t:k==='autre'?'':k,d:[],vide:true};
  const B=await Local.blob(d.id);if(!B)return null;
  if(k==='aem'||k==='autre'){const doc=await ouvrirPdf(B);let r;try{r=await Lecture.lirePdf(doc,d.name)}finally{doc.destroy()}if(r.type!=='bp'||k==='aem')return{v:LV,t:r.type||'',d:r.type==='aem'?r.docs.map(e=>({debut:e.debut,fin:e.fin,h:e.heures,j:e.jours,b:e.brut,emp:e.employeur,num:e.numero,p:e.page})):[],vide:r.vide}}
  return lireBp(await pagesDe(B),emp,d.id)}
function lireBp(P,emp,id){const txt=P.map(T=>T.map(t=>t.s).join(' ')).join(' '),m=modBp(emp),dec=MOD.dec[id];let F=[],mod='';
  const essai=o=>{let f=Controle.lireFiches(P,o);if(!dec&&f.length>1&&f[0].debut&&MOD.f[cleF(emp,f[0].sig)]&&MOD.f[cleF(emp,f[0].sig)].une)f=Controle.lireFiches(P,Object.assign({une:1},o));return f},base=dec==='une'?{une:1}:dec==='sep'?{sep:1}:{};
  /* lecture normale d'abord ; le modèle appris sert si elle échoue, ou si l'utilisateur l'a jugée fausse */
  if(!m||!m.prio)F=essai(base);if(m&&(m.prio||!F.length||F.some(f=>!f.debut))){const G=essai(Object.assign({libelle:m.lib,rang:m.rang||0,libPer:m.per},base));if(G.length&&(m.prio||!F.length||G.every(f=>f.debut))){F=G;mod=m.id}}
  return{v:LV,mv:modSig(emp),t:'bp',n:P.length,d:F.map(f=>({debut:f.debut,fin:f.fin,mois:f.mois?1:0,b:f.brut,p:f.page,pp:f.pages,sig:f.sig,z:f.zone,dt:f.doute?1:0,lab:f.lab})),vide:txt.replace(/\s/g,'').length<40}}
async function analyserFond(){if(anaEnCours||!loaded)return;anaEnCours=true;let n=0;
  try{for(;;){const Q=[],vu=new Set();for(const m of M){if(NW(m))continue;for(const d of m.docs||[]){if(vu.has(d.id))continue;vu.add(d.id);const k=docKind(d);if((k==='aem'||k==='bp'||k==='autre')&&!(LECT[d.id]&&(LECT[d.id].v===LV||(LECT[d.id].v===3&&k==='aem'))&&(LECT[d.id].t!=='bp'||LECT[d.id].vide||(LECT[d.id].mv||'')===modSig(m.employeur))))Q.push([d,m.employeur])}}
      anaReste=Q.length;if(!Q.length)break;const[d,emp]=Q[0];let r=null;try{r=await lireDoc(d,emp)}catch(_){r={v:LV,t:'',d:[],vide:false}}
      if(!r)r={v:LV,t:'',d:[],absent:true};else if(r.vide&&r.t==='bp')r.mv=modSig(emp);LECT[d.id]=r;n++;if(n%15===0){await Local.meta('lectures',LECT);CALC=null;if($('sheet').hidden&&view!=='reglages')renderAll()}
      await new Promise(x=>setTimeout(x,document.hidden?200:25))}}
  finally{anaEnCours=false;anaReste=0}
  if(n){await Local.meta('lectures',LECT);CALC=null;if($('sheet').hidden)renderAll()}
  if(AVAL.size&&$('sheet').hidden){const q=aValider([...AVAL],true);AVAL.clear();if(q.length)validerSuite(q,()=>closeSheet())}}

/* ---------- AEM, bulletins, contrôle ---------- */
function calc3(){if(CALC)return CALC;const A=[],cle=new Map(),B=[],sig=new Map(),nonLus=[];
  const ajA=a=>{const k=[a.emp,a.debut,a.fin,a.b,a.h].join('|'),L=cle.get(k)||[];const x=L.find(y=>!y.num||!a.num||y.num===a.num);if(x){x.ms.push(a.ms[0]);return}L.push(a);cle.set(k,L);A.push(a)};
  for(const m of M){if(m.statut!=='travaillee')continue;const emp=m.employeur||'Sans nom',D=(m.decl||[]).filter(x=>x.src==='aem'&&x.d),docs=(m.docs||[]),dA=docs.filter(d=>kindOf(d)==='aem');let n=0;const lu=(id,d,f)=>{const L=LECT[id];return L&&L.d.find(e=>e.debut===d&&e.fin===f)};
    for(const x of D){const e=x.doc&&lu(x.doc,x.d,x.f||x.d),seul=D.length===1;ajA({emp,debut:x.d,fin:x.f||x.d,h:x.h!=null?+x.h:seul?+m.heures||0:0,j:x.j!=null?+x.j:seul?+m.jours||0:0,b:x.b!=null?+x.b:seul?+m.brut||0:0,doc:x.doc||null,p:e?e.p:1,num:e?e.num:'',ms:[m]});n++}
    for(const d of dA){if(D.some(x=>x.doc===d.id))continue;for(const e of(LECT[d.id]||{d:[]}).d){if(e.b==null||e.h==null)continue;if(!ovl(e.debut,e.fin,m.debut,m.fin||m.debut)||(e.emp&&!empSame(matchEmp(e.emp),emp)))continue;if(D.some(x=>x.d===e.debut&&(x.f||x.d)===e.fin))continue;ajA({emp,debut:e.debut,fin:e.fin,h:e.h,j:e.j,b:e.b,doc:d.id,p:e.p,num:e.num,ms:[m]});n++}}
    if(!n&&(m.aem||dA.length))ajA({emp,debut:m.debut,fin:m.nuit?workDays(m).slice(-1)[0]:(m.fin||m.debut),h:+m.heures||0,j:+m.jours||0,b:+m.brut||0,doc:dA[0]?dA[0].id:null,p:1,num:'',ms:[m],saisi:true});
    for(const d of docs){if(kindOf(d)!=='bp')continue;const L=MOD.man[d.id]?{d:MOD.man[d.id]}:LECT[d.id];if(!L)continue;const T=L.d.filter(x=>x.b&&x.debut);
      if(!T.length){if(!nonLus.some(x=>x.d.id===d.id))nonLus.push({d,m,vide:L.vide});continue}
      const s=emp+'|'+(d.size||'')+'|'+JSON.stringify(T.map(x=>[x.debut,x.fin,x.b])),y=sig.get(s);if(y){y.forEach(b=>b.ms.includes(m)||b.ms.push(m));continue}
      const N=T.map(x=>({emp,debut:x.debut,fin:x.fin||x.debut,brut:x.b,mois:x.mois,p:x.p||1,pp:x.pp||[x.p||1],sig:x.sig||'',dt:x.dt,man:!!MOD.man[d.id],d,ms:[m]}));sig.set(s,N);B.push(...N)}}
  const G=Controle.comparer(B,A.map(a=>Object.assign(a,{brut:a.b}))).filter(g=>g.B.length),et=new Map();
  for(const g of G){g.k='ctl:'+norm(g.emp)+':'+g.debut+':'+g.fin+':'+g.sb+':'+g.sa;g.vu=!!IGN[g.k];const e=g.etat==='ok'||g.vu?'ok':g.etat==='sansAem'?'':'ecart';if(e)for(const x of[...g.B,...g.A])for(const m of x.ms)if(et.get(m.id)!=='ecart'&&ovl(m.debut,m.fin||m.debut,g.debut,g.fin))et.set(m.id,e)}
  const vus=new Map();for(const g of G)if(g.etat==='ok'&&g.B.length===g.B.filter(b=>!b.dt).length)for(const b of g.B)if(b.sig&&!b.man){const k=cleF(b.emp,b.sig);if(!vus.has(k))vus.set(k,new Set());vus.get(k).add(b.d.id)}
  /* une présentation est connue si tu l'as validée, ou si un bulletin pareil est tombé juste avec son AEM */
  const connu=(b,strict)=>{if(b.man)return true;const k=cleF(b.emp,b.sig);if(MOD.f[k]&&MOD.f[k].ok&&!b.dt)return true;if(MOD.dec[b.d.id]&&MOD.f[k]&&MOD.f[k].ok)return true;const S=vus.get(k);return!b.dt&&!!S&&(strict?[...S].some(x=>x!==b.d.id):S.size>0)};
  return CALC={A,B,G,nonLus,et,connu,neufs:B.filter(b=>!connu(b))}}

/* ---------- documents manquants : réclamés seulement une fois le mois terminé ---------- */
const moisJ=m=>[...new Set(workDays(m).map(d=>d.slice(0,7)))];
function couvert(m,kind,mo){const C=calc3(),emp=m.employeur||'Sans nom',docs=(m.docs||[]).filter(d=>kindOf(d)===kind),W=workDays(m).filter(d=>d.startsWith(mo)),L=kind==='aem'?C.A.filter(a=>a.doc):C.B;
  if(L.some(x=>x.emp===emp&&!x.saisi&&W.some(d=>d>=x.debut&&d<=x.fin)))return true;if(!docs.length)return false;const MO=moisJ(m);if(MO.length===1||docs.length>=MO.length)return true;
  const miens=L.filter(x=>x.ms.includes(m)&&!x.saisi);if(!miens.length)return true;if(kind==='aem')return miens.reduce((s,x)=>s+x.j,0)>=(+m.jours||workDays(m).length);return miens.some(x=>x.debut.slice(0,7)===mo||x.fin.slice(0,7)===mo)}
function manquants(){const t=iso(today()).slice(0,7),R=[],S2=[];for(const m of M){if(m.statut!=='travaillee')continue;const MO=moisJ(m).filter(x=>x<t);if(!MO.length)continue;
    for(const mo of MO)for(const kind of['aem','bp']){const k='m:'+m.id+':'+kind+':'+mo;if(IGN[k]||(kind==='aem'&&IGN['doc:'+m.id]))continue;if(!couvert(m,kind,mo))R.push({m,kind,mois:mo,k})}
    const fin=moisJ(m).slice(-1)[0];if(fin<t)for(const kind of['ctt','cs']){const k='m:'+m.id+':'+kind+':'+fin;if(!IGN[k]&&!hasKind(m,kind))S2.push({m,kind,mois:fin,k})}}
  const tri=(a,b)=>b.mois.localeCompare(a.mois)||b.m.debut.localeCompare(a.m.debut)||a.kind.localeCompare(b.kind);return{R:R.sort(tri),S:S2.sort(tri)}}
const moisTxt=x=>MOISL[+x.slice(5,7)-1]+' '+x.slice(0,4);
async function ignorer(k,v){if(v===false)delete IGN[k];else IGN[k]=true;CALC=null;try{await db.doc('config/rappels').set({ignore:Object.assign({},IGN)})}catch(_){toast('Pas pu enregistrer.')}}
let manqAutres=false;
function openManquants(){const Q=manquants();const bloc=L=>{const par=new Map();for(const x of L){const k=x.mois+'|'+x.m.id;if(!par.has(k))par.set(k,[]);par.get(k).push(x)}let h='',c='';
    for(const X of par.values()){const{m,mois}=X[0];if(mois!==c){h+=`<div class="dm">${moisTxt(mois)}</div>`;c=mois}h+=`<div class="mq"><b>${esc(m.employeur||'Sans nom')}</b> <span class="small mute">${rangesTxt(workDays(m).filter(d=>d.startsWith(mois)))}${m.titre?' · '+esc(m.titre):''}</span>${X.map(x=>`<div class="ti"><span>${DT[x.kind]}</span><button type="button" class="btn" data-mqa="${esc(x.k)}">Ajouter</button><button type="button" class="btn2" data-mqi="${esc(x.k)}">Ignorer</button></div>`).join('')}</div>`}return h};
  const top=$('panel').scrollTop;openSheet(`<h2>Documents manquants</h2><p class="small mute">Un document est réclamé à partir du 1er du mois suivant. « Ignorer » : pour un document que tu n'auras jamais.</p>${Q.R.length?bloc(Q.R):'<p>Rien ne manque, tout est à jour.</p>'}
    ${Q.S.length?`<button type="button" class="btn2" id="mqS" style="width:100%;margin-top:14px">${manqAutres?'Masquer':'Voir'} les contrats et congés spectacles à compléter (${Q.S.length})</button>${manqAutres?bloc(Q.S):''}`:''}<div class="fbtn"><button class="btn2" id="mqX">Fermer</button></div>`);$('panel').scrollTop=top;
  const T=[...Q.R,...Q.S];$('mqX').onclick=()=>closeSheet();if($('mqS'))$('mqS').onclick=()=>{manqAutres=!manqAutres;openManquants()};
  $('panel').querySelectorAll('[data-mqa]').forEach(b=>b.onclick=()=>{const x=T.find(y=>y.k===b.dataset.mqa);if(x)ajouterDirect(x.m,x.kind,openManquants)});$('panel').querySelectorAll('[data-mqi]').forEach(b=>b.onclick=async()=>{await ignorer(b.dataset.mqi);openManquants()})}
function ajouterDirect(m,kind,retour){const i=document.createElement('input');i.type='file';i.accept='application/pdf,image/*';i.multiple=true;i.onchange=async()=>{const F=[...i.files].filter(okType);if(!F.length)return;const up=[];
    openSheet(`<h2>${DT[kind]}</h2><p id="adM"><span class="spin"></span>Ajout en cours…</p>`);const m0=()=>M.find(x=>x.id===m.id)||m;
    try{if(kind!=='aem'){let r=Object.assign({},m0(),{docs:[...(m0().docs||[])]}),n=0,deja=0;const neufs=[];for(const f of F){if(r.docs.some(d=>d.name===f.name&&+d.size===f.size)){deja++;continue}const d=await uploadDoc(f);d.kind=kind;r.docs.push(d);neufs.push(d);n++}
        if(n&&!(await saveM(r)))throw 0;let t=n?`${DT[kind]} ajouté à ${r.employeur} (${dd(r.debut)}).`:'Ce fichier est déjà joint à cette presta.';
        if(kind==='bp')for(const d of neufs){const l=await lireDoc(d,r.employeur).catch(()=>null);if(l){LECT[d.id]=l;await Local.meta('lectures',LECT);CALC=null;const e=l.d.find(x=>x.b&&x.debut);if(!e)t+=' Le brut n\'a pas pu être lu.';else if(!l.d.some(x=>ovl(x.debut,x.fin,r.debut,r.fin||r.debut)))t+=` Attention : ce bulletin concerne le ${dd(e.debut)}, pas cette presta.`;else{await new Promise(x=>setTimeout(x,60));const g=calc3().G.find(g=>g.B.some(b=>b.d.id===d.id));if(g)t+=g.etat==='ok'?` Brut conforme à l'AEM : ${eur2(g.sb)}.`:g.etat==='sansAem'?` Brut lu : ${eur2(g.sb)}.`:` Attention : ${eur2(g.sb)} sur le bulletin, ${eur2(g.sa)} sur l'AEM.`}}}
        toast(t);const q=kind==='bp'?aValider(neufs.map(d=>d.id),true):[];const fin=()=>{retour?retour():closeSheet(true)};if(q.length)validerSuite(q,fin);else fin();return}
      const P=[],reste=[];let non=[];for(const f of F){const doc=await uploadDoc(f);up.push(doc.id);const R=await lireAem(f,m.employeur);if(!R.docs.length){non.push({type:'aem',doc,src:f.name,nonLu:true,lisible:!R.vide,debut:m.debut,fin:m.fin||m.debut});continue}
        for(const a of R.docs){Object.assign(a,{doc,src:f.name});(ovl(a.debut,a.fin,m.debut,m.fin||m.debut)&&(!a.employeur||empSame(matchEmp(a.employeur),m.employeur))?P:reste).push(a)}}
      let alerte='';if(!P.length&&!non.length&&reste.length){P.push(reste.shift());const a=P[0];alerte=!empSame(matchEmp(a.employeur),m.employeur)?`Cette AEM est au nom de ${a.employeur}, pas de ${m.employeur}`:`Cette AEM va du ${dd(a.debut)} au ${dd(a.fin)}, en dehors de cette presta`}
      const g={kind:'presta',target:m0(),emp:m.employeur,debut:m.debut,fin:m.fin||m.debut,items:[...P,...non]};prefill(g);if(alerte)g.warn=[alerte,...(g.warn||[])];
      review([g,...(reste.length?group(reste):[])],up,retour)}
    catch(e){$('adM').textContent=e&&e.code==='quota_exceeded'?'Plus assez de place sur cet appareil.':'Le fichier n\'a pas pu être ajouté.';$('panel').insertAdjacentHTML('beforeend','<div class="fbtn"><button class="btn" id="adF">Fermer</button></div>');$('adF').onclick=()=>closeSheet()}};i.click()}
const eur2=n=>(+n||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
/* AEM : lecture normale, puis modèles appris */
async function lireAem(f,emp){const r=await lire(f);if(r.docs.length&&r.type==='aem')return r;if(r.vide||!/pdf/.test(f.type))return{docs:[],vide:r.vide,texte:r.texte};
  const D=[],P=await pagesDe(f);for(const mo of modelesPour('aem',emp||'',r.texte)){P.forEach((T,i)=>{const e=Controle.parModele(T,mo);if(e){e.page=i+1;e.employeur=e.employeur||emp||'';D.push(e)}});if(D.length)break}return{docs:D,vide:false,texte:r.texte}}

function renderBlocs(){const Q=manquants(),b=$('mqB');b.hidden=!Q.R.length;if(Q.R.length){const n=new Set(Q.R.map(x=>x.m.id)).size;b.innerHTML=`<b>${Q.R.length} document${Q.R.length>1?'s':''} manquant${Q.R.length>1?'s':''}</b><span>${n} presta${n>1?'s':''} · touche pour voir et ajouter ›</span>`}
  const C=calc3(),ec=C.G.filter(g=>!g.vu&&(g.etat==='plus'||g.etat==='moins')&&g.B.every(b=>C.connu(b))).length,ok=C.G.filter(g=>g.etat==='ok'||g.vu).length,nl=C.nonLus.length,nv=new Set(C.neufs.map(b=>b.d.id)).size;$('ctB').hidden=!C.G.length&&!nl&&!anaEnCours;
  $('ctB').classList.toggle('al',ec>0||nv>0);$('ctB').innerHTML=`<b>Contrôle des salaires</b><span>${anaEnCours&&anaReste?`Lecture des documents : encore ${anaReste}…`:`${ok} conforme${ok>1?'s':''}${ec?` · ${ec} écart${ec>1?'s':''}`:''}${nv?` · ${nv} à valider`:''}${nl?` · ${nl} non lu${nl>1?'s':''}`:''} ›`}</span>`;
  $('coB').hidden=!COR.length;$('coB').textContent=`Corbeille (${COR.length})`}
$('mqB').onclick=openManquants;$('ctB').onclick=()=>openControle();$('coB').onclick=openCorbeille;

/* ---------- contrôle bulletin / AEM ---------- */
const perTxt=g=>g.debut===g.fin?dd(g.debut)+'/'+g.debut.slice(0,4):dd(g.debut)+' → '+dd(g.fin)+'/'+g.fin.slice(0,4);
let ctTous=false;
function openControle(){const C=calc3(),E=C.G.filter(g=>!g.vu&&(g.etat==='plus'||g.etat==='moins')&&g.B.every(b=>C.connu(b))),NV=[...new Map(C.neufs.map(b=>[b.d.id,b])).values()],SA=C.G.filter(g=>g.etat==='sansAem'&&!g.vu),OK=C.G.filter(g=>g.etat==='ok'||g.vu),tri=(a,b)=>b.debut.localeCompare(a.debut);
  const lig=(g,i)=>`<button type="button" class="dr" data-cg="${C.G.indexOf(g)}"><span class="dw"><b>${esc(g.emp)}</b><small>${perTxt(g)}</small></span><span style="text-align:right"><b class="${g.etat==='ok'?'evp':g.vu?'':'evm'}">${g.etat==='ok'?'✓ '+eur2(g.sb):g.etat==='sansAem'?'pas d\'AEM':(g.ecart>0?'+':'−')+eur2(Math.abs(g.ecart))}</b><br><small class="mute">${g.etat==='ok'?'':'bulletin '+eur2(g.sb)}</small></span></button>`;
  openSheet(`<h2>Contrôle des salaires</h2><p class="small mute">Le brut de chaque bulletin est comparé au total des AEM du même employeur sur la même période. L'appli ne change jamais tes montants.${anaEnCours?` <b>Lecture en cours, encore ${anaReste} documents.</b>`:''}</p>
   ${E.length?`<h3 class="dy">À vérifier</h3>${E.sort(tri).map(lig).join('')}`:'<p><b>Aucun écart.</b></p>'}
   ${NV.length?`<h3 class="dy">Présentation nouvelle, à valider</h3>${NV.map((b,i)=>`<div class="ti"><span>${esc(b.emp)} · ${b.debut?perTxt(b):''}<br><small class="mute">${eur2(b.brut)} · ${esc(b.d.name)}</small></span><span></span><button type="button" class="btn" data-nv="${i}">Vérifier</button></div>`).join('')}`:''}
   ${C.nonLus.length?`<h3 class="dy">Bulletins non lus</h3>${C.nonLus.map((x,i)=>`<div class="ti"><span>${esc(x.m.employeur)} · ${dd(x.m.debut)}/${x.m.debut.slice(0,4)}<br><small class="mute">${x.vide?'scan ou photo : ':''}${esc(x.d.name)}</small></span><span></span><button type="button" class="btn2" data-nl="${i}">${x.vide?'Saisir le brut':'Montrer où lire'}</button></div>`).join('')}`:''}
   ${SA.length?`<h3 class="dy">Bulletin sans AEM sur la période</h3>${SA.sort(tri).map(lig).join('')}`:''}
   ${OK.length?`<button type="button" class="btn2" id="ctT" style="width:100%;margin-top:14px">${ctTous?'Masquer':'Voir'} les conformes (${OK.length})</button>${ctTous?OK.sort(tri).map(lig).join(''):''}`:''}<div class="fbtn"><button class="btn2" id="ctX">Fermer</button></div>`);
  $('ctX').onclick=()=>closeSheet();if($('ctT'))$('ctT').onclick=()=>{ctTous=!ctTous;openControle()};
  $('panel').querySelectorAll('[data-cg]').forEach(b=>b.onclick=()=>detailControle(C.G[+b.dataset.cg]));
  $('panel').querySelectorAll('[data-nv]').forEach(b=>b.onclick=()=>{const x=NV[+b.dataset.nv];validerBulletin(x.d,x.ms[0],openControle)});
  $('panel').querySelectorAll('[data-nl]').forEach(b=>b.onclick=()=>{const x=C.nonLus[+b.dataset.nl];x.vide?saisirBrut(x.d,x.m,{},openControle):openApprendre(x.d,'bp',x.m,openControle)})}
function detailControle(g){const dA=g.A.filter(a=>a.doc);const aDoc=a=>{for(const m of a.ms){const d=(m.docs||[]).find(d=>d.id===a.doc);if(d)return d}return null};
  const txt=g.etat==='ok'?'Les montants correspondent.':g.etat==='sansAem'?'Aucune AEM trouvée pour cet employeur sur cette période.':g.etat==='plus'?`Le bulletin dépasse les AEM de ${eur2(g.ecart)}. Il manque peut-être une AEM.`:`Les AEM dépassent le bulletin de ${eur2(-g.ecart)}. Il manque peut-être un bulletin.`;
  openSheet(`<h2>${esc(g.emp)}</h2><p class="small mute">${perTxt(g)}</p><p class="${g.etat==='ok'?'':'rvwarn'}">${txt}</p><div class="f2 ctd"><div><b>Bulletin${g.B.length>1?'s':''} : ${eur2(g.sb)}</b>${g.B.map((b,i)=>`<button type="button" class="dr" data-cb="${i}"><span class="dw"><b>${eur2(b.brut)}</b><small>${b.mois?moisTxt(b.debut.slice(0,7)):perTxt(b)}${b.pp.length>1?' · pages '+b.pp.join(' et '):b.p>1?' · page '+b.p:''}</small></span>›</button>`).join('')}<div class="rvpi" id="ctP1"></div></div>
   <div><b>AEM : ${eur2(g.sa)}</b>${g.A.map((a,i)=>`<button type="button" class="dr" data-ca="${i}"><span class="dw"><b>${eur2(a.b)}</b><small>${perTxt(a)}${a.saisi?' · montant de la presta':''}</small></span>›</button>`).join('')||'<p class="small mute">aucune</p>'}<div class="rvpi" id="ctP2"></div></div></div>
   <button type="button" class="btn2" id="cdA" style="width:100%;margin-top:10px">Voir ou corriger ce que l'appli a lu</button>
   <div class="fbtn"><button class="btn2" id="cdX">‹ Retour</button>${g.etat!=='ok'?`<button class="btn2" id="cdV">${g.vu?'Signaler de nouveau':'C\'est normal, ne plus signaler'}</button>`:''}</div>`);
  const ici=()=>detailControle(g);if(g.B[0])previewInto($('ctP1'),g.B[0].d,g.B[0].p);const a0=dA[0]&&aDoc(dA[0]);a0?previewInto($('ctP2'),a0,dA[0].p):$('ctP2').remove();
  $('panel').querySelectorAll('[data-cb]').forEach(b=>b.onclick=()=>{const x=g.B[+b.dataset.cb];openViewer(Object.assign({},x.d,{page:x.p}),ici)});$('panel').querySelectorAll('[data-ca]').forEach(b=>b.onclick=()=>{const x=g.A[+b.dataset.ca],d=x.doc&&aDoc(x);d?openViewer(Object.assign({},d,{page:x.p}),ici):toast('Aucun document joint pour cette AEM.')});
  $('cdX').onclick=()=>openControle();$('cdA').onclick=()=>validerBulletin(g.B[0].d,g.B[0].ms[0],openControle);if($('cdV'))$('cdV').onclick=async()=>{await ignorer(g.k,!g.vu);openControle()};}

/* ---------- valider ce que l'appli a lu ---------- */
/* seul un vrai libellé de total est retenu, pas le nom d'une presta */
const LIBOK=/BRUT|TOTAL|SALAIRE|REMUNERATION|GAINS?/;
function aValider(ids,strict){CALC=null;const C=calc3(),R=[];for(const id of ids){const b=C.B.find(b=>b.d.id===id&&!C.connu(b,strict))||C.nonLus.filter(x=>x.d.id===id&&!x.vide).map(x=>({d:x.d,ms:[x.m]}))[0];if(b)R.push([b.d,b.ms[0]])}return R}
function validerSuite(Q,fin){if(!Q.length)return fin();const[d,m]=Q[0];validerBulletin(d,m,()=>validerSuite(Q.slice(1),fin),Q.length)}
async function validerBulletin(d,m,retour,reste){const emp=m.employeur||'Sans nom',B=await Local.blob(d.id);if(!B){toast('Fichier absent de cet appareil.');return retour()}
  let P;try{P=await pagesDe(B)}catch(_){toast('Ce fichier ne peut pas être ouvert.');return retour()}
  const l=lireBp(P,emp,d.id);LECT[d.id]=l;CALC=null;const F=l.d,dec=MOD.dec[d.id]||'auto',pr=x=>x.debut?x.mois?moisTxt(x.debut.slice(0,7)):perTxt(x):'<span class="warn">non trouvée</span>',ok=F.length&&F.every(f=>f.debut);let k=0;
  const g=calc3().G.find(g=>g.B.some(b=>b.d.id===d.id));
  openSheet(`<h2>L'appli a-t-elle bien lu ?</h2><p class="small mute">${esc(d.name||'')}${reste>1?` · encore ${reste} bulletins à valider`:''}</p>
   ${F.length?F.map((f,i)=>`<button type="button" class="vfi" data-vf="${i}" aria-pressed="${i===0}"><span class="vft">${F.length>1?`Fiche ${i+1} · `:''}${f.pp.length>1?'pages '+f.pp.join(' et '):'page '+f.p}</span><span class="vfl"><span>Employeur</span><b>${esc(emp)}</b></span><span class="vfl"><span>Période</span><b>${pr(f)}</b></span><span class="vfl"><span>Brut</span><b>${eur2(f.b)}</b></span><small class="mute">lu sur la ligne « ${esc(f.lab)} »</small></button>`).join(''):'<p class="rvwarn">Je ne trouve pas de montant brut sur ce bulletin.</p>'}
   ${F.some(f=>f.dt)?'<p class="rvwarn"><b>Une ou plusieurs fiches ?</b>Je ne suis pas sûr du découpage de ce PDF. Choisis ci-dessous.</p>':''}
   ${l.n>1?`<div class="fld"><label>Ce PDF de ${l.n} pages contient</label><div class="persel light" id="vD"><button type="button" data-vd="auto" aria-pressed="${dec==='auto'}">Automatique</button><button type="button" data-vd="une" aria-pressed="${dec==='une'}">Une seule fiche</button><button type="button" data-vd="sep" aria-pressed="${dec==='sep'}">Une fiche par page</button></div></div>`:''}
   ${g&&g.A.length?`<p class="small ${g.etat==='ok'?'':'warn'}">${g.etat==='ok'?'✓ Ce brut correspond à tes AEM.':`Tes AEM donnent ${eur2(g.sa)} sur cette période.`}</p>`:''}
   <div class="apz" id="vZ"><canvas id="vC"></canvas><i id="vR" class="vsur" hidden></i></div>
   <div class="fbtn" style="flex-wrap:wrap"><button class="btn2" id="vX">Plus tard</button><button class="btn2" id="vA">${F.length?'Corriger':'Montrer où lire'}</button>${ok?'<button class="btn" id="vO">C\'est juste</button>':''}</div>`);
  const page=async i=>{k=i;for(const b of $('panel').querySelectorAll('[data-vf]'))b.setAttribute('aria-pressed',+b.dataset.vf===i);const f=F[i],doc=await ouvrirPdf(B);try{const pg=await doc.getPage(f?f.p:1),v0=pg.getViewport({scale:1}),W=$('vZ')?$('vZ').clientWidth:600,v=pg.getViewport({scale:W/v0.width*Math.min(2,devicePixelRatio||1)}),c=$('vC');if(!c)return;c.width=v.width;c.height=v.height;await pg.render({canvasContext:c.getContext('2d'),viewport:v}).promise;const z=$('vR');if(z&&f){z.hidden=false;z.style.cssText=`left:${(f.z[0]-4)/5.95}%;top:${(f.z[1]-10)/8.42}%;width:${(f.z[2]-f.z[0]+8)/5.95}%;height:${14/8.42}%`}}finally{doc.destroy()}};
  page(0).catch(()=>{});$('panel').querySelectorAll('[data-vf]').forEach(b=>b.onclick=()=>page(+b.dataset.vf).catch(()=>{}));
  $('vX').onclick=()=>retour();$('vA').onclick=()=>openApprendre(d,'bp',m,()=>retour(),F[k]?F[k].p:1);
  if($('vD'))$('vD').onclick=async e=>{const b=e.target.closest('[data-vd]');if(!b)return;if(b.dataset.vd==='auto')delete MOD.dec[d.id];else MOD.dec[d.id]=b.dataset.vd;delete MOD.man[d.id];await sauverMod();validerBulletin(d,m,retour,reste)};
  if($('vO'))$('vO').onclick=async()=>{const une=MOD.dec[d.id]==='une';delete MOD.man[d.id];for(const f of F)MOD.f[cleF(emp,f.sig)]=Object.assign({},MOD.f[cleF(emp,f.sig)],{ok:1},une?{une:1}:{});
    /* découpage retenu : la présentation lue automatiquement est marquée elle aussi */
    if(une){delete MOD.dec[d.id];const a=Controle.lireFiches(P);MOD.dec[d.id]='une';for(const f of a)MOD.f[cleF(emp,f.sig)]=Object.assign({},MOD.f[cleF(emp,f.sig)],{ok:1,une:1})}
    LECT[d.id]=lireBp(P,emp,d.id);await Local.meta('lectures',LECT);await sauverMod();toast('Présentation retenue pour '+emp+'.');retour()}}

/* ---------- apprendre à lire : l'utilisateur entoure les infos ---------- */
const sauverMod=async()=>{CALC=null;try{await db.doc('config/modeles').set({m:MOD.m,man:MOD.man,f:MOD.f,dec:MOD.dec})}catch(_){toast('Pas pu enregistrer.')}};
const moisOpt=v=>MOISL.map((x,i)=>`<option value="${pad(i+1)}"${pad(i+1)===v?' selected':''}>${x}</option>`).join('');
function saisirBrut(d,m,deja,retour){const p=deja.periode,ref=(p&&p.debut)||m.debut;openSheet(`<h2>${deja.brut?'Quel mois ?':'Saisir le brut'}</h2><p class="small mute">${esc(m.employeur)} · ${esc(d.name||'')}</p><div class="rvpi" id="sbP"></div><div class="f2 fld" style="margin-top:10px"><div><label for="sbM">Mois du bulletin</label><select id="sbM">${moisOpt(ref.slice(5,7))}</select></div><div><label for="sbY">Année</label><input type="number" id="sbY" value="${ref.slice(0,4)}"></div></div><div class="fld"><label for="sbB">Montant brut €</label><input type="text" inputmode="decimal" id="sbB" value="${deja.brut?String(deja.brut).replace('.',','):''}"></div><p class="small warn" id="sbE"></p><div class="fbtn"><button class="btn2" id="sbX">Annuler</button><button class="btn" id="sbO">Enregistrer</button></div>`);
  previewInto($('sbP'),d,1);$('sbX').onclick=()=>retour();$('sbO').onclick=async()=>{const b=calc($('sbB').value),y=+$('sbY').value,mo=$('sbM').value;if(!(b>0)||!(y>2000&&y<2100)){$('sbE').textContent='Indique le montant brut et l\'année.';return}const memo=p&&!p.mois&&p.debut.slice(0,7)===y+'-'+mo;MOD.man[d.id]=[memo?{debut:p.debut,fin:p.fin,b}:{debut:`${y}-${mo}-01`,fin:iso(new Date(y,+mo,0)),mois:1,b}];await sauverMod();toast('Brut enregistré pour ce bulletin.');retour()}}
const ETAPES={bp:[['employeur','texte','le nom de l\'employeur'],['periode','periode','la période : les dates, ou le mois'],['brut','brut','le montant brut (toutes les lignes s\'il n\'y a pas de total)']],aem:[['employeur','texte','le nom de l\'employeur'],['debut','date','la date d\'embauche'],['fin','date','la date de fin de contrat'],['heures','nombre','le nombre d\'heures'],['jours','nombre','le nombre de jours'],['brut','brut','le salaire brut']]};
async function openApprendre(d,type,m,retour,page0){const E=ETAPES[type],emp=(m&&m.employeur)||'';let n=0,pg=page0||1,doc=null,T=[],tr=null;const champs={},vals={};
  openSheet(`<h2>Montrer à l'appli où lire</h2><p class="small" id="apT"></p><div class="apz" id="apZ"><canvas id="apC"></canvas><div id="apO"><i id="apR" hidden></i></div></div><div class="fbtn" id="apPg" hidden><button class="btn2" id="apP1">‹ Page</button><button class="btn2" id="apP2">Page ›</button></div><p id="apV" role="status"></p><div class="fbtn"><button class="btn2" id="apX">Annuler</button><button class="btn2" id="apN">${type==='bp'?'Pas sur ce bulletin':'Pas sur ce document'}</button><button class="btn" id="apK" disabled>C'est bon</button></div>`);
  const fin=()=>{doc&&doc.destroy();doc=null};$('apX').onclick=()=>{fin();retour()};
  const B=await Local.blob(d.id);if(!B||!$('apC')){toast('Fichier absent de cet appareil.');return retour()}
  const montrer=v=>v==null?'':typeof v==='number'?(E[n][1]==='brut'?eur2(v):num(v)):v.debut?(v.mois?moisTxt(v.debut.slice(0,7)):perTxt(v)):/^\d{4}-/.test(v)?dd(v)+'/'+v.slice(0,4):esc(v);
  const etape=()=>{tr=null;$('apK').disabled=true;$('apR').hidden=true;$('apT').innerHTML=`<b>${n+1} / ${E.length}</b> · Entoure ou touche <b>${E[n][2]}</b>.`;$('apV').textContent=''};
  const rendre=async()=>{const p=await doc.getPage(pg),v0=p.getViewport({scale:1}),W=$('apZ').clientWidth,v=p.getViewport({scale:W/v0.width*Math.min(2.5,devicePixelRatio||1)}),c=$('apC');c.width=v.width;c.height=v.height;c.style.width='100%';await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;T=Lecture.mots((await p.getTextContent()).items,v0.width,v0.height)};
  try{doc=await ouvrirPdf(B);await rendre()}catch(_){fin();toast('Ce fichier ne peut pas être ouvert.');return retour()}
  if(doc.numPages>1){$('apPg').hidden=false;$('apP1').onclick=async()=>{if(pg>1){pg--;await rendre();etape()}};$('apP2').onclick=async()=>{if(pg<doc.numPages){pg++;await rendre();etape()}}}
  const O=$('apO'),R=$('apR');let a=null;const pos=e=>{const b=O.getBoundingClientRect();return{x:Math.max(0,Math.min(595,(e.clientX-b.left)/b.width*595)),y:Math.max(0,Math.min(842,(e.clientY-b.top)/b.height*842))}};
  const tracer=r=>{R.hidden=false;R.style.cssText=`left:${r.x0/5.95}%;top:${r.y0/8.42}%;width:${(r.x1-r.x0)/5.95}%;height:${(r.y1-r.y0)/8.42}%`};
  O.onpointerdown=e=>{a=pos(e);O.setPointerCapture(e.pointerId)};O.onpointermove=e=>{if(!a)return;const b=pos(e);tracer({x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),y0:Math.min(a.y,b.y),y1:Math.max(a.y,b.y)})};O.onpointercancel=()=>{a=null};
  O.onpointerup=e=>{if(!a)return;const b=pos(e);let r={x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),y0:Math.min(a.y,b.y),y1:Math.max(a.y,b.y)};
    if(r.x1-r.x0<6&&r.y1-r.y0<6){const w=T.map(t=>({t,q:Math.abs(t.y-3-a.y)+Math.max(0,t.x-a.x,a.x-t.x-t.w)})).sort((x,y)=>x.q-y.q)[0];if(!w||w.q>16){a=null;R.hidden=true;return}const l=T.filter(t=>Math.abs(t.y-w.t.y)<=2.5).sort((x,y)=>x.x-y.x),ec=E[n][1]==='brut'||E[n][1]==='nombre'?9:22;let i=l.indexOf(w.t),j=i;while(i>0&&l[i].x-(l[i-1].x+l[i-1].w)<ec)i--;while(j<l.length-1&&l[j+1].x-(l[j].x+l[j].w)<ec)j++;r={x0:l[i].x-2,x1:l[j].x+l[j].w+2,y0:w.t.y-10,y1:w.t.y+4}}
    a=null;tracer(r);tr=Controle.apprendre(T,r,E[n][1]);$('apK').disabled=!tr;$('apV').innerHTML=tr?`Lu : <b>${montrer(tr.valeur)}</b>${type==='bp'&&E[n][0]==='brut'?tr.champ.lignes.length===1&&LIBOK.test(tr.champ.lignes[0].e)?` <span class="mute">sur la ligne « ${esc(tr.champ.lignes[0].e)} », que l'appli cherchera ensuite</span>`:' <span class="warn">valable pour ce bulletin seulement. Pour les suivants, entoure plutôt le total, à droite de « Montant brut »</span>':''}`:'<span class="warn">Je ne trouve pas cette info ici. Recommence en entourant seulement la valeur.</span>'};
  const suite=async()=>{n++;if(n<E.length)return etape();fin();
    const aBrut=vals.brut!=null,aPer=type==='bp'?vals.periode:vals.debut;if(!champs.brut&&!champs.periode&&!champs.debut&&!champs.heures){if(type==='bp')return saisirBrut(d,m,vals,retour);return retour()}
    const id='m'+Date.now().toString(36),util=type==='bp'?aBrut:aPer&&(aBrut||vals.heures!=null);
    if(type==='bp'){const L=champs.brut?champs.brut.lignes:[],lib=L.length===1&&LIBOK.test(L[0].e)?L[0].e:'',per=champs.periode&&champs.periode.lignes[0].e.length>=3?champs.periode.lignes[0].e:'';
      for(const k in MOD.m)if(MOD.m[k].type==='bp'&&empSame(MOD.m[k].emp,emp||vals.employeur||''))delete MOD.m[k];delete MOD.man[d.id];
      if(lib)MOD.m[id]={id,v:2,type:'bp',prio:1,emp:emp||matchEmp(vals.employeur||''),lib,rang:L[0].rg||0,per,le:iso(today())};await sauverMod();if(!aBrut||!aPer)return saisirBrut(d,m,vals,retour);
      const l=await lireDoc(d,emp).catch(()=>null);if(l){LECT[d.id]=l;await Local.meta('lectures',LECT)}const juste=l&&l.d.find(e=>e.b===vals.brut&&e.debut===vals.periode.debut);
      if(juste)MOD.f[cleF(emp,juste.sig)]=Object.assign({},MOD.f[cleF(emp,juste.sig)],{ok:1});else MOD.man[d.id]=[Object.assign({debut:vals.periode.debut,fin:vals.periode.fin,b:vals.brut,p:pg},vals.periode.mois?{mois:1}:{})];
      CALC=null;await sauverMod();toast(juste&&lib?`Retenu : l'appli cherchera « ${lib} » sur les bulletins de ${emp||'cette société'}.`:'Enregistré pour ce bulletin seulement : aucun libellé fiable à côté du montant.');setTimeout(analyserFond,300);retour()}
    else{for(const k in MOD.m)if(MOD.m[k].type==='aem'&&empSame(MOD.m[k].emp,emp||vals.employeur||''))delete MOD.m[k];if(util)MOD.m[id]={id,type,emp:emp||matchEmp(vals.employeur||''),txt:vals.employeur||'',champs,le:iso(today())};await sauverMod();toast('C\'est retenu pour les prochaines AEM de cette société.');retour(util?{type:'aem',employeur:emp||vals.employeur||'',debut:vals.debut,fin:vals.fin||vals.debut,heures:vals.heures||0,jours:vals.jours||0,cachets:0,brut:vals.brut||0,net:0,page:pg}:null)}};
  $('apK').onclick=()=>{if(!tr)return;champs[E[n][0]]=tr.champ;vals[E[n][0]]=tr.valeur;suite()};$('apN').onclick=()=>suite();etape()}

/* ---------- carte Déclaration France Travail : uniquement les AEM ---------- */
let fdM=null;
function renderDeclFT(){const t=today();if(!fdM)fdM=iso(new Date(t.getFullYear(),t.getMonth()-1,1)).slice(0,7);const L=calc3().A.filter(a=>a.fin.slice(0,7)===fdM).sort((a,b)=>a.debut.localeCompare(b.debut)||a.emp.localeCompare(b.emp)),s=k=>L.reduce((x,a)=>x+(+a[k]||0),0);
  const sans=M.filter(m=>(m.statut==='travaillee'||m.statut==='confirmee')&&workDays(m).some(d=>d.startsWith(fdM))&&!calc3().A.some(a=>a.ms.includes(m)&&a.debut.slice(0,7)<=fdM&&a.fin.slice(0,7)>=fdM)&&!(m.statut==='travaillee'&&couvert(m,'aem',fdM))).length;
  $('fdC').innerHTML=`<div class="fdh"><b>Déclaration France Travail</b><span class="calnav"><button type="button" data-fd="-1" aria-label="Mois précédent">‹</button><span class="fdm">${moisTxt(fdM)}</span><button type="button" data-fd="1" aria-label="Mois suivant">›</button></span></div>
   ${L.length?`<div class="fdt" role="table"><div class="fdr fdk" role="row"><span>Société et période</span><span>Jours</span><span>Heures</span><span>Brut</span></div>${L.map((a,i)=>`<button type="button" class="fdr" data-fa="${i}"><span><b>${esc(a.emp)}</b><small>${a.debut===a.fin?dd(a.debut):dd(a.debut)+' → '+dd(a.fin)}</small></span><span>${num(a.j)}</span><span>${num(a.h)} h</span><span>${eur2(a.b)}</span></button>`).join('')}<div class="fdr fdz" role="row"><span>Total du mois</span><span>${num(s('j'))}</span><span>${num(s('h'))} h</span><span>${eur2(s('b'))}</span></div></div>`:'<p class="small mute" style="margin:8px 0 0">Aucune AEM pour ce mois.</p>'}
   ${sans?`<p class="small warn" style="margin:8px 0 0">${sans} presta${sans>1?'s':''} de ce mois n'${sans>1?'ont':'a'} pas encore d'AEM et ne ${sans>1?'sont':'est'} pas comptée${sans>1?'s':''}.</p>`:''}`;
  $('fdC')._L=L}
$('fdC').onclick=e=>{const n=e.target.closest('[data-fd]'),r=e.target.closest('[data-fa]');if(n){fdM=iso(new Date(+fdM.slice(0,4),+fdM.slice(5)-1+ +n.dataset.fd,1)).slice(0,7);renderDeclFT();return}
  if(r){const a=$('fdC')._L[+r.dataset.fa];let d=null;for(const m of a.ms)d=d||(m.docs||[]).find(x=>x.id===a.doc);d?openViewer(Object.assign({},d,{page:a.p}),()=>closeSheet()):openForm(a.ms[0])}};

/* ---------- corbeille ---------- */
async function jeter(x){const id=db.collection('corbeille').doc().id;await db.doc('corbeille/'+id).set(Object.assign({le:new Date().toISOString()},x))}
const jeterDocs=async(L,m)=>{for(const d of L)await jeter({quoi:'doc',d,m:{id:m.id,employeur:m.employeur||'',debut:m.debut,fin:m.fin||''}})};
function openCorbeille(){const L=[...COR].sort((a,b)=>String(b.le).localeCompare(String(a.le))),nm=m=>`${esc(m.statut==='ft'?'France Travail':m.statut==='indispo'?'Indispo':m.employeur||'Sans nom')} · ${perTxt({debut:m.debut,fin:m.fin||m.debut})}`;
  const doc=(d,i,j)=>`<div class="doc"><span class="dn">${esc(d.name||'Document')}<small>${DT[docKind(d)]||''}</small></span><button type="button" class="btn2" data-cv="${i}:${j}">Voir</button><button type="button" class="btn2" data-cr="${i}:${j}">Joindre à…</button></div>`;
  openSheet(`<h2>Corbeille</h2><p class="small mute">Rien ne s'efface tout seul. La corbeille est la même sur tes appareils.</p>${L.map((x,i)=>`<div class="mq"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span><b>${x.quoi==='presta'?nm(x.m):'Document retiré'}</b><br><small class="mute">${x.quoi==='presta'?(x.m.titre?esc(x.m.titre)+' · ':'')+`${(x.m.docs||[]).length} document(s) · `:'de '+nm(x.m)+' · '}supprimé le ${dd(x.le.slice(0,10))}</small></span>${x.quoi==='presta'?`<button type="button" class="btn" data-cs="${i}">Restaurer</button>`:''}</div><div class="docs" style="margin-top:6px">${(x.quoi==='presta'?x.m.docs||[]:[x.d]).map((d,j)=>doc(d,i,j)).join('')}</div></div>`).join('')||'<p>La corbeille est vide.</p>'}<div class="fbtn">${L.length?'<button class="del" id="coV">Vider la corbeille</button>':''}<button class="btn2" id="coX" style="flex:1">Fermer</button></div>`);
  $('coX').onclick=()=>closeSheet();const at=s=>{const[i,j]=s.split(':').map(Number),x=L[i];return[x,x.quoi==='presta'?x.m.docs[j]:x.d]};
  $('panel').querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>openViewer(at(b.dataset.cv)[1],openCorbeille));
  $('panel').querySelectorAll('[data-cs]').forEach(b=>b.onclick=async()=>{b.disabled=true;const x=L[+b.dataset.cs];if(await saveM(Object.assign({},x.m))){await db.doc('corbeille/'+x.id).delete();toast('Presta restaurée avec ses documents.')}openCorbeille()});
  $('panel').querySelectorAll('[data-cr]').forEach(b=>b.onclick=()=>{const[x,d]=at(b.dataset.cr);const P=M.filter(m=>m.statut!=='indispo').sort((a,b)=>b.debut.localeCompare(a.debut));openSheet(`<h2>Joindre à une presta</h2><p class="small mute">${esc(d.name||'')}</p><select id="cjS">${P.map(m=>`<option value="${esc(m.id)}"${m.id===x.m.id?' selected':''}>${nm(m)}</option>`).join('')}</select><div class="fbtn"><button class="btn2" id="cjX">Annuler</button><button class="btn" id="cjO">Joindre</button></div>`);$('cjX').onclick=openCorbeille;
    $('cjO').onclick=async()=>{const m=P.find(y=>y.id===$('cjS').value);if(!m)return;$('cjO').disabled=true;if(!(m.docs||[]).some(y=>y.id===d.id)&&!(await saveM(Object.assign({},m,{docs:[...(m.docs||[]),d]}))))return;if(x.quoi==='doc')await db.doc('corbeille/'+x.id).delete();else await db.doc('corbeille/'+x.id).set({quoi:x.quoi,le:x.le,m:Object.assign({},x.m,{docs:x.m.docs.filter(y=>y.id!==d.id)})});toast('Document joint à '+(m.employeur||'')+'.');openCorbeille()}});
  if($('coV'))$('coV').onclick=async()=>{const b=$('coV');if(!b.dataset.c){b.dataset.c=1;b.textContent='Sûr ? Effacer définitivement';return}b.disabled=true;for(const x of L){await db.doc('corbeille/'+x.id).delete();for(const d of x.quoi==='presta'?x.m.docs||[]:[x.d])await assets.delete(d.id).catch(()=>{})}toast('Corbeille vidée.');closeSheet(true)}}

/* ---------- rappel de sauvegarde ---------- */
function renderSauv(){const b=$('svR');b.hidden=true;if(!loaded||!M.length||!SAV||!SAV.le)return;let plus=0;try{plus=+localStorage.getItem('mi-sauv-plus')||0}catch(_){}
  const j=Math.floor((Date.now()-new Date(SAV.le))/864e5);if(j<31||Date.now()<plus)return;b.hidden=false;b.innerHTML=`<b>Ta dernière sauvegarde a ${j} jours</b><p class="small mute" style="margin:2px 0 8px">Il n'y a aucune copie en ligne de tes données. Garde un .zip récent en lieu sûr.</p><div class="fbtn" style="margin:0"><button class="btn2" id="svP">Plus tard</button><button class="btn" id="svG">Sauvegarder</button></div>`;
  $('svP').onclick=()=>{try{localStorage.setItem('mi-sauv-plus',Date.now()+7*864e5)}catch(_){}renderSauv()};$('svG').onclick=()=>{go('reglages');$('bkCard').scrollIntoView({block:'center'});$('bkGo').click()}}
const noterSauv=()=>db.doc('config/sauvegarde').set({le:new Date().toISOString()}).catch(()=>{});

/* ---------- double réservation : prévient sans bloquer ---------- */
function conflits(r){if(!r.debut)return[];const W=new Set(workDays(Object.assign({},r,{dates:null})));return M.filter(m=>m.statut!=='ft'&&m.id!==r.id&&workDays(m).some(d=>W.has(d))).map(m=>({m,j:workDays(m).filter(d=>W.has(d))}))}
const conflitTxt=L=>L.map(({m,j})=>`${m.statut==='indispo'?'indispo':(acr(m.employeur)||m.employeur||'Sans nom')+' ('+STAT[m.statut].toLowerCase()+')'} le ${rangesTxt(j)}`).join(', ');
function aVerifier(r){const o=r.id&&M.find(x=>x.id===r.id);if(o&&o.debut===r.debut&&(o.fin||o.debut)===(r.fin||r.debut)&&!!o.nuit===!!r.nuit)return[];return conflits(r)}

/* ---------- start ---------- */
renderAll();
const timer=0;
(async()=>{
  db=await claude.use('db');
  if(!db){$('loadnote').textContent='Le stockage de cet appareil est indisponible (navigation privée ?). Rien ne peut être enregistré.';$('loadnote').style.display='block';return}
  db.collection('missions').onSnapshot(s=>{M=s.docs.map(d=>Object.assign({id:d.id},d.data()));if(!s.metadata.fromCache){{const p=loaded;loaded=true;if(!p)Local.meta('lectures').then(x=>{LECT=x||{};CALC=null;renderAll();setTimeout(analyserFond,1500)}).catch(()=>{});else{clearTimeout(analyserFond.t);analyserFond.t=setTimeout(analyserFond,2500)}}setTimeout(autoMergeFT,300);clearTimeout(timer);$('loadnote').style.display='none'}if($('sheet').hidden||!document.activeElement?.closest('#panel'))renderAll()},e=>{clearTimeout(timer);$('loadnote').textContent='Données inaccessibles pour le moment.';$('loadnote').style.display='block'});
  db.collection('corbeille').onSnapshot(s=>{COR=s.docs.map(d=>Object.assign({id:d.id},d.data())).filter(x=>x.quoi==='presta'?x.m&&x.m.debut:x.d&&x.m&&x.m.debut);if(view==='contrats'&&$('sheet').hidden)renderBlocs()},()=>{});
  db.doc('config/modeles').onSnapshot(s=>{MOD=s.exists?s.data()||{}:{};mig();CALC=null;clearTimeout(analyserFond.t);analyserFond.t=setTimeout(analyserFond,2500)},()=>{});
  db.doc('config/sauvegarde').onSnapshot(s=>{SAV=s.exists?s.data():null;if(!SAV&&M.length)noterSauv();if(view==='accueil')renderSauv()},()=>{});
  db.doc('config/rappels').onSnapshot(s=>{IGN=s.exists?Object.assign({},(s.data()||{}).ignore||{}):{};renderAll()},()=>{});
  db.doc('config/alias').onSnapshot(s=>{AL=s.exists?Object.assign({},(s.data()||{}).map||{}):{}},()=>{});
  db.doc('config/acronymes').onSnapshot(s=>{A=s.exists?Object.assign({},(s.data()||{}).map||{}):{};renderAll()},()=>{});
  db.doc('config/settings').onSnapshot(s=>{if(s.exists)S=Object.assign({anniv:'',objectif:507,hj:8},s.data());renderAll()},()=>{});
})();
claude.use('sample').then(s=>{sample=s}).catch(()=>{});
claude.use('downloads').then(d=>{downloads=d}).catch(()=>{});
claude.use('assets').then(a=>{assets=a}).catch(()=>{});
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
}

