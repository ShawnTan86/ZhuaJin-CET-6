'use strict';
function validBackup(d){
 const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(dict(d)&&d.version===1&&Array.isArray(d.records)&&[d.saved,d.seen,d.practice,d.reserved].every(dict),'备份格式错误');
 const choose=v=>['A','B','C','D'].includes(v);
 const ids=new Set();
 for(const r of [...d.records,...(d.draft?[d.draft]:[])]){
  const pp=paper(r.paper);ok(pp&&typeof r.id==='string'&&!ids.has(r.id)&&Array.isArray(r.groups)&&r.groups.length&&r.groups.every(x=>grp(pp,x)),'试卷或记录无效');ids.add(r.id);
  ok([r.answers,r.reasons,r.retry].every(dict)&&Array.isArray(r.seenBefore)&&r.seenBefore.every(x=>r.groups.includes(x)),'作答格式错误');
  const qs=examQs(r).map(q=>String(q.n));ok([r.answers,r.retry].every(a=>Object.entries(a).every(([n,k])=>qs.includes(n)&&choose(k)))&&Object.entries(r.reasons).every(([n,v])=>qs.includes(n)&&causes.includes(v)),'选项或错因无效');
  ok(Number.isFinite(r.started)&&Number.isInteger(r.index)&&r.index>=0&&r.index<r.groups.length&&Number.isFinite(r.pos),'时间或进度无效');
  if(r!==d.draft)ok(Number.isFinite(r.ended)&&r.ended>=r.started,'交卷时间错误');
 }
 for(const k of Object.keys(d.saved)){const [pid,gid,cid]=k.split('|'),pp=paper(pid),gg=pp&&grp(pp,gid);ok(gg&&cueAt(gg,cid),'难句不存在')}
 for(const [key,a] of Object.entries(d.practice)){const [pid,gid]=key.split('|'),pp=paper(pid),gg=pp&&grp(pp,gid);ok(gg&&dict(a)&&[a.answers,a.first,a.replays,a.labels,a.rates].every(dict),'精听记录无效');
 const nums=gg.questions.map(q=>String(q.n));ok(Object.entries(a.answers).every(([n,v])=>nums.includes(n)&&choose(v))&&Object.entries(a.first).every(([n,v])=>nums.includes(n)&&dict(v)&&choose(v.answer)),'精听答案无效');
 ok(Object.entries(a.replays).every(([k,v])=>cueAt(gg,k)&&Number.isInteger(v)&&v>=0)&&Object.entries(a.labels).every(([k,v])=>cueAt(gg,k)&&typeof v==='string'),'句子记录无效')}
 return true
}
$('#restore').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const data=JSON.parse(await f.text());validBackup(data);
 ask('恢复听力备份？','这会用备份中的 '+data.records.length+' 次实测及精听记录替换当前听力数据。',()=>{try{localStorage.setItem(KEY,JSON.stringify(data));db=data;if(screen==='records')records()}catch(err){notice(err.message)}})
 }catch(err){notice('导入失败：'+err.message)}};
document.addEventListener('keydown',e=>{
 const control=e.target.closest('[role="button"][data-do]');
 if(!control||e.repeat||!['Enter',' '].includes(e.key))return;
 e.preventDefault();getSelection()?.removeAllRanges();control.click()
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return;const act=b.dataset.do,v=b.dataset.val;
 const selection=getSelection();
 if(['practiceAnswer','retryAnswer'].includes(act)&&selection&&!selection.isCollapsed&&b.contains(selection.anchorNode)&&b.contains(selection.focusNode))return;
 switch(act){
 case 'mode':mode=v;groupChoice=mode==='exam'?'all':p.groups[0].id;home();break;
 case 'start':if(mode==='exam')setup();else{g=grp(p,groupChoice);const launch=()=>to(studyURL());if(db.reserved[p.audioId])ask('打开预留录音？','这份录音已预留作模考。打开精听后即可看到原文。',launch);else launch()}break;
 case 'reserve':update(d=>{d.reserved[p.audioId]=!d.reserved[p.audioId]});home();break;
 case 'testSound':tone();break;
 case 'begin':beginExam();break;
 case 'backHome':to('home');break;
 case 'resume':to('exam/'+db.draft.paper);break;
 case 'examPlay':playExam();break;
 case 'discardExam':discardExam();break;
 case 'submit':submitExam();break;
 case 'examBrowse':if(screen==='exam')showExamQuestions(v);break;
 case 'examAnswer':{const [n,a]=v.split('|');if(update(d=>{if(d.draft?.id!==session.id)throw Error('实测状态已变更');d.draft.answers[n]=a})){session.answers[n]=a;b.closest('.qbox').querySelectorAll('.opt').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));examStatus()}break}
 case 'panel':mobilePanel=v;$('.learn').dataset.panel=v;break;
 case 'play':if(!audio.paused)audio.pause();else{if(audio.currentTime<g.start||audio.currentTime>=g.end-.06)audio.currentTime=g.start;play()}break;
 case 'nearCue':{
  const index=g.cues.findIndex(c=>c.id===v);if(index<0)break;
  const near=g.cues.slice(0,index).reverse().find(c=>Number.isFinite(c.start))||g.cues.slice(index+1).find(c=>Number.isFinite(c.start));
  if(near)focusCue(near.id);break
 }
 case 'cue':focusCue(v);break;
 case 'again':focusCue(closestCue().id);break;
 case 'loop':loop=!loop;if(loop){stopEach=false;focusCue(closestCue().id)}toggles();break;
 case 'stopEach':stopEach=!stopEach;if(stopEach)loop=false;toggles();break;
 case 'follow':follow=true;styleCue(closestCue());break;
 case 'show':shown=!shown;b.textContent=shown?'隐藏原文':'显示原文';if(shown)update(d=>{practiceState(d).hints=true});lines();break;
 case 'zh':if(expanded.has(v))expanded.delete(v);else{expanded.add(v);update(d=>{practiceState(d).hints=true})}lines();break;
 case 'star':{const k=slug(p.id,g.id,v);update(d=>{if(d.saved[k])delete d.saved[k];else d.saved[k]=true});lines();break}
 case 'understood':{const c=closestCue();const label=shown?'看原文后听懂':speed===1?'遮住原文，原速听懂':'遮住原文，慢速听懂';update(d=>{practiceState(d).labels[c.id]=label});notice('已记录 · '+label);break}
 case 'practiceAnswer':{const [n,k]=v.split('|');update(d=>{const a=practiceState(d);a.first[n]??={answer:k,hint:shown||a.hints};a.answers[n]=k});studyQs();break}
 case 'records':to('records');break;
 case 'review':to('review/'+v);break;
 case 'listenQ':case 'listenE':case 'learnQ':case 'retry':{
 const [id,n]=v.split('|'),r=db.records.find(x=>x.id===id);p=paper(r.paper);const q=question(p,+n);g=p.groups.find(gg=>gg.questions.includes(q));
 if(act==='learnQ'){to(studyURL(q.evidence.find(id=>Number.isFinite(cueAt(g,id)?.start))||''));break}
 if(act==='retry'){document.getElementById('retry-'+id+'-'+n).innerHTML='<div class="qbox">'+options(q,r.retry[n],'retryAnswer')+'</div>';break}
 reviewAudio(r,q,act);break}
 case 'retryAnswer':{const [n,k]=v.split('|');const container=b.closest('.retryBox');const id=container.id.slice(6,-(n.length+1));update(d=>{d.records.find(r=>r.id===id).retry[n]=k});screen==='review'?review():mistakes();break}
 case 'stopPreview':stopMedia();break;
 case 'savedCue':{const [pid,gid,cid]=v.split('|');p=paper(pid);g=grp(p,gid);to(studyURL(cid));break}
 case 'remove':update(d=>{delete d.saved[v]});saved();break;
 case 'backup':downloadL('六级听力备份.json',JSON.stringify(read(),null,2),'application/json');break;
 case 'restore':$('#restore').click();break;
 case 'ai':report();break
 }});
document.addEventListener('change',e=>{const n=e.target;
 if(n.id==='listenYear'){p=bank.find(x=>x.id.slice(5,9)===n.value);groupChoice=mode==='exam'?'all':p.groups[0].id;home()}
 if(n.id==='paperSelect'){p=paper(n.value);groupChoice=mode==='exam'?'all':p.groups[0].id;home()}
 if(n.id==='groupSelect'){groupChoice=n.value;home()}
 if(n.id==='speed'){speed=Number(n.value);audio.playbackRate=speed;update(d=>{practiceState(d).rates[speed]=true})}
 if(n.dataset.reason){const [id,q]=n.dataset.reason.split('|');update(d=>{d.records.find(r=>r.id===id).reasons[q]=n.value})}
});
document.addEventListener('input',e=>{if(e.target.id==='scrub'){current='';pausedCue='';audio.currentTime=Number(e.target.value);sync()}});
window.addEventListener('pagehide',()=>{if(screen==='exam'&&session){session.interrupted=!!session.played&&!session.done||session.interrupted;checkpoint()}});
document.addEventListener('click',e=>{
 const a=e.target.closest('.module-nav a, #sectionNav a');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(a.getAttribute('href')==='#home'&&location.hash==='#home'){e.preventDefault();route()}
});
window.addEventListener('hashchange',route);
window.addEventListener('storage',e=>{if(e.key!==KEY)return;db=read();if(screen==='exam'&&session&&db.draft?.id!==session.id){stopMedia();session=null;to('records')}else if(screen==='records')records();else if(screen==='saved')saved()});
try{db=read();validBackup(db);route()}catch(err){el.textContent='听力材料或学习记录读取失败：'+err.message}
