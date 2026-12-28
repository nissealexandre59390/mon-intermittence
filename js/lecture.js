/* Lecture locale des documents : aucun envoi en ligne, aucune IA.
   1. AEM en formulaire Unédic (cases nommées DDPEL, LNENT, PSHAR6_OT…)
   2. AEM en PDF texte (les valeurs sont toujours à la même place sur le modèle Unédic)
   3. Relevés de situation France Travail
   4. Bulletins, contrats, congés spectacles : seulement le type, l'employeur connu et les dates,
      pour proposer la bonne presta. Aucun montant n'est lu. */
(function(root){
'use strict';
const chiffres=s=>String(s==null?'':s).replace(/\D/g,'');
const nu=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const serre=s=>nu(s).replace(/[^A-Z0-9]/g,'');
const montant=s=>+String(s).replace(/[\s\u00a0\u202f]/g,'').replace(',','.')||0;
function isoOk(a,m,j){a=+a;if(a<100)a+=2000;m=+m;j=+j;const d=new Date(a,m-1,j);return d.getFullYear()===a&&d.getMonth()===m-1&&d.getDate()===j&&a>1990&&a<2100?a+'-'+String(m).padStart(2,'0')+'-'+String(j).padStart(2,'0'):''}

/* ---- 1. cases nommées ---- */
function aemCases(F){
  const txt=s=>String(s||'').replace(/ {2,}/g,'\u0000').replace(/ /g,'').replace(/\u0000/g,' ').trim();
  const dt=s=>{const d=chiffres(s);return d.length===8?isoOk(d.slice(4),d.slice(2,4),d.slice(0,2)):''};
  const debut=dt(F.DDPEL);if(!debut)return null;const fin=dt(F.DFPEL)||debut;
  const br=chiffres(F.QMBRMR),bv=chiffres(F.QMBRMV);
  return{type:'aem',employeur:txt(F.LNENT),debut,fin,heures:+chiffres(F.PSHAR6_OT)||0,jours:+chiffres(F.PSJTFE)||0,cachets:0,
    brut:br.length>=3?+br/100:+bv||0,net:0,poste:String(F.LSMFM||'').trim(),numero:String(F.NIAEM||'').trim(),paye:'',fromFields:true}}

/* ---- texte rangé par lignes, coordonnées ramenées à une page de 595 x 842 ---- */
function mots(items,W,H){return items.filter(i=>String(i.str).trim()).map(i=>({s:String(i.str).replace(/[\u00a0\u202f]/g,' ').trim(),x:i.transform[4]*595/W,y:(H-i.transform[5])*842/H,w:(i.width||0)*595/W})).sort((a,b)=>a.y-b.y||a.x-b.x)}
function lignes(T,tol){const L=[];for(const t of T){const l=L[L.length-1];if(l&&Math.abs(l.y-t.y)<=(tol||2.5))l.t.push(t);else L.push({y:t.y,t:[t]})}
  for(const l of L){l.t.sort((a,b)=>a.x-b.x);l.s=l.t.map(t=>t.s).join(' ')}return L}
/* suite de chiffres collés ou espacés formant une date jj mm aaaa, à partir de x */
function dateA(l,x0,x1){const s=l.t.filter(t=>t.x>=x0&&t.x<=x1&&/^[\d\s\/.]+$/.test(t.s)).map(t=>t.s).join(' ');const d=chiffres(s);return d.length===8?isoOk(d.slice(4),d.slice(2,4),d.slice(0,2)):''}

/* ---- 2. AEM en texte ---- */
function aemTexte(T){
  const L=lignes(T,3),dans=(y0,y1,x0,x1)=>T.filter(t=>t.y>=y0&&t.y<=y1&&t.x>=x0&&t.x<=x1);
  for(const l of L){if(l.y<400||l.y>520)continue;
    const debut=dateA(l,80,200);if(!debut)continue;const Y=l.y;let fin=dateA(l,400,520);
    /* heures et jours : 60 à 92 points sous les dates */
    const nb=(x0,x1)=>{const c=dans(Y+58,Y+92,x0,x1).filter(t=>/^[\d ]{1,4}([.,]\d{1,2})?$/.test(t.s));return c.length?montant(c.map(t=>t.s).join('')):0};
    const heures=nb(60,140),jours=nb(235,320),cachets=nb(145,232);
    const b=dans(Y+122,Y+150,45,190).filter(t=>/^\d[\d ]*[.,]\d{2}$/.test(t.s));
    if(!b.length&&!heures)continue;
    const nom=dans(Y-289,Y-274,64,330).filter(t=>!/^(raison|sociale|ou|nom|raison sociale( ou)?|ou nom)$/i.test(t.s)).map(t=>t.s).join(' ').trim();
    const poste=dans(Y-44,Y-32,84,330).filter(t=>!/^(num[ée]ro|objet|emploi|occup[ée]|num[ée]ro objet|emploi occup[ée])$/i.test(t.s)).map(t=>t.s).join(' ').trim();
    const num=dans(Y-388,Y-366,280,400).map(t=>t.s.replace(/\s/g,'')).find(s=>/^[A-Z]{1,5}\d{5,9}$/.test(s))||'';
    if(!nom&&!num)continue;
    return{type:'aem',employeur:nom,debut,fin:fin||debut,heures,jours,cachets,brut:b.length?montant(b[0].s):0,net:0,poste,numero:num,paye:''}}
  return null}

/* ---- 3. relevé de situation France Travail ---- */
function releveFT(pages){const P=[];let cur=null;const regl=[];let rd='';
  for(const{T,page}of pages)for(const l of lignes(T,2)){
    let m=/PERIODE DU (\d\d)\/(\d\d)\/(\d{4}) AU (\d\d)\/(\d\d)\/(\d{4})/.exec(nu(l.s));
    if(m){cur={type:'ft',employeur:'',debut:isoOk(m[3],m[2],m[1]),fin:isoOk(m[6],m[5],m[4]),jours:0,brut:0,net:0,paye:'',numero:'',poste:'',page};P.push(cur);continue}
    if(/DECOMPTE GENERAL|INFORMATIONS/.test(nu(l.s))){cur=null;continue}
    m=/REGLEMENT DU (\d\d)\/(\d\d)\/(\d{4})/.exec(nu(l.s));if(m){rd=isoOk(m[3],m[2],m[1]);continue}
    m=/REGLEMENT DE ([\d ]+[.,]\d\d) EUROS?/.exec(nu(l.s));if(m){regl.push({d:rd,v:montant(m[1])});continue}
    if(!cur)continue;
    const c=l.t.filter(t=>t.x>=335&&/^\d[\d ]*([.,]\d\d)?$/.test(t.s));
    if(c.length>=6&&/^\d{1,2}$/.test(c[0].s)){cur.jours+=+c[0].s;cur.brut+=montant(c[1].s);cur.net+=montant(c[c.length-1].s)}}
  const par=new Map();for(const p of P){if(!p.debut||!p.jours)continue;p.brut=Math.round(p.brut*100)/100;p.net=Math.round(p.net*100)/100;par.set(p.debut+p.fin,Object.assign(p,{page:(par.get(p.debut+p.fin)||p).page}))}
  const out=[...par.values()];
  for(const p of out){const r=regl.find(r=>Math.abs(r.v-p.net)<.01);if(r)p.paye=r.d}
  /* un règlement unique qui couvre plusieurs mois */
  const sans=out.filter(p=>!p.paye);if(sans.length>1&&regl.length===1&&Math.abs(sans.reduce((s,p)=>s+p.net,0)-regl[0].v)<.01)sans.forEach(p=>p.paye=regl[0].d);
  return out}

/* ---- 4. type d'un document et dates citées ---- */
function typeDe(nom,texte){const n=nu(nom),t=nu(texte).replace(/\s+/g,' '),c=serre(texte);
  if(/PERIODE DU \d\d\/\d\d\/\d{4} AU/.test(t)&&/RELEVE DE SITUATION|ALLOCATION/.test(t))return'ft';
  if(/CERTIFICATDEMPLOI/.test(c)&&/CONGESSPECTACLES/.test(c))return'cs';
  if(/ANNEXES8ET10|ATTESTATIONAEM/.test(c))return'aem';
  if(/\[AEM\]|(^|[^A-Z])AEM|ATTESTATION/.test(n))return'aem';
  if(/\[BP\]|BULLETIN|PAIE|^BP-/.test(n))return'bp';
  if(/\[CS\]|CONGE|CERTIFICAT|^CS-|-CS\./.test(n))return'cs';
  if(/\[CTT\]|CONTRAT|CONT_|CDDU/.test(n))return'ctt';
  if(/CONTRATDETRAVAIL|CONTRATDENGAGEMENT|LETTREDENGAGEMENT/.test(c.slice(0,900)))return'ctt';
  if(/BULLETINDE(PAIE|SALAIRE)|NETAPAYER|NETPAYE|PARTSALARIE/.test(c))return'bp';
  if(/CONTRATDETRAVAIL|DUREEDETERMINEE/.test(c))return'ctt';
  return''}
function datesDe(texte){const S=new Set(),s=String(texte||'');let m;
  const a=/(?<!\d)(\d{1,2})\s?[\/. -]\s?(\d{1,2})\s?[\/. -]\s?(20\d\d|\d\d)(?!\d)/g;while((m=a.exec(s))){const d=isoOk(m[3],m[2],m[1]);if(d)S.add(d);a.lastIndex=m.index+m[1].length}
  const b=/(20\d\d)-(\d\d)-(\d\d)/g;while((m=b.exec(s))){const d=isoOk(m[1],m[2],m[3]);if(d)S.add(d)}
  const mois={JANVIER:1,FEVRIER:2,MARS:3,AVRIL:4,MAI:5,JUIN:6,JUILLET:7,AOUT:8,SEPTEMBRE:9,OCTOBRE:10,NOVEMBRE:11,DECEMBRE:12};
  const c=/(\d{1,2})(?:ER)?\s+(JANVIER|FEVRIER|MARS|AVRIL|MAI|JUIN|JUILLET|AOUT|SEPTEMBRE|OCTOBRE|NOVEMBRE|DECEMBRE)\s+(20\d\d)/g;const u=nu(s);while((m=c.exec(u))){const d=isoOk(m[3],mois[m[2]],m[1]);if(d)S.add(d)}
  return S}
/* Propose la presta citée par le document : même employeur (nom retrouvé dans le texte ou le nom du fichier)
   et date de début citée. En cas d'égalité, rien n'est proposé : l'utilisateur choisit. */
function retrouve(nom,texte,prestas,sigles){const T=serre(nom+' '+texte),D=datesDe(nom+'  '+texte);let best=null,bs=0,egal=false;
  for(const p of prestas){const e=serre(p.employeur);if(!e||!p.debut)continue;
    const sig=serre((sigles||{})[p.employeur]);const connu=(e.length>=3&&T.includes(e))||(sig.length>=3&&new RegExp('(^|[^A-Z0-9])'+sig+'([^A-Z0-9]|$)').test(nu(nom+' '+texte)));
    if(!connu)continue;const fin=p.fin||p.debut;const dec=(p.decl||[]);
    let s=0;if(D.has(p.debut))s+=4;if(D.has(fin))s+=fin===p.debut?1:4;
    for(const r of dec){if(D.has(r.d))s+=2;if(D.has(r.f))s+=1}
    if(!s)continue;s+=e.length/1000;
    if(s>bs+.01){best=p;bs=s;egal=false}else if(Math.abs(s-bs)<=.01&&!(best&&best.debut===p.debut&&best.employeur===p.employeur))egal=true}
  return best&&!egal?best:null}

/* ---- lecture d'un PDF ouvert avec pdf.js ---- */
async function lirePdf(doc,nom){const pages=[],aem=[],vus=new Set();let texte='';
  const N=Math.min(doc.numPages,80);
  const garde=(e,i)=>{if(!e)return;e.page=i;const k=e.numero||e.debut+e.fin+serre(e.employeur)+e.brut;if(vus.has(k))return;vus.add(k);aem.push(e)};
  for(let i=1;i<=N;i++){const pg=await doc.getPage(i),v=pg.getViewport({scale:1});
    const F={};for(const a of await pg.getAnnotations())if(a.fieldName)F[a.fieldName]=a.fieldValue;
    const tc=await pg.getTextContent();const T=mots(tc.items,v.width,v.height);
    texte+=' '+tc.items.map(x=>x.str).join(' ');pages.push({T,page:i});
    if(F.DDPEL!==undefined)garde(aemCases(F),i);else garde(aemTexte(T),i);pg.cleanup&&pg.cleanup()}
  if(aem.length)return{type:'aem',docs:aem,texte,vide:false};
  const type=typeDe(nom,texte);
  if(type==='ft'){const d=releveFT(pages);if(d.length)return{type,docs:d,texte,vide:false}}
  return{type,docs:[],texte,vide:texte.replace(/\s/g,'').length<40}}

const API={aemCases,aemTexte,releveFT,typeDe,datesDe,retrouve,lirePdf,mots};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.Lecture=API;
})(typeof self!=='undefined'?self:this);
