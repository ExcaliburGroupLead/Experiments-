'use strict';
const app = document.querySelector('#app');
const tabs = document.querySelector('#tabs');
const strokes = {
  stop:'M6 6h12v12H6z',
  trail:'M3 19l6-11 4 6 3-4 5 9z M6 19l6-3',
  peak:'M2 19L10 5l4 7 2-3 6 10z',leaf:'M4 17C3 7 12 4 21 4c0 10-5 17-14 14m-3 3L16 9',
  meal:'M6 3v7m3-7v7m-6-7v7q3 5 6 0m-3 3v8m13 0V3q-6 3-5 11h5',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1zm0 0v14',
  coin:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zm-6-4h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v2m0 8v2',
  arrow:'M4 12h15m-6-6 6 6-6 6',back:'M15 5l-7 7 7 7',next:'M9 6l6 6-6 6',
  pen:'M4 20l5-1L21 7l-4-4L5 15zm10-14 4 4',mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zm-4 6a7 7 0 0 0 14 0m-7 7v3m-4 0h8',
  calendar:'M3 6h18v15H3z M7 3v6m10-6v6M3 11h18',goals:'M5 21V3l14 3-4 4 4 4-14-3',chart:'M4 20v-6m6 6V9m6 11V4',check:'M4 12l5 5L21 5'
};
const icon = key => '<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="'+strokes[key]+'"/></svg></span>';
const esc = v => String(v??'').replace(/[&<>"']/g, char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const button = (text, action, cls='secondary') => '<button type="button" class="'+cls+'" data-act="'+action+'">'+text+'</button>';
const heading = (eyebrow,title,blurb='') => '<div class="kicker">'+esc(eyebrow)+'</div><h1 tabindex="-1">'+esc(title)+'</h1>'+(blurb?'<p class="intro">'+esc(blurb)+'</p>':'');
const back = (title,action)=>button(icon('back')+esc(title),action,'back');
const sample = 'For 4 weeks I want to sketch for 15 minutes, three evenings a week. Keep mornings free.';
const blankTask = ()=>({action:'',target:'',frequency:''});
let filter='All', chosen=0, draft=null, mode='', origin='', words='', dictationTimer=null;
let focusAfter='', expandedRules=false;

function frame(view,body,showTabs=false){
  stopDictation()
  app.dataset.screen=view; app.innerHTML=body;
  tabs.innerHTML=showTabs?['Calendar','Goals','Today','Journal','Insights'].map((name,i)=>{
    const inner=icon(['calendar','goals','peak','book','chart'][i])+name;
    return name==='Goals'?button(inner,'goals','tab current'):'<span class="tab '+(i===2?'middle':'')+'">'+inner+'</span>';
  }).join(''):'';
  window.scrollTo(0,0);
  const focus=focusAfter?app.querySelector(focusAfter):null;
  (focus||app.querySelector('h1'))?.focus({preventScroll:true});focusAfter='';
}
function row(t,i){
  const [symbol,tone]=categories[t.category];
  return '<button class="row" data-act="detail-'+i+'"><span class="icon stamp" style="--tone:'+tone+'">'+icon(symbol)+'</span><span><b>'+esc(t.name)+'</b><small>'+t.days+' days · '+esc(t.category)+'</small></span><span class="end">'+icon('next')+'</span></button>';
}
const categoryNames=['All',...Object.keys(categories)];
function browse(){
  const el=document.querySelector('#browse');
  const cards=templates.map((t,i)=>({t,i})).filter(({t})=>filter==='All'?t.category!=='Originals':t.category===filter);
  el.innerHTML='<div class="chips" aria-label="Filter templates">'+categoryNames.map((c,i)=>'<button aria-pressed="'+(filter===c)+'" data-act="filter-'+i+'">'+c+'</button>').join('')+'</div>'+
    '<p class="quiet muted" role="status">'+(filter==='Originals'?'2 existing programs · current rules':cards.length+' candidate '+(cards.length===1?'template':'templates')+' · proposed rules')+'</p>'+
    cards.map(({t,i})=>row(t,i)).join('')+(filter==='All'?'<h2 class="section">Original programs</h2>'+templates.slice(12).map((t,i)=>row(t,i+12)).join(''):'');
}
function library(){
  frame('library',heading('Goals / Challenges','Challenge library')+
    '<section class="hero section"><div class="kicker">'+icon('trail')+' Recommended for you</div><h2>Walk 28</h2><p>You want to get outside after work. Set aside a few evenings for a walk.</p><span class="meta">4 WEEKS &nbsp; / &nbsp; FITNESS</span>'+button('Explore challenge '+icon('arrow'),'detail-0','smallcta')+'</section>'+
    button('<span class="icon stamp">'+icon('pen')+'</span><b>Create your own<small>Describe an idea or build it by hand.</small></b>'+icon('next'),'compose','compose')+
    '<h2>Browse all</h2><div id="browse"></div>',true);
  browse();
}
function detail(i){
  chosen=i;const t=templates[i],current=t.category==='Originals';
  frame('detail',back('Library','library')+heading(current?'Original program':'Template proposal',t.name,t.days+' days · '+t.category)+
    (!current?'<p class="note">Sample rules for review. Existing saved challenges keep their original rules.</p>':'')+
    rules(t)+'<div class="stack">'+button('Start standard','standard','primary')+button('Customize ruleset','custom')+'</div><p class="note">Review your choice before confirming.</p>');
}
function rules(p){
  return '<section class="panel detail summary"><h2>Requirements</h2><ul>'+p.tasks.map(t=>'<li><b>'+esc(t.action)+'</b><br>'+esc(t.target)+' · '+esc(t.frequency)+'</li>').join('')+
    '</ul><dl><dt>Rest</dt><dd>'+esc(p.rest)+'</dd><dt>What counts as success</dt><dd>'+esc(p.win)+'</dd><dt>After a miss</dt><dd>'+esc(p.miss)+'</dd></dl>'+
    (p.optional?'<b>Optional personal goal</b><p>'+esc(p.optional)+'</p><small>Separate from challenge completion.</small>':'')+'</section>';
}
function composer(){
  frame('compose',back('Library','library')+heading('Custom challenge','Create your own','Start with what you want to do. You’ll review the rules before confirming.')+
    '<label for="words">Describe your challenge</label><div class="composer"><textarea id="words" maxlength="1200" placeholder="What would you like to do, and how often?">'+esc(words)+'</textarea><div class="composebar">'+button('Try an example','example','textbtn')+'<button type="button" class="icon mic" data-act="voice" aria-label="Start simulated dictation" aria-describedby="voice-status">'+icon('mic')+'</button></div></div>'+
    '<p class="note" id="voice-status" role="status">Try “Sketch for 15 minutes after work.” The mic simulates dictation here. No audio is recorded.</p><div class="stack">'+button('Build a draft '+icon('arrow'),'generate','primary')+button('Build manually','manual')+'</div><p class="note">Local design demo. Use fictional details.</p>');
  app.querySelector('[data-act="generate"]').disabled=!words.trim();
}
function stopDictation() {
  if (dictationTimer === null) return
  clearInterval(dictationTimer)
  dictationTimer = null
  const mic = app.querySelector('[data-act="voice"]')
  mic.innerHTML = icon('mic')
  mic.setAttribute('aria-label', 'Start simulated dictation')
  app.querySelector('#voice-status').textContent = 'Edit the words above or build your draft.'
  app.querySelector('[data-act="generate"]').disabled = !words.trim()
}

function toggleDictation() {
  if (dictationTimer !== null) return stopDictation()
  const field = app.querySelector('#words')
  const status = app.querySelector('#voice-status')
  const parts = sample.split(' ')
  if (field.value.length + sample.length + 1 > field.maxLength) {
    status.textContent = 'Shorten the description to make room for the sample.'
    return
  }
  const mic = app.querySelector('[data-act="voice"]')
  mic.innerHTML = icon('stop')
  mic.setAttribute('aria-label', 'Stop simulated dictation')
  app.querySelector('[data-act="generate"]').disabled = true
  status.textContent = 'Simulating dictation. Type or tap stop to edit. Your microphone is off.'
  dictationTimer = setInterval(() => {
    const space = field.value && !/\s$/.test(field.value) ? ' ' : ''
    words = field.value + space + parts.shift()
    field.value = words
    field.scrollTop = field.scrollHeight
    if (!parts.length) stopDictation()
  }, 180)
}
function blank(){return {name:'',days:'',tasks:[blankTask()],rest:'',miss:'',win:'',optional:''}}
function fromWords(text){
  const p=blank(), duration=text.match(/\b(?:for|over)\s+(\d+)\s+(days?|weeks?)\b/i);
  if(duration) p.days=Number(duration[1])*(duration[2].startsWith('week')?7:1);
  const target=text.match(/\b(\d+)\s+(minutes?|pages?|miles?|sessions?)\b/i);
  const frequency=text.match(/\b(?:once|twice|one|two|three|four|five|six|seven|[1-7])\s+(?:days?|times?|mornings?|evenings?|sessions?)\s+(?:a|per|each)\s+week\b|\bevery day\b|\bdaily\b/i);
  const intent=text.match(/\b(?:want to|plan to|like to)\s+(.+?)(?=\s+for\b|\s+\d|[,.!?]|$)/i);
  p.tasks[0].action=intent?.[1]??'';
  if(p.tasks[0].action) p.name=p.tasks[0].action[0].toUpperCase()+p.tasks[0].action.slice(1);
  p.tasks[0].target=target?.[0]??'';p.tasks[0].frequency=frequency?.[0]??'';
  if(text===sample){p.name='Evening sketchbook';p.rest='Mornings free. Choose four evenings off each week.';p.miss='Continue and keep the missed session visible.';p.win='Sketch on three evenings in each of four weeks.'}
  return p;
}
function field(key,label,value,opts={}){
  const id='f-'+key;
  const bounds=opts.number?' type="number" min="1" max="365" step="1"':' maxlength="300"';
  return '<label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" data-field="'+key+'"'+bounds+(opts.optional?'':' required')+' value="'+esc(value)+'">';
}
function taskFields(){
  return draft.tasks.map((t,i)=>'<div class="group" data-task="'+i+'">'+field('action-'+i,'Required task '+(i+1),t.action)+field('target-'+i,'Target per check-in',t.target)+field('frequency-'+i,'How often?',t.frequency)+
    (draft.tasks.length>1?button('Remove task '+(i+1),'remove-'+i,'textbtn'):'')+'</div>').join('');
}
function editor(){
  const rulesOpen=expandedRules||!draft.rest||!draft.win||!draft.miss;
  const isIdea=origin==='words';
  frame('editor',back('Cancel','cancel')+heading(mode==='copy'?'Your version · separate rules':'Your custom challenge','Edit your draft','Adjust the plan until it describes what you want to do.')+
    (isIdea?'<details><summary>Your original description</summary><p class="panel summary">'+esc(words)+'</p></details>':'')+
    '<form class="edits" id="editor">'+field('name','Challenge name',draft.name)+field('days','Duration in days',draft.days,{number:true})+
    '<fieldset><legend>Required tasks</legend>'+taskFields()+button('+ Add a task','add-task','textbtn')+'</fieldset>'+
    '<details id="rule-edit"'+(rulesOpen?' open':'')+'><summary>Rest, missed days &amp; success</summary>'+field('rest','Rest or days off',draft.rest)+field('miss','What happens after a miss?',draft.miss)+field('win','What counts as success?',draft.win)+
    '</details><details'+(draft.optional?' open':'')+'><summary>Attach an optional goal</summary>'+field('optional','Personal goal (optional)',draft.optional,{optional:true})+'<p class="note">An optional goal won’t change the challenge result.</p></details><button class="primary" type="submit">Preview challenge</button></form>');
}
function preview(){
  const standard=mode==='standard';
  frame('preview',back(standard?'Template':'Edit draft',standard?'back-detail':'edit')+heading(standard?'Standard rules':'Your custom version','Review challenge')+
    '<div class="section summary"><h2>'+esc(draft.name)+'</h2><p class="muted">'+esc(draft.days)+' days · '+(standard?'Rules as shown':'Independently editable')+'</p></div>'+rules(draft)+
    '<p class="note">Confirming previews your selection in this demo. No challenge starts.</p><div class="stack">'+button('Confirm '+(standard?'standard plan':'custom draft'),'confirm','primary')+button('Cancel','cancel')+'</div>');
}
function goals(){
  frame('goals',heading('Synthetic profile','Goals')+'<section class="panel"><h2>Spend more time outside</h2><p class="muted">Make room for a walk after work.</p></section>'+button('Add a challenge '+icon('arrow'),'library','primary'),true);
}
function cancel(){draft=null;mode='';if(origin==='template')detail(chosen);else composer()}
app.addEventListener('toggle',e=>{if(e.target.id==='rule-edit')expandedRules=e.target.open},true);
app.addEventListener('invalid',e=>{const section=e.target.closest('details');if(section)section.open=true},true);
app.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='words'){stopDictation();words=el.value;app.querySelector('[data-act="generate"]').disabled=!words.trim()}
  if(el.dataset.field){
    const [key,index]=el.dataset.field.split('-');
    if(index===undefined)draft[key]=el.value;else draft.tasks[Number(index)][key]=el.value;
    el.setCustomValidity('');
  }
});
app.addEventListener('submit',e=>{
  e.preventDefault();
  for(const el of e.target.querySelectorAll('input[required]')){
    if(!el.value.trim()){el.setCustomValidity('Enter a value before previewing.');el.reportValidity();return}
  }
  preview();
});
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-act]')?.dataset.act;
  if(!action)return;
  if(action.startsWith('filter-')){filter=categoryNames[Number(action.slice(7))];browse();app.querySelector('[data-act="'+action+'"]').focus({preventScroll:true});return}
  if(action.startsWith('detail-')){detail(Number(action.slice(7)));return}
  if(action.startsWith('remove-')){draft.tasks.splice(Number(action.slice(7)),1);focusAfter='[data-act="add-task"]';editor();document.activeElement.scrollIntoView({block:'center'});return}
  switch(action){
    case 'library': words='';draft=null;library();break;
    case 'goals': goals();break;
    case 'compose': words='';composer();break;
    case 'example': words=sample;composer();app.querySelector('#words').focus();break;
    case 'voice': toggleDictation();break;
    case 'manual': expandedRules=false;draft=blank();origin='manual';mode='custom';editor();break;
    case 'generate': expandedRules=false;draft=fromWords(words.trim());origin='words';mode='custom';editor();break;
    case 'custom': case 'standard':
      expandedRules=false;draft=structuredClone(templates[chosen]);origin='template';mode=action==='custom'?'copy':'standard';
      if(mode==='copy'){draft.name+=' · My version';editor()}else preview();break;
    case 'back-detail': detail(chosen);break;
    case 'cancel': cancel();break;
    case 'edit': editor();break;
    case 'add-task': draft.tasks.push(blankTask());focusAfter='#f-action-'+(draft.tasks.length-1);editor();document.activeElement.scrollIntoView({block:'center'});break;
    case 'confirm':
      frame('confirmed','<div class="success">'+icon('check')+'</div>'+heading('Review complete','Plan confirmed',draft.name+' · '+draft.days+' days')+
        '<p class="panel">This synthetic plan was confirmed for review. Your active challenges are unchanged.</p>'+button('Back to library','library','primary'));
      draft=null;words='';break;
  }
});
library();
