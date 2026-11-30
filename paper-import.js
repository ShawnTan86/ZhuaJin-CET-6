/* Imports the user's local copy of the 2023-06 CET-6 paper, set 1. */
(function (root) {
  "use strict";
  const source = "https://cet6.koolearn.com/20230617/873399.html";
  const keys = "NKOMAGDECI" + "CGAIFKDMBH" + "DAACBABBCD";
  const notes = [
    ["动词语义","比较对象是犬类和其他动物。研究承认狗聪明，但否定狗在每类比较中都能胜过其他动物。"],
    ["时间关系","前半句回顾已经积累的大量研究，后半句引出本次综述。空格应交代这些研究是在此前完成的。"],
    ["名词搭配","作者质疑研究数量与证据是否相称。空格受定冠词限定并与后面的工作量搭配。"],
    ["动词语义","留意后面的转折。作者质疑有些研究先认定狗聪明，再设计实验来证明这一结论。"],
    ["主谓关系","空格是全句谓语。物种之间的比较证实了狗有智力，过去分词形式在此用作一般过去时。"],
    ["形容词辨析","空格位于同级比较结构中，需要形容词。新研究认可狗的智力，但认为其突出程度低于一些研究者的预期。"],
    ["并列结构","空格与前面的识别动作并列，需要动词原形。猫狗既能认出人声，也能区分不同的声音。"],
    ["词性判断","研究者想比较的是动物能记住多少种不同的人声。空格修饰名词，描述声音彼此有别。"],
    ["程度副词","下一句给出了研究者的保留意见。这是对赞同程度的限定，指并非完全同意。"],
    ["观点态度","反对者认为这个领域还很年轻，因此觉得把已有研究说成过量，夸大了问题。"],
    ["同义改写","找同时提及两种注意力方向的段落。C 段把关注值得感谢的事与沉溺于怨恨、遗憾直接作比较。"],
    ["段落范围","G 段从人与人之间的善意回报写到整个社区，又写到有人受感召去帮助更多人。范围在逐步扩大。"],
    ["研究细节","A 段描述写感谢信的实验。对照写信者的预期与收信者的实际反应，注意题干中的低估方向。"],
    ["转折定位","I 段转向善举可能引起的不适，举出怀疑动机和觉得欠人情两种情况。"],
    ["概念定位","F 段在心理和身体益处之外，进一步提到较少物质欲望和嫉妒，对应题干限定的道德层面。"],
    ["人物定位","K 段引述篮球教练的劝告，并直接解释做好事时不求回报的含义。"],
    ["同义改写","D 段末尾同时具备三项线索：证据增多、经常回想好事、身心两个方面的健康。"],
    ["总结判断","M 段在结尾概括感恩在各种心境中的地位，并指出它能丰富自己和身边人的生活。"],
    ["否定理解","B 段开头把新近的研究与古已有之的原则并列。这一对照比单独出现年代更能确定答案。"],
    ["概念定位","H 段围绕人与人之间的联结展开，后面用投入程度、关系持续时间和相处行为具体说明。"],
    ["主旨概括","第二段在常见担忧之后，把问题推进到人如何选择以及何以为人。选项须覆盖这种总体影响。"],
    ["因果推断","第四段的招聘、贷款都是例子。共同的后果是决策由算法承担，人失去了练习实际判断的机会。"],
    ["因果推断","推荐系统按过去的偏好筛选下一次选择。看似有很多可推荐内容，但用户实际接触的范围会收窄。"],
    ["同义改写","第七段先直接说明日常生活将更可预测，再补充效率与体验的变化。题干询问的是前一项判断。"],
    ["作者观点","末段把不可预测性视为人认识并欣赏自己的一部分。生活越来越可预测，人也会失去这项特征。"],
    ["语境推断","首段用教师要偷偷带教材的例子说明自然拼读在课堂中的名声。注意区分社会评价与方法本身的效果。"],
    ["细节定位","第三段的时间提示引出持续数十年的争论，后面的两派分别支持不同的儿童阅读教学方法。"],
    ["引语理解","Smith 强调自然拼读需要系统而明确的教学。只在混合方案里零星穿插，达不到所需效果。"],
    ["因果定位","第五段开头直接解释该州进步的原因，后面的全国性研究介绍的是这些教学方法的证据来源。"],
    ["跨段指代","末段点出遭到统计与脑成像证据反驳的全语言法，回到第三段即可发现它也叫沉浸式方法。"]
  ];
  function fail(what) {
    throw new Error("未能识别" + what + "。请导入新东方 2023 年 6 月六级第一套完整真题页（HTML 或保留分段的纯文本）。");
  }
  function plain(input) {
    if (typeof input !== "string") fail("试卷文本");
    const named = {nbsp:" ", amp:"&", lt:"<", gt:">", quot:'"', apos:"'", emsp:" ", ensp:" ", ldquo:"“", rdquo:"”", rsquo:"’"};
    return input.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\b[^>]*>|<\/(?:p|div|tr|li|section|h[1-6])\s*>/gi,"\n").replace(/<[^>]+>/g,"")
      .replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(token,k) => {
        if(k[0] !== "#") return named[k.toLowerCase()] ?? token;
        const n = k[1].toLowerCase()==="x" ? parseInt(k.slice(2),16) : Number(k.slice(1));
        return n <= 0x10ffff ? String.fromCodePoint(n) : " ";
      }).split(/\r?\n/).map(line=>line.replace(/\s+/g," ").trim()).filter(Boolean).join("\n");
  }
  const flat = value => value.replace(/\s+/g," ").trim();
  function between(text, start, end) {
    const a = text.search(start);
    if(a < 0) fail("阅读起点");
    const rest = text.slice(a);
    const b = rest.search(end);
    if(b < 0) fail("阅读终点");
    return rest.slice(0,b).trim();
  }
  function parts(text, pattern, expected) {
    const matches = [...text.matchAll(pattern)];
    if (matches.map(m=>m[1]).join(",")!==expected.join(",")) fail("题号或选项");
    return matches.map((m,i)=>flat(text.slice(m.index+m[0].length,matches[i+1]?.index ?? text.length)));
  }
  function question(n, prompt, options, evidence) {
    const [skill, analysis] = notes[n-26];
    return {n,prompt,options,answer:keys[n-26],analysis,skill,evidence};
  }
  function letterMap(letters, values) {
    return Object.fromEntries([...letters].map((k,i)=>[k,values[i]]));
  }
  function readDetail(t, start, end, first, title, positions, count) {
    const body = between(t,start,end);
    const split = body.search(new RegExp("\\b"+first+"\\s*[.．]"));
    if(split<0) fail("仔细阅读题号");
    const text = body.slice(0,split).trim().split("\n");
    if(text.length!==count) fail("仔细阅读段落");
    const nums = Array.from({length:5},(_,i)=>String(first+i));
    const qs = parts(body.slice(split), /\b(4[6-9]|5[0-5])\s*[.．]\s*/g, nums);
    const questions = qs.map((q,i)=>{
      const j=q.search(/A\s*\)/);
      if(j<0) fail("仔细阅读选项");
      const opts=letterMap("ABCD",parts(q.slice(j),/([A-D])\s*\)\s*/g,[..."ABCD"]));
      return question(first+i,q.slice(0,j).trim(),opts,positions[i]);
    });
    return {type:"detail",title,text,options:{},questions};
  }
  root.parseRealPaper = function(input) {
    const t=plain(input);
    const cloze = between(t,/Scientists recently examined/,/Section\s+B\b/i);
    const split = cloze.search(/\bA\s*\)\s*affirmed/i);
    if(split<0) fail("词库");
    const text=cloze.slice(0,split).trim().split("\n").map(p=>p.replace(/_*\s*\b(2[6-9]|3[0-5])\b\s*_*/g," ___$1___ "));
    const words={};
    for (const m of cloze.slice(split).matchAll(/([A-O])\s*\)\s*([a-z]+)/gi)) words[m[1].toUpperCase()]=m[2];
    if(Object.keys(words).length!==15) fail("15 个备选词");
    const a={type:"cloze",title:"选词填空",text,options:words,questions:[]};
    for(let n=26;n<=35;n++) {
      const p=text.findIndex(line=>line.includes("___"+n+"___"));
      if(p<0) fail("第 "+n+" 空");
      a.questions.push(question(n,"第 "+n+" 空",{},p));
    }
    const match=between(t,/The lifesaving power of gratitude/i,/Section\s+C\b/i);
    const cut=match.search(/\b36\s*[.．]/);
    if(cut<0) fail("段落匹配题号");
    const letters="ABCDEFGHIJKLM";
    const paragraphs=parts(match.slice(0,cut),/(?:^|\s)([A-M])\s*\)\s*/g,[...letters]);
    const options=letterMap(letters,[...letters].map(k=>k+" 段"));
    const prompts=parts(match.slice(cut),/\b(3[6-9]|4[0-5])\s*[.．]\s*/g,Array.from({length:10},(_,i)=>String(i+36)));
    const b={type:"match",title:"长篇匹配",text:paragraphs.map((p,i)=>letters[i]+") "+p),options,questions:prompts.map((q,i)=>question(36+i,q,{},letters.indexOf(keys[10+i])))};
    const c=readDetail(t,/Technology is never a neutral/i,/Passage\s+Two/i,46,"仔细阅读（一）",[1,3,5,6,8],9);
    const d=readDetail(t,/Phonics,\s*which involves/i,/Part\s*(?:IV|Ⅳ)\s*Translation/i,51,"仔细阅读（二）",[0,2,2,4,5],6);
    const keyText=flat(t).match(/26\s*[.．]\s*N\s+27\s*[.．]\s*K[\s\S]*?55\s*[.．]\s*D/i);
    if(keyText) {
      const observed=[...keyText[0].matchAll(/\b(?:2[6-9]|[34]\d|5[0-5])\s*[.．]\s*([A-O])\b/gi)].map(m=>m[1]).join("");
      if(observed!==keys) fail("参考答案");
    }
    return {id:"cet6-2023-06-1",title:"2023 年 6 月 · 第一套",source,sections:[a,b,c,d]};
  };
})(typeof window==="undefined" ? globalThis : window);
