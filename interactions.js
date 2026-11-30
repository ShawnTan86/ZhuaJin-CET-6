'use strict';
function download(name,body,type){
 const url=URL.createObjectURL(new Blob([body],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function aiReport(){
 if(!db.records.length){notify('完成一次练习后即可导出报告');return}
 const seen=new Set(),stats=new Map(),lines=['# 六级阅读训练报告','','请根据首次作答判断薄弱点，把重做情况用于评估巩固效果。请列出依据、样本量和下一次应练的内容。','','## 训练明细'];
 for(const r of db.records){
 const p=paper(r.paper);lines.push('',p.title+' · '+r.label+' · '+new Date(r.end).toLocaleString('zh-CN')+' · 用时 '+fmt(duration(r))+' / '+r.limit+' 分钟');
 for(const x of entries(r)){
 const {q,s}=x,key=JSON.stringify([r.paper,q.n]),repeat=seen.has(key),ok=right(r,q),skill=names[s.type]+' / '+q.skill;
 if(!repeat){const counts=stats.get(skill)||[0,0];counts[0]+=Number(ok);counts[1]++;stats.set(skill,counts)}seen.add(key);
 lines.push('- 第'+q.n+'题 · '+skill+' · '+(repeat?'重做':'首次')+' · '+(ok?'答对':r.answers[q.n]?'答错':'漏答')+' · 作答 '+(r.answers[q.n]||'空')+' / 正确 '+q.answer+(r.flags[q.n]?' · 没把握':''));
 if(!ok||r.flags[q.n]){const opts=choices(x);lines.push('  题目：'+q.prompt,'  选择：'+(opts[r.answers[q.n]]||'漏答')+'；正确：'+opts[q.answer],'  解析：'+q.analysis,'  自评：'+(r.reasons[q.n]||'未填写')+(q.traps?.[r.answers[q.n]]?'；所选干扰项：'+q.traps[r.answers[q.n]]:''));if(q.reviewNote)lines.push('  参考答案说明：'+q.reviewNote);if(evidence(x))lines.push('  依据：'+evidence(x))}
 }}
 lines.splice(4,0,'## 首次作答（答对数 / 题数）',...[...stats].map(([k,v])=>'- '+k+'：'+v.join(' / ')),'');
 download('六级阅读-AI复盘.md',lines.join('\n'),'text/markdown;charset=utf-8');
}
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const str=v=>typeof v==='string'&&v.trim().length>0;
const check=(ok,m)=>{if(!ok)throw Error(m)};
function validatePaper(p){
 check(plain(p)&&[p.id,p.title,p.source].every(str)&&Array.isArray(p.sections),'缺少套卷名称、来源或题组');
 check(complete(p)||(p.sections.length<=2&&p.sections.length>0&&p.sections.every(s=>s.type==='detail')),'需要完整阅读套卷或一至两篇仔细阅读');
 const numbers=new Set();for(const s of p.sections){
 check(str(s.title)&&Array.isArray(s.text)&&s.text.length&&s.text.every(str)&&s.questions?.length===(s.type==='detail'?5:10),'篇章或题数不完整');
 for(const q of s.questions){const opts=choices({s,q});check(Number.isInteger(q.n)&&q.n>0&&!numbers.has(q.n)&&[q.prompt,q.answer,q.analysis,q.skill].every(str)&&plain(opts)&&Object.keys(opts).length>1&&Object.values(opts).every(str)&&Object.hasOwn(opts,q.answer),'题号、选项、答案或解析不完整');
 numbers.add(q.n);check(q.evidence==null||Number.isInteger(q.evidence)&&q.evidence>=0&&q.evidence<s.text.length,'依据段落超出原文范围')}
 }}
function validateBackup(v){
 check(plain(v)&&v.version===1&&Array.isArray(v.papers)&&Array.isArray(v.records)&&Array.isArray(v.reserved),'备份格式不匹配');
 if(v.vocabulary!==undefined)check(vocab.valid(v.vocabulary),'生词本备份格式无效');
 const ps=new Map((window.PAPERS||[]).map(p=>[p.id,p]));
 for(const p of v.papers){validatePaper(p);check(!ps.has(p.id),'题库 ID 重复');ps.set(p.id,p)}
 check(v.reserved.every(id=>ps.has(id)),'找不到预留套卷');
 const ids=new Set();
 for(const r of [...v.records,...(v.draft?[v.draft]:[])]){
 const p=ps.get(r.paper);check(p&&str(r.id)&&!ids.has(r.id)&&str(r.label),'训练记录引用无效');ids.add(r.id);
 const qs=new Map(all(p).map(x=>[x.q.n,x]));check(Array.isArray(r.nums)&&r.nums.length&&new Set(r.nums).size===r.nums.length&&r.nums.every(n=>qs.has(n)),'题号无效');
 check([r.start,r.last,r.limit].every(Number.isFinite)&&r.limit>0&&r.last>=r.start&&Number.isInteger(r.index)&&r.index>=0&&r.index<r.nums.length,'训练时间或进度无效');
 check([r.answers,r.flags,r.spent,r.reasons].every(plain)&&Object.entries(r.answers).every(([n,k])=>r.nums.includes(+n)&&Object.hasOwn(choices(qs.get(+n)),k)),'作答记录无效');
 check(Object.entries(r.spent).every(([i,t])=>Number.isInteger(+i)&&p.sections[+i]&&Number.isFinite(t)&&t>=0),'分篇用时无效');
 if(r!==v.draft)check(Number.isFinite(r.end)&&r.end>=r.start,'交卷时间无效')
 }}
function addPaper(p){validatePaper(p);if(!paper(p.id)){db.papers.push(p);if(!save()){db.papers.pop();throw Error('题库存储空间不足')}}pid=p.id;render()}
async function fetchReal(){
 const b=document.querySelector('[data-action="fetch"]');if(b){b.disabled=true;b.textContent='正在读取来源…'}
 try{const res=await fetch('/api/paper-source');if(!res.ok)throw Error('来源暂时不可用');const html=await res.text();addPaper(window.parseRealPaper(html));notify('真题已就绪，可以开始训练')}
 catch(e){notify('读取失败，请用启动.cmd 打开，或从题库导入原卷');if(b){b.disabled=false;b.textContent='获取真题'}}
}
function sourcePanel(){return '<div class="info"><b>2023 年 6 月六级 · 第一套</b><p class="meta">首次从新东方公开页面读取，保存后可离线作答。</p><div class="actions">'+btn('获取真题','fetch','','primary')+btn('导入原卷 HTML / TXT','import','source')+'</div></div>'}
const baseRender=render;
render=function(){baseRender();if(!broken&&(page==='训练'||page==='题库')&&!papers().length){root.insertAdjacentHTML('beforeend','<div class="block">'+sourcePanel()+'</div>')}};
$('#file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
 const txt=(await f.text()).replace(/^\uFEFF/,'');
 if(importType==='source'){addPaper(window.parseRealPaper(txt));notify('真题已导入');return}
 const obj=JSON.parse(txt);if(importType==='paper'){validatePaper(obj);if(paper(obj.id))throw Error('此套卷已在题库中');addPaper(obj);notify('真题已导入');return}
 validateBackup(obj);confirmBox('恢复这份备份？','将用备份中的 '+obj.records.length+' 条记录替换当前阅读记录。'+(obj.vocabulary?'同时恢复备份中的生词本。':'当前生词本会保留。'),()=>{const prev=db;db={...obj,vocabulary:obj.vocabulary??prev.vocabulary??[]};if(!save())db=prev;go('记录')})
 }catch(err){notify('导入失败：'+err.message)}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const a=b.dataset.action,v=b.dataset.value,d=db.draft;
 switch(a){
 case 'page':go(v);break;
 case 'mode':mode=v;minutes=modes[v][2];render();break;
 case 'libtype':libraryType=v;render();break;
 case 'start':start();break;
 case 'resume':if(db.draft)go('作答');break;
 case 'jump':accrue(d,Date.now());d.index=Number(v);tab='tasks';save();exam();break;
 case 'answer':d.answers[d.nums[d.index]]=v;save();exam();break;
 case 'flag':{const n=d.nums[d.index];d.flags[n]=!d.flags[n];save();exam();break}
 case 'tab':tab=v;exam();break;
 case 'discard':discardDraft();break;
 case 'submit':submit();break;
 case 'review':viewId=v;go('复盘');break;
 case 'filter':wrongFilter=v;render();break;
 case 'retry':{const [p,n]=JSON.parse(v);begin(paper(p),[n],'错题重做',2);break}
 case 'reserve':db.reserved=db.reserved.includes(v)?db.reserved.filter(id=>id!==v):[...db.reserved,v];save();render();break;
 case 'ai':aiReport();break;
 case 'backup':download('六级阅读备份-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(db,null,2),'application/json');break;
 case 'fetch':fetchReal();break;
 case 'import':importType=v;$('#file').accept=v==='source'?'.html,.htm,.txt':'.json';$('#file').click();break
 }});
document.addEventListener('change',e=>{const el=e.target;
 if(el.id==='year'){year=el.value;pid='';render()}
 if(el.id==='libraryYear'){libraryYear=el.value;render()}
 if(el.id==='paper'){pid=el.value;render()}
 if(el.id==='minutes')minutes=Number(el.value);
 if(el.dataset.reason){db.records.find(r=>r.id===el.dataset.id).reasons[el.dataset.reason]=el.value;save()}
});
function openReadingModule(){
 go(location.hash==='#vocabulary'?'生词本':'训练')
}
window.addEventListener('hashchange',openReadingModule);
document.querySelector('.module-nav').addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 if(a.hash&&a.hash===location.hash){e.preventDefault();openReadingModule()}
});
function boot(){if(location.hash==='#vocabulary')page='生词本';render();setInterval(clock,500);window.addEventListener('storage',e=>{if(e.key===KEY){try{db=JSON.parse(e.newValue)||initial();render()}catch{notify('读取更新失败，请刷新页面')}}})}
boot();

if(location.protocol.startsWith('http') && !broken && !papers().length){
 fetch('/api/paper-cached').then(async response=>{
  if(response.status===200 && !papers().length){const p=window.parseRealPaper(await response.text());addPaper(p)}
 }).catch(()=>notify('可在题库中重新获取原卷'))
}
document.addEventListener('keydown',event=>{
 if(page!=='作答'||document.querySelector('dialog[open]')||event.ctrlKey||event.altKey||event.metaKey||event.repeat||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
 const d=db.draft;if(!d)return;
 const letter=event.key.toUpperCase();
 if(/^[A-Z]$/.test(letter)){
  const choice=document.querySelector('[data-action="answer"][data-value="'+letter+'"]');
  if(choice){event.preventDefault();choice.click();document.querySelector('.opt.selected')?.focus({preventScroll:true})}
 }else if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
  const next=d.index+(event.key==='ArrowRight'?1:-1);
  if(next>=0&&next<d.nums.length){event.preventDefault();document.querySelector('[data-action="jump"][data-value="'+next+'"]').click()}
 }
});
