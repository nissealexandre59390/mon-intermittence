/* Choix de l'affichage avant le premier dessin : simplifié sur téléphone, complet sur ordinateur. */
(function(){var q=matchMedia('(max-width:719px)');
self.Vue={pref:function(){try{return localStorage.getItem('mi-vue')||'auto'}catch(e){return'auto'}},
 mettre:function(v){try{localStorage.setItem('mi-vue',v)}catch(e){}this.appliquer()},
 appliquer:function(){var p=this.pref();document.documentElement.classList.toggle('simple',p==='simple'||(p==='auto'&&q.matches));dispatchEvent(new Event('vue'))}};
Vue.appliquer();q.addEventListener('change',function(){Vue.appliquer()});
try{var t=localStorage.getItem('mi-theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}})();
