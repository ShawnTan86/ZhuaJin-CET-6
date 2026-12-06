'use strict';
const $ = s => document.querySelector(s);
const root = $('#app');
const KEY = readingWorkbookKey;
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = ms => {const s=Math.floor(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const date = t => new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const names={cloze:'选词填空',match:'长篇匹配',detail:'仔细阅读'};
const modes={one:['单篇阅读','5 题',10],two:['双篇阅读','10 题',20],full:['整套阅读','30 题',40],cloze:['选词填空','10 题',7],match:['长篇匹配','10 题',13]};
const reasons=['','单词或词组不熟','没找到原文依据','没认出同义替换','漏看限定词','句子结构没理解','推断超出原文','时间不够','其他'];
const initial=emptyReadingWorkbook;
let db=initial(), broken=false;
try{const raw=localStorage.getItem(KEY);if(raw)db=JSON.parse(raw)}catch{broken=true}
const papers=()=>[...(window.PAPERS||[]),...db.papers];
const complete=p=>p.sections.map(s=>s.type).join(',')==='cloze,match,detail,detail';
const supports=(p,k)=>k==='full'?complete(p):k==='one'||k==='two'?p.sections.filter(s=>s.type==='detail').length>=(k==='one'?1:2):p.sections.some(s=>s.type===k);
let year='',libraryYear='',libraryType='互动训练';
const yearOf=p=>String(p.title).match(/20[12]\d/)?.[0]||'';
const yearPicker=(id,years,ch)=>'<select aria-label="选择年份" id="'+id+'">'+opt('','全部年份',!ch)+[...new Set(years.filter(Boolean))].sort().reverse().map(y=>opt(y,y,y===ch)).join('')+'</select>';
const paper=id=>papers().find(p=>p.id===id);
const all=p=>p.sections.flatMap((s,si)=>s.questions.map(q=>({s,q,si})));
const entries=r=>{const by=new Map(all(paper(r.paper)).map(x=>[x.q.n,x]));return r.nums.map(n=>by.get(n))};
const choices=({q,s})=>Object.keys(q.options||{}).length?q.options:(s.options||{});
const right=(r,q)=>r.answers[q.n]===q.answer;
const duration=r=>r.end-r.start;
let page='训练',mode='one',pid='',minutes=10,viewId='',tab='tasks',wrongFilter='全部',importType='',noticeTimer,readingScroll=0,lastSection=-1;
const notify=t=>{clearTimeout(noticeTimer);$('#notice').textContent=t;noticeTimer=setTimeout(()=>$('#notice').textContent='',3600)};
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch{notify('浏览器未能保存，请导出备份并检查存储空间');return false}}
function btn(label,action,value='',cls=''){return '<button type="button" class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'">'+label+'</button>'}
function opt(v,t,selected){return '<option value="'+esc(v)+'" '+(selected?'selected':'')+'>'+esc(t)+'</option>'}
function title(t,sub=''){return '<div class="heading"><div><h1>'+t+'</h1>'+(sub?'<p class="sub">'+sub+'</p>':'')+'</div></div>'}
function confirmBox(title,text,yes){const d=$('#dialog');$('#dialogTitle').textContent=title;$('#dialogText').textContent=text;d.returnValue='';d.onclose=()=>{if(d.returnValue==='ok')yes()};d.showModal()}
function go(t){if(page==='生词本'&&t!==page)vocab.leave();page=t;render();window.scrollTo(0,0)}
function render(){
 if(broken){root.textContent='浏览器记录无法读取。请先保留浏览器数据，使用备份在其他浏览器恢复。';return}
 const inBook=page==='生词本';
 document.querySelectorAll('.module-nav a').forEach(a=>{
  if(a.dataset.module===(inBook?'生词本':'阅读'))a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current')
 });
 const sub=$('#sectionNav');
 sub.setAttribute('aria-label',inBook?'生词本导航':'阅读导航');
 if(inBook)sub.innerHTML='<a href="#vocabulary" aria-current="page">我的生词</a><a href="root-cards.html">词根记忆卡</a>';
 else{
  const selected=({'作答':'训练','复盘':'记录'})[page]||page;
  sub.innerHTML=[['训练','阅读训练'],['记录','阅读记录'],['错题本','阅读错题本'],['题库','历年阅读']].map(([value,label])=>
   '<button type="button" data-action="page" data-value="'+value+'"'+(selected===value?' aria-current="page"':'')+'>'+label+'</button>').join('')
 }

 if(page==='训练')home();if(page==='作答')exam();if(page==='复盘')review();if(page==='记录')historyView();if(page==='错题本')mistakes();if(page==='题库')library();if(page==='生词本')vocab.show();
}
function answeredByPaper(){
 const result=new Map();
 for(const record of db.records){
  let numbers=result.get(record.paper);
  if(!numbers){numbers=new Set();result.set(record.paper,numbers)}
  for(const n of record.nums)if(record.answers[n])numbers.add(n)
 }
 return result
}
function sectionsForMode(p,k){
 if(k==='full')return p.sections;
 const type=k==='one'||k==='two'?'detail':k;
 return p.sections.filter(s=>s.type===type)
}
function sectionProgress(section,answered){
 const total=section.questions.length;
 const done=section.questions.filter(q=>answered?.has(q.n)).length;
 return {done,total}
}
function sectionStatus({done,total}){
 if(done===0)return '未做';
 return done===total?'已做':'已做 '+done+'/'+total+' 题'
}
function paperStatus(progress,k){
 const done=progress.reduce((sum,s)=>sum+s.done,0);
 if(!done)return '未做';
 if((k==='one'||k==='two')&&progress.every(s=>s.done===0||s.done===s.total)){
  const finished=progress.filter(s=>s.done===s.total).length;
  return '已做 '+finished+'/'+progress.length+' 篇'
 }
 const total=progress.reduce((sum,s)=>sum+s.total,0);
 return '已做 '+done+'/'+total+' 题'
}
function home(){
 const pool=papers().filter(p=>supports(p,mode)&&(mode==='full'||!db.reserved.includes(p.id)));
 if(year&&!pool.some(p=>yearOf(p)===year)&&pool.length)year='';
 const available=pool.filter(p=>!year||yearOf(p)===year);
 const p=available.find(p=>p.id===pid)||available[0];pid=p?.id||'';
 const answered=answeredByPaper();
 const progress=new Map(available.map(x=>[x.id,sectionsForMode(x,mode).map(s=>sectionProgress(s,answered.get(x.id)))]));
 const details=p&&mode==='one'?sectionsForMode(p,mode):[];
 const detailProgress=progress.get(pid)||[];
 let selectedPart=detailProgress.findIndex(s=>s.done===0);
 if(selectedPart<0)selectedPart=Math.max(0,detailProgress.findIndex(s=>s.done<s.total));
 const currentPart=$('#part');
 if(currentPart?.dataset.paper===pid)selectedPart=Number(currentPart.value);
 const modeCard=k=>'<button class="mode '+(mode===k?'selected':'')+'" data-action="mode" data-value="'+k+'"><em>'+modes[k][2]+'′</em><b>'+modes[k][0]+'</b><span>'+modes[k][1]+'</span></button>';
 const r=db.draft;
 root.innerHTML=title('阅读训练','按今天的时间，选一份六级真题。')+(r?'<div class="resume split"><span>进行中 · '+esc(paper(r.paper).title)+' · 已答 '+Object.keys(r.answers).length+'/'+r.nums.length+'</span>'+btn('继续作答','resume','','primary')+'</div>':'')+
 '<div class="homegrid"><section class="panel"><h2>选择训练</h2><div class="modes">'+['one','two','full'].map(modeCard).join('')+'</div><div class="bar below"><small>其他专项</small>'+['cloze','match'].map(k=>btn(modes[k][0],'mode',k,'chip '+(mode===k?'active':''))).join('')+'</div><div class="controls"><label>年份'+yearPicker('year',pool.map(yearOf),year)+'</label><label>真题套卷<select id="paper">'+(p?available.map(x=>opt(x.id,x.title+'（'+paperStatus(progress.get(x.id),mode)+'）',x.id===pid)).join(''):opt('','暂无可用套卷',true))+'</select></label><label>计时（分钟）<input type="number" id="minutes" min="1" max="240" value="'+minutes+'"></label>'+(mode==='one'&&p?'<label>篇目<select id="part" data-paper="'+esc(pid)+'">'+details.map((s,i)=>opt(i,s.title+' · '+sectionStatus(detailProgress[i]),i===selectedPart)).join('')+'</select></label>':'')+'</div><div class="actions">'+(p?btn('开始训练','start','','primary'):btn('查看真题库','page','题库','primary'))+'<small>到时提醒，可继续作答</small></div></section><aside class="panel rail"><h2>我的练习</h2><div class="smallstats"><div><b>'+db.records.length+'</b><small>已完成训练</small></div><div><b>'+wrongGroups().size+'</b><small>累计错题</small></div></div><div class="block"><h3>最近一次</h3>'+(db.records.length?recordLine(db.records.at(-1)):'<p class="empty">完成首次训练后，在这里回顾。</p>')+'</div></aside></div>';
}
function begin(p,nums,label,limit){
 const create=()=>{const now=Date.now();db.draft={id:crypto.randomUUID(),paper:p.id,nums,label,limit,start:now,last:now,index:0,answers:{},flags:{},reasons:{},spent:{}};save();lastSection=-1;tab='tasks';go('作答')};
 if(db.draft)confirmBox('替换当前练习？','开始新练习将覆盖尚未交卷的进度。',create);else create()
}
function start(){
 const p=paper(pid);const limit=Number($('#minutes').value);if(!Number.isInteger(limit)||limit<1||limit>240){notify('计时请输入 1 至 240 的整数');return}
 const available=sectionsForMode(p,mode);
 const sections=mode==='one'?[available[Number($('#part').value)]]:available;
 begin(p,sections.flatMap(s=>s.questions.map(q=>q.n)),modes[mode][0],limit);
}
function accrue(r,now){const {si}=entries(r)[r.index];r.spent[si]=(r.spent[si]||0)+Math.max(0,now-r.last);r.last=now}
function clock(){const d=db.draft,el=$('#clock');if(!d||!el)return;const diff=d.limit*60000-(Date.now()-d.start);el.textContent=(diff<=0?'超时 ':'剩余 ')+fmt(Math.abs(diff));el.classList.toggle('over',diff<=0)}
function exam(){
 const d=db.draft;if(!d){go('训练');return}const list=entries(d),{q,s,si}=list[d.index];
 if(lastSection===si&&$('.reading'))readingScroll=$('.reading').scrollTop;else if(lastSection!==si)readingScroll=0;lastSection=si;
 const opts=choices({q,s});const compact=s.type==='match';
 root.innerHTML='<div class="heading"><div><small>'+esc(paper(d.paper).title)+' · '+esc(d.label)+'</small><h1>'+esc(s.title)+'</h1></div><div class="bar"><span class="time" id="clock"></span>'+btn('退出练习','discard')+btn('交卷','submit','','primary')+'</div></div><div class="mobiletabs bar">'+btn('原文','tab','reading',tab==='reading'?'active chip':'chip')+btn('题目','tab','tasks',tab==='tasks'?'active chip':'chip')+'</div><div class="exam" data-tab="'+tab+'"><section class="panel reading"><div class="eyebrow">READING PASSAGE</div><div class="passage">'+s.text.map(v=>'<p>'+esc(v).replace(/___(\d+)___/g,(m,n)=>n===String(q.n)?'<mark>'+m+'</mark>':m)+'</p>').join('')+'</div></section><section class="panel tasks"><div class="row"><small>作答进度 '+Object.keys(d.answers).length+' / '+d.nums.length+'</small>'+btn(d.flags[q.n]?'★ 已标记':'☆ 没把握','flag','','chip '+(d.flags[q.n]?'active':''))+'</div><div class="nums">'+list.map(({q:x},i)=>btn(x.n+(d.flags[x.n]?'☆':''),'jump',i,(d.answers[x.n]?'done ':'')+(i===d.index?'current':''))).join('')+'</div><h3 class="question">'+q.n+'. '+esc(q.prompt)+'</h3><div class="opts '+(compact?'compact':s.type==='cloze'?'words':'')+'">'+Object.entries(opts).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>btn('<strong>'+esc(k)+'</strong>'+(compact?'':' <span class="en">'+esc(v)+'</span>'),'answer',k,d.answers[q.n]===k?'opt selected':'opt')).join('')+'</div><div class="split">'+(d.index?btn('上一题','jump',d.index-1):'<span></span>')+(d.index+1<list.length?btn('下一题','jump',d.index+1,'primary'):btn('完成并交卷','submit','','primary'))+'</div></section></div>';
 document.querySelectorAll('.opt').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('selected'))));
 $('.reading').scrollTop=readingScroll;clock()
}
function discardDraft(){
 const id=db.draft?.id;
 if(!id)return;
 confirmBox('退出本次练习？','本次答案和用时将被清除，不会记入练习记录或错题本。',()=>{
  if(db.draft?.id!==id){go('训练');return}
  const draft=db.draft;
  db.draft=null;
  if(!save()){db.draft=draft;return}
  go('训练')
 })
}
function submit(){const r=db.draft;const missing=r.nums.length-Object.keys(r.answers).length;
 confirmBox('提交本次练习？',missing?'还有 '+missing+' 道未答，交卷后会计入漏答。':'所有题目已作答，可以查看解析。',()=>{const now=Date.now();accrue(r,now);r.end=now;db.records.push(r);db.draft=null;save();viewId=r.id;go('复盘')})}
function recordLine(r){const score=entries(r).filter(({q})=>right(r,q)).length;return '<div class="row below"><div><b>'+esc(r.label)+'</b><p class="meta">'+esc(paper(r.paper).title)+' · '+date(r.end)+'</p><small>答对 '+score+'/'+r.nums.length+' · 用时 '+fmt(duration(r))+'</small></div>'+btn('复盘','review',r.id)+'</div>'}
function historyView(){root.innerHTML=title('训练记录')+'<p class="below"><a href="listening.html#records">查看听力记录与 AI 报告</a></p>'+'<div class="panel"><div class="split"><h2>已完成 '+db.records.length+' 次</h2><div class="bar">'+btn('导出 AI 报告','ai')+btn('备份阅读与生词','backup')+btn('恢复备份','import','backup')+'</div></div>'+(db.records.length?[...db.records].reverse().map(recordLine).join(''):'<p class="empty">交卷后会在这里保存成绩、用时和逐题解析。</p>')+'</div>'}
function evidence(x){return Number.isInteger(x.q.evidence)?x.s.text[x.q.evidence]:''}
function optionReview(q, opts) {
 const keys=Object.keys(opts);
 if (!keys.length || !keys.every(k=>k===q.answer || q.traps?.[k])) return '';
 const items=keys.map(k=>{
  const correct=k===q.answer;
  const label=correct?'参考答案':'干扰项';
  const explanation=correct?q.analysis:q.traps[k];
  return '<li><b>'+esc(k)+' · '+label+'</b>　'+'<span data-word-text>'+esc(opts[k])+'</span><p>'+esc(explanation)+'</p></li>';
 });
 return '<details class="option-review"><summary>查看全部选项解析</summary><ul>'+items.join('')+'</ul></details>';
}
function card(r,x,open=false){
 const {q,s}=x, ans=r.answers[q.n], opts=choices(x);
 const label=k=>k?esc(k)+' <span data-word-text>'+esc(opts[k]||'')+'</span>':'漏答';
 const correct=right(r,q), passage=evidence(x);
 const status=correct?'答对':ans?'答错':'漏答';
 const wrongReason=!correct && ans && q.traps?.[ans];
 const correction=wrongReason?'<p class="wrong"><b>你选的 '+esc(ans)+'</b>　'+esc(wrongReason)+'</p>':'';
 const picker=correct?'':'<label>我的错因　<select data-reason="'+esc(q.n)+'" data-id="'+esc(r.id)+'">'+reasons.map(v=>opt(v,v||'选择错因',r.reasons[q.n]===v)).join('')+'</select></label>';
 const options=s.type==='detail'?optionReview(q,opts):'';
 const source=paper(r.paper).title+' · '+s.title+' · 第 '+q.n+' 题';
 return '<details class="report" data-word-source="'+esc(source)+'" '+(open?'open':'')+'><summary>第 '+q.n+' 题 · '+esc(q.skill)+
  ' <span class="'+(correct?'good':'wrong')+'">'+status+'</span> '+(r.flags[q.n]?'<small>☆ 没把握</small>':'')+'</summary>'+
  '<p class="question" data-word-text>'+esc(q.prompt)+'</p><p>我的答案　'+label(ans)+'</p><p class="good">参考答案　'+label(q.answer)+'</p>'+
  (q.reviewNote?'<p class="meta">'+esc(q.reviewNote)+'</p>':'')+
  '<p>'+esc(q.analysis)+'</p>'+correction+
  (passage?'<blockquote data-word-text>'+esc(passage)+'</blockquote>':'')+options+
  (q.reference?webLink(q.reference,'核对解析来源')+'　':'')+
  btn('查看全文','passage',JSON.stringify([r.id,q.n]),'link')+picker+'</details>';
}
function review(){const r=db.records.find(x=>x.id===viewId);if(!r){go('记录');return}const xs=entries(r);const good=xs.filter(({q})=>right(r,q)).length;
 root.innerHTML=title('训练复盘',esc(paper(r.paper).title)+' · '+esc(r.label)+' · '+date(r.end))+'<section class="panel rail"><div class="stats">'+[['答对题数',good+' / '+xs.length],['实际用时',fmt(duration(r))],['推荐计时',r.limit+' 分钟'],['漏答',xs.length-Object.keys(r.answers).length]].map(([a,b])=>'<div><small>'+a+'</small><b class="big">'+b+'</b></div>').join('')+'</div><p class="meta below">'+Object.entries(r.spent).map(([si,t])=>esc(paper(r.paper).sections[si].title)+' '+fmt(t)).join('　·　')+'</p></section><h2 class="block">逐题解析</h2><p class="meta">选中英文单词或短语即可查看中文释义，也可加入生词本。</p><div class="list">'+xs.map(x=>card(r,x,!right(r,x.q))).join('')+'</div>';
}
function wrongGroups(){const m=new Map();for(const r of db.records)for(const x of entries(r)){const key=JSON.stringify([r.paper,x.q.n]);if(!right(r,x.q)||m.has(key))m.set(key,{r,x})}return m}
function mistakes(){
 const groups=[...wrongGroups().values()].reverse().filter(({r,x})=>wrongFilter==='全部'||(wrongFilter==='待巩固')!==right(r,x.q));
 root.innerHTML=title('错题本','按最近一次作答查看待巩固的题目。')+'<p class="below"><a href="listening.html#mistakes">查看听力错题</a></p>'+'<div class="bar">'+['全部','待巩固','重做答对'].map(k=>btn(k,'filter',k,'chip '+(k===wrongFilter?'active':''))).join('')+'</div><div class="list block">'+(groups.map(({r,x})=>'<section class="panel"><div class="split"><small>'+esc(paper(r.paper).title)+' · '+esc(x.s.title)+'</small>'+btn('重做此题','retry',JSON.stringify([r.paper,x.q.n]))+'</div>'+card(r,x)+'</section>').join('')||'<p class="empty">这里还没有符合条件的错题。</p>')+'</div>';
}

const vocab=createVocabulary({
 words:()=>db.vocabulary||[], esc, notify,
 commit(next){
  const previous=db.vocabulary;
  db.vocabulary=next;
  if(save())return true;
  db.vocabulary=previous;
  return false
 },
 afterSave(){if(page==='生词本')render()}
});
