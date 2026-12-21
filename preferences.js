(() => {
  'use strict';
  const locales = {'pt-BR':'pt-BR',en:'en-US',es:'es-ES'};
  const saved = key => {try {return localStorage.getItem(key);} catch {return null;}};
  let language = Object.hasOwn(locales,saved('gleison-site-language')) ? saved('gleison-site-language') : 'pt-BR';
  let theme = saved('gleison-site-theme') === 'light' ? 'light' : 'dark';
  const textSources = new WeakMap(), attributeSources = new WeakMap();
  const dictionary = window.SITE_TRANSLATIONS || {};
  const ignored = element => !element || element.closest('script,style,noscript,.language-switcher');
  const store = (key,value) => {try {localStorage.setItem(key,value);} catch { /* Preferences still work without storage. */ }};
  window.SitePreferences = {get language(){return language;},get locale(){return locales[language];},get theme(){return theme;}};

  function translate(value,sourceLanguage='pt-BR') {
    const source=value.trim();
    const exact=dictionary[source];
    let translated=language==='pt-BR'?source:exact?.[language] || source;
    if(!exact && language!=='pt-BR') {
      const units={dias:['days','días'],dia:['day','día'],ordens:['orders','órdenes'],peças:['pieces','piezas'],lotes:['batches','lotes'],cargas:['loads','cargas'],perfis:['profiles','perfiles'],lojas:['stores','tiendas'],faltas:['shortages','faltantes'],alertas:['alerts','alertas'],regras:['rules','reglas']};
      translated=translated.replace(/\b(\d[\d.,]*)\s+(dias|dia|ordens|peças|lotes|cargas|perfis|lojas|faltas|alertas|regras)\b/g,(_,n,u)=>Number(n.replace(/\./g,'').replace(',','.')).toLocaleString(locales[language])+' '+units[u][language==='en'?0:1]);
      translated=translated.replace(/\bmil\b/g,language==='en'?'thousand':'mil').replace(/\bmi\b/g,language==='en'?'million':'millones').replace(/\bgiro\b/g,language==='en'?'turnover':'rotación');
      if(language==='en')translated=translated.replace(/(\d),(\d)/g,'$1.$2');
    }
    // Dynamic currency values are generated in the selected locale by script.js.
    // Preserve their source locale rather than interpreting a comma as an exchange rate.
    if(!exact && /^-?(?:R\$\s*[\d.,\s]+|[\d.,\s]+\s*(?:R\$|BRL))$/.test(source)) {
      const raw=source.replace(/R\$|BRL|\s/g,'');
      const number=Number(sourceLanguage==='en'?raw.replace(/,/g,''):raw.replace(/\./g,'').replace(',','.'));
      if(Number.isFinite(number))translated=number.toLocaleString(locales[language],{style:'currency',currency:'BRL',maximumFractionDigits:0});
    }
    return value.replace(source,translated);
  }
  function translateNode(node) {
    if(ignored(node.parentElement)||!node.nodeValue.trim())return;
    let record=textSources.get(node);
    if(!record || node.nodeValue!==record.applied)record={source:node.nodeValue,language:language,applied:node.nodeValue};
    const next=translate(record.source,record.language);
    record.applied=next;textSources.set(node,record);
    if(node.nodeValue!==next)node.nodeValue=next;
  }
  function translateAttributes(element) {
    if(ignored(element))return;
    let records=attributeSources.get(element);
    if(!records){records={};attributeSources.set(element,records);}
    for(const name of ['aria-label','title','placeholder','data-label','alt']) {
      const value=element.getAttribute(name);if(!value)continue;
      let record=records[name];
      if(!record||value!==record.applied)record={source:value,applied:value};
      const next=translate(record.source);record.applied=next;records[name]=record;
      if(value!==next)element.setAttribute(name,next);
    }
  }
  function translateTree(root) {
    if(root.nodeType===Node.TEXT_NODE){translateNode(root);return;}
    if(root.nodeType!==Node.ELEMENT_NODE)return;
    if(ignored(root))return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    nodes.forEach(translateNode);
    translateAttributes(root);root.querySelectorAll('[aria-label],[title],[placeholder],[data-label],[alt]').forEach(translateAttributes);
  }
  function updateControls() {
    document.documentElement.lang=language;
    document.querySelectorAll('.language-switcher').forEach(group=>group.setAttribute('aria-label',language==='en'?'Select language':language==='es'?'Seleccionar idioma':'Selecionar idioma'));
    document.documentElement.dataset.theme=theme;
    document.querySelectorAll('[data-lang]').forEach(button=>{const active=button.dataset.lang===language;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    document.querySelectorAll('[data-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme)));
    document.title=translate('Gleison Monteiro | BI, ERP e Decisão Executiva');
    const meta=document.querySelector('meta[name="description"]');
    if(meta){if(!meta.dataset.original)meta.dataset.original=meta.content;meta.content=translate(meta.dataset.original);}
  }
  function setLanguage(next) {
    if(!Object.hasOwn(locales,next))return;
    language=next;store('gleison-site-language',language);
    updateControls();translateTree(document.body);
    window.dispatchEvent(new CustomEvent('site:languagechange'));
  }
  function init() {
    document.querySelectorAll('[data-lang]').forEach(button=>button.addEventListener('click',()=>setLanguage(button.dataset.lang)));
    document.querySelectorAll('[data-theme-choice]').forEach(button=>button.addEventListener('click',()=>{theme=button.dataset.themeChoice;store('gleison-site-theme',theme);updateControls();}));
    // Original document/data strings are Portuguese even when a saved locale is active.
    const initial=language;language='pt-BR';translateTree(document.body);language=initial;
    updateControls();translateTree(document.body);
    const observer=new MutationObserver(changes=>{for(const change of changes){if(change.type==='characterData')translateNode(change.target);else if(change.type==='attributes')translateAttributes(change.target);else change.addedNodes.forEach(translateTree);}});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder','data-label','alt']});
  }
  document.addEventListener('DOMContentLoaded',init);
})();
