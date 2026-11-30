'use strict';
function webLink(url,label){
 try{const dest=new URL(url);if(!['http:','https:'].includes(dest.protocol))return '';return '<a href="'+esc(dest.href)+'" target="_blank" rel="noreferrer">'+esc(label)+'</a>'}catch{return ''}
}
function library(){
 const ps=papers(),archive=window.ARCHIVE||[];
 const filtered=ps.filter(p=>!libraryYear||yearOf(p)===libraryYear);
 const attachments=archive.filter(x=>!libraryYear||String(x.year)===libraryYear);
 const allYears=[...ps.map(yearOf),...archive.map(x=>String(x.year))];
 root.innerHTML=title('历年真题库',ps.length+' 套可作答 · '+ps.filter(complete).length+' 套支持完整阅读 · '+new Set(ps.map(yearOf)).size+' 个年份')+
 '<div class="split"><div class="bar">'+btn('互动训练','libtype','互动训练','chip '+(libraryType==='互动训练'?'active':''))+
 btn('原卷资料','libtype','原卷资料','chip '+(libraryType==='原卷资料'?'active':''))+yearPicker('libraryYear',allYears,libraryYear)+'</div>'+btn('导入真题 JSON','import','paper')+'</div><div class="list block">'+
 (libraryType==='互动训练'?filtered.map(p=>'<section class="panel split"><div><h3>'+esc(p.title)+'</h3><p class="meta">'+(complete(p)?'完整阅读 · 30 题':'仔细阅读 · '+all(p).length+' 题')+'　'+(webLink(p.source,'核对来源')||esc(p.source))+(p.answerSource&&p.answerSource!==p.source?'　'+webLink(p.answerSource,'核对答案'):'')+'</p></div><div class="bar">'+(complete(p)?btn(db.reserved.includes(p.id)?'已预留作模考':'预留作模考','reserve',p.id):'')+btn('选用此卷','pick',p.id,'primary')+'</div></section>').join(''):attachments.map(x=>'<section class="panel split"><div><h3>'+esc(x.title)+'</h3><small>'+esc(x.note||'原卷资料')+'</small></div><div class="bar">'+x.links.map(l=>webLink(l.url,l.label)).join('　')+'</div></section>').join(''))+
 (!(libraryType==='互动训练'?filtered:attachments).length?'<p class="empty">此筛选条件下暂未收录。</p>':'')+'</div>';
}
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-action="pick"],[data-action="passage"]');if(!b)return;
 if(b.dataset.action==='pick'){
 const p=paper(b.dataset.value);pid=p.id;year=yearOf(p);mode=db.reserved.includes(pid)?'full':'one';minutes=modes[mode][2];go('训练');return
 }
 const [id,n]=JSON.parse(b.dataset.value),r=db.records.find(t=>t.id===id),x=entries(r).find(i=>i.q.n===n);
 const dlg=$('#passageDialog');dlg.querySelector('h2').textContent=x.s.title;
 dlg.dataset.wordSource=paper(r.paper).title+' · '+x.s.title;
 dlg.querySelector('.passage').innerHTML=x.s.text.map((v,i)=>'<p data-word-text '+(x.q.evidence===i?'class="evidence"':'')+'>'+esc(v)+'</p>').join('');
 dlg.showModal();const mark=dlg.querySelector('.evidence');if(mark)mark.scrollIntoView({block:'center'})
});
