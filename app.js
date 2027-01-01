(() => {
'use strict';

/* ---------- constantes et outils ---------- */
const STORE = 'laveille-v1';
const DEF_CATS = [['travail','Travail'],['apprendre','Apprentissage'],['perso','Personnel'],['sante','Santé'],['admin','Admin']].map(([id,name]) => ({id,name}));
const DEF_PREFS = {name:'',mode:'auto',size:'normal',defDur:30,gap:0,maxPrio:3,goal:70,open:'auto',evening:18,weekStart:1,journal:true,ideas:true};
const IDEAS = [['Sport',45,'sante'],['Travail concentré',120,'travail'],['Formation',60,'apprendre'],['E-mails et messages',30,'admin'],['Lecture',30,'perso']];
const DAYS = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
const DURS = [15,30,45,60,90,120];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const key = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse = k => { const [a,b,c] = k.split('-').map(Number); return new Date(a,b-1,c,12); };
const shift = (k,n) => { const d = parse(k); d.setDate(d.getDate()+n); return key(d); };
const today = () => key(new Date());
const fmt = (k,o) => parse(k).toLocaleDateString('fr-FR',o);
const toMin = t => { const [h,m] = String(t).split(':').map(Number); return h*60+m; };
const hm = m => pad(Math.floor(m/60)%24)+':'+pad(m%60);
const span = m => { m = Math.round(m); return m < 60 ? m+' min' : Math.floor(m/60)+' h'+(m%60 ? ' '+pad(m%60) : ''); };
const clock = s => { s = Math.floor(s); return s < 60 ? s+' s' : s < 3600 ? Math.floor(s/60)+' min '+pad(s%60) : span(s/60); };
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = s => /^\d{2}:\d{2}$/.test(s);
const num = (v,def,min,max) => Number.isFinite(+v) ? Math.min(max,Math.max(min,+v)) : def;

/* ---------- données (contrôlées, y compris à l'import) ---------- */
const cleanTask = t => ({
  id: String(t.id || uid()), title: String(t.title || 'Sans titre').slice(0,120),
  dur: Math.round(num(t.dur,30,5,720)), cat: String(t.cat || ''),
  fixed: isTime(t.fixed) ? t.fixed : '', prio: !!t.prio, done: !!t.done,
  spent: num(t.spent,0,0,1e7), started: num(t.started,0,0,1e14),
  ...(isDate(t.moved) ? {moved:t.moved} : {})
});
const cleanDays = days => Object.fromEntries(Object.entries(days || {}).filter(([k,v]) => isDate(k) && v).map(([k,v]) => [k, {
  date:k, tasks:(Array.isArray(v.tasks) ? v.tasks : []).filter(Boolean).map(cleanTask),
  note:String(v.note || '').slice(0,2000), rating:num(v.rating,0,0,5)
}]));
const planOf = t => ({
  title:String(t.title || 'Sans titre').slice(0,120), dur:Math.round(num(t.dur,30,5,720)),
  cat:String(t.cat || ''), fixed:isTime(t.fixed) ? t.fixed : '', prio:!!t.prio
});
const cleanModels = m => (Array.isArray(m) ? m : []).filter(x => x && x.name && Array.isArray(x.tasks))
  .map(x => ({id:String(x.id || uid()), name:String(x.name).slice(0,40), tasks:x.tasks.filter(Boolean).map(planOf)}));
function cleanSet(s) {
  s = s || {};
  const p = Object.assign({}, DEF_PREFS, s.prefs);
  const cats = (Array.isArray(s.cats) ? s.cats : []).filter(c => c && c.id && c.name).map(c => ({id:String(c.id), name:String(c.name).slice(0,30)}));
  const routines = (Array.isArray(s.routines) ? s.routines : []).filter(r => r && r.title).map(r => ({
    title:String(r.title).slice(0,120), dur:num(r.dur,30,5,720), cat:String(r.cat || ''),
    fixed:isTime(r.fixed) ? r.fixed : '', days:Array.isArray(r.days) ? r.days.map(Number) : [0,1,2,3,4,5,6]
  }));
  return {
    start:isTime(s.start) ? s.start : '07:00', end:isTime(s.end) ? s.end : '22:00',
    cats: cats.length ? cats : DEF_CATS.map(c => ({...c})), routines,
    models: cleanModels(s.models),
    prefs: {
      name:String(p.name || '').slice(0,30),
      mode:['auto','light','dark'].includes(p.mode) ? p.mode : 'auto',
      size:p.size === 'large' || p.size === 'grand' ? 'large' : 'normal',
      defDur:num(p.defDur,30,5,720), gap:num(p.gap,0,0,120), maxPrio:num(p.maxPrio,3,1,10), goal:num(p.goal,70,1,100),
      open:['auto','auj','demain'].includes(p.open) ? p.open : 'auto',
      evening:num(p.evening,18,0,23), weekStart:+p.weekStart === 0 ? 0 : 1,
      journal:p.journal !== false, ideas:p.ideas !== false
    }
  };
}

let days = {}, set = cleanSet();
function warn(msg) { const w = $('#storageWarn'); w.textContent = msg; w.hidden = !msg; }
function load() {
  let raw = null;
  try { raw = localStorage.getItem(STORE); }
  catch (e) { warn('Le stockage est bloqué : rien ne sera conservé. Quittez la navigation privée.'); return; }
  if (!raw) return;
  try { const d = JSON.parse(raw); days = cleanDays(d.days); set = cleanSet(d.set); }
  catch (e) {
    try { localStorage.setItem(STORE+'-illisible', raw); } catch (_) {}
    warn('Les données enregistrées sont illisibles. Une copie a été mise de côté.');
  }
}
function save() {
  hideToast();
  try { localStorage.setItem(STORE, JSON.stringify({days,set})); warn(''); }
  catch (e) { warn('Enregistrement impossible : le stockage est plein ou bloqué.'); }
}

/* ---------- logique ---------- */
const getDay = k => days[k] || {date:k,tasks:[],note:'',rating:0};
const editDay = k => days[k] || (days[k] = {date:k,tasks:[],note:'',rating:0});
const active = k => getDay(k).tasks.filter(t => !t.moved);
const spent = t => t.spent + (t.started ? (Date.now()-t.started)/1000 : 0);
const catName = id => (set.cats.find(c => c.id === id) || {}).name || 'Sans catégorie';
const stopTimer = t => { if (t.started) { t.spent = spent(t); t.started = 0; } };

function schedule(tasks) {
  const gap = set.prefs.gap;
  const fixed = tasks.filter(t => t.fixed).map(t => ({t, s:toMin(t.fixed), e:toMin(t.fixed)+t.dur})).sort((a,b) => a.s-b.s);
  let cur = toMin(set.start);
  const flex = tasks.filter(t => !t.fixed).map(t => {
    fixed.forEach(f => { if (cur < f.e && cur+t.dur > f.s) cur = f.e+gap; });
    const r = {t, s:cur, e:cur+t.dur}; cur = r.e+gap; return r;
  });
  return fixed.concat(flex).sort((a,b) => a.s-b.s);
}
function figures(k) {
  const list = active(k), flexN = list.filter(t => !t.fixed).length;
  const total = list.reduce((n,t) => n+t.dur, 0);
  const room = Math.max(toMin(set.end)-toMin(set.start), 60);
  return {list, total, room, free: room-total-set.prefs.gap*Math.max(0,flexN-1), done: list.filter(t => t.done).length};
}
const addTask = (k,t) => editDay(k).tasks.push(cleanTask({...t, id:uid(), done:false, spent:0, started:0, moved:undefined}));
function moveTask(t, from, to) {
  stopTimer(t);
  addTask(to, {...t, fixed:''});
  if (from <= today()) t.moved = to;           // le passé reste dans l'historique
  else days[from].tasks = days[from].tasks.filter(x => x !== t);
}
function carry(from, to) {
  const names = new Set(active(to).map(t => t.title));
  getDay(from).tasks.filter(t => !t.done && !t.moved).forEach(t => {
    if (names.has(t.title)) { stopTimer(t); t.moved = to; } else moveTask(t, from, to);
  });
}
const routinesFor = k => {
  const have = new Set(active(k).map(t => t.title)), wd = parse(k).getDay();
  return set.routines.filter(r => !have.has(r.title) && r.days.includes(wd));
};

/* ---------- état d'affichage ---------- */
let tab = 'day', sel, month, query = '', searching = false, page = '', range = 7, armedCat = '';
function openingDate() {
  const p = set.prefs, late = new Date().getHours() >= p.evening;
  return p.open === 'demain' || (p.open === 'auto' && late) ? shift(today(),1) : today();
}
const darkNow = () => set.prefs.mode === 'dark' || (set.prefs.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
function applyPrefs() {
  const r = document.documentElement;
  if (set.prefs.mode === 'auto') delete r.dataset.theme; else r.dataset.theme = set.prefs.mode;
  r.dataset.size = set.prefs.size;
  $('meta[name="theme-color"]').content = darkNow() ? '#000000' : '#ffffff';
}

/* ---------- vues ---------- */
const ICON = {
  theme:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" style="fill:currentColor"/></svg>',
  search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  left:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  right:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'
};
const iconBtn = (act,label,icon) => `<button type="button" class="icon" data-act="${act}" aria-label="${label}">${ICON[icon]}</button>`;

function rows(k) {
  return schedule(active(k)).map(({t,s,e}) => {
    const bits = [catName(t.cat), span(t.dur)];
    if (t.prio) bits.push('Priorité');
    if (t.fixed) bits.push('heure fixe');
    if (e > Math.max(toMin(set.end), toMin(set.start)+60)) bits.push('dépasse la fin de journée');
    const real = spent(t) ? ` · <span ${t.started ? `data-live="${esc(t.id)}"` : ''}>${t.started ? '⏱ ' : 'réel '}${clock(spent(t))}</span>` : (t.started ? ` · <span data-live="${esc(t.id)}">⏱ 0 s</span>` : '');
    return `<div class="task ${t.done ? 'done' : ''} ${t.started ? 'running' : ''}">
      <span class="time">${hm(s)}</span>
      <button type="button" class="open" data-act="actions" data-id="${esc(t.id)}"><span class="title">${esc(t.title)}</span><span class="meta">${esc(bits.join(' · '))}${real}</span></button>
      <button type="button" class="check" data-act="done" data-id="${esc(t.id)}" aria-pressed="${t.done}" aria-label="Terminer : ${esc(t.title)}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4 10-10"/></svg></i></button>
    </div>`;
  }).join('');
}

function dayContent(k) {
  const t0 = today(), f = figures(k), past = k < t0;
  let h = '';
  if (f.free < 0) h += `<div class="alert">Journée trop chargée de ${span(-f.free)}. Retirez ou raccourcissez une tâche.</div>`;
  if (f.list.filter(t => t.prio).length > set.prefs.maxPrio) h += `<div class="alert">Plus de ${set.prefs.maxPrio} priorité(s) : gardez les plus importantes.</div>`;
  if (f.list.length) h += `<div class="list">${rows(k)}</div>`;
  else h += `<div class="empty"><h2>${past ? 'Rien de noté ce jour-là' : 'Rien de prévu'}</h2><p>${past ? 'Vous pouvez encore ajouter ce que vous avez fait.' : 'Ajoutez votre première tâche avec le bouton +.'}</p>
    ${!past && set.prefs.ideas ? `<div class="chips">${IDEAS.map((i,n) => `<button type="button" class="chip" data-act="idea" data-n="${n}">${i[0]}</button>`).join('')}</div>` : ''}</div>`;
  const moved = getDay(k).tasks.filter(t => t.moved);
  if (moved.length) h += `<p class="note section">Reportées : ${moved.map(t => esc(t.title)).join(', ')}</p>`;

  const prev = shift(k,-1), rout = past ? [] : routinesFor(k), left = past ? [] : active(prev).filter(t => !t.done);
  const open = f.list.filter(t => !t.done).length;
  const buttons = [];
  if (rout.length) buttons.push(`<button type="button" class="btn ghost" data-act="routines">Ajouter mes routines (${rout.length})</button>`);
  if (left.length) buttons.push(`<button type="button" class="btn ghost" data-act="pull">Reprendre ${left.length} tâche(s) non faite(s) du ${fmt(prev,{weekday:'long'})}</button>`);
  if (k <= t0 && open) buttons.push(`<button type="button" class="btn ghost" data-act="carry">Reporter ${open} tâche(s) à ${k === t0 ? 'demain' : "aujourd'hui"}</button>`);
  if (f.list.length) buttons.push(`<button type="button" class="btn" data-act="reuse" data-k="${k}">Réutiliser cette journée</button>`);
  else if (!past && sources(k).length) buttons.push(`<button type="button" class="btn" data-act="fill" data-k="${k}">Remplir avec un modèle ou un autre jour</button>`);
  if (buttons.length) h += `<div class="stack">${buttons.join('')}</div>`;

  if (k <= t0 && set.prefs.journal) {
    const d = getDay(k);
    h += `<div class="section"><h2>Le mot de la fin</h2>
      <div class="chips">${['Difficile','Moyenne','Correcte','Bonne','Excellente'].map((l,i) => `<button type="button" class="chip" data-act="rate" data-n="${i+1}" aria-pressed="${d.rating === i+1}">${l}</button>`).join('')}</div>
      <textarea id="note" rows="3" maxlength="2000" aria-label="Note de la journée" placeholder="Ce qui a marché, ce qui a bloqué…">${esc(d.note)}</textarea></div>`;
  }
  return h;
}

function viewDay() {
  const t0 = today(), f = figures(sel), name = set.prefs.name;
  const rel = sel === t0 ? "Aujourd'hui" : sel === shift(t0,1) ? 'Demain' : sel === shift(t0,-1) ? 'Hier' : sel < t0 ? 'Journée passée' : 'À venir';
  return `<div class="top"><div class="head">
      <div><div class="kicker">${name ? esc(name)+' · ' : ''}${rel} · ${fmt(sel,{month:'long'})}</div><h1 class="big">${fmt(sel,{weekday:'long',day:'numeric'})}</h1></div>
      ${iconBtn('theme','Changer de thème','theme')}
    </div>
    <div class="seg">${[[-1,'Hier'],[0,"Aujourd'hui"],[1,'Demain']].map(([n,l]) => `<button type="button" data-act="go" data-k="${shift(t0,n)}" aria-pressed="${sel === shift(t0,n)}">${l}</button>`).join('')}</div>
    <div class="summary"><div><span><b>${span(f.total)}</b> planifiées · ${f.done}/${f.list.length} faites</span><span>${f.free >= 0 ? span(f.free)+' libres' : span(-f.free)+' en trop'}</span></div>
      <div class="track"><i style="width:${Math.min(100, f.total/f.room*100)}%"></i></div></div></div>
    ${dayContent(sel)}`;
}

function calBody() {
  const q = query.trim().toLowerCase();
  if (searching && q) {
    const hits = Object.keys(days).sort().reverse().map(k => {
      const names = active(k).filter(t => t.title.toLowerCase().includes(q)).map(t => (t.done ? '✓ ' : '')+t.title);
      if (getDay(k).note.toLowerCase().includes(q)) names.push('Note de la journée');
      return [k,names];
    }).filter(x => x[1].length).slice(0,60);
    return hits.length ? hits.map(([k,n]) => `<button type="button" class="hit" data-act="found" data-k="${k}"><strong>${fmt(k,{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</strong><br><span class="note">${esc(n.join(', '))}</span></button>`).join('')
      : '<div class="empty"><h2>Aucun résultat</h2><p>Essayez un autre mot.</p></div>';
  }
  const ws = set.prefs.weekStart, first = parse(month+'-01'), t0 = today();
  const count = new Date(first.getFullYear(), first.getMonth()+1, 0).getDate();
  let cells = '';
  for (let i = 0; i < 7; i++) cells += `<span>${DAYS[(i+ws)%7][0]}</span>`;
  for (let i = 0; i < (first.getDay()-ws+7)%7; i++) cells += '<i></i>';
  for (let d = 1; d <= count; d++) {
    const k = month+'-'+pad(d), l = active(k);
    cells += `<button type="button" data-act="go" data-k="${k}" class="${k === t0 ? 'today' : ''} ${l.length ? 'has' : ''}" aria-pressed="${k === sel}" aria-label="${fmt(k,{day:'numeric',month:'long'})}, ${l.length} tâche(s)"><b>${d}</b><i></i></button>`;
  }
  const f = figures(sel);
  return `<div class="cal">${cells}</div>
    <div class="dayblock"><div class="head"><div><h2>${fmt(sel,{weekday:'long',day:'numeric',month:'long'})}</h2><div class="kicker">${f.done} sur ${f.list.length} terminée(s) · ${span(f.total)}</div></div></div>
    ${dayContent(sel)}</div>`;
}
function viewCal() {
  const first = parse(month+'-01');
  if (searching) return `<div class="head"><h1>Rechercher</h1>${iconBtn('search-close','Fermer la recherche','close')}</div>
    <input id="q" type="search" class="section" aria-label="Chercher une tâche ou une note" placeholder="Tâche ou note" value="${esc(query)}"><div id="calBody">${calBody()}</div>`;
  return `<div class="head calhead"><h1>${first.toLocaleDateString('fr-FR',{month:'long'})} <span>${first.getFullYear()}</span></h1>
    <div class="icons">${iconBtn('mprev','Mois précédent','left')}${iconBtn('mnext','Mois suivant','right')}${iconBtn('search-open','Chercher','search')}</div></div>
    <div id="calBody">${calBody()}</div>`;
}

function viewStats() {
  const t0 = today(), period = Array.from({length:range}, (_,i) => shift(t0, i-range+1));
  const all = period.flatMap(active), done = all.filter(t => t.done);
  const sum = (k,f) => active(k).filter(f || (() => true)).reduce((n,t) => n+t.dur, 0);
  const max = Math.max(60, ...period.map(k => sum(k)));
  const good = k => { const l = active(k); return l.length > 0 && l.filter(t => t.done).length/l.length*100 >= set.prefs.goal; };
  let streak = 0, k = good(t0) ? t0 : shift(t0,-1);
  while (good(k)) { streak++; k = shift(k,-1); }
  const timed = done.filter(t => spent(t) >= 60);
  const diff = timed.length ? Math.round((timed.reduce((n,t) => n+spent(t)/60, 0)/timed.reduce((n,t) => n+t.dur, 0)-1)*100) : null;
  const by = {};
  done.forEach(t => { const n = catName(t.cat); by[n] = (by[n] || 0)+t.dur; });
  const cats = Object.entries(by).sort((a,b) => b[1]-a[1]), top = cats.length ? cats[0][1] : 1;
  return `<h1>Bilan</h1>
    <div class="seg">${[7,30].map(n => `<button type="button" data-act="range" data-n="${n}" aria-pressed="${range === n}">${n} jours</button>`).join('')}</div>
    <div class="hero"><b>${all.length ? Math.round(done.length/all.length*100)+'%' : '–'}</b><span>${all.length ? 'des tâches terminées' : 'Aucune tâche sur cette période'}</span></div>
    <div class="bars ${range > 7 ? 'many' : ''}">${period.map(k => { const p = sum(k), d = sum(k, t => t.done); return `<div title="${fmt(k,{day:'numeric',month:'long'})} : ${span(d)} sur ${span(p)}"><i class="plan" style="height:${(p-d)/max*100}%"></i><i style="height:${d/max*100}%"></i></div>`; }).join('')}</div>
    ${range === 7 ? `<div class="days">${period.map(k => `<span>${fmt(k,{weekday:'narrow'})}</span>`).join('')}</div>` : ''}
    <p class="note" style="margin-top:8px">Plein : temps terminé. Pointillés : temps restant.</p>
    <div class="duo"><div><b>${streak} jour${streak > 1 ? 's' : ''}</b><span>série réussie (${set.prefs.goal} % ou plus)</span></div>
      <div><b>${diff === null ? '–' : (diff > 0 ? '+' : '')+diff+'%'}</b><span>temps réel vs prévu</span></div></div>
    ${cats.length ? cats.map(([n,m]) => `<div class="catbar"><div><span>${esc(n)}</span><span>${span(m)}</span></div><div class="track"><i style="width:${m/top*100}%"></i></div></div>`).join('') : '<p class="note section">Cochez des tâches pour voir où va votre temps.</p>'}`;
}

const PAGES = {
  cats:['Mes catégories','Ajouter, renommer, supprimer'],
  day:['Ma journée','Horaires, pauses, priorités'],
  routines:['Routines','Tâches qui reviennent'],
  display:['Affichage','Prénom, taille du texte, ouverture'],
  data:['Mes données','Sauvegarder, restaurer, exporter']
};
const seg = (k,opts) => `<div class="seg">${opts.map(([v,l]) => `<button type="button" data-act="pref" data-k="${k}" data-v="${v}" aria-pressed="${String(set.prefs[k]) === String(v)}">${l}</button>`).join('')}</div>`;
const select = (attr,label,value,opts) => `<label class="field"><span class="label">${label}</span><select ${attr}>${opts.map(([v,l]) => `<option value="${v}" ${String(value) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
const toggle = (k,label) => `<label class="toggle">${label}<input type="checkbox" data-pref="${k}" ${set.prefs[k] ? 'checked' : ''}></label>`;
let installPrompt = null;

function viewSet() {
  const p = set.prefs;
  if (!page) return `<h1>Réglages</h1>
    <span class="label">Apparence</span>${seg('mode',[['light','Clair'],['dark','Sombre'],['auto','Automatique']])}
    <div class="section">${Object.entries(PAGES).map(([id,[t,s]]) => `<button type="button" class="row" data-act="page" data-p="${id}"><span><strong>${t}</strong><small>${s}</small></span>${ICON.right}</button>`).join('')}
    ${toggle('journal','Note de fin de journée')}</div>
    ${installPrompt ? '<div class="stack"><button type="button" class="btn solid" data-act="install">Installer l’application</button></div>' : ''}`;

  let body = '';
  if (page === 'cats') body = `${set.cats.map(c => `<div class="line"><input type="text" data-cat="${esc(c.id)}" maxlength="30" value="${esc(c.name)}" aria-label="Nom de la catégorie">${set.cats.length > 1 ? `<button type="button" class="btn ghost" data-act="delcat" data-id="${esc(c.id)}">${armedCat === c.id ? 'Confirmer' : 'Retirer'}</button>` : ''}</div>`).join('')}
    <span class="label">Nouvelle catégorie</span><div class="line"><input type="text" id="newCat" maxlength="30" aria-label="Nouvelle catégorie"><button type="button" class="btn solid" data-act="addcat">Ajouter</button></div>
    <p class="note section">Les tâches d'une catégorie retirée sont conservées.</p>`;
  if (page === 'day') body = `<label class="field"><span class="label">Début de journée</span><input type="time" data-set="start" value="${set.start}"></label>
    <label class="field"><span class="label">Fin de journée</span><input type="time" data-set="end" value="${set.end}"></label>
    ${select('data-pref="defDur"','Durée par défaut',p.defDur,DURS.map(m => [m,span(m)]))}
    ${select('data-pref="gap"','Pause entre les tâches',p.gap,[[0,'Aucune'],[5,'5 min'],[10,'10 min'],[15,'15 min'],[30,'30 min']])}
    ${select('data-pref="maxPrio"','Priorités maximum',p.maxPrio,[1,2,3,4,5].map(n => [n,n]))}
    ${select('data-pref="goal"','Journée réussie à partir de',p.goal,[50,70,80,100].map(n => [n,n+' %']))}`;
  if (page === 'routines') body = set.routines.length ? set.routines.map((r,i) => `<div class="row"><span><strong>${esc(r.title)}</strong><small>${span(r.dur)} · ${r.days.length === 7 ? 'tous les jours' : r.days.map(d => DAYS[d]).join(', ')}</small></span><button type="button" class="btn ghost" data-act="delrout" data-n="${i}">Retirer</button></div>`).join('')
    : '<div class="empty"><h2>Aucune routine</h2><p>Activez « Répéter » sur une tâche pour la retrouver ici.</p></div>';
  if (page === 'display') body = `<label class="field"><span class="label">Votre prénom</span><input type="text" data-pref="name" maxlength="30" value="${esc(p.name)}"></label>
    <span class="label">Taille du texte</span>${seg('size',[['normal','Normale'],['large','Grande']])}
    <span class="label">À l'ouverture, afficher</span>${seg('open',[['auto',"Selon l'heure"],['auj',"Aujourd'hui"],['demain','Demain']])}
    ${p.open === 'auto' ? select('data-pref="evening"','Passer à « Demain » à partir de',p.evening,[15,16,17,18,19,20,21,22,23].map(h => [h,h+' h'])) : ''}
    <span class="label">La semaine commence le</span>${seg('weekStart',[[1,'Lundi'],[0,'Dimanche']])}
    <div class="section">${toggle('ideas','Idées de tâches sur les jours vides')}</div>`;
  if (page === 'data') body = `<p class="note section">Vos données restent sur cet appareil. Faites une sauvegarde de temps en temps : effacer les données du navigateur les supprime.</p>
    <div class="stack"><button type="button" class="btn solid" data-act="backup">Sauvegarder (fichier)</button>
    <button type="button" class="btn" data-act="restore">Restaurer une sauvegarde</button>
    <button type="button" class="btn ghost" data-act="csv">Exporter en CSV</button></div>
    <input type="file" id="file" accept=".json,application/json" hidden><p class="note section" id="dataMsg" role="status"></p>`;
  return `<div class="head"><h1>${PAGES[page][0]}</h1>${iconBtn('back','Retour aux réglages','left')}</div>${body}`;
}

function render() {
  document.querySelectorAll('#nav button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current','page') : b.removeAttribute('aria-current'));
  $('#fab').hidden = !(tab === 'day' || (tab === 'cal' && !searching));
  $('#view').dataset.view = tab;
  $('#view').innerHTML = ({day:viewDay, cal:viewCal, plan:viewPlan, stats:viewStats, set:viewSet})[tab]();
}

/* ---------- formulaire de tâche ---------- */
const editor = $('#editor'), sheet = $('#sheet');
let form = null;
function openEditor(task) {
  const r = task && set.routines.find(x => x.title === task.title);
  form = {
    id: task ? task.id : '', date: sel, dur: task ? task.dur : set.prefs.defDur,
    cat: task ? task.cat : set.cats[0].id, routine: !!r, days: r ? [...r.days] : [0,1,2,3,4,5,6]
  };
  const chips = [...new Set([...DURS, form.dur])].sort((a,b) => a-b);
  editor.innerHTML = `<form>
    <div class="head"><span class="kicker" id="edDate">${fmt(sel,{weekday:'long',day:'numeric',month:'long'})}</span>${iconBtn('close','Fermer','close')}</div>
    <label class="field"><span class="label">${task ? 'Tâche' : "Qu'allez-vous faire ?"}</span><input type="text" class="bigfield" name="title" maxlength="120" required placeholder="Nouvelle tâche" value="${esc(task ? task.title : '')}"></label>
    <span class="label">Durée</span><div class="chips">${chips.map(m => `<button type="button" class="chip" data-dur="${m}" aria-pressed="${m === form.dur}">${span(m)}</button>`).join('')}<button type="button" class="chip" data-dur="other" aria-pressed="false">Autre</button></div>
    <input type="number" name="other" min="5" max="720" inputmode="numeric" placeholder="Durée en minutes" aria-label="Durée en minutes" hidden style="margin-top:10px">
    <span class="label">Catégorie</span><div class="chips">${set.cats.map(c => `<button type="button" class="chip" data-cat="${esc(c.id)}" aria-pressed="${c.id === form.cat}">${esc(c.name)}</button>`).join('')}</div>
    <div class="section">
      <label class="toggle">Heure fixe<input type="time" name="fixed" value="${task ? task.fixed : ''}"></label>
      <label class="toggle">Priorité<input type="checkbox" name="prio" ${task && task.prio ? 'checked' : ''}></label>
      <label class="toggle">Répéter (routine)<input type="checkbox" name="routine" ${form.routine ? 'checked' : ''}></label>
    </div>
    <div class="chips" id="rdays" style="margin-top:12px" ${form.routine ? '' : 'hidden'}>${[1,2,3,4,5,6,0].map(d => `<button type="button" class="chip" data-day="${d}" aria-pressed="${form.days.includes(d)}">${DAYS[d]}</button>`).join('')}</div>
    <div class="spacer"></div>
    <button type="submit" class="btn solid submit">${task ? 'Enregistrer' : 'Ajouter à ma journée'}</button>
  </form>`;
  editor.showModal();
  if (!task) editor.querySelector('[name="title"]').focus();
}
editor.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act === 'close') return editor.close();
  const press = el => b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === el));
  if (b.dataset.dur) {
    press(b);
    const other = editor.querySelector('[name="other"]');
    other.hidden = b.dataset.dur !== 'other';
    if (other.hidden) form.dur = +b.dataset.dur; else { other.value = form.dur; other.focus(); }
  }
  if (b.dataset.cat) { press(b); form.cat = b.dataset.cat; }
  if (b.dataset.day) {
    const d = +b.dataset.day, on = !form.days.includes(d);
    form.days = on ? [...form.days,d] : form.days.filter(x => x !== d);
    b.setAttribute('aria-pressed', on);
  }
});
editor.addEventListener('change', e => { if (e.target.name === 'routine') $('#rdays').hidden = !e.target.checked; });
editor.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements, title = f.title.value.trim();
  if (!title) return f.title.focus();
  const dur = Math.round(num(f.other.hidden ? form.dur : f.other.value || form.dur, 30, 5, 720));
  const data = {title, dur, cat:form.cat, fixed:f.fixed.value, prio:f.prio.checked};
  const old = form.id && getDay(form.date).tasks.find(t => t.id === form.id);
  const oldName = old ? old.title : title;
  if (old) Object.assign(old, data); else addTask(form.date, data);
  const had = set.routines.some(r => r.title === oldName || r.title === title);
  if (f.routine.checked || had) {
    set.routines = set.routines.filter(r => r.title !== title && r.title !== oldName);
    if (f.routine.checked && form.days.length) set.routines.push({title, dur, cat:form.cat, fixed:data.fixed, days:[...form.days]});
  }
  save(); editor.close(); render();
});

/* ---------- actions sur une tâche ---------- */
function openSheet(id) {
  const t = getDay(sel).tasks.find(x => x.id === id); if (!t) return;
  const t0 = today(), flex = active(sel).filter(x => !x.fixed), i = flex.indexOf(t);
  const b = (a,l,cls='ghost') => `<button type="button" class="btn ${cls}" data-do="${a}">${l}</button>`;
  sheet.dataset.id = id;
  sheet.innerHTML = `<div class="inner"><div class="head"><h2>${esc(t.title)}</h2>${iconBtn('close','Fermer','close')}</div>
    <div class="stack">
      ${b('done', t.done ? 'Rouvrir la tâche' : 'Marquer comme terminée', 'solid')}
      ${sel === t0 && !t.done ? b('timer', t.started ? 'Mettre le chrono en pause' : 'Démarrer le chrono', '') : ''}
      ${b('edit','Modifier')}
      ${i > 0 ? b('up','Monter dans la liste') : ''}
      ${i > -1 && i < flex.length-1 ? b('down','Descendre dans la liste') : ''}
      ${!t.done ? `<span class="label" style="margin:8px 0 0">Déplacer à une autre date</span><div class="line" style="margin:0"><span><input type="date" id="moveDate" aria-label="Nouvelle date" value="${shift(sel < t0 ? t0 : sel, 1)}"></span>${b('move','Déplacer')}</div>` : ''}
      ${b('delete','Supprimer')}
    </div></div>`;
  sheet.showModal();
}
function toggleDone(t) { t.done = !t.done; if (t.done) stopTimer(t); }
sheet.addEventListener('click', e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act === 'close') return sheet.close();
  const a = b.dataset.do; if (!a) return;
  const list = editDay(sel).tasks, t = list.find(x => x.id === sheet.dataset.id);
  if (!t) return sheet.close();
  if (a === 'edit') { sheet.close(); return openEditor(t); }
  if (a === 'delete') {
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Confirmer la suppression'; return; }
    days[sel].tasks = list.filter(x => x !== t);
  }
  if (a === 'done') toggleDone(t);
  if (a === 'timer') {
    if (t.started) stopTimer(t);
    else { Object.values(days).forEach(d => d.tasks.forEach(stopTimer)); t.started = Date.now(); }
  }
  if (a === 'up' || a === 'down') {
    const flex = list.filter(x => !x.fixed && !x.moved), other = flex[flex.indexOf(t)+(a === 'up' ? -1 : 1)];
    if (other) { const i = list.indexOf(t), j = list.indexOf(other); list[i] = other; list[j] = t; }
  }
  if (a === 'move') {
    const to = $('#moveDate').value;
    if (!isDate(to) || to === sel) return;
    moveTask(t, sel, to);
  }
  save(); sheet.close(); render();
});

/* ---------- planifier : semaine, mois, modèles ---------- */
let planMode = 'week', planRef = '', armedModel = '';
const weekStartOf = k => shift(k, -((parse(k).getDay()-set.prefs.weekStart+7)%7));
const monthDates = m => {
  const first = parse(m+'-01'), n = new Date(first.getFullYear(), first.getMonth()+1, 0).getDate();
  return Array.from({length:n}, (_,i) => m+'-'+pad(i+1));
};
const addMonths = (m,n) => { const d = parse(m+'-01'); d.setMonth(d.getMonth()+n); return key(d).slice(0,7); };
const range7 = start => Array.from({length:7}, (_,i) => shift(start,i));
const between = (a,b) => { const out = []; for (let k = a; k <= b; k = shift(k,1)) out.push(k); return out; };
const short = k => fmt(k,{day:'numeric',month:'short'});
const monthName = m => fmt(m+'-01',{month:'long'});
const dayPlan = k => active(k).map(planOf);
const describe = list => `${list.length} tâche${list.length > 1 ? 's' : ''} · ${span(list.reduce((n,t) => n+t.dur, 0))}`;
// Jours contenant des tâches, les plus proches d'aujourd'hui en premier
function sources(except) {
  const now = parse(today());
  const list = Object.keys(days).filter(k => k !== except && active(k).length)
    .sort((a,b) => Math.abs(parse(a)-now)-Math.abs(parse(b)-now)).slice(0,20)
    .map(k => ({k, label:fmt(k,{weekday:'long',day:'numeric',month:'long'}), tasks:dayPlan(k)}));
  return set.models.filter(m => m.tasks.length).map(m => ({model:m.id, label:m.name, tasks:m.tasks})).concat(list);
}

function viewPlan() {
  const week = planMode === 'week', m = planRef.slice(0,7), start = weekStartOf(planRef);
  const dates = week ? range7(start) : monthDates(m);
  const all = dates.flatMap(active);
  const title = week ? `${short(start)} – ${short(shift(start,6))}` : fmt(m+'-01',{month:'long',year:'numeric'});
  let body = '';
  if (week) {
    body = dates.map(k => {
      const l = active(k), past = k < today();
      const action = l.length ? `<button type="button" class="small-btn" data-act="reuse" data-k="${k}">Copier</button>`
        : (!past && sources(k).length ? `<button type="button" class="small-btn" data-act="fill" data-k="${k}">Remplir</button>` : '');
      return `<div class="wrow ${k === today() ? 'now' : ''}"><button type="button" class="open" data-act="popen" data-k="${k}"><span class="title">${fmt(k,{weekday:'long',day:'numeric'})}</span><span class="meta">${l.length ? describe(l)+' · '+l.filter(t => t.done).length+' faite(s)' : 'Rien de prévu'}</span></button>${action}</div>`;
    }).join('');
  } else {
    for (let w = weekStartOf(m+'-01'); w <= dates[dates.length-1]; w = shift(w,7)) {
      const inMonth = range7(w).filter(k => k.startsWith(m)), l = inMonth.flatMap(active);
      const filled = inMonth.filter(k => active(k).length).length;
      body += `<div class="wrow"><button type="button" class="open" data-act="pweek" data-k="${inMonth[0]}"><span class="title">Du ${short(inMonth[0])} au ${short(inMonth[inMonth.length-1])}</span><span class="meta">${l.length ? describe(l)+' · '+filled+'/'+inMonth.length+' jours remplis' : 'Rien de prévu'}</span></button></div>`;
    }
  }
  const buttons = [];
  if (week && all.length) buttons.push('<button type="button" class="btn solid" data-act="weekrepeat">Répéter cette semaine</button>');
  if (!week && all.length) buttons.push(`<button type="button" class="btn solid" data-act="monthrepeat">Reconduire ${monthName(m)} sur ${monthName(addMonths(m,1))}</button>`);
  if (sources('').length) buttons.push('<button type="button" class="btn" data-act="bulk">Remplir plusieurs jours</button>');
  const models = set.models.length
    ? set.models.map(x => `<div class="wrow"><span class="open" style="padding-top:12px"><span class="title">${esc(x.name)}</span><span class="meta">${describe(x.tasks)}</span></span>
        <button type="button" class="small-btn" data-act="usemodel" data-id="${esc(x.id)}">Utiliser</button>
        <button type="button" class="small-btn" data-act="delmodel" data-id="${esc(x.id)}">${armedModel === x.id ? 'Confirmer' : 'Retirer'}</button></div>`).join('')
    : '<p class="note">Aucun modèle. Sur une journée, touchez « Réutiliser cette journée » puis « Enregistrer comme modèle ».</p>';
  return `<h1>Planifier</h1>
    <div class="seg">${[['week','Semaine'],['month','Mois']].map(([v,l]) => `<button type="button" data-act="pmode" data-v="${v}" aria-pressed="${planMode === v}">${l}</button>`).join('')}</div>
    <div class="period">${iconBtn('pprev', week ? 'Semaine précédente' : 'Mois précédent','left')}<h2>${title}</h2>${iconBtn('pnext', week ? 'Semaine suivante' : 'Mois suivant','right')}</div>
    <p class="note" style="text-align:center;margin-top:6px">${all.length ? describe(all) : 'Rien de prévu'}</p>
    <div class="list">${body}</div>
    ${buttons.length ? `<div class="stack">${buttons.join('')}</div>` : ''}
    <div class="section"><h2>Mes modèles</h2>${models}</div>`;
}

/* ---------- copier ---------- */
let undoData = null, toastTimer = 0;
function hideToast() { undoData = null; clearTimeout(toastTimer); $('#toast').hidden = true; }
function toast(msg, before) {
  undoData = before || null;
  $('#toastMsg').textContent = msg; $('#undo').hidden = !before; $('#toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, before ? 10000 : 5000);
}
$('#undo').addEventListener('click', () => {
  const before = undoData; if (!before) return;
  Object.entries(before).forEach(([k,v]) => { if (v === null) delete days[k]; else days[k] = JSON.parse(v); });
  save(); toast('Copie annulée.'); render();
});

// pairs : [[date, tâches]]. Les jours passés ne sont jamais modifiés.
function applyPlan(pairs, replace) {
  const before = {}; let added = 0, count = 0;
  const sig = t => t.title+'|'+t.fixed;
  pairs.forEach(([k,tasks]) => {
    if (k < today() || !tasks.length) return;
    const prev = days[k] ? JSON.stringify(days[k]) : null;
    const d = editDay(k);
    let removed = 0;
    if (replace) {
      const keep = d.tasks.filter(t => t.done || t.moved || spent(t));
      removed = d.tasks.length-keep.length; d.tasks = keep;
    }
    const have = new Set(active(k).map(sig));
    const fresh = tasks.filter(t => !have.has(sig(t)));
    fresh.forEach(t => addTask(k,t));
    if (fresh.length || removed) { before[k] = prev; added += fresh.length; count++; }
    else if (prev === null) delete days[k];
  });
  if (!count) return toast('Rien à ajouter sur ces jours.');
  save();
  toast(`${added} tâche(s) ajoutée(s) sur ${count} jour(s).`, before);
}

// Chaque jour du mois suivant reprend le même jour de la semaine (1er lundi, 2e lundi...)
function repeatMonth(m) {
  const source = monthDates(m), nth = k => Math.floor((parse(k).getDate()-1)/7);
  applyPlan(monthDates(addMonths(m,1)).map(k => {
    const same = source.filter(s => parse(s).getDay() === parse(k).getDay());
    return [k, dayPlan(same[nth(k)] || same[same.length-1])];
  }), false);
}

const reuse = $('#reuse');
let R = null;
function openReuse(state) { R = {replace:false, ...state}; hideToast(); drawReuse(); if (!reuse.open) reuse.showModal(); reuse.scrollTop = 0; }
function openTarget(source, from) {
  openReuse({step:'target', source, from, targets:new Set(), quick:'', weekdays:new Set([0,1,2,3,4,5,6]), month:today().slice(0,7)});
}
function weekOptions(start) {
  const base = [shift(start,7), weekStartOf(today())].sort()[1];
  const m = base.slice(0,7), next = addMonths(m,1);
  return [
    ['Une semaine', base, shift(base,6)],
    ['Quatre semaines', base, shift(base,27)],
    [`Jusqu'à la fin de ${monthName(m)}`, base, monthDates(m).pop()],
    [`Tout le mois de ${monthName(next)}`, next+'-01', monthDates(next).pop()]
  ];
}
function quickRange(name) {
  const t = today(), w = weekStartOf(t), m = t.slice(0,7);
  if (name === 'week') return range7(w);
  if (name === 'nextweek') return range7(shift(w,7));
  if (name === 'month') return monthDates(m);
  return monthDates(addMonths(m,1));
}
function fillQuick() {
  R.targets = new Set(quickRange(R.quick).filter(k => k >= today() && k !== R.from && R.weekdays.has(parse(k).getDay())));
}
const replaceToggle = () => `<label class="toggle">Remplacer les tâches non faites<input type="checkbox" id="replace" ${R.replace ? 'checked' : ''}></label>`;

function drawReuse() {
  const head = t => `<div class="head"><h2>${t}</h2>${iconBtn('close','Fermer','close')}</div>`;
  const long = k => fmt(k,{weekday:'long',day:'numeric',month:'long'});
  let h = '';
  if (R.step === 'menu') {
    h = `${head(long(R.from))}<p class="note">${describe(active(R.from))}</p>
      <div class="stack"><button type="button" class="btn solid" data-do="copy">Copier vers d'autres jours</button>
      <button type="button" class="btn" data-do="name">Enregistrer comme modèle</button></div>`;
  }
  if (R.step === 'name') {
    h = `${head('Nouveau modèle')}<label class="field"><span class="label">Nom du modèle</span><input type="text" id="modelName" maxlength="40" placeholder="Ex. Journée de travail"></label>
      <div class="stack"><button type="button" class="btn solid" data-do="savemodel">Enregistrer</button></div>`;
  }
  if (R.step === 'source') {
    h = `${head(R.into ? 'Remplir '+long(R.into) : "Qu'est-ce qu'on copie ?")}<div class="stack">${sources(R.into).map((s,i) =>
      `<button type="button" class="choice" data-do="source" data-n="${i}"><strong>${s.model ? 'Modèle : ' : ''}${esc(s.label)}</strong><small>${describe(s.tasks)} · ${esc(s.tasks.slice(0,3).map(t => t.title).join(', '))}</small></button>`).join('')}</div>`;
  }
  if (R.step === 'week') {
    h = `${head('Répéter la semaine')}<p class="note">Semaine du ${short(R.start)} au ${short(shift(R.start,6))}. Chaque jour reprend le même jour de cette semaine.</p>
      <div class="stack">${weekOptions(R.start).map(([l,a,b],i) => `<button type="button" class="choice" data-do="week" data-n="${i}"><strong>${l}</strong><small>Du ${short(a)} au ${short(b)}</small></button>`).join('')}</div>
      <div class="section">${replaceToggle()}</div>`;
  }
  if (R.step === 'target') {
    const first = parse(R.month+'-01'), ws = set.prefs.weekStart;
    let cells = '';
    for (let i = 0; i < 7; i++) cells += `<span>${DAYS[(i+ws)%7][0]}</span>`;
    for (let i = 0; i < (first.getDay()-ws+7)%7; i++) cells += '<i></i>';
    monthDates(R.month).forEach(k => {
      const off = k < today() || k === R.from;
      cells += `<button type="button" data-do="day" data-k="${k}" class="${k === today() ? 'today' : ''} ${active(k).length ? 'has' : ''}" aria-pressed="${R.targets.has(k)}" aria-label="${long(k)}" ${off ? 'disabled' : ''}><b>${parse(k).getDate()}</b><i></i></button>`;
    });
    const n = R.targets.size;
    h = `${head('Sur quels jours ?')}<p class="note">${esc(R.source.label)} · ${describe(R.source.tasks)}</p>
      <span class="label">Raccourcis</span><div class="chips">${[['week','Cette semaine'],['nextweek','Semaine prochaine'],['month','Ce mois'],['nextmonth','Mois prochain']].map(([v,l]) => `<button type="button" class="chip" data-do="quick" data-v="${v}" aria-pressed="${R.quick === v}">${l}</button>`).join('')}</div>
      ${R.quick ? `<span class="label">Jours concernés</span><div class="chips">${[1,2,3,4,5,6,0].map(d => `<button type="button" class="chip" data-do="wd" data-v="${d}" aria-pressed="${R.weekdays.has(d)}">${DAYS[d]}</button>`).join('')}</div>` : ''}
      <div class="period">${iconBtn('mprev','Mois précédent','left')}<h2>${first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</h2>${iconBtn('mnext','Mois suivant','right')}</div>
      <div class="cal">${cells}</div>
      <div class="section">${replaceToggle()}</div>
      <div class="stack"><button type="button" class="btn solid" data-do="apply" ${n ? '' : 'disabled style="opacity:.4"'}>${n ? `Copier sur ${n} jour${n > 1 ? 's' : ''}` : 'Choisissez au moins un jour'}</button></div>`;
  }
  reuse.innerHTML = `<div class="inner">${h}</div>`;
}

reuse.addEventListener('change', e => { if (e.target.id === 'replace') R.replace = e.target.checked; });
reuse.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'modelName') { e.preventDefault(); reuse.querySelector('[data-do="savemodel"]').click(); } });
reuse.addEventListener('click', e => {
  if (e.target === reuse) return reuse.close();
  const b = e.target.closest('button'); if (!b) return;
  const act = b.dataset.act, a = b.dataset.do;
  if (act === 'close') return reuse.close();
  if (act === 'mprev' || act === 'mnext') { R.month = addMonths(R.month, act === 'mprev' ? -1 : 1); return drawReuse(); }
  const done = () => { reuse.close(); render(); };
  if (a === 'copy') return openTarget({label:fmt(R.from,{weekday:'long',day:'numeric',month:'long'}), tasks:dayPlan(R.from)}, R.from);
  if (a === 'name') { R.step = 'name'; drawReuse(); return $('#modelName').focus(); }
  if (a === 'savemodel') {
    const name = $('#modelName').value.trim(); if (!name) return $('#modelName').focus();
    set.models.push({id:'m'+uid(), name, tasks:dayPlan(R.from)}); save(); done();
    return toast('Modèle enregistré. Retrouvez-le dans Planifier.');
  }
  if (a === 'source') {
    const s = sources(R.into)[+b.dataset.n]; if (!s) return;
    if (!R.into) return openTarget(s, s.k || '');
    const into = R.into; reuse.close(); applyPlan([[into, s.tasks]], false); return render();
  }
  if (a === 'week') {
    const [,from,to] = weekOptions(R.start)[+b.dataset.n];
    const pairs = between(from,to).map(k => [k, dayPlan(shift(R.start, (parse(k).getDay()-parse(R.start).getDay()+7)%7))]);
    reuse.close(); applyPlan(pairs, R.replace); return render();
  }
  if (!a) return;
  if (a === 'quick') { R.quick = b.dataset.v; fillQuick(); R.month = (quickRange(R.quick).find(k => R.targets.has(k)) || today()).slice(0,7); }
  if (a === 'wd') { const d = +b.dataset.v; R.weekdays.has(d) ? R.weekdays.delete(d) : R.weekdays.add(d); fillQuick(); }
  if (a === 'day') { const k = b.dataset.k; R.targets.has(k) ? R.targets.delete(k) : R.targets.add(k); R.quick = ''; }
  if (a === 'apply') {
    const pairs = [...R.targets].sort().map(k => [k, R.source.tasks]);
    reuse.close(); applyPlan(pairs, R.replace); return render();
  }
  const y = reuse.scrollTop; drawReuse(); reuse.scrollTop = y;
});

/* ---------- fichiers ---------- */
function download(name, type, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function exportCsv() {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'"+s; return '"'+s.replace(/"/g,'""')+'"'; };
  const lines = [['date','tâche','catégorie','prévu (min)','réel (min)','terminée','reportée au']];
  Object.keys(days).sort().forEach(k => days[k].tasks.forEach(t => lines.push([k,t.title,catName(t.cat),t.dur,Math.round(spent(t)/60),t.done ? 'oui' : 'non',t.moved || ''])));
  download('la-veille.csv','text/csv;charset=utf-8','\ufeff'+lines.map(r => r.map(q).join(';')).join('\n'));
}
async function restore(file) {
  const msg = $('#dataMsg');
  try {
    const d = JSON.parse(await file.text());
    if (!d || typeof d.days !== 'object' || !d.set) throw new Error('format');
    // Fusion : les tâches déjà présentes sont conservées
    Object.entries(cleanDays(d.days)).forEach(([k,v]) => {
      const cur = editDay(k), ids = new Set(cur.tasks.map(t => t.id));
      cur.tasks.push(...v.tasks.filter(t => !ids.has(t.id)));
      cur.note = cur.note || v.note; cur.rating = cur.rating || v.rating;
    });
    set = cleanSet({models:set.models, ...d.set});
    save(); applyPrefs();
    msg.textContent = 'Sauvegarde restaurée.';
  } catch (e) { msg.textContent = "Ce fichier n'est pas une sauvegarde de La Veille."; }
}

/* ---------- événements ---------- */
const view = $('#view');
view.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (document.activeElement && document.activeElement.id === 'note') document.activeElement.blur();
  if (a !== 'delcat') armedCat = '';
  if (a !== 'delmodel') armedModel = '';
  if (a === 'reuse') return openReuse({step:'menu', from:b.dataset.k});
  if (a === 'fill') return openReuse({step:'source', into:b.dataset.k});
  if (a === 'bulk') return openReuse({step:'source', into:''});
  if (a === 'weekrepeat') return openReuse({step:'week', start:weekStartOf(planRef)});
  if (a === 'usemodel') { const m = set.models.find(x => x.id === id); return m && openTarget({label:m.name, tasks:m.tasks}, ''); }
  if (a === 'monthrepeat') { repeatMonth(planRef.slice(0,7)); render(); return; }
  if (a === 'actions') return openSheet(id);
  if (a === 'theme') { set.prefs.mode = darkNow() ? 'light' : 'dark'; save(); applyPrefs(); }
  else if (a === 'go') { sel = b.dataset.k; month = sel.slice(0,7); }
  else if (a === 'found') { sel = b.dataset.k; month = sel.slice(0,7); searching = false; query = ''; scrollTo(0,0); }
  else if (a === 'mprev' || a === 'mnext') {
    const d = parse(month+'-01'); d.setMonth(d.getMonth()+(a === 'mprev' ? -1 : 1));
    month = key(d).slice(0,7); sel = month === today().slice(0,7) ? today() : month+'-01';
  }
  else if (a === 'search-open') { searching = true; render(); $('#q').focus(); return; }
  else if (a === 'search-close') { searching = false; query = ''; }
  else if (a === 'range') range = +b.dataset.n;
  else if (a === 'pmode') planMode = b.dataset.v;
  else if (a === 'pprev' || a === 'pnext') {
    const n = a === 'pprev' ? -1 : 1;
    planRef = planMode === 'week' ? shift(planRef, 7*n) : addMonths(planRef.slice(0,7), n)+'-01';
  }
  else if (a === 'popen') { sel = b.dataset.k; month = sel.slice(0,7); tab = 'day'; scrollTo(0,0); }
  else if (a === 'pweek') { planRef = b.dataset.k; planMode = 'week'; scrollTo(0,0); }
  else if (a === 'delmodel') {
    if (armedModel !== id) armedModel = id;
    else { set.models = set.models.filter(m => m.id !== id); armedModel = ''; save(); }
  }
  else if (a === 'page') { page = b.dataset.p; scrollTo(0,0); }
  else if (a === 'back') page = '';
  else if (a === 'done') { const t = editDay(sel).tasks.find(x => x.id === id); if (t) { toggleDone(t); save(); } }
  else if (a === 'idea') { const i = IDEAS[+b.dataset.n]; addTask(sel, {title:i[0], dur:i[1], cat:set.cats.some(c => c.id === i[2]) ? i[2] : set.cats[0].id}); save(); }
  else if (a === 'routines') { routinesFor(sel).forEach(r => addTask(sel, r)); save(); }
  else if (a === 'pull') { carry(shift(sel,-1), sel); save(); }
  else if (a === 'carry') { carry(sel, sel === today() ? shift(sel,1) : today()); save(); }
  else if (a === 'rate') { editDay(sel).rating = +b.dataset.n; save(); }
  else if (a === 'pref') { const k = b.dataset.k, v = b.dataset.v; set.prefs[k] = k === 'weekStart' ? +v : v; save(); applyPrefs(); }
  else if (a === 'addcat') {
    const name = $('#newCat').value.trim(); if (!name) return;
    set.cats.push({id:'c'+uid(), name}); save();
  }
  else if (a === 'delcat') {
    if (armedCat !== id) armedCat = id;
    else { set.cats = set.cats.filter(c => c.id !== id); armedCat = ''; save(); }
  }
  else if (a === 'delrout') { set.routines.splice(+b.dataset.n,1); save(); }
  else if (a === 'backup') return download('la-veille-'+today()+'.json','application/json',JSON.stringify({days,set}));
  else if (a === 'restore') return $('#file').click();
  else if (a === 'csv') return exportCsv();
  else if (a === 'install') { installPrompt.prompt(); installPrompt = null; }
  render();
});
view.addEventListener('input', e => {
  const x = e.target;
  if (x.id === 'q') { query = x.value; $('#calBody').innerHTML = calBody(); }
  if (x.id === 'note') { editDay(sel).note = x.value; save(); }
});
// Les champs texte sont enregistrés sans redessiner l'écran, pour garder le focus
view.addEventListener('change', e => {
  const x = e.target;
  if (x.id === 'file') { if (x.files[0]) restore(x.files[0]); x.value = ''; return; }
  if (x.dataset.cat) { const c = set.cats.find(c => c.id === x.dataset.cat); if (c && x.value.trim()) { c.name = x.value.trim(); save(); } return; }
  if (x.dataset.set) { if (isTime(x.value)) { set[x.dataset.set] = x.value; save(); } return; }
  const k = x.dataset.pref; if (!k) return;
  set.prefs[k] = x.type === 'checkbox' ? x.checked : k === 'name' ? x.value.trim() : +x.value;
  save(); applyPrefs();
});
view.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'newCat') { e.preventDefault(); view.querySelector('[data-act="addcat"]').click(); } });
$('#fab').addEventListener('click', () => openEditor());
$('#nav').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.tab; page = ''; searching = false; query = ''; armedCat = ''; armedModel = '';
  if (tab === 'plan') planRef = sel;
  if (tab === 'cal') month = sel.slice(0,7);
  render(); scrollTo(0,0);
});

/* ---------- démarrage ---------- */
load();
sel = openingDate(); month = sel.slice(0,7); planRef = sel;
applyPrefs(); render();

const busy = () => editor.open || sheet.open || reuse.open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
setInterval(() => {
  document.querySelectorAll('[data-live]').forEach(el => {
    const t = getDay(sel).tasks.find(x => x.id === el.dataset.live);
    if (t) el.textContent = '⏱ '+clock(spent(t));
  });
}, 1000);
let seenDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (seenDay !== today()) { seenDay = today(); sel = openingDate(); month = sel.slice(0,7); }
  if (!busy()) render();
});
addEventListener('storage', e => { if (e.key === STORE) { load(); applyPrefs(); if (!busy()) render(); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (tab === 'set' && !busy()) render(); });
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
