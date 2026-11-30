'use strict';
const installedMedia = new Set(window.CET6_MEDIA || []);
const hasMedia = path => installedMedia.has(String(path).replace(/^\.?\//,''));
const packHelp = '请将 ZhuaJin-CET-6-audio 补充包放到程序目录旁，再用启动.cmd 打开并刷新页面。';
const bank = window.LISTENING_PAPERS;
const $ = s => document.querySelector(s);
const el = $('#workspace'), audio = $('#audio'), player = $('#player');
const KEY = 'zhuajin-cet6-listening-v1';
const blank = () => ({version:1,records:[],draft:null,saved:{},seen:{},reserved:{},practice:{}});
const escapeHTML = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const E=escapeHTML;
const time = t => {t=Math.floor(Math.max(0,t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const day = t => new Date(t).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const B=(label,act,val='',cls='')=>'<button type="button" class="'+cls+'" data-do="'+act+'" data-val="'+E(val)+'">'+label+'</button>';
const O=(val,label,sel)=>'<option value="'+E(val)+'" '+(sel?'selected':'')+'>'+E(label)+'</option>';
const section=(t,sub='')=>'<div class="heading"><div><h1>'+E(t)+'</h1><p class="sub">'+E(sub)+'</p></div></div>';
const causes=['','没听清问题','读得懂但没听出发音','漏听否定或转折','没认出同义替换','词义或句意不清','记错人物或细节','其他'];
const paper=id=>bank.find(p=>p.id===id);
const grp=(p,id)=>p.groups.find(g=>g.id===id);
const question=(p,n)=>p.groups.flatMap(g=>g.questions).find(q=>q.n===n);
const cueAt=(g,id)=>g.cues.find(c=>c.id===id);
const slug=(...ids)=>ids.join('|');
const read=()=>JSON.parse(localStorage.getItem(KEY)||'null')||blank();
let db,screen='',mode='study',p,g,session,groupChoice='',mobilePanel='text',current='',pausedCue='',loop=false,stopEach=false,follow=true,shown=true,speed=1,noticeTimer,lastTick=-1,mediaVersion=0,reviewId='',expanded=new Set(),heardSession=false;
function notice(msg){clearTimeout(noticeTimer);$('#notice').textContent=msg;noticeTimer=setTimeout(()=>$('#notice').textContent='',4000)}
function update(fn){try{const fresh=read();fn(fresh);localStorage.setItem(KEY,JSON.stringify(fresh));db=fresh;return true}catch(e){notice('保存失败：'+e.message);return false}}
function ask(title,body,yes){const d=$('#confirm');d.querySelector('h2').textContent=title;d.querySelector('p').textContent=body;d.returnValue='';d.onclose=()=>{if(d.returnValue==='ok')yes()};d.showModal()}
function to(hash){if(location.hash==='#'+hash)route();else location.hash=hash}
function stopMedia(){mediaVersion++;audio.pause();pausedCue='';player.hidden=true;player.innerHTML='';el.classList.remove('withplayer');current='';}
function route(){
 if(screen==='exam'&&session){session.interrupted||=session.played&&!session.done;checkpoint()}
 stopMedia();const parts=location.hash.slice(1).split('/').map(decodeURIComponent);
 screen=parts[0]||'home';db=read();p=paper(parts[1])||p||bank[0];
 const subRoute=({archiveTrack:'archive',review:'records'})[screen]||screen;
 const tab=['archive','records','mistakes','saved'].includes(subRoute)?subRoute:'home';
 document.querySelector('.module-nav [data-module="听力"]').setAttribute('aria-current','page');
 document.querySelectorAll('#sectionNav a').forEach(a=>{
  if(a.hash==='#'+tab)a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current')
 });
 if(screen==='archive'){archiveView();return}if(screen==='archiveTrack'){archiveTrack(parts[1]);return}
 if(screen==='study'){
  g=grp(p,parts[2])||p.groups[0];current='';loop=false;follow=true;expanded.clear();mobilePanel='text';heardSession=false;
  const pos=parts[3]?cueAt(g,parts[3]):null;
  renderStudy();loadAudio(g,pos?.start??g.start,Boolean(pos));return
 }
 if(screen==='exam'&&db.draft){session=db.draft;p=paper(session.paper);g=examGroup();renderExam();loadAudio(g,session.pos,false);return}
 if(screen==='review'){reviewId=parts[1];review();return}
 if(screen==='records'){records();return}if(screen==='mistakes'){mistakes();return}if(screen==='saved'){saved();return}
 screen='home';home()
}
function home(){
 if(!grp(p,groupChoice)&&groupChoice!=='all')groupChoice=mode==='study'?p.groups[0].id:'all';
 if(mode==='study'&&groupChoice==='all')groupChoice=p.groups[0].id;
 const exposed=Object.keys(db.seen).some(k=>k.startsWith(p.audioId+'|'))||(db.draft?.played&&paper(db.draft.paper).audioId===p.audioId);
 const held=!!db.reserved[p.audioId];
 const opts=(mode==='exam'?O('all','整套听力 · '+p.groups.reduce((n,x)=>n+x.questions.length,0)+' 题',groupChoice==='all'):'')+p.groups.map(x=>O(x.id,x.title+' · '+x.questions.length+' 题',groupChoice===x.id)).join('');
 el.innerHTML=section('听力训练','选择年份与套卷。更多原始录音可在「历年听力」查看。')+
 (db.draft?'<div class="resume split"><span>未交卷 · '+E(paper(db.draft.paper).title)+' · '+Object.keys(db.draft.answers).length+' 题已答</span>'+B('继续实测','resume','','primary')+'</div>':'')+
 '<div class="homegrid"><section class="panel"><h2>选择训练</h2><div class="listen-modes">'+[['study','逐句精听','逐句播放，可变速和循环'],['exam','真题实测','原速连播，交卷后查看解析']].map(([v,t,s])=>B('<b>'+t+'</b><small>'+s+'</small>','mode',v,v===mode?'selected':'')).join('')+'</div><div class="controls"><label>年份<select id="listenYear">'+[...new Set(bank.map(x=>x.id.slice(5,9)))].sort().reverse().map(y=>O(y,y,y===p.id.slice(5,9))).join('')+'</select></label><label>真题套卷<select id="paperSelect">'+bank.filter(x=>x.id.slice(5,9)===p.id.slice(5,9)).map(x=>O(x.id,x.title,p===x)).join('')+'</select></label><label>训练范围<select id="groupSelect">'+opts+'</select></label></div><div class="actions">'+(p.groups.filter(x=>groupChoice==='all'||x.id===groupChoice).every(x=>hasMedia(x.src))?B(mode==='study'?'进入精听':'试音并准备实测','start','','primary'):'<p>缺少本卷录音。'+packHelp+'</p>')+'<small>'+(held?'已预留作模考':exposed?'这份录音已有播放记录':'这份录音尚无训练记录')+'</small></div></section>'+
 '<aside class="panel rail paper-card"><h2>我的听力</h2><div class="smallstats"><div><b>'+db.records.length+'</b><small>已交卷</small></div><div><b>'+Object.keys(db.saved).length+'</b><small>已收藏难句</small></div></div><div class="actions">'+B(held?'取消预留':'预留这份录音','reserve')+'</div><p class="meta below">预留的录音在进入精听前会提醒。</p></aside></div><p class="meta block paper-source">'+(p.note?E(p.note)+'　':'')+(p.sources||[]).filter(s=>/^https?:\/\//.test(s.url)).map(s=>'<a target="_blank" rel="noreferrer" href="'+E(s.url)+'">'+E(s.label)+'</a>').join('　')+'</p>';
}
function studyURL(c=''){return ['study',p.id,g.id,...(c?[c]:[])].map(encodeURIComponent).join('/')}
function play(){const version=mediaVersion;return audio.play().catch(err=>{if(version===mediaVersion&&err.name!=='AbortError')notice('请点击播放；若仍无法播放，请检查本机录音文件。')})}
function loadAudio(group,t,autoplay){
 const version=++mediaVersion;lastTick=-1;
 const src=new URL(group.src,location.href).href;
 const ready=()=>{if(version!==mediaVersion)return;audio.currentTime=Math.max(group.start,Math.min(t,group.end-.05));audio.playbackRate=screen==='study'?speed:1;audio.preservesPitch=true;if(autoplay)play();sync()};
 audio.onloadedmetadata=null;
 if(audio.src===src&&audio.readyState>=1){ready();return}
 audio.onloadedmetadata=ready;audio.src=src;audio.load()
}
audio.addEventListener('error',()=>{if(screen==='study'||screen==='exam')notice('录音读取失败。'+packHelp)});
function currentCue(t){return g.cues.find(c=>t>=c.start&&t<c.end)}
function closestCue(){return (audio.paused&&pausedCue&&cueAt(g,pausedCue))||currentCue(audio.currentTime)||g.cues.filter(c=>Number.isFinite(c.start)&&c.start<=audio.currentTime).at(-1)||g.cues.find(c=>Number.isFinite(c.start))}
function practiceKey(){return slug(p.id,g.id)}
function practiceState(d){return d.practice[practiceKey()]??={answers:{},first:{},replays:{},labels:{},hints:false,rates:{}}}
function expose(){if(heardSession)return;heardSession=true;update(d=>{d.seen[slug(p.audioId,g.id)]=true;const a=practiceState(d);a.hints||=shown;a.rates[speed]=true})}
function focusCue(id,record=true){
 const c=cueAt(g,id);if(!c||!Number.isFinite(c.start))return;
 follow=true;current=c.id;
 if(record)update(d=>{const a=practiceState(d);a.replays[id]=(a.replays[id]||0)+1});
 styleCue(c);if(audio.readyState<1){loadAudio(g,c.start,true);return}audio.currentTime=c.start;play()
}
function styleCue(c){
 document.querySelectorAll('.line.current').forEach(n=>n.classList.remove('current'));
 if(!c)return;const n=document.getElementById('line-'+c.id);if(!n)return;n.classList.add('current');
 if(follow&&shown&&getSelection()?.isCollapsed&&!$('#wordDialog').open){const pane=$('#lines');const off=n.getBoundingClientRect().top-pane.getBoundingClientRect().top;if(off<0||off+n.offsetHeight>pane.clientHeight)pane.scrollTop+=off-pane.clientHeight*.3}
}
function sync(){
 if(!g||audio.readyState<1)return;
 const t=audio.currentTime;
 if(screen==='exam'){
  const pos=$('#examTime');if(pos)pos.textContent=time(t-g.start)+' / '+time(g.end-g.start);
  if(!audio.paused&&t>=g.end-.035){advanceExam();return}
  if(!audio.paused&&Math.floor(t/2)!==lastTick){lastTick=Math.floor(t/2);checkpoint()}return
 }
 if(screen!=='study')return;
 if(!audio.paused){
  expose();
  const prior=cueAt(g,current);
  if(prior&&(loop||stopEach)&&t>=prior.end-.018&&t>=prior.start){
   if(loop){audio.currentTime=prior.start;update(d=>{const a=practiceState(d);a.replays[prior.id]=(a.replays[prior.id]||0)+1})}
   else{pausedCue=prior.id;audio.pause();audio.currentTime=Math.min(prior.end+.005,g.end);current='';}
   return
  }
  
  if(t>=g.end){audio.pause();audio.currentTime=g.end}
 }
 const c=currentCue(t);if(current!==(c?.id||'')){current=c?.id||'';styleCue(c)}
 const scrub=$('#scrub');if(scrub&&!scrub.matches(':active'))scrub.value=t;
 const clock=$('#studyTime');if(clock)clock.textContent=time(t-g.start)+' / '+time(g.end-g.start);
 const b=$('[data-do="play"]');if(b)b.textContent=audio.paused?'播放':'暂停';
}
audio.ontimeupdate=sync;audio.onplay=()=>{pausedCue='';if(screen==='study')expose();sync()};audio.onpause=sync;
audio.onended=()=>{if(screen==='exam')advanceExam();else sync()};
function tick(){if(!audio.paused)sync();requestAnimationFrame(tick)}requestAnimationFrame(tick);
function renderStudy(){
 el.classList.add('withplayer');
 el.innerHTML=section(g.title,p.title+' · 逐句精听')+'<div class="study-tabs bar">'+B('原文','panel','text')+B('题目','panel','questions')+'</div><div class="learn" data-panel="'+mobilePanel+'"><section class="panel transcript"><div class="split study-head"><div><h2>同步原文</h2><small>点左侧 ▶ 从该句播放；在原文中划词可查义或收藏。</small></div><div class="bar">'+B(shown?'隐藏原文':'显示原文','show','','smalltoggle')+B('回到当前句','follow','','smalltoggle')+'</div></div><div id="lines" class="scrollpane sentences"></div></section><section class="panel questions"><h2>本段题目</h2><div class="scrollpane" id="studyQs"></div></section></div>';
 $('#lines').addEventListener('wheel',()=>follow=false,{passive:true});$('#lines').addEventListener('touchmove',()=>follow=false,{passive:true});$('#lines').addEventListener('pointerdown',e=>{if(e.target===$('#lines'))follow=false});
 $('#lines').dataset.wordSource=p.title+' · '+g.title;
 lines();studyQs();
 player.hidden=false;player.innerHTML='<div class="bar"><input id="scrub" type="range" min="'+g.start+'" max="'+g.end+'" step=".01" value="'+g.start+'" aria-label="音频位置"><span id="studyTime" class="progress-time"></span></div><div class="bar">'+B('播放','play','','primary')+B('刚才这句','again')+'<label>速度 <select id="speed">'+[.75,.9,1,1.25].map(v=>O(v,v+'×',v===speed)).join('')+'</select></label>'+B('循环本句','loop')+B('句末暂停','stopEach')+B('这句听懂了','understood')+'</div>';toggles()
}
function transcriptLine(c){
 const timed=Number.isFinite(c.start);
 const stamp=timed?time(c.start-g.start):'句首待定位';
 const label=stamp+(timed&&c.speaker?'　'+E(c.speaker):'');
 const playButton=timed?'<button type="button" class="cue-play" data-do="cue" data-val="'+E(c.id)+'" aria-label="从 '+stamp+' 播放这一句" title="从这一句播放">▶</button>':'';
 const text='<div class="sentence"><small>'+label+'</small><span class="en" lang="en" data-word-text data-translation="'+E(c.zh||'')+'">'+E(c.text)+'</span></div>';
 const nearby=timed?'':B('听附近原文','nearCue',c.id);
 const translate=c.zh?B('释义','zh',c.id):'';
 const star=timed?B(db.saved[slug(p.id,g.id,c.id)]?'★ 已收藏':'☆ 收藏','star',c.id):'';
 const translation=expanded.has(c.id)?'<p class="translation">'+E(c.zh)+'</p>':'';
 return '<div class="line" id="line-'+E(c.id)+'">'+playButton+text+'<div class="line-tools">'+nearby+translate+star+'</div>'+translation+'</div>'
}
function lines(){
 const pane=$('#lines'),pos=pane.scrollTop;
 pane.innerHTML=shown?g.cues.map(transcriptLine).join(''):'<p class="empty">原文已隐藏，可先独立听一遍。</p>';
 pane.scrollTop=pos;styleCue(currentCue(audio.currentTime))
}
function toggles(){for(const [act,on] of [['loop',loop],['stopEach',stopEach]]){const b=$('[data-do="'+act+'"]');if(b){b.classList.toggle('done',on);b.setAttribute('aria-pressed',String(on))}}}
function options(q,a,action){
 const selectable=action!=='examAnswer';
 const tag=selectable?'div':'button';
 const attrs=selectable?'role="button" tabindex="0"':'type="button"';
 return Object.entries(q.options).map(([k,v])=>'<'+tag+' '+attrs+' class="opt" aria-pressed="'+String(a===k)+'" data-do="'+action+'" data-val="'+q.n+'|'+k+'"><strong>'+k+'</strong><span class="en" lang="en" '+(selectable?'data-word-text':'')+'>'+E(v)+'</span></'+tag+'>').join('')
}
function studyQs(){const a=db.practice[practiceKey()];$('#studyQs').innerHTML=g.questions.map(q=>'<div class="qbox" data-word-source="'+E(p.title+' · '+g.title+' · 第 '+q.n+' 题')+'"><h3>'+q.n+'. <span data-word-text data-translation="'+E(cueAt(g,q.asked)?.zh||'')+'">'+E(q.prompt)+'</span></h3>'+options(q,a?.answers[q.n],'practiceAnswer')+(a?.answers[q.n]?'<p class="result-note">'+(a.answers[q.n]===q.answer?'答对':'参考答案 '+q.answer)+' · '+E(q.analysis)+'</p>':'')+'</div>').join('')}

function readWordBook(){
 const raw=localStorage.getItem(readingWorkbookKey);
 return raw===null?emptyReadingWorkbook():JSON.parse(raw)
}
const vocab=createVocabulary({
 esc:E,notify:notice,
 words(){try{return readWordBook().vocabulary||[]}catch{return []}},
 commit(next){
  try{
   const book=readWordBook();
   if(book.version!==1||!Array.isArray(book.records)||!Array.isArray(book.vocabulary??[]))throw Error();
   book.vocabulary=next;
   localStorage.setItem(readingWorkbookKey,JSON.stringify(book));return true
  }catch{notice('生词本未能保存，请检查阅读数据和浏览器存储空间。');return false}
 }
});
