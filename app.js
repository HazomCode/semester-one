'use strict';
const $=s=>document.querySelector(s),main=$('#main'),dialog=$('#search');
const paths={
home:'M3 10 12 3l9 7v10h-6v-7H9v7H3z',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
cards:'M6 5l13-2 2 15-13 2zM4 8l-2 1 2 13 10-1',quiz:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
save:'M6 3h12v18l-6-4-6 4z',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',moon:'M21 13A9 9 0 0 1 11 3 9.1 9.1 0 1 0 21 13z',
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
left:'M20 12H4m7-7-7 7 7 7',next:'M15 5l-7 7 7 7',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',list:'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
cap:'M2 9l10-5 10 5-10 5zM6 11v5q6 5 12 0v-5m4-2v8',
down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',check:'M4 12l5 5L20 6',
ds:'M9 2h6v6H9zm3 6v4m-7 3v-3h14v3M2 15h6v6H2zm14 0h6v6h-6z',
db:'M4 6a8 3 0 0 0 16 0 8 3 0 0 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
sec:'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5zM9 11l2 2 4-4',
logic:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
sw:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',stats:'M3 20V4M3 20h18M8 16v-5m5 5V5m5 11V8',
clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',doc:'M6 2h8l5 5v15H5V2h1m8 0v6h5m-10 4h6m-6 5h6'
};
const I=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>';
const subjects=[
['هياكل البيانات','Data Structures','ds','#e8eaff','#514ace'],
['قواعد البيانات','Database Systems','db','#dbf6ef','#008569'],
['أمن المعلومات','Information Security','sec','#ffeadb','#d55c13'],
['التصميم المنطقي','Logic Design','logic','#e4f2ff','#176abe'],
['هندسة البرمجيات','Software Engineering','sw','#f4e7ff','#8c45cc'],
['الإحصاء والاحتمالات','Statistics & Probability','stats','#ffe4ef','#c3356e']];
const extras=[
['1_0','كراسة المعمل','١٠ معامل من تعريف البيانات لحد التطبيع. جرّب استعلامات SQL بنفسك قبل ما تراجع الناتج.'],
['1_5','تطبيقات على رسم ERD','التسجيل الجامعي، استعارة الكتب، ونظام المستشفى. ابدأ بالمفاتيح ثم حدّد الكاردينالية والمشاركة.'],
['1_4','ميدترم نوفمبر ٢٠٢٦ بالإجابات','نموذج A · ساعة واحدة · ١٥ درجة. ركّز على الفرق بين الاستقلالية المنطقية والفيزيائية.'],
['1_7','بنك الاختيار من متعدد','١٥٠ سؤال من الفصول الثلاثة الأولى مع مفتاح الإجابة.'],
['1_6','بنك الصح والغلط','١٣٦ عبارة موجودة فعليًا في الملف. حافظنا على ترقيم المصدر حتى لو فيه أرقام متخطّية.']];
const byId=Object.fromEntries(lessons.map(l=>[l.id,l])),inSub=s=>lessons.filter(l=>l.id[0]==s);
const basic=lessons.flatMap(l=>l.quiz.map(([q,ops,why],i)=>({id:l.id+'q'+i,l:l.id,q,ops,why})));
const library=banks.map(([f,p,n,q,ops,why])=>({id:f+'b'+n,f,p,n,q,ops,why})),allq=[...basic,...library];
const cards=lessons.flatMap(l=>l.cards.map(([q,a],i)=>({id:l.id+'c'+i,l:l.id,q,a})));
let S={done:[],saved:[],wrong:[],answers:{},notes:{},known:[],history:[],pos:{},...JSON.parse(localStorage.getItem('midad1')||'{}')};
let tm,clock,run,deck,pointer,turned=false,sub='all',mode='practice',source='all',count='10';
function save(){try{localStorage.setItem('midad1',JSON.stringify(S))}catch{toast('تعذّر الحفظ في المتصفح')}}
function toast(t){clearTimeout(tm);$('#toast').textContent=t;tm=setTimeout(()=>$('#toast').textContent='',2200)}
const pct=(n,d)=>d?Math.round(n*100/d):0;
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const tx=t=>esc(t).replace(/([A-Za-z0-9Α-ωΣπσλμ∑∫√][A-Za-z0-9Α-ωπσλμ₀-₉²³_#{}()'"=≈∪∩∑∫√+*\/.%→⊕&;:<>≥≤−^-]*(?: +[A-Za-z0-9Α-ωπσλμ₀-₉²³_#{}()'"=≈∪∩∑∫√+*\/.%→⊕&;:<>≥≤−^-]+)*)/g,'<bdi dir="ltr">$1</bdi>').replaceAll('\n','<br>');
const A=(url,label,c='btn')=>' <a class="'+c+'" href="#'+url+'">'+label+'</a>';
const B=(fn,t,c='',title='')=>'<button class="'+c+'" onclick="'+fn+'" '+(title?'aria-label="'+title+'" title="'+title+'"':'')+'>'+t+'</button>';
const track=n=>'<div class="track"><b style="width:'+n+'%"></b></div>';
const tag=t=>'<span class="badge">'+t+'</span>';
const color=i=>'style="--tint:'+subjects[i][3]+';--tone:'+subjects[i][4]+'"';
const tile=i=>'<span class="tile" '+color(i)+'>'+I(subjects[i][2])+'</span>';
const head=(t,x='')=>'<div class="barhead"><h2>'+t+'</h2>'+x+'</div>';
const wrap=(a,c='')=>'<section class="panel '+c+'">'+a+'</section>';
const empty=t=>wrap('<h3>'+t+'</h3>'+A('home','تصفّح المواد','btn primary'),'empty');
const crumb=(...x)=>'<div class="crumb">'+[A('home','الرئيسية',''),...x].join(I('next'))+'</div>';
const completed=l=>S.done.includes(l.id),shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function toggle(key,id){S[key]=S[key].includes(id)?S[key].filter(k=>k!==id):[...S[key],id];save()}
function bookmark(id){return B("mark('"+id+"')",I('save'),'icon mark'+id+(S.saved.includes(id)?' saved':''),S.saved.includes(id)?'إزالة من المحفوظات':'حفظ الدرس')}
function mark(id){toggle('saved',id);document.querySelectorAll('.mark'+id).forEach(b=>b.outerHTML=bookmark(id));toast(S.saved.includes(id)?'اتحفظ الدرس':'تمت إزالة الدرس');if(location.hash=='#saved')render()}
function pdf(id,p=0,label=''){return '<a class="'+(p?'badge':'btn pdf')+'" href="pdf/'+id+'.pdf'+(p?'#page='+p+'" target="_blank" rel="noopener"':'" download="'+esc(sources[id][0].replace(/\.pptx$/,'.pdf').replace(/^2_Lec/,'Study_extract_2_Lec'))+'"')+'>'+(p?(label||'ص '+p):I('down')+' PDF')+'</a>'}
function bar(){
 let n=pct(S.done.filter(id=>byId[id]).length,lessons.length);$('.ring').style.setProperty('--pct',n+'%');$('.ring').innerHTML='<b>'+n+'%</b>';
 document.documentElement.classList.toggle('dark',!!S.dark);$('#theme').innerHTML=I(S.dark?'sun':'moon');
}
function home(){
 const last=byId[S.last];
 return '<div class="hero"><div><div class="meta">'+I('cap')+' الفصل الدراسي الأول</div><h1>هتذاكر إيه <span>النهارده؟</span></h1><p>شرح بالمصري، مسائل محلولة وأسئلة على كل درس.</p>'+B('findOpen()',I('search')+'ابحث عن مادة أو درس أو مصطلح…<kbd>Ctrl K</kbd>')+'</div></div>'+
 (last?'<div class="row spaced">'+tile(last.id[0])+'<div class="grow"><small>آخر درس فتحته</small><h3>'+last.title+'</h3></div>'+A('lesson/'+last.id+'/resume','كمّل المذاكرة '+I('left'),'btn primary')+'</div>':'')+
 head('مواد الترم '+tag('٦ مواد'),'<div class="switch">'+B('layout(false)',I('grid'),S.list?'':'active','عرض شبكي')+B('layout(true)',I('list'),S.list?'active':'','عرض قائمة')+'</div>')+
 '<div class="grid '+(S.list?'list':'')+'">'+subjects.map(([ar,en],i)=>{
 const a=inSub(i),n=a.filter(completed).length,k=pct(n,a.length);
 return '<a href="#subject/'+i+'" class="course" '+color(i)+'><div class="subject">'+tile(i)+'<div><h3>'+ar+'</h3><small>'+en+'</small></div></div><div class="meta">'+I('book')+a.length+' دروس<i></i>'+I('quiz')+(a.reduce((n,l)=>n+l.quiz.length,0)+(i===1?library.length:0))+' سؤال<i></i>'+I('doc')+(a.length+(i===1?5:0))+' PDF</div>'+track(k)+'<div class="line"><span>أنجزت '+n+' من '+a.length+'</span><b class="go">افتح المادة '+I('left')+'</b></div></a>'
 }).join('')+'</div>'+head('مراجعة سريعة')+'<div class="pair">'+A('cards/all','بطاقات المراجعة · '+cards.length,'btn wide')+A('quiz/all/exam','امتحان شامل بالوقت','btn wide primary')+A('quiz/all/wrong','راجع أخطاءك · '+S.wrong.length,'btn wide')+'</div>'
}
function layout(v){S.list=v;save();main.innerHTML=home()}
function row(l){return '<div class="row">'+bookmark(l.id)+'<div class="grow"><div class="meta">'+(completed(l)?'<b class="done">'+I('check')+' تم</b>':'')+l.label+'<i></i>'+l.sections.length+' محاور<i></i>'+sources[l.id][1]+' صفحة'+(l.id=='2_3'?' · مقتطف دراسي':'')+'</div><h3>'+A('lesson/'+l.id,l.title,'')+'</h3><small dir="ltr">'+l.en+'</small></div><div class="pair">'+pdf(l.id)+A('lesson/'+l.id,'الشرح '+I('left'),'btn soft')+'</div></div>'}
function subject(i){
 const a=inSub(i),n=a.filter(completed).length;
 return crumb(subjects[i][0])+wrap('<div class="subject">'+tile(i)+'<div><h1>'+subjects[i][0]+'</h1><small>'+subjects[i][1]+'</small></div></div><div class="line spaced"><span>ذاكرت '+n+' من '+a.length+'</span><b>'+pct(n,a.length)+'%</b></div>'+track(pct(n,a.length))+'<div class="pair">'+A('quiz/'+i+'/exam',I('quiz')+' امتحان المادة','btn primary')+A('cards/'+i,I('cards')+' بطاقات')+A('quiz/'+i+'/practice','تدريب')+A('written/'+i,'مسائل ومقالي')+'</div>','intro')+
 head('الدروس',tag('ملفات PDF للتحميل'))+'<div class="rows">'+a.map(row).join('')+(i==2?'<div class="row muted">'+I('clock')+'<div class="grow"><h3>المحاضرة الأخيرة</h3><small>هنضيف الشرح والملف لما تنزل المحاضرة.</small></div>'+tag('قريبًا · Soon')+'</div>':'')+'</div>'+(i==1?resources():'')
}
function resources(){return head('المعمل والامتحانات')+'<div class="rows">'+extras.map(([id,t,b])=>'<div class="row">'+I('doc')+'<div class="grow"><h3>'+t+'</h3><p class="muted">'+b+'</p>'+([ '1_7','1_6'].includes(id)?A('quiz/1/'+id,'حلّ البنك هنا ←','go'):A('extra/'+id,'دليل الحل ←','go'))+'</div><div class="pair">'+pdf(id,1,'افتح الملف')+pdf(id)+'</div></div>').join('')+'</div>'}
function problem(l){return '<h3>'+tx(l.problem)+'</h3><details><summary>تلميح</summary>'+tx(l.hint)+'</details><details><summary>الحل خطوة بخطوة</summary><ol>'+l.steps.map(t=>'<li>'+tx(t)+'</li>').join('')+'</ol></details>'}
function lesson(l){
 let i=l.id[0],next=inSub(i)[inSub(i).indexOf(l)+1];S.last=l.id;save();
 let nav=l.sections.map((s,j)=>'<a href="#lesson/'+l.id+'/'+j+'">'+(j+1)+'. '+s.t+'</a>').join('');
 return crumb(A('subject/'+i,subjects[i][0],''),l.label)+wrap('<div class="line">'+tag(l.label)+'<bdi class="muted">'+l.en+'</bdi>'+bookmark(l.id)+'</div><h1>'+l.title+'</h1><p>'+tx(l.intro)+'</p><div class="pair">'+pdf(l.id,1,'اقرأ الـPDF ↗')+pdf(l.id)+(sources[l.id][0].endsWith('.pptx')?'<a class="btn" download href="pdf/'+l.id+'.pptx">PPTX</a>':'')+A('quiz/'+l.id+'/practice','اختبر نفسك','btn primary')+A('cards/'+l.id,'بطاقات الدرس')+'</div>'+(l.id==='2_3'?'<p class="muted">نسخة دراسة من الصفحات ١–١٧. استُبعدت أمثلة الاستطلاع العملي للأنظمة.</p>':'')+(l.id==='2_0'?'<p><a class="go" target="_blank" rel="noopener" href="https://csrc.nist.gov/pubs/fips/197/final">مرجع تصحيح ص ٧ · NIST FIPS 197 ↗</a></p>':'')+'<small>أرقام الصفحات حسب ترتيب الملف. اضغط على رقم الصفحة جنب كل فكرة عشان تفتحها.</small>','intro')+
 '<div class="reading"><aside class="toc panel"><h3>محتويات الدرس</h3>'+nav+['مسألة محلولة','خلاصة الدرس','ملاحظاتي'].map((x,j)=>A('lesson/'+l.id+'/'+(l.sections.length+j),x,'go')).join('')+'</aside><article>'+
 l.sections.map((s,j)=>'<section id="s'+j+'" class="panel"><div class="line"><bdi class="meta">'+esc(s.en)+'</bdi>'+pdf(l.id,s.p)+'</div><h3>'+(j+1)+'. '+esc(s.t)+'</h3><p>'+tx(s.body)+'</p>'+(s.code?'<pre>'+esc(s.code)+'</pre>':'')+'</section>').join('')+
 '<section class="panel" id="s'+l.sections.length+'">'+tag('جرّب بنفسك')+problem(l)+'<div class="lab" id="lab"></div></section>'+
 '<section class="panel warn" id="s'+(l.sections.length+1)+'"><h3>خد بالك</h3><p>'+tx(l.trap)+'</p><h3>خلاصة الدرس</h3><ul>'+l.recap.map(t=>'<li>'+tx(t)+'</li>').join('')+'</ul></section>'+
 '<section class="panel" id="s'+(l.sections.length+2)+'"><h3>ملاحظاتي</h3><textarea rows="3" aria-label="ملاحظاتي" placeholder="اكتب نقطة محتاج تراجعها…">'+esc(S.notes[l.id])+'</textarea><small>بتتحفظ تلقائيًا على جهازك.</small><div class="pair spaced">'+B("finishLesson('"+l.id+"')",(completed(l)?'تمت المذاكرة ✓':'خلصت الدرس'),'primary complete')+A('quiz/'+l.id+'/practice','حلّ الأسئلة')+(next?A('lesson/'+next.id,'الدرس التالي '+I('left')):A('subject/'+i,'رجوع للمادة'))+'</div></section></article></div>'
}
function finishLesson(id){toggle('done',id);$('.complete').textContent=S.done.includes(id)?'تمت المذاكرة ✓':'خلصت الدرس';bar();toast(S.done.includes(id)?'اتسجّل في تقدمك':'رجع الدرس لقائمة المذاكرة')}


function options(value,values){return values.map(([id,t])=>'<option value="'+id+'" '+(value==id?'selected':'')+'>'+t+'</option>').join('')}
const subjectOptions=()=>options(sub,[['all','كل المواد'],...subjects.map((s,i)=>[i,s[0]]),...(byId[sub]?[[sub,byId[sub].title]]:[])]);
function scope(list){return list.filter(q=>sub==='all'||(q.l||q.f)===sub||(q.l||q.f)[0]===sub)}
function pool(){
 let qs=scope(allq);
 if(source=='wrong')return qs.filter(q=>S.wrong.includes(q.id));
 if(source=='new')return qs.filter(q=>!q.f);
 if(source=='tf')return qs.filter(q=>q.ops.length===2);
 if(source=='mc')return qs.filter(q=>q.ops.length>2);
 if(source.startsWith('1_'))return qs.filter(q=>q.f===source);
 return qs
}
function setup(){
 let qs=pool(),size=Math.min(count=='all'?qs.length:+count,qs.length);
 return '<div class="quiz">'+crumb('بنك الأسئلة')+wrap('<h1>اختبر نفسك</h1><p class="muted">اختار تدريب عشان تشوف الشرح بعد كل سؤال، أو امتحان بدقيقة لكل سؤال والتصحيح في النهاية.</p><div class="switch spaced">'+B("mode='practice';refreshQ()",'تدريب',(mode=='practice'?'active ':'')+'wide')+B("mode='exam';refreshQ()",'امتحان مؤقّت',(mode=='exam'?'active ':'')+'wide')+'</div>'+
 '<label>المادة<select id="scope" onchange="sub=this.value;source=\'all\';refreshQ()">'+subjectOptions()+'</select></label><label>الأسئلة<select id="pool" onchange="source=this.value;refreshQ()">'+options(source,[['all','كل الأسئلة'],['new','أسئلة الشرح بإجابات مفسّرة'],['mc','اختيار من متعدد'],['tf','صح وغلط'],['wrong','أخطائي السابقة'],...(['all','1'].includes(sub)?[['1_7','بنك قواعد البيانات · اختيار'],['1_6','بنك قواعد البيانات · صح وغلط']]:[])])+'</select></label><label>عدد الأسئلة<select onchange="count=this.value;refreshQ()">'+options(count,[[5,'٥ أسئلة'],[10,'١٠ أسئلة'],[20,'٢٠ سؤال'],['all','كل المتاح']])+'</select></label>'+
 '<div class="line"><span class="muted">المتاح '+qs.length+' سؤال</span>'+(size?B('startQuiz()','ابدأ '+size+' سؤال'+(mode=='exam'?' · '+size+' دقيقة':''),'primary'):'<span>مفيش أسئلة بالاختيار ده.</span>')+'</div>')+
 wrap('<h3>مسائل وأسئلة مقالية</h3><p class="muted">اكتب إجابتك الأول، بعدين افتح الحل وقارن خطواتك.</p>'+A('written/'+sub,'افتح المسائل '+I('left'),'go'))+'</div>'
}
function refreshQ(){main.innerHTML=setup()}
function startQuiz(custom){
 let a=shuf(pool());
 if(sub=='all'&&source=='all'&&!custom){
  const groups=subjects.map((_,i)=>a.filter(q=>(q.l||q.f)[0]==i));a=[];
  while(groups.some(g=>g.length))for(const g of shuf(groups))if(g.length)a.push(g.pop())
 }
 let qs=(custom||a.slice(0,count==='all'?a.length:+count)).map(q=>({...q,choices:q.ops.length===2?['صح','غلط']:shuf(q.ops)}));
 if(!qs.length)return;
 run={qs,mode,i:0,ans:[],end:Date.now()+60000*qs.length,sub,source};saveRun();showQ()
}
function saveRun(){sessionStorage.setItem('midadQuiz',JSON.stringify(run))}
function reason(q){
 const title=q.f?pdf(q.f,q.p,'سؤال '+q.n+' · ص '+q.p):A('lesson/'+q.l,byId[q.l].title,'go');
 return '<div class="feedback"><b>الإجابة الصحيحة</b> <bdi>'+esc(q.ops[0])+'</bdi><p dir="auto">'+esc(q.why||'طبقًا لمفتاح الإجابة المرفق في بنك المادة. افتح الصفحة لمراجعة الأصل.')+'</p>'+title+'</div>'
}
function tick(){
 if(!run||run.mode!=='exam')return;
 let left=Math.ceil((run.end-Date.now())/1000);
 if(left<=0)return result(true);
 $('#timer').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
}
function showQ(){
 clearInterval(clock);
 const {i,qs,ans,mode}=run,q=qs[i],locked=ans[i]!==undefined&&mode==='practice';
 main.innerHTML='<div class="quiz">'+wrap('<div class="line">'+tag(subjects[(q.l||q.f)[0]][0])+'<span>سؤال '+(i+1)+' من '+qs.length+'</span><b id="timer" dir="ltr"></b></div>'+track(pct(i+1,qs.length))+'<small>'+(q.f?'بنك المادة · رقم '+q.n:byId[q.l].label)+' · '+(q.ops.length==2?'صح وغلط':'اختيار من متعدد')+'</small><h2 dir="auto">'+esc(q.q)+'</h2>'+
 q.choices.map((op,j)=>'<button dir="auto" class="answer '+(locked?(op===q.ops[0]?'yes':ans[i]===op?'no':''):ans[i]===op?'soft saved':'')+'" '+(locked?'disabled':'')+' onclick="answer('+j+')">'+esc(op)+'</button>').join('')+
 (locked?'<strong class="'+(ans[i]===q.ops[0]?'yes':'no')+'">'+(ans[i]===q.ops[0]?'إجابة سليمة ✓':'راجع النقطة دي')+'</strong>'+reason(q):'')+
 '<div class="line spaced">'+(i?B('stepQ(-1)','السابق'):'<span></span>')+(ans[i]!==undefined?B('stepQ(1)',i===qs.length-1?'تسليم وإظهار النتيجة':'السؤال التالي','primary'):'<small>اختار إجابة عشان تكمّل</small>')+'</div>')+'</div>';
 if(mode==='exam'){clock=setInterval(tick,500);tick()}
}
function record(q,a){if(S.answers[q.id]===undefined)S.answers[q.id]=[];S.answers[q.id].push(a);S.wrong=S.wrong.filter(x=>x!==q.id);if(q.ops[0]!==a)S.wrong.push(q.id)}
function answer(j){let {i,qs,ans,mode}=run,q=qs[i];if(mode==='exam'&&Date.now()>=run.end)return result(true);if(mode=='practice'&&ans[i]!==undefined)return;ans[i]=q.choices[j];if(mode==='practice'){record(q,ans[i]);save()}saveRun();showQ()}
function stepQ(n){if(run.i+n===run.qs.length)return result(false);run.i+=n;saveRun();showQ();scrollTo(0,0)}
function result(expired){
 clearInterval(clock);const {qs,ans,mode:m}=run;
 const errors=qs.filter((q,i)=>q.ops[0]!==ans[i]);if(m==='exam')qs.forEach((q,i)=>record(q,ans[i]??null));
 const score=qs.length-errors.length;
 S.history.unshift([new Date().toLocaleDateString('ar-EG'),score,qs.length,m,sub]);save();sessionStorage.removeItem('midadQuiz');run=null;
 main.innerHTML='<div class="quiz">'+wrap(tag(expired?'انتهى الوقت':'النتيجة')+'<h1>'+pct(score,qs.length)+'٪</h1><p>حلّيت '+score+' صح من '+qs.length+' سؤال.</p><div class="pair spaced">'+(errors.length?B('retry()','راجع أخطاء الجولة','primary'):'')+B('refreshQ()','جولة جديدة')+A('progress','تقدّمي')+'</div>')+head('راجع إجاباتك')+qs.map((q,i)=>wrap('<b class="'+(q.ops[0]===ans[i]?'yes':'no')+'">'+(i+1)+' · '+(q.ops[0]===ans[i]?'صح':'للمراجعة')+'</b><h3 dir="auto">'+esc(q.q)+'</h3><p>إجابتك <bdi>'+esc(ans[i]??'بدون إجابة')+'</bdi></p>'+reason(q))).join('')+'</div>';
 window.retry=()=>{mode='practice';startQuiz(errors);scrollTo(0,0)};scrollTo(0,0)
}
function flash(reset=false){
 if(reset){deck=scope(cards);pointer=0;turned=false}
 let c=deck[pointer];
 main.innerHTML='<div class="quiz">'+crumb('بطاقات المراجعة')+wrap('<h1>افتكر قبل ما تقلب</h1><select class="spaced" onchange="sub=this.value;flash(true)">'+subjectOptions()+'</select><div class="line">'+tag(subjects[c.l[0]][0])+'<span>'+(pointer+1)+' / '+deck.length+'</span>'+B("deck=shuf(deck);pointer=0;turned=false;flash()",'اخلط')+'</div>'+track(pct(deck.filter(a=>S.known.includes(a.id)).length,deck.length))+
 B("turned=!turned;flash()",'<bdi>'+esc(turned?c.a:c.q)+'</bdi><small>'+(turned?'اضغط عشان ترجع للسؤال':'اضغط عشان تشوف الإجابة')+'</small>','flash '+(turned?'back':''))+
 '<div class="line">'+B('cardMove(-1)','السابق')+B("toggle('known','"+c.id+"');flash()",S.known.includes(c.id)?'حفظتها ✓':'علّم كمحفوظة','soft')+B('cardMove(1)','التالي','primary')+'</div><p class="muted">حفظت '+deck.filter(a=>S.known.includes(a.id)).length+' من '+deck.length+'</p>'+A('lesson/'+c.l,byId[c.l].title,'go'))+'</div>'
}
function cardMove(d){pointer=(pointer+d+deck.length)%deck.length;turned=false;flash()}
function progress(){return crumb('تقدّمي')+head('تقدّمك في الترم')+'<div class="grid">'+[['دروس مكتملة',S.done.length,lessons.length],['أسئلة جرّبتها',Object.keys(S.answers).length,allq.length],['بطاقات حفظتها',S.known.length,cards.length]].map(([t,n,d])=>wrap('<h3>'+t+'</h3><h2>'+n+' من '+d+'</h2>'+track(pct(n,d)))).join('')+'</div>'+head('آخر المحاولات',A('quiz/all/wrong','تدريب على أخطائي · '+S.wrong.length,'btn primary'))+'<div class="rows">'+(S.history.slice(0,20).map(([date,n,d,m,k])=>'<div class="row"><b class="grow">'+(m==='exam'?'امتحان':'تدريب')+' · '+(byId[k]?.title||subjects[k]?.[0]||'كل المواد')+'</b><small>'+date+'</small>'+tag(n+' من '+d)+'</div>').join('')||empty('نتيجتك هتظهر هنا بعد أول تدريب'))+'</div>'+head('ملاحظاتي')+(lessons.filter(l=>S.notes[l.id]?.trim()).map(l=>wrap(A('lesson/'+l.id+'/'+(l.sections.length+2),l.title,'go')+'<p>'+tx(S.notes[l.id])+'</p>')).join('')||'لسه مفيش ملاحظات.')}
function written(){return '<div class="quiz">'+crumb('المسائل والمقالي')+head('حلّ على ورقة أو اكتب هنا')+scope(lessons.map(l=>({l:l.id}))).map(({l:id})=>{let l=byId[id];return wrap(A('lesson/'+id,l.title,'go')+problem(l)+'<textarea aria-label="محاولة الحل" placeholder="محاولتك للمقارنة مع الحل النموذجي…" oninput="S.notes[\'work'+id+'\']=this.value;save()">'+esc(S.notes['work'+id])+'</textarea>')}).join('')+'</div>'}


const guides={
'1_0':[
[2,'فهم النظام','ارسم حد للنظام اللي بتمثّله. في مكتبة، الكتاب بيانات، وأسلوب تخزين رقم الكتاب جزء من وصف البيانات. فرّق بين مسؤول الصلاحيات والمستخدم اللي بيسجل الإعارة.'],
[7,'هيكل القاعدة','تتبّع الطلب من واجهة المستخدم لمخطط القاعدة ثم التخزين. تغيير الفهرس من غير تغيير الجداول مثال لاستقلالية التخزين.'],
[13,'الرسم','حط الطلاب والمقررات ككيانات، والتسجيل كعلاقة. لو الدرجة بتتحدد لطالب في مقرر، اربطها بالتسجيل.'],
[17,'التخصيص في EER','ابدأ بكيان الشخص ووزّع الصفات المشتركة على الأصل. هل الشخص ممكن يكون طالب وموظف في نفس الوقت؟ ده يحدد التداخل. هل كل شخص لازم ينتمي لفرع؟ ده يحدد الشمول.'],
[19,'إنشاء الجداول','اعمل الجدول المرجعي الأول. جرّب إدخال مفتاح مكرر ثم مرجع مش موجود وفسّر سبب رفض كل حالة.'],
[23,'الاستعلامات','حدّد الجدول، اختار الصفوف بشرط WHERE، ثم الأعمدة. اتأكد هل التكرار منطقي قبل ما تستخدم DISTINCT.'],
[25,'التجميع والتدريب','عدّ العاملين لكل قسم. WHERE بتفلتر الصفوف قبل التجميع وHAVING بتفلتر المجموعات بعد الحساب. راجع أمثلة الاستعلامات من ص ٢٧.','SELECT DeptID, COUNT(*) AS total\nFROM Employee\nGROUP BY DeptID\nHAVING COUNT(*) > 2;'],
[51,'العروض','الـView بتدي اسم لاستعلام قابل لإعادة الاستخدام. اختار الأعمدة المطلوبة بس وجرّب الاستعلام على العرض بعد تغيير البيانات الأصلية.'],
[53,'الجبر','استخدم الاختيار لتقليل الصفوف، والإسقاط لتحديد الأعمدة، والربط لما تحتاج معلومة من جدول تاني.'],
[55,'التطبيع','اكتب الاعتماديات وحدّد المفاتيح المرشحة. افحص التكرار والاعتماد الجزئي والمتعدي، وبعد التقسيم تأكد إن الربط يرجّع الصفوف الأصلية.']],
'1_5':[
[1,'طريقة الرسم','استخرج الأسماء ككيانات محتملة، والأفعال كعلاقات. حدّد مفتاح كل كيان. اسأل عن الحد الأقصى والحد الأدنى لكل طرف لوحده قبل رسم الخطوط.'],
[2,'التسجيل في الجامعة','كل طالب بيسجل في مقررات، والمقرر ممكن يسجّل فيه طلاب كتير. الدرجة تخص العلاقة لأنك محتاج تعرف الطالب والمقرر مع بعض. تدريس المقرر إجباري من جهة المقرر.','ENROLLED_IN(Student_ID, Course_code, Grade)\nPK = (Student_ID, Course_code)'],
[4,'إعارة الكتب','فرّق بين الكتاب والنسخة. رقم النسخة ممكن يتكرر مع كتاب تاني، فهويتها الكاملة بتشمل ISBN. تاريخ الإعارة بيفرّق بين إعارتين لنفس العضو ونفس النسخة.','COPY(ISBN, Copy_no)\nLOAN(Member_ID, ISBN, Copy_no, Loan_date)'],
[6,'المستشفى','لو طبيب بيشرف على طبيب تاني فده نفس الكيان بدورين مختلفين. في العلاقة الثلاثية اسأل هل تقسيمها لعلاقتين هيفقد ارتباط الأطراف الثلاثة في نفس الواقعة.'],
[8,'قبل التسليم','اتأكد إن كل علاقة ليها اسم، وكل صفة مرتبطة بصاحبها، والكيان الضعيف واضح مع مالكه. راجع مشاركة الأطراف وفق نص المسألة.']],
'1_4':[[1,'سؤال الإكمال · ١٠ درجات','جرّب تسترجع المصطلح من تعريفه. وصف البيانات اسمه Metadata، وإخفاء تفاصيل التخزين اسمه Data Abstraction. منع تعارض المستخدمين هو Concurrency Control، وتنفيذ المعاملة بالكامل أو إلغاؤها هو Atomicity.'],
[1,'كمّل من غير خلط','Cardinality Ratio للحد الأقصى للمشاركة، وDegree لعدد أنواع الكيانات المشاركة. الـQuery Optimizer بيختار خطة التنفيذ. الشيء المُمثّل اسمه Entity، ومختص تحديد البيانات وبنيتها Database Designer، والصفة اللي بتجمع تركيب وتعدد قيم Complex Attribute.'],
[2,'إمكانات DBMS · درجتان','اذكر الحد من التكرار، وتقييد الوصول، والتخزين المستمر، والنسخ والاسترجاع، وتنوع الواجهات وفرض القيود. مثال يوضح الفكرة هو رفض تسجيل درجة لطالب غير موجود.'],
[2,'مقارنة الاستقلالية · ٣ درجات','تغيير الفهرس من غير ما تغيّر المخطط المفاهيمي استقلالية فيزيائية. تقسيم جدول مع الحفاظ على واجهة التطبيقات القديمة استقلالية منطقية. الأخيرة أصعب لأن تغيير البنية والعلاقات ممكن يؤثر على أكتر من واجهة.']]
};
function extra(id){return '<div class="quiz">'+crumb(A('subject/1','قواعد البيانات',''),'تطبيقات')+head(extras.find(x=>x[0]===id)[1],pdf(id))+guides[id].map(([p,t,b,c])=>wrap('<div class="line"><h3>'+t+'</h3>'+pdf(id,p)+'</div><p>'+tx(b)+'</p>'+(c?'<pre>'+esc(c)+'</pre>':''))).join('')+'</div>'}
function lab(id){
 const el=$('#lab');if(!el)return;
 const cells=(a,fn=()=>false)=>'<div dir="ltr" class="pair">'+a.map((x,i)=>'<b class="cell '+(fn(x,i)?'lit':'')+'">'+x+'</b>').join('')+'</div>';
 let a=[2,5,8],v=0,seq=9,j=0;
 const draw=()=>{
 let title,t='',buttons=[],i=id[0];
 if(id==='3_8'||id==='3_7'||id==='3_6'){
  title='جرّب تمثيل العدد على ٨ بتات';
  let n=v||0;let binary=n.toString(2).padStart(8,'0');
  t=cells(binary.split(''),x=>x==='1')+'<output dir="ltr">Decimal '+n+' · Octal '+n.toString(8)+' · Hex '+n.toString(16).toUpperCase()+'</output>';
  t+='<p>بمتمم الاتنين نفس البتات قيمتها <bdi>'+(n>=128?n-256:n)+'</bdi></p><pre>Gray   '+(n^(n>>1)).toString(2).padStart(8,'0')+'\nBCD    '+String(n).split('').map(c=>(+c).toString(2).padStart(4,'0')).join(' ')+'</pre><input type="range" min="0" max="255" value="'+n+'" aria-label="العدد العشري">';
  buttons=[['−1',()=>v=(v+255)%256],['153',()=>v=153],['+1',()=>v=(v+1)%256]]
 }else if(id==='3_3'||id==='3_0'||id==='3_4'){
  title='خريطة كارنوف · اضغط على الخلايا';
  let order=[0,1,3,2,4,5,7,6];if(!j){v=245;j=1}
  let table='<div class="kmap" dir="ltr"><b>A / BC</b><b>00</b><b>01</b><b>11</b><b>10</b>';
  order.forEach((n,k)=>{if(k%4===0)table+='<b>'+Math.floor(k/4)+'</b>';table+='<button class="'+(v>>n&1?'primary':'')+'" aria-label="m'+n+'">'+(v>>n&1)+'</button>';buttons.push(['',()=>v^=1<<n])});
  let f=[0,1,2,3,4,5,6,7];el.innerHTML='<h3>'+title+'</h3><p>ترتيب الأعمدة Gray. أول عمود وآخر عمود متجاورين، لأن بت واحد بس بيتغيّر.</p>'+table+'</div><pre>F = Σm('+f.filter(x=>v>>x&1).join(',')+')\nF = ΠM('+f.filter(x=>!(v>>x&1)).join(',')+')</pre>'+(v===245?'<p>جمّع الصف اللي تحته A=1، وبعده العمودين الخارجيين مع بعض. الناتج <bdi>F = A + C′</bdi>.</p>':'')+'<button class="spaced">رجّع المثال</button>';
  el.querySelectorAll('button').forEach((b,k)=>b.onclick=()=>{if(k===8)v=245;else buttons[k][1]();draw()});return
 }else if(id==='3_2'){
  title='جرّب الجامع الكامل';let x=v>>2,y=(v>>1)&1,z=v&1;
  t='<output dir="ltr">A = '+x+'　 B = '+y+'　 Cin = '+z+'</output>'+cells(['Sum = '+((x+y+z)%2),'Cout = '+(x+y+z>>1)])+'<p>المجموع بت الآحاد، والحمل بيتفعّل لو اتنين على الأقل من المدخلات قيمتهم ١.</p>';
  buttons=[['A',()=>v^=4],['B',()=>v^=2],['Cin',()=>v^=1]]
 }else if(id==='2_0'){
  title='اختار حجم مفتاح AES';let rounds=[10,12,14][j];t='<p>حجم الكتلة ١٢٨ بت. عدد الجولات '+rounds+'</p><pre>AddRoundKey × '+(rounds+1)+'\nMixColumns  × '+(rounds-1)+'\nWords       = '+(4*(rounds+1))+'</pre>';buttons=[128,192,256].map((x,k)=>['AES-'+x,()=>j=k])
 }else if(id==='2_3'){
  title='قيصر · حرّك الإزاحة';t='<output dir="ltr">ZOO → '+[25,14,14].map(n=>String.fromCharCode(65+(n+v)%26)).join('')+'</output><p>الإزاحة الحالية '+v+'</p><input type="range" min="0" max="25" value="'+v+'" aria-label="الإزاحة">';buttons=[['−1',()=>v=(v+25)%26],['+1',()=>v=(v+1)%26]]
 }else if(id==='2_4'||(i==='4'&&id!=='4_2')||(i==='1'&&!['1_2','1_9'].includes(id))){
 const situations={
 '1_12':['طالبين بيحاولوا يحجزوا آخر مكان في سكشن.','Concurrency Control','Backup','Catalog','التحكم في التزامن بينظّم العمليات المتداخلة. الاسترجاع بعد عطل ووصف الجداول مش هيحلّوا السباق.'],
 '1_11':['مين مسؤول عن منح الصلاحيات ومتابعة تشغيل القاعدة؟','DBA','End User','Designer','المصمم بيحدّد البنية، والمستخدم بينفّذ شغله، وإدارة الوصول والتشغيل مسؤولية مدير القاعدة.'],
 '1_8':['الفهرس اتغير والتطبيق والجداول زي ما هما. ده مثال لإيه؟','Physical','Logical','External View','التغيير عند مستوى التخزين. لو عدّلنا المخطط المفاهيمي وحافظنا على الواجهات يبقى منطقي.'],
 '1_3':['المستخدم بيكلم API والخادم الوسيط بيتصل بالقاعدة. كام طبقة منطقية؟','3','2','1','الواجهة ومنطق التطبيق وإدارة البيانات تلات أدوار منفصلة.'],
 '1_10':['الطالب بيسجل في مقررات كتير، والمقرر بيقبَل أكتر من طالب. نوع العلاقة؟','M:N','1:N','1:1','من الطرفين الحد الأقصى أكتر من واحد. الدرجة تخص واقعة التسجيل.'],
 '1_1':['المفتاح المركّب الوحيد رقم الطالب ورقم المادة. اسم الطالب غير مفتاح وبيعتمد على رقمه بس. أول صورة بعد 1NF بتفشل؟','2NF','3NF','BCNF','الاسم معتمد على جزء من المفتاح. افصل بيانات الطالب عن تسجيل المقرر.'],
 '2_4':['الموقع شغّال والدرجات صحيحة، لكن كل طالب يقدر يشوف درجات زملائه.','Confidentiality','Integrity','Availability','الضرر في مين شاف البيانات، وبالتالي السرية.'],
 '4_5':['أكبر تحدّي في المشروع مخاطر تقنية جديدة وعايز تقيّمها في كل دورة.','Spiral','Waterfall','Code and Fix','النموذج الحلزوني بيحط تحليل المخاطر في كل دورة.'],
 '4_3':['فريق بيشتغل في دورات قصيرة ثابتة، له Product Owner وبيعمل Sprint Review.','Scrum','Waterfall','Code and Fix','الأدوار وأحداث مراجعة الزيادة في نهاية الدورة من سمات Scrum.'],
 '4_4':['عمود المراجعة فيه ٣ مهام وحد الشغل الجاري ٣. تعمل إيه؟','ساعد في إنهاء مراجعة','ضيف مهمة رابعة','ابدأ شغل أكتر','إنهاء مهمة بيفتح سعة من غير ما تتجاوز حد WIP أو تزود التكدّس.'],
 '4_0':['المطلوب نقل البرنامج من نظام تشغيل لآخر بأقل تغييرات.','Portability','Integrity','Reliability','قابلية النقل بتقيس سهولة التكيّف مع بيئة تشغيل مختلفة.'],
 '4_1':['التسجيل مسموح من ١٢ إلى ١٨ ساعة شاملة. اختار أحسن اختبار للحدود.','11,12,13,17,18,19','14,15,16','12,18','جرّب عند كل حد وتحته وفوقه مباشرة عشان تكتشف خطأ المقارنة.']
 };
 let [question,right,b,c,why]=situations[id];if(!j){a=shuf([right,b,c]);j=1}
 title='قرارك في الموقف ده؟';t='<p>'+question+'</p><output>'+(v?(v===right?'صح ✓ ':'جرّب تاني. ')+why:'')+'</output>';buttons=a.map(x=>[x,()=>v=x])
 }else
 if(i==='0'){
  let lifo=id==='0_0',tree=id==='0_1',front=id==='0_3';title=tree?'ترتيب زيارة شجرة البحث':lifo?'جرّب الـStack':front?'الإضافة في مقدمة القائمة':id==='0_2'?'جرّب الـQueue':'تحريك المؤشر في مصفوفة';
  if(tree){let orders=[[5,2,8],[2,5,8],[2,8,5]];t='<div dir="ltr">'+cells([5])+'<div style="text-align:center">↙　　 ↘</div>'+cells([2,8])+'</div><output>'+'<bdi dir="ltr">'+orders[j].join(' → ')+'</bdi>'+'</output>';buttons=['Preorder','Inorder','Postorder'].map((x,k)=>[x,()=>j=k])}
  else if(id==='0_4'){t=cells(a,(x,k)=>k===j)+'<output dir="ltr">p = arr + '+j+' &nbsp; → &nbsp; *p = '+a[j]+'</output>';buttons=[['السابق',()=>j=Math.max(0,j-1)],['التالي',()=>j=Math.min(2,j+1)],['(*p)++',()=>a[j]++]]}
  else{t=cells(a,(x,k)=>k===(lifo?a.length-1:0))+'<output>'+(v?'خرج '+v+' · ':'')+(a.length?'العنصر الملوّن هيخرج الأول':'فاضي دلوقتي')+'</output>';buttons=[[lifo?'Push':front?'Add head':'Enqueue',()=>{if(a.length>=8)return toast('السعة التجريبية ٨ عناصر');front?a.unshift(seq++):a.push(seq++);v=0}],[lifo?'Pop':front?'Delete head':'Dequeue',()=>{if(!a.length)return toast('مفيش عناصر');v=lifo?a.pop():a.shift()}]]}
 }else if(i==='3'){
 title='معمل المنطق · غيّر المدخلات';const x=(v>>1)&1,y=v&1;
 t='<output dir="ltr">A = '+x+'　 B = '+y+'</output>'+cells(['AND '+(x&y),'OR '+(x|y),'XOR '+(x^y)])+'<output>خرج مفكّك الترميز المفعّل</output>'+cells(['D0','D1','D2','D3'],(_,k)=>k===v);
 buttons=[['تغيير A',()=>v^=2],['تغيير B',()=>v^=1]]
 }else if(i==='1'){
 title='إيه اللي هيتغيّر في النتيجة؟';
 const rows=[['Mona',90],['Omar',55],['Ali',74]];
 t='<pre>'+['SELECT * FROM Student;','SELECT * FROM Student WHERE grade >= 60;','SELECT name FROM Student;'][j]+'</pre><output>'+rows.filter(x=>j!==1||x[1]>=60).map(x=>cells(j===2?x.slice(0,1):x)).join('')+'</output>';
 buttons=['كل الجدول','اختيار الصفوف','إسقاط الأعمدة'].map((x,k)=>[x,()=>j=k])
 }else if(i==='2'){
 title='جرّب XOR بنفسك';let bit=n=>n.toString(2).padStart(4,'0');
 t='<output dir="ltr">'+bit(v)+' ⊕ 0110 = '+bit(v^6)+'</output>'+cells(bit(v).split(''),x=>x==='1');buttons=[8,4,2,1].map((x,k)=>['Bit '+(3-k),()=>v^=x])
 }else if(i==='4'){
 title='لو إنت المسؤول، تختار إيه؟';
 t='<p>نظام رواتب لازم نقدر نرجع فيه للقديم فورًا، والميزانية تسمح بتشغيل نظامين.</p><output>'+['اختار طريقة الانتقال','التشغيل المباشر بيوقف القديم، فمش الأنسب هنا.','مظبوط. التشغيل المتوازي بيتيح مقارنة النتائج والرجوع للقديم، بتكلفة أعلى.','المرحلي مناسب للتقسيم لوحدات لكنه لا يضمن تشغيل النظامين كاملين.'][j]+'</output>';buttons=['Direct','Parallel','Phased'].map((x,k)=>[x,()=>j=k+1])
 }else{
 title='غيّر القيمة وشوف أثرها';let min=1,max=6,caption='',out='';
 if(id==='5_0'){max=12;caption='زمن الانتظار بالساعات، المعدّل 0.5 لكل ساعة';out='P(X > '+(v||1)+') = '+Math.exp(-.5*(v||1)).toFixed(4)}
 else if(['5_1','5_3'].includes(id)){min=0;caption='عدد مرات ظهور الصورة في ٦ رميات مستقلة لعملة عادلة';out='P(X = '+v+') = '+[1,6,15,20,15,6,1][v]+' / 64'}
 else if(id==='5_7'){min=2;max=10;caption='عدد الأشخاص اللي هنختار منهم اتنين';let n=v||2;out='P(n,2) = '+n*(n-1)+'   •   C(n,2) = '+n*(n-1)/2}
 else if(id==='5_2'){min=0;max=10;caption='حد التكامل بالأعشار مع كثافة f(x) = 2x على [0, 1]';out='F('+(v/10)+') = '+(v*v/100)}
 else if(id==='5_4'){max=99;caption='نسبة الوارد من المصنع الأول بالمئة. العيوب ٤٪ في الأول و١٪ في الثاني.';let p=(v||1)/100;out='P(A | defect) = '+(p*.04/(p*.04+(1-p)*.01)).toFixed(4)}
 else{caption='زهر عادل. غيّر الحد الأعلى للنتيجة'+(id==='5_5'?' بشرط إنها زوجية':'');let n=v||1;out='P(X ≤ '+n+(id==='5_5'?' | even) = '+Math.floor(n/2)+' / 3':') = '+n+' / 6');t=cells([1,2,3,4,5,6],x=>x<=n&&(id!=='5_5'||x%2===0))}
 t+='<p>'+caption+' · '+(v||min)+'</p><input aria-label="قيمة التجربة" type="range" min="'+min+'" max="'+max+'" value="'+(v||min)+'"><output dir="ltr">'+out+'</output>'
 }
 el.innerHTML='<h3>'+title+'</h3>'+t+'<div class="pair" dir="ltr">'+buttons.map(([x])=>'<button>'+x+'</button>').join('')+'</div>';
 el.querySelectorAll('button').forEach((b,k)=>b.onclick=()=>{buttons[k][1]();draw()});let input=el.querySelector('input');if(input)input.onchange=()=>{v=+input.value;draw();el.querySelector('input').focus()}
 };draw()
}
function normalize(s){return s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065fـ]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')}
function search(){
 let s=normalize($('#search input').value.trim()),a=[];
 for(const [i,[ar,en]] of subjects.entries())if(normalize(ar+' '+en).includes(s))a.push(A('subject/'+i,ar+' · '+en,''));
 if(s)for(const l of lessons){
 let j=l.sections.findIndex(x=>normalize(x.en+' '+x.t+' '+x.body+' '+(x.code||'')).includes(s));
 if(j>=0||normalize(l.title+' '+l.en+' '+l.label+' '+l.intro).includes(s))a.push(A('lesson/'+l.id+(j>=0?'/'+j:''),esc(l.title)+'<small>'+subjects[l.id[0]][0]+' · '+esc(l.sections[j]?.t||l.en)+'</small>',''))
 }
 if(s)for(const [id,t,b] of extras)if(normalize(t+' '+b).includes(s))a.push(A(guides[id]?'extra/'+id:'quiz/1/'+id,t,''));
 $('#matches').innerHTML=a.join('')||'<p class="spaced">ملقيناش نتيجة. جرّب كلمة أقصر بالعربي أو الإنجليزي.</p>'
}
function findOpen(){$('#search input').value='';search();dialog.showModal();$('#search input').focus()}
$('#search input').oninput=search;$('#matches').onclick=e=>{if(e.target.closest('a'))dialog.close()};$('#searchBtn').innerHTML=I('search');$('#searchBtn').onclick=findOpen;$('#theme').onclick=()=>{S.dark=!S.dark;bar();save()};
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();findOpen()}};
let obs;
function render(){
 clearInterval(clock);if(obs)obs.disconnect();dialog.close();
 let [route,k,t]=location.hash.slice(1).split('/');route=route||'home';sub=(byId[k]||/^[0-5]$/.test(k))?k:'all';
 let active=['lesson','subject','extra'].includes(route)?'home':route==='written'?'quiz':route;
 $('#nav').innerHTML=[['home','الرئيسية'],['quiz','بنك الأسئلة'],['cards','البطاقات'],['save','المحفوظات'],['stats','تقدّمي']].map(([icon,name],i)=>{let s=['home','quiz','cards','saved','progress'][i];return A(s,I(icon)+name,active==s?'active':'')}).join('');
 bar();scrollTo(0,0);document.title='مِداد | '+(byId[k]?.title||subjects[k]?.[0]||'الترم الأول');
 if(route==='subject'&&subjects[k])main.innerHTML=subject(k);
 else if(route==='lesson'&&byId[k]){
 let dest=t==='resume'?S.pos[k]:Number(t);
 main.innerHTML=lesson(byId[k]);lab(k);$('textarea').oninput=e=>{S.notes[k]=e.target.value;save()};
 if(Number.isInteger(dest))$('#s'+dest)?.scrollIntoView();
 obs=new IntersectionObserver(entries=>{for(let e of entries)if(e.isIntersecting){S.pos[k]=Number(e.target.id.slice(1));save()}},{rootMargin:'-8% 0px -52% 0px'});
 document.querySelectorAll('article section').forEach(s=>obs.observe(s))
 }
 else if(route==='saved'){let a=lessons.filter(l=>S.saved.includes(l.id));main.innerHTML=crumb('المحفوظات')+head('دروس حفظتها')+(a.length?'<div class="rows">'+a.map(row).join('')+'</div>':empty('اضغط علامة الحفظ جنب أي درس عشان تلاقيه هنا'))}
 else if(route==='progress')main.innerHTML=progress();
 else if(route==='cards')flash(true);
 else if(route==='written')main.innerHTML=written();
 else if(route==='extra'&&guides[k])main.innerHTML=extra(k);
 else if(route==='quiz'){
 mode=t==='exam'?'exam':'practice';source=['wrong','1_6','1_7'].includes(t)?t:'all';count=byId[k]?'all':'10';refreshQ();
 if(sessionStorage.getItem('midadQuiz'))main.insertAdjacentHTML('afterbegin',wrap('<div class="line">فيه محاولة لسه مخلصتش'+B('resumeQuiz()','استكمال','primary')+B("sessionStorage.removeItem(\'midadQuiz\');refreshQ()",'تجاهل')+'</div>','spaced'))
 }else main.innerHTML=home()
}
function resumeQuiz(){run=JSON.parse(sessionStorage.getItem('midadQuiz'));({sub,mode,source}=run);showQ()}
window.onhashchange=render;render()

