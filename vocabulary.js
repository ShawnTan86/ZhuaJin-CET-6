'use strict';
const readingWorkbookKey='zhuajin-cet6-reading-v1';
const emptyReadingWorkbook=()=>({version:1,papers:[],records:[],draft:null,reserved:[],vocabulary:[]});

function createVocabulary({words,commit,esc,notify,afterSave}){
 document.body.insertAdjacentHTML('beforeend',`<aside id="wordPick" aria-label="划词释义" hidden><div class="word-preview"><strong id="pickTerm" lang="en"></strong><div id="pickMeaning"></div><div id="pickTranslation" class="meta" hidden></div></div><button id="pickAdd" type="button">＋ 生词本</button></aside>
<dialog id="wordDialog" aria-labelledby="wordTerm"><form><div class="split"><h2 lang="en" id="wordTerm"></h2><button type="button" data-action="word-close">关闭</button></div>
<div class="bar" id="wordAudio"></div><small id="wordMessage" role="status"></small><blockquote id="wordExample" lang="en"></blockquote><p class="meta" id="wordSource"></p>
<label for="wordMeaning">中文释义</label><input type="text" id="wordMeaning" maxlength="500" placeholder="可先收藏，稍后补充"><div class="bar" id="wordChoices"></div>
<div class="actions"><button class="primary" type="submit">保存到生词本</button></div></form></dialog>`);
 const btn=(label,action,value='',cls='')=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'">'+label+'</button>';
 const dialog = $('#wordDialog'), picker = $('#wordPick');
 const ratings = ['不认识','模糊','认识'];
 const key = value => value.trim().replace(/\s+/g,' ').replace(/’/g,"'").toLowerCase();
 const wordPattern = /^[a-z]+(?:[’' -][a-z]+)*$/i;
 const soundButtons = () => btn('美音','word-sound','term')+btn('慢速','word-sound','slow')+btn('朗读原句','word-sound','example');
 let selected, editing, session, utterance;

 function valid(list){
  if(!Array.isArray(list))return false;
  const ids=new Set();
  return list.every(w=>{
   if(!w||!str(w.id)||ids.has(w.id)||!str(w.term)||typeof w.meaning!=='string'||
      !Number.isFinite(w.due)||!['',...ratings].includes(w.rating)||!Array.isArray(w.examples)||!w.examples.length)return false;
   ids.add(w.id);
   return w.examples.every(e=>e&&str(e.text)&&str(e.source))
  })
 }
 function sentence(node,range,term){
  const prefix=range.cloneRange();prefix.selectNodeContents(node);prefix.setEnd(range.startContainer,range.startOffset);
  const offset=prefix.toString().length, text=node.textContent;
  if(typeof Intl.Segmenter==='function'){
   const segment=new Intl.Segmenter('en',{granularity:'sentence'}).segment(text).containing(offset);
   if(segment?.segment.includes(term))return segment.segment.trim()
  }
  return text.trim()
 }
 function meaningsFor(term){
  const lookup=key(term), dictionary=window.WORD_GLOSSES||{};
  const saved=words().filter(w=>key(w.term)===lookup).map(w=>w.meaning);
  const entries=Object.hasOwn(dictionary,lookup)?dictionary[lookup]:[];
  return [...new Set([...saved,...entries].filter(Boolean))]
 }
 function selection(){
  const sel=getSelection();
  if(dialog.open||!sel.rangeCount||sel.isCollapsed){picker.hidden=true;return}
  const range=sel.getRangeAt(0);
  const node=range.startContainer.parentElement?.closest('[data-word-text]');
  const term=sel.toString().trim();
  const canCollect=wordPattern.test(term)&&term.length<=120;
  if(!term||!node||!node.contains(range.endContainer)||(!canCollect&&!node.dataset.translation)){picker.hidden=true;return}
  const group=node.closest('[data-word-source]');
  if(!group){picker.hidden=true;return}
  selected={term,example:{text:sentence(node,range,term),source:group.dataset.wordSource}};
  const passage=$('#passageDialog');
  const host=passage?.open?passage:document.body;
  if(picker.parentElement!==host)host.append(picker);
  $('#pickTerm').textContent=term;
  $('#pickAdd').hidden=!canCollect;
  $('#pickMeaning').hidden=!canCollect;
  const translation=$('#pickTranslation');
  translation.hidden=!node.dataset.translation;
  translation.textContent=node.dataset.translation?'整句译文：'+node.dataset.translation:'';
  $('#pickMeaning').textContent=meaningsFor(term)[0]||'暂无中文释义，可加入生词本后补充。';
  picker.hidden=false;
  const rect=range.getBoundingClientRect();
  picker.style.left=Math.max(5,Math.min(rect.left,innerWidth-picker.offsetWidth-6))+'px';
  picker.style.top=Math.max(4,Math.min(innerHeight-picker.offsetHeight-4,rect.top>picker.offsetHeight+8?rect.top-picker.offsetHeight-5:rect.bottom+5))+'px'
 }
 function openEditor(term,example,id){
  const current=id?words().find(w=>w.id===id):null;
  const meanings=meaningsFor(term);
  editing={term,example,id};picker.hidden=true;
  $('#wordTerm').textContent=term;$('#wordExample').textContent=example.text;$('#wordSource').textContent=example.source;
  $('#wordMeaning').value=current?current.meaning:meanings[0]||'';
  $('#wordChoices').innerHTML=meanings.map(m=>btn(esc(m),'word-meaning',m,'chip')).join('');
  $('#wordAudio').innerHTML=soundButtons();$('#wordMessage').textContent='';
  dialog.showModal()
 }
 function saveWord(){
  const {id,term,example}=editing, meaning=$('#wordMeaning').value.trim();
  const list=words(), old=list.find(w=>w.id===id);
  const same=list.find(w=>key(w.term)===key(term)&&w.meaning===meaning);
  const pending=list.find(w=>key(w.term)===key(term)&&!w.meaning);
  const target=same||old||pending;
  const examples=[...(target?.examples||[])];
  for(const e of [...(old?.examples||[]),example])if(!examples.some(x=>x.source===e.source&&x.text===e.text))examples.push(e);
  const updated={...(target||{id:crypto.randomUUID(),due:0,rating:''}),term,meaning,examples};
  const next=list.filter(w=>w!==target&&w!==old).concat(updated);
  if(!commit(next))return;
  dialog.close();
  afterSave?.();
  notify('已保存到生词本')
 }
 function speak(kind){
  const card=dialog.open?editing:current();
  if(!card)return;
  const example=dialog.open?card.example:card.examples[0];
  const message=dialog.open?$('#wordMessage'):$('#practiceMessage');
  const fail=()=>{message.textContent='美式英语朗读不可用，请检查设备的英语（美国）语音和声音设置。'};
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){fail();return}
  speechSynthesis.cancel();
  const voices=speechSynthesis.getVoices();
  utterance=new SpeechSynthesisUtterance(kind==='example'?example.text:card.term);
  utterance.lang='en-US';
  const voice=voices.find(v=>/^en[-_]US\b/i.test(v.lang));
  if(voice)utterance.voice=voice;
  else if(voices.length){fail();return}
  utterance.rate=kind==='slow'?0.72:1;
  utterance.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))fail()};
  message.textContent='';speechSynthesis.speak(utterance)
 }
 function current(){return words().find(w=>w.id===session?.queue[0])}
 function practice(){
  const w=current();
  if(!w){session=null;show();notify('本轮练习已完成');return}
  const example=w.examples[0];
  root.innerHTML=title('生词练习')+'<section class="panel word-card"><div class="split"><small>本轮剩余 '+session.queue.length+' 张</small>'+btn('结束练习','word-end')+'</div><h2 lang="en">'+esc(w.term)+'</h2><div class="bar">'+soundButtons()+'</div><p id="practiceMessage" role="status"></p>'+
   (session.hint?'<blockquote lang="en">'+esc(example.text)+'</blockquote>':btn('看原句','word-hint'))+
   (session.face?'<p class="word-definition">'+esc(w.meaning)+'</p><div class="bar">'+ratings.map(r=>btn(r,'word-rate',r)).join('')+'</div>':'<div class="block">'+btn('显示中文','word-flip','','primary')+'</div>')+'</section>'
 }
 function dueList(){
  return words().filter(w=>w.meaning&&w.due<=Date.now()).sort((a,b)=>a.due-b.due)
 }
 function show(){
  if(session){while(session.queue.length&&!current())session.queue.shift();practice();return}
  const list=words(), due=dueList().length;
  const row=w=>'<details class="report"><summary><strong lang="en">'+esc(w.term)+'</strong> · '+esc(w.meaning||'待补释义')+'</summary>'+
   w.examples.map(e=>'<blockquote lang="en">'+esc(e.text)+'</blockquote><small>'+esc(e.source)+'</small>').join('')+'<div class="bar">'+btn('查看与编辑','word-edit',w.id)+'</div></details>';
  const pending=list.filter(w=>!w.meaning), ready=list.filter(w=>w.meaning);
  root.innerHTML=title('生词本')+'<section class="panel"><div class="split"><h2>已收 '+list.length+' 条 · 待练 '+due+' 条</h2><div class="bar">'+(due?btn('练习待复习词','word-start','due','primary'):'')+(ready.length?btn('练习全部','word-start','all'):'')+'</div></div>'+
   (!list.length?'<p>在阅读复盘、逐句精听或听力复盘里选中英文，再点「＋ 生词本」。</p>':'')+
   (pending.length?'<h3>待补释义</h3>'+pending.slice().reverse().map(row).join(''):'')+
   (ready.length?'<h3>已收词条</h3>'+ready.slice().reverse().map(row).join(''):'')+'</section>'
 }
 function rate(value){
  const w=current();if(!w||!session.face||!ratings.includes(value))return;
  const days=value==='认识'?4:value==='模糊'?1:0;
  if(!commit(words().map(x=>x===w?{...w,rating:value,due:Date.now()+days*86400000}:x)))return;
  session.queue.shift();
  if(!days&&!session.repeated.has(w.id)){session.queue.push(w.id);session.repeated.add(w.id)}
  session.face=false;session.hint=false;practice()
 }
 document.addEventListener('selectionchange',selection);
 document.addEventListener('scroll',e=>{if(!picker.contains(e.target))picker.hidden=true},true);
 $('#pickAdd').addEventListener('pointerdown',e=>e.preventDefault());
 $('#pickAdd').addEventListener('click',()=>{if(selected)openEditor(selected.term,selected.example)});
 dialog.querySelector('form').addEventListener('submit',e=>{e.preventDefault();saveWord()});
 dialog.addEventListener('close',()=>{editing=null;window.speechSynthesis?.cancel()});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const v=b.dataset.value;
  switch(b.dataset.action){
   case 'word-close':dialog.close();break;
   case 'word-meaning':$('#wordMeaning').value=v;break;
   case 'word-edit':{const w=words().find(x=>x.id===v);if(w)openEditor(w.term,w.examples[0],w.id);break}
   case 'word-start':{
    const items=v==='due'?dueList():words().filter(w=>w.meaning);
    session={queue:items.map(w=>w.id),repeated:new Set(),face:false,hint:false};practice();break
   }
   case 'word-hint':session.hint=true;practice();break;
   case 'word-flip':session.face=true;practice();break;
   case 'word-sound':speak(v);break;
   case 'word-rate':window.speechSynthesis?.cancel();rate(v);break;
   case 'word-end':session=null;window.speechSynthesis?.cancel();show();break
  }
 });
 window.speechSynthesis?.getVoices();
 return {show,valid,leave(){session=null;picker.hidden=true;window.speechSynthesis?.cancel()}}
}
