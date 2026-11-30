'use strict';
function setup(){
 screen='setup';stopMedia();const groups=groupChoice==='all'?p.groups:[grp(p,groupChoice)];
 el.innerHTML=section('实测准备',p.title)+'<section class="panel"><h2>'+E(groups.length===1?groups[0].title:'整套听力')+'</h2><p>'+groups.reduce((n,g)=>n+g.questions.length,0)+' 题 · 原速连续播放。'+(p.note?E(p.note):'')+'试音只播放短提示音。开始后按原卷选择答案，交卷后开放重听。</p><div class="actions">'+B('播放试音','testSound')+B('开始实测','begin','','primary')+B('返回选择','backHome')+'</div></section>'
}
async function tone(){try{const ctx=new AudioContext();await ctx.resume();const s=ctx.createOscillator(),gain=ctx.createGain();gain.gain.setValueAtTime(.08,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.6);s.connect(gain);gain.connect(ctx.destination);s.start();s.stop(ctx.currentTime+.6);s.onended=()=>ctx.close()}catch{notice('浏览器未能试音，请检查音频输出设备')}}
function rememberExamAudio(d,r){
 if(!r?.played)return;
 const audioId=paper(r.paper).audioId;
 for(const id of r.groups.slice(0,r.index+1))d.seen[slug(audioId,id)]=true
}
function beginExam(){
 const ids=groupChoice==='all'?p.groups.map(x=>x.id):[groupChoice];
 const run=()=>{if(update(d=>{rememberExamAudio(d,d.draft);const affected=ids.filter(id=>d.seen[slug(p.audioId,id)]);d.draft={id:crypto.randomUUID(),paper:p.id,groups:ids,index:0,pos:ids.length===p.groups.length?p.groups[0].examStart:grp(p,ids[0]).start,started:Date.now(),answers:{},reasons:{},retry:{},seenBefore:affected,played:false,done:false,interrupted:false}}))to('exam/'+p.id)};
 if(db.draft)ask('替换未交卷的实测？','尚未提交的作答将由这次新实测替换。',run);else run()
}
function examGroup(){const x=grp(p,session.groups[session.index]);return session.groups.length===p.groups.length?{...x,start:x.examStart,end:x.examEnd}:x}
function examQs(r){const pp=paper(r.paper);return r.groups.flatMap(id=>grp(pp,id).questions)}
function examGroupLabel(group){
 const nums=group.questions.map(q=>q.n);
 const contiguous=nums.every((n,i)=>n===nums[0]+i);
 const range=contiguous&&nums.length>1?nums[0]+'–'+nums.at(-1):nums.join('、');
 let name=group.title;
 if(/ · \d+$/.test(name)){
  const sameType=p.groups.filter(item=>item.type===group.type);
  name=group.type+' '+(sameType.findIndex(item=>item.id===group.id)+1)
 }
 return name+' · 第 '+range+' 题'
}
function renderExam(){
 el.innerHTML=section('真题实测',p.title)+'<section class="panel rail"><div class="split"><div><small>当前录音</small><h2 id="examGroup" aria-live="polite"></h2><p class="meta" id="examStatus"></p></div><div class="bar"><span class="meter" id="examTime"></span>'+B('开始播放','examPlay','','primary')+B('退出实测','discardExam')+B('交卷','submit')+'</div></div></section><div id="examNav" class="bar"></div><section id="examQuestions" class="block"></section>';
 $('#examGroup').textContent=examGroupLabel(g);
 if(session.groups.length>1){
  $('#examNav').setAttribute('aria-label','选择题组');
  $('#examNav').innerHTML=session.groups.map(id=>B(E(examGroupLabel(grp(p,id))),'examBrowse',id)).join('')
 }
 showExamQuestions(g.id);
 examStatus()
}
function showExamQuestions(id){
 if(!session.groups.includes(id))return;
 const group=grp(p,id);
 $('#examQuestions').innerHTML='<h2>'+E(examGroupLabel(group))+' <small>共 '+group.questions.length+' 题</small></h2>'+group.questions.map(q=>'<section class="panel qbox"><h3>第 '+q.n+' 题</h3>'+options(q,session.answers[q.n],'examAnswer')+'</section>').join('');
 for(const button of $('#examNav').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.val===id))
}
function examStatus(){
 const playButton=$('[data-do="examPlay"]');if(!playButton)return;
 playButton.hidden=session.done||!audio.paused;
 playButton.textContent=session.played?'恢复播放':'开始播放';
 const status=session.done?'录音已结束，可以交卷':session.interrupted?'已记录中断，可从保存位置继续':'录音按原速播放';
 const answered=g.questions.filter(q=>session.answers[q.n]).length;
 $('#examStatus').textContent=status+' · 本段已答 '+answered+' / '+g.questions.length+(session.groups.length>1?' · 全卷已答 '+Object.keys(session.answers).length+' / '+examQs(session).length:'')
}
function checkpoint(){
 if(!session||screen!=='exam')return;
 if(audio.readyState&&audio.src===new URL(g.src,location.href).href)session.pos=Math.max(g.start,Math.min(g.end,audio.currentTime));
 update(d=>{if(d.draft?.id===session.id){d.draft.pos=session.pos;d.draft.index=session.index;d.draft.played=session.played;d.draft.done=session.done;d.draft.interrupted=session.interrupted}})
}
function playExam(){if(session.done||!audio.paused)return;
 if(session.played)session.interrupted=true;
 session.played=true;checkpoint();play().then(examStatus)
}
function advanceExam(){
 if(screen!=='exam'||session.done)return;
 if(session.index+1>=session.groups.length){session.done=true;audio.pause();checkpoint();examStatus();return}
 session.index++;g=examGroup();session.pos=g.start;
 update(d=>{if(d.draft?.id===session.id){d.draft.index=session.index;d.draft.pos=g.start}});
 $('#examGroup').textContent=examGroupLabel(g);
 showExamQuestions(g.id);
 if(!$('#confirm').open && $('#examQuestions').getBoundingClientRect().top<0)$('#examQuestions').scrollIntoView({block:'start'});
 // Allow contiguous sections of the same recording to play without a seek or audible gap.
 if(audio.src!==new URL(g.src,location.href).href||audio.ended||Math.abs(audio.currentTime-g.start)>.5)loadAudio(g,g.start,true);
 examStatus()
}
function discardExam(){
 if(screen!=='exam'||!session)return;
 const id=session.id;
 ask('退出本次听力实测？','退出后将清除本次作答和播放进度，不计入成绩或错题本。',()=>{
  if(screen!=='exam'||session?.id!==id)return;
  if(!update(d=>{
   if(d.draft?.id!==id)throw Error('当前实测已变更，请刷新');
   d.draft=null
  }))return;
  stopMedia();
  session=null;screen='home';to('home')
 })
}
function submitExam(){
 const qs=examQs(session),missing=qs.length-Object.keys(session.answers).length;
 ask('提交听力实测？',missing?'还有 '+missing+' 题未答，提交后计入漏答。':'提交后可以查看逐题解析，重听问题与依据。',()=>{
 checkpoint();audio.pause();const id=session.id;
 if(update(d=>{if(d.draft?.id!==id)throw Error('当前实测记录已变更，请刷新');rememberExamAudio(d,d.draft);d.draft.ended=Date.now();d.records.push(d.draft);d.draft=null})){session=null;to('review/'+id)}
 })
}
function score(r){const qs=examQs(r);return qs.filter(q=>r.answers[q.n]===q.answer).length+' / '+qs.length}
function records(){el.innerHTML=section('听力记录')+'<section class="panel"><div class="split"><h2>已完成 '+db.records.length+' 次实测</h2><div class="bar">'+B('导出 AI 报告','ai')+B('备份听力数据','backup')+B('恢复听力备份','restore')+'</div></div>'+
 ([...db.records].reverse().map(r=>'<div class="recordrow split"><div><b>'+E(paper(r.paper).title)+'</b><p class="meta">'+day(r.ended)+' · '+(r.groups.length>1?'整套':E(grp(paper(r.paper),r.groups[0]).title))+' · '+score(r)+'</p></div>'+B('复盘','review',r.id)+'</div>').join('')||'<p class="empty">交卷后，本次成绩和逐题复盘会保存在这里。</p>')+'</section>'}
function reviewCard(r,x,q){
 const ans=r.answers[q.n],ok=ans===q.answer,attempt=r.retry[q.n];
 const source=paper(r.paper).title+' · '+x.title+' · 第 '+q.n+' 题';
 const evidence=q.evidence.map(id=>cueAt(x,id)).filter(Boolean);
 const evidenceText=evidence.length?'<details><summary>依据原文与译文</summary>'+evidence.map(c=>'<blockquote data-word-text data-translation="'+E(c.zh||'')+'">'+E(c.text)+'</blockquote>'+(c.zh?'<p class="translation">'+E(c.zh)+'</p>':'')).join('')+'</details>':'';
 return '<article class="panel" data-word-source="'+E(source)+'"><div class="split"><h3>第 '+q.n+' 题 · '+E(x.title)+'</h3><span class="'+(ok?'good':'wrong')+'">'+(ok?'答对':ans?'答错':'漏答')+'</span></div><div class="actions">'+(Number.isFinite(cueAt(x,q.asked)?.start)?B('重听问题','listenQ',r.id+'|'+q.n):'<small>问题口播待定位</small>')+(q.evidence.every(id=>Number.isFinite(cueAt(x,id)?.start))?B('重听依据','listenE',r.id+'|'+q.n):'<small>依据回听待定位</small>')+B('进入逐句精听','learnQ',r.id+'|'+q.n)+'</div><details class="below"><summary>查看答案与解析</summary><p data-word-text data-translation="'+E(cueAt(x,q.asked)?.zh||'')+'">'+E(q.prompt)+'</p><p>我的答案　'+(ans?E(ans)+' · <span data-word-text>'+E(q.options[ans])+'</span>':'漏答')+'</p><p class="good">参考答案　'+q.answer+' · <span data-word-text>'+E(q.options[q.answer])+'</span></p><p>'+E(q.analysis)+'</p>'+(q.traps?.[ans]?'<p class="wrong">所选干扰项 · '+E(q.traps[ans])+'</p>':'')+'</details>'+evidenceText+(!ok?'<div class="actions"><label>自评错因 <select data-reason="'+E(r.id)+'|'+q.n+'">'+causes.map(c=>O(c,c||'请选择',r.reasons[q.n]===c)).join('')+'</select></label>'+B('重新选答','retry',r.id+'|'+q.n)+(attempt?'<small>上次重答 '+E(attempt)+' · '+(attempt===q.answer?'答对':'仍需复习')+'</small>':'')+'</div><div class="retryBox" id="retry-'+E(r.id)+'-'+q.n+'"></div>':'')+'</article>'
}
function review(){
 const r=db.records.find(x=>x.id===reviewId);if(!r){el.innerHTML=section('找不到这次记录')+B('查看记录','records');return}
 p=paper(r.paper);const qs=examQs(r);const types={};for(const id of r.groups){const gg=grp(p,id);const s=types[gg.type]??=[0,0];s[0]+=gg.questions.filter(q=>q.answer===r.answers[q.n]).length;s[1]+=gg.questions.length}
 el.innerHTML=section('听力复盘',p.title+' · '+day(r.ended))+'<section class="panel rail"><div class="stats"><div><small>首次提交答对</small><div class="score">'+score(r)+'</div></div><div><small>用时</small><div class="score">'+time((r.ended-r.started)/1000)+'</div></div><div><small>漏答</small><div class="score">'+(qs.length-Object.keys(r.answers).length)+'</div></div></div><p class="meta below">'+Object.entries(types).map(([k,v])=>E(k)+' '+v.join('/')).join('　')+(r.done?'　· 已听完':r.played?'　· 提前交卷':'　· 未播放')+(r.interrupted?'　· 播放曾中断':'')+(r.seenBefore.length?'　· 实测前听过部分材料':'')+'</p></section><h2 class="block">逐题回听</h2><div class="list">'+r.groups.flatMap(id=>{const x=grp(p,id);return x.questions.map(q=>reviewCard(r,x,q))}).join('')+'</div>'
}
function mistakes(){
 const latest=new Map();
 for(const r of db.records){for(const id of r.groups){const gg=grp(paper(r.paper),id);for(const q of gg.questions){const key=slug(r.paper,q.n);if(r.answers[q.n]!==q.answer)latest.set(key,{r,gg,q});else latest.delete(key)}}}
 el.innerHTML=section('听力错题本',latest.size+' 道题 · 可先回听，再查看解析。')+'<div class="list">'+([...latest.values()].reverse().map(({r,gg,q})=>reviewCard(r,gg,q)).join('')||'<p class="empty">实测中的错题与漏答会出现在这里。</p>')+'</div>'
}
function saved(){
 el.innerHTML=section('难句本',Object.keys(db.saved).length+' 句 · 点击句子回到精听位置。')+'<div class="list">'+(Object.keys(db.saved).map(k=>{const [pid,gid,cid]=k.split('|'),pp=paper(pid),gg=grp(pp,gid),c=cueAt(gg,cid);
 return '<section class="panel"><small>'+E(pp.title)+' · '+E(gg.title)+' · '+time(c.start-gg.start)+'</small><p class="question">'+E(c.text)+'</p><div class="actions">'+B('从这里播放','savedCue',k,'primary')+B('移除收藏','remove',k)+'</div></section>'}).join('')||'<p class="empty">在逐句精听中点「收藏」，就能在这里重听。</p>')+'</div>'
}
let previewEnd=0;
function reviewAudio(r,q,kind){
 p=paper(r.paper);g=p.groups.find(s=>s.questions.some(x=>x.n===q.n));const ids=kind==='listenQ'?[q.asked]:q.evidence;
 const c=cueAt(g,ids[0]),last=cueAt(g,ids.at(-1));stopMedia();previewEnd=last.end;
 player.hidden=false;el.classList.add('withplayer');player.innerHTML='<div class="split"><b>第 '+q.n+' 题 · '+(kind==='listenQ'?'重听问题':'重听依据')+'</b>'+B('停止回听','stopPreview')+'</div>';loadAudio(g,c.start,true)
}
audio.addEventListener('timeupdate',()=>{if(['review','mistakes'].includes(screen)&&!audio.paused&&audio.currentTime>=previewEnd)audio.pause()});
function downloadL(name,body,type){const u=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function report(){
 const text=['# 六级听力学习报告','','请分别分析首次独立实测、接触过的录音、精听与重做表现。请附样本量和具体下一步练习。'];
 for(const r of db.records){const pp=paper(r.paper);text.push('','## '+pp.title+' · '+day(r.ended),'实测 '+score(r)+'，用时 '+time((r.ended-r.started)/1000)+'，'+(r.done?'听完录音':r.played?'提前交卷':'未播放')+'，'+(r.interrupted?'有中断':'无中断记录'));
  for(const id of r.groups){const gg=grp(pp,id);text.push(gg.title+'（'+(r.seenBefore.includes(id)?'此前听过':'首次实测前无播放记录')+'）');for(const q of gg.questions){text.push('- '+q.n+' '+q.prompt+' | 作答 '+(r.answers[q.n]||'空')+' / 答案 '+q.answer);if(r.answers[q.n]!==q.answer)text.push('  解析 '+q.analysis+'；自评 '+(r.reasons[q.n]||'未填')+'；重答 '+(r.retry[q.n]||'未作答')+'；证据 '+q.evidence.map(c=>cueAt(gg,c).text).join(' '))}}
 }
 for(const [k,a] of Object.entries(db.practice)){const [pid,gid]=k.split('|'),gg=grp(paper(pid),gid);text.push('','## 精听 · '+paper(pid).title+' · '+gg.title,'播放速度 '+Object.keys(a.rates).join('、'));for(const q of gg.questions)if(a.first[q.n])text.push('- 第 '+q.n+' 题 首选 '+a.first[q.n].answer+'（'+(a.first[q.n].hint?'已显示原文':'隐藏原文')+'），最近选择 '+a.answers[q.n]+'，参考 '+q.answer);for(const [id,count] of Object.entries(a.replays))text.push('- 重听 '+count+' 次：'+cueAt(gg,id).text);for(const [id,label] of Object.entries(a.labels))text.push('- '+label+'：'+cueAt(gg,id).text)}
 text.push('','## 收藏难句');for(const k of Object.keys(db.saved)){const [pid,gid,cid]=k.split('|');text.push('- '+cueAt(grp(paper(pid),gid),cid).text)}
 downloadL('六级听力-AI复盘.md',text.join('\n'),'text/markdown;charset=utf-8')
}
