'use strict';
const deck=document.querySelector('.root-deck');
const search=deck.querySelector('#rootSearch');
const category=deck.querySelector('#rootCategory');
const both=deck.querySelector('#rootBoth');
const quiz=deck.querySelector('#rootQuiz');
const families=[...deck.querySelectorAll('.family')];
const entries=families.map(family=>[...family.querySelectorAll('.tile')]);
let expandedBeforeSearch=null;
function filterDeck(){
 const query=search.value.trim().toLowerCase();
 if(query && !expandedBeforeSearch)expandedBeforeSearch=families.map(f=>f.open);
 let total=0;
 families.forEach((family,i)=>{
  const eligible=!category.value||category.value===family.dataset.kind;
  const groupMatch=family.dataset.name.includes(query);
  let count=0;
  for(const tile of entries[i]){
   tile.hidden=!eligible||(both.checked&&tile.dataset.both!=='True')||(!groupMatch&&!tile.dataset.term.includes(query));
   if(!tile.hidden)count++;
  }
  family.hidden=count===0;
  family.querySelector('summary small').textContent=family.dataset.kind+' · '+count+' 词';
  if(query)family.open=count>0;
  else if(expandedBeforeSearch)family.open=expandedBeforeSearch[i];
  total+=count;
 });
 if(!query)expandedBeforeSearch=null;
 deck.querySelector('output').textContent=total?'显示 '+total+' / 928 词':'没有符合条件的词，试试其他拼写或分类。';
}
search.addEventListener('input',filterDeck);
category.addEventListener('change',filterDeck);
both.addEventListener('change',filterDeck);
function resetQuiz(){
 deck.classList.toggle('root-quiz',quiz.checked);
 for(const b of deck.querySelectorAll('.revealed .reveal')){
  b.closest('.tile').classList.remove('revealed');
  b.setAttribute('aria-expanded','false');
  b.setAttribute('aria-label','显示 '+b.closest('.tile').dataset.term+' 的中文释义');
  b.textContent='显示释义';
 }
}
quiz.addEventListener('change',resetQuiz);
deck.addEventListener('click',e=>{
 const button=e.target.closest('.reveal');if(!button)return;
 const tile=button.closest('.tile'),show=tile.classList.toggle('revealed');
 button.setAttribute('aria-expanded',String(show));
 button.setAttribute('aria-label',(show?'隐藏 ':'显示 ')+tile.dataset.term+' 的中文释义');
 button.textContent=show?'隐藏释义':'显示释义';
});
window.addEventListener('pageshow',()=>{filterDeck();resetQuiz()});
filterDeck();
