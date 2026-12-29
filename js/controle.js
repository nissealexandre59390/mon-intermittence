/* Lecture des bulletins de paie (période et brut), modèles appris, et comparaison avec les AEM.
   Calculs seulement : aucun affichage, aucun envoi. */
(function(root){
'use strict';
const nu=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const mt=s=>+String(s).replace(/[\s\u00a0\u202f]/g,'').replace(',','.')||0;
const MOIS={JANVIER:1,FEVRIER:2,MARS:3,AVRIL:4,MAI:5,JUIN:6,JUILLET:7,AOUT:8,SEPTEMBRE:9,OCTOBRE:10,NOVEMBRE:11,DECEMBRE:12};
const p2=n=>String(n).padStart(2,'0');
function iso(a,m,j){a=+a;if(a<100)a+=2000;m=+m;j=+j;const d=new Date(a,m-1,j);return d.getFullYear()===a&&d.getMonth()===m-1&&d.getDate()===j&&a>1990&&a<2100?a+'-'+p2(m)+'-'+p2(j):''}
const finMois=(a,m)=>a+'-'+p2(m)+'-'+p2(new Date(a,m,0).getDate());
const moisDe=(a,m)=>({debut:a+'-'+p2(m)+'-01',fin:finMois(+a,+m),mois:true});
const DT='(\\d{1,2})[\\/.\\- ](\\d{1,2})[\\/.\\- ](20\\d\\d|\\d\\d)(?!\\d)';
const reDuAu=new RegExp('DU '+DT+' ?AU '+DT),reLe=new RegExp('(?:^|\\s)LE '+DT),reD=new RegExp('(?<!\\d)'+DT,'g');
function lignes(T,tol){const L=[];for(const t of [...T].sort((a,b)=>a.y-b.y||a.x-b.x)){const l=L[L.length-1];if(l&&Math.abs(l.y-t.y)<=(tol||2.5))l.t.push(t);else L.push({y:t.y,t:[t]})}
  for(const l of L){l.t.sort((a,b)=>a.x-b.x);l.s=l.t.map(t=>t.s).join(' ');l.n=nu(l.s).replace(/\s+/g,' ')}return L}
/* montants à deux décimales d'une suite de mots ; « 1 » et « 250,00 » voisins forment 1 250,00 */
function montants(t){const R=[];let c=null;for(const m of t){const s=m.s.replace(/\s*(€|EUR)$/i,'');if(!/^-?[\d\s]+([.,]\d{1,4})?$/.test(s)){c=null;continue}
    if(c&&/^\d{3}([.,]\d+)?$/.test(s)&&/^\d{1,3}(\s?\d{3})*$/.test(c.s)&&m.x-c.x2<9){c.s+=s;c.x2=m.x+m.w}else{c={s,x:m.x,x2:m.x+m.w,y:m.y};R.push(c)}}
  return R.filter(r=>/[.,]\d{2}$/.test(r.s)).map(r=>({v:mt(r.s),x:r.x,x2:r.x2,y:r.y}))}
/* période écrite dans un texte : dates, sinon mois */
function periodeDe(s){const n=nu(s).replace(/\s+/g,' ');let m=reDuAu.exec(n);if(m){const a=iso(m[3],m[2],m[1]),b=iso(m[6],m[5],m[4]);if(a&&b&&a<=b)return{debut:a,fin:b}}
  const D=[...n.matchAll(reD)].map(x=>iso(x[3],x[2],x[1])).filter(Boolean).sort();if(D.length)return{debut:D[0],fin:D[D.length-1]};
  m=new RegExp('('+Object.keys(MOIS).join('|')+')\\.? ?(20\\d\\d)').exec(n);if(m)return moisDe(m[2],MOIS[m[1]]);
  m=/(?<!\d)(0?[1-9]|1[0-2])[\/.\- ](20\d\d)(?!\d)/.exec(n);if(m)return moisDe(m[2],+m[1]);return null}

function brutDe(L){const R=[[/MONTANT BRUT/,0],[/TOTAL BRUT/,0],[/\*+ ?BRUT( FISCAL)? ?\*+/,1],[/SALAIRE BRUT/,0]];
  for(const[re,der]of R)for(const l of L){if(!re.test(l.n)||/SOUMIS|PLAFOND/.test(l.n))continue;const i=l.t.findIndex(t=>/BRUT/.test(nu(t.s)));const A=montants(l.t.slice(i+1));if(A.length)return der?A[A.length-1].v:A[0].v}
  return 0}
function periodeAuto(L){for(const l of L)if(l.y<130&&reDuAu.test(l.n)&&!/OBJET/.test(l.n)){const p=periodeDe(l.n);if(p)return p}
  const D=[];for(const l of L)if(/OBJET/.test(l.n)){const p=reDuAu.test(l.n)||reLe.test(l.n)?periodeDe(l.n):null;if(p&&!p.mois)D.push(p.debut,p.fin)}
  if(D.length){D.sort();return{debut:D[0],fin:D[D.length-1]}}
  for(const l of L)if(/ENTREE/.test(l.n)&&/SORTIE/.test(l.n)){const p=periodeDe(l.n);if(p&&!p.mois&&p.debut.slice(0,7)===p.fin.slice(0,7))return p}
  for(const l of L)if(l.y<260&&/PERIODE|MOIS|PAIE/.test(l.n)){const p=periodeDe(l.n);if(p&&(p.mois||p.debut!==p.fin))return p}
  for(const l of L)if(l.y<200){const p=periodeDe(l.n);if(p&&p.mois)return p}
  return null}
function bulletin(T){const L=lignes(T),brut=brutDe(L);if(!brut)return null;const p=periodeAuto(L);return Object.assign({type:'bp',brut,debut:'',fin:'',mois:false},p||{})}

/* ---- modèles appris : pour chaque info, le texte à sa gauche et sa place ---- */
/* seulement le libellé voisin, pas ce qui est écrit plus loin à gauche (une adresse par exemple) */
const voisin=(l,x)=>{const g=l.t.filter(t=>t.x+t.w<=x+3);let i=g.length;while(i>0&&(i===g.length||g[i].x-(g[i-1].x+g[i-1].w)<20))i--;return g.slice(i)};
const etiq=(l,x)=>nu(voisin(l,x).map(t=>t.s).join(' ')).replace(/[^A-Z ]+/g,' ').replace(/\s+/g,' ').trim();
const dansRect=(T,r)=>T.filter(t=>{const cx=t.x+t.w/2,cy=t.y-3;return cx>=r.x0&&cx<=r.x1&&cy>=r.y0&&cy<=r.y1});
/* rect = zone entourée, en coordonnées de page 595 x 842 */
function apprendre(T,r,genre){const S=dansRect(T,r);if(!S.length)return null;const L=lignes(S),tout=lignes(T),R=[];
  for(const l of L){const g=tout.find(k=>Math.abs(k.y-l.y)<=2.5)||l,x0=l.t[0].x,d=l.t[l.t.length-1];R.push({e:etiq(g,x0),x:Math.round(x0),x2:Math.round(d.x+d.w),y:Math.round(l.y)})}
  const v=valeur(L,genre);return v==null?null:{champ:{genre,lignes:R},valeur:v}}
function valeur(L,genre){const s=L.map(l=>l.s).join(' ');
  if(genre==='brut'){const A=L.flatMap(l=>{const m=montants(l.t);return m.length?[m[m.length-1].v]:[]});return A.length?Math.round(A.reduce((a,b)=>a+b,0)*100)/100:null}
  if(genre==='periode')return periodeDe(s);if(genre==='date'){const p=periodeDe(s.replace(/(\d) (?=\d)/g,'$1'))||(()=>{const d=s.replace(/\D/g,'');return d.length===8?{debut:iso(d.slice(4),d.slice(2,4),d.slice(0,2))}:null})();return p&&!p.mois&&p.debut?p.debut:null}
  if(genre==='nombre'){const m=/\d+(?:[.,]\d+)?/.exec(s.replace(/\s/g,''));return m?mt(m[0]):null}
  return s.replace(/\s+/g,' ').trim()||null}
function appliquerChamp(T,c){const L=lignes(T),P=[];const prises=new Set();
  const prendre=(l,r)=>{const t=l.t.filter(t=>t.x+t.w>=r.x-14&&t.x<=r.x2+14);if(t.length&&!prises.has(l)){prises.add(l);P.push({y:l.y,t,s:t.map(x=>x.s).join(' ')});return true}return false};
  for(const r of c.lignes){let ok=false;if(r.e.length>=3){const K=L.filter(l=>etiq(l,r.x)===r.e).sort((a,b)=>Math.abs(a.y-r.y)-Math.abs(b.y-r.y));
      if(c.genre==='brut'&&c.lignes.length>1){for(const l of K)ok=prendre(l,r)||ok}else for(const l of K)if(prendre(l,r)){ok=true;break}}
    if(!ok&&(r.e.length<3||c.genre!=='brut')){const l=L.filter(l=>Math.abs(l.y-r.y)<=4).sort((a,b)=>Math.abs(a.y-r.y)-Math.abs(b.y-r.y))[0];if(l)prendre(l,r)}}
  if(!P.length)return null;P.sort((a,b)=>a.y-b.y);return valeur(P,c.genre)}
/* applique un modèle à une page ; renvoie null si l'info principale est introuvable */
function parModele(T,m){const o={};for(const k in m.champs){const c=m.champs[k];if(c)o[k]=appliquerChamp(T,c)}
  if(m.type==='bp'){if(!o.brut)return null;const p=o.periode||{};return{type:'bp',brut:o.brut,debut:p.debut||'',fin:p.fin||p.debut||'',mois:!!p.mois,appris:true}}
  if(!o.debut||!o.brut&&!o.heures)return null;return{type:'aem',employeur:m.emp||'',debut:o.debut,fin:o.fin||o.debut,heures:o.heures||0,jours:o.jours||0,cachets:0,brut:o.brut||0,net:0,poste:'',numero:'',paye:'',appris:true}}

/* ---- comparaison : bulletins B et AEM A = {emp,debut,fin,brut,…} ---- */
function comparer(B,A){const par=new Map();const add=(x,q)=>{const k=x.emp;if(!par.has(k))par.set(k,[]);par.get(k).push({x,q})};
  for(const b of B)if(b.brut&&b.debut)add(b,'B');for(const a of A)if(a.debut)add(a,'A');const out=[];
  for(const[emp,L]of par){L.sort((a,b)=>a.x.debut.localeCompare(b.x.debut));let g=null;
    for(const{x,q}of L){const f=x.fin||x.debut;if(g&&x.debut<=g.fin){if(f>g.fin)g.fin=f}else{g={emp,debut:x.debut,fin:f,B:[],A:[]};out.push(g)}g[q].push(x)}}
  for(const g of out){const s=k=>Math.round(g[k].reduce((t,x)=>t+(+x.brut||0),0)*100)/100;g.sb=s('B');g.sa=s('A');g.ecart=Math.round((g.sb-g.sa)*100)/100;
    g.etat=!g.B.length?'sansBulletin':!g.A.length?'sansAem':Math.abs(g.ecart)<=.011?'ok':g.ecart>0?'plus':'moins'}
  return out}
const API={bulletin,lignes,periodeDe,apprendre,parModele,comparer,montants};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.Controle=API;
})(typeof self!=='undefined'?self:this);
