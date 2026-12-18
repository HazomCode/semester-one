// Visualization layer: original, data-driven diagrams + interactives.
// A slide/problem carries a `visual` spec; vizHTML(spec, id) renders it.
// Types: concept | flow | compare | table | bars | class | memory |
//        stepper | array | anatomy. No libraries, works offline,
// light/dark via CSS variables, labels are real text (accessible).
'use strict';
const vizSpecs={},vizState={};
const vEsc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Memory cells are tuples [id,label,value,address?,kind?]; arrows [from,to,label?]
function vizCells(zones,arrows,highlight){
 const hl=new Set(highlight||[]);
 return `<div class="vizMem${(zones||[]).length===1?' single':''}" data-arrows='${vEsc(JSON.stringify(arrows||[]))}'>
 <svg class="vizArrows" aria-hidden="true"><defs><marker id="vizHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="vizHeadPath"/></marker></defs></svg>
 ${(zones||[]).map(z=>`<div class="vizZone"><div class="vizZoneName">${vEsc(z.name)}</div>${(z.cells||[]).map(c=>`
  <button type="button" class="vizCell ${c[4]||''}${hl.has(c[0])?' lit':''}" data-cell="${vEsc(c[0])}" onclick="vizCellTap(this)" aria-label="${vEsc(c[1])} = ${vEsc(c[2])}${c[3]?', address '+vEsc(c[3]):''}">
   <span class="vizCellLabel" dir="ltr">${vEsc(c[1])}</span>
   <span class="vizCellValue" dir="ltr">${vEsc(c[2])}</span>
   ${c[3]?`<span class="vizCellAddr" dir="ltr">@ ${vEsc(c[3])}</span>`:''}
  </button>`).join('')}</div>`).join('')}
 </div>`;
}
function vizDrawArrows(scope){
 (scope||document).querySelectorAll('.vizMem').forEach(mem=>{
  const svg=mem.querySelector('.vizArrows');if(!svg)return;
  let arrows=[];try{arrows=JSON.parse(mem.dataset.arrows||'[]')}catch{return}
  const box=mem.getBoundingClientRect();
  svg.setAttribute('viewBox',`0 0 ${Math.max(box.width,1)} ${Math.max(box.height,1)}`);
  svg.querySelectorAll('.vizArrow,.vizArrowLabel').forEach(n=>n.remove());
  const NS='http://www.w3.org/2000/svg';
  arrows.forEach(([from,to,label])=>{
   const a=mem.querySelector(`[data-cell="${CSS.escape(from)}"]`),b=mem.querySelector(`[data-cell="${CSS.escape(to)}"]`);
   if(!a||!b)return;
   const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();
   const y1=ra.top-box.top+ra.height/2,y2=rb.top-box.top+rb.height/2;
   // Start/end on the edges that face each other so arrows never cross cells.
   const dir=(rb.left+rb.width/2)>=(ra.left+ra.width/2)?1:-1;
   const x1=(dir>0?ra.right:ra.left)-box.left;
   const x2=(dir>0?rb.left:rb.right)-box.left;
   const bend=Math.max(22,Math.abs(x2-x1)/2);
   const p=document.createElementNS(NS,'path');
   p.setAttribute('d',`M${x1} ${y1} C ${x1+bend*dir} ${y1}, ${x2-bend*dir} ${y2}, ${x2-3*dir} ${y2}`);
   p.setAttribute('class','vizArrow');p.dataset.from=from;p.dataset.to=to;
   p.setAttribute('marker-end','url(#vizHead)');
   svg.appendChild(p);
   if(label){
    const t=document.createElementNS(NS,'text');
    t.setAttribute('x',(x1+x2)/2);t.setAttribute('y',Math.min(y1,y2)-7);
    t.setAttribute('class','vizArrowLabel');t.setAttribute('text-anchor','middle');
    t.dataset.from=from;t.dataset.to=to;t.textContent=label;
    svg.appendChild(t);
   }
  });
 });
}
function vizCellTap(btn){
 const mem=btn.closest('.vizMem'),id=btn.dataset.cell;
 const was=btn.classList.contains('lit');
 mem.querySelectorAll('.vizCell').forEach(c=>c.classList.remove('lit'));
 mem.querySelectorAll('.vizArrow,.vizArrowLabel').forEach(p=>p.classList.remove('lit'));
 if(was)return;
 btn.classList.add('lit');
 mem.querySelectorAll('.vizArrow,.vizArrowLabel').forEach(p=>{
  if(p.dataset.from===id||p.dataset.to===id){
   p.classList.add('lit');
   const other=p.dataset.from===id?p.dataset.to:p.dataset.from;
   mem.querySelector(`[data-cell="${CSS.escape(other)}"]`)?.classList.add('lit');
  }
 });
}
function vizPick(btn){
 const wrap=btn.closest('.vizPickWrap');
 wrap.querySelectorAll('.vizPick').forEach(b=>{b.classList.remove('lit');b.setAttribute('aria-pressed','false')});
 btn.classList.add('lit');btn.setAttribute('aria-pressed','true');
 const out=wrap.querySelector('.vizDetail');
 if(out&&btn.dataset.detail)out.innerHTML=btn.dataset.detail;
}
function vizStepperHTML(id){
 const spec=vizSpecs[id],i=vizState[id]||0,step=spec.steps[i];
 const code=spec.code.map((line,j)=>`<span class="vizCodeLine${j===step.line?' current':''}">${vEsc(line)||' '}</span>`).join('');
 return `<div class="vizStepCode" dir="ltr" aria-label="Code being traced">${code}</div>
 ${step.zones?vizCells(step.zones,step.arrows,step.highlight):''}
 ${step.array?vizArrayInner(step.array):''}
 <p class="vizStepNote" dir="rtl" lang="ar" aria-live="polite">${vEsc(step.note||'')}</p>
 ${step.output?`<div class="vizOutput" dir="ltr">output&nbsp; <b>${vEsc(step.output)}</b></div>`:''}
 <div class="vizControls">
  <button type="button" onclick="vizStep('${id}',-1)" ${i===0?'disabled':''} aria-label="Previous step">← Prev</button>
  <span class="vizStepCount" aria-live="polite">Step ${i+1} / ${spec.steps.length}</span>
  <span class="vizDots">${spec.steps.map((_,j)=>`<i class="${j===i?'on':''}"></i>`).join('')}</span>
  <button type="button" class="primary" onclick="vizStep('${id}',1)" ${i===spec.steps.length-1?'disabled':''} aria-label="Next step">Next →</button>
 </div>`;
}
function vizStep(id,dir){
 const spec=vizSpecs[id];if(!spec)return;
 vizState[id]=Math.min(spec.steps.length-1,Math.max(0,(vizState[id]||0)+dir));
 const host=document.getElementById('viz-'+id);
 if(host){host.querySelector('.vizBody').innerHTML=vizStepperHTML(id);vizDrawArrows(host)}
}
function vizArrayInner(a){
 const ptrs=a.pointers||[];
 return `<div class="vizArrayWrap"><div class="vizArrayName" dir="ltr">${vEsc(a.name||'a')}</div>
 <div class="vizArray" role="group" aria-label="Array ${vEsc(a.name||'a')}">
 ${a.cells.map((v,j)=>{
  const here=ptrs.filter(p=>p[1]===j).map(p=>p[0]);
  return `<button type="button" class="vizArrCell${(a.highlight||[]).includes(j)?' lit':''}" data-detail="${vEsc(a.name||'a')}[${j}] = ${vEsc(v)} &nbsp;·&nbsp; *(${vEsc(a.name||'a')}+${j}) = ${vEsc(v)}" onclick="vizPick(this)" aria-pressed="${(a.highlight||[]).includes(j)}">
   <span class="vizPtrs" dir="ltr">${here.map(h=>vEsc(h)+' ↓').join(' ')||'&nbsp;'}</span>
   <span class="vizArrVal" dir="ltr">${vEsc(v)}</span>
   <span class="vizArrIdx" dir="ltr">[${j}]</span></button>`;
 }).join('')}
 </div>
 ${(a.exprs||[]).length?`<div class="vizExprs" dir="ltr">${a.exprs.map(e=>`<code>${vEsc(e)}</code>`).join('')}</div>`:''}
 <p class="vizDetail" dir="ltr" aria-live="polite">${vEsc(a.detail||'Tap a cell · دوس على أي خانة')}</p></div>`;
}
const vizRenderers={
 concept:s=>`<div class="vizPickWrap"><div class="vizCenter" dir="auto">${vEsc(s.center)}</div>
  <div class="vizNodes">${s.nodes.map(n=>`<button type="button" class="vizPick vizNode" data-detail="${vEsc(n[2]||n[1]||'')}" onclick="vizPick(this)" aria-pressed="false"><b dir="auto">${vEsc(n[0])}</b>${n[1]?`<span dir="auto">${vEsc(n[1])}</span>`:''}</button>`).join('')}</div>
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap a card · دوس على أي كارت')}</p></div>`,
 flow:s=>`<div class="vizPickWrap"><div class="vizFlow">${s.steps.map((st,j)=>`${j?'<span class="vizFlowArrow" aria-hidden="true">→</span>':''}<button type="button" class="vizPick vizFlowStep${j===0?' lit':''}" data-detail="${vEsc(st[2]||st[1]||'')}" onclick="vizPick(this)" aria-pressed="${j===0}"><i>${j+1}</i><b dir="auto">${vEsc(st[0])}</b>${st[1]?`<span dir="auto">${vEsc(st[1])}</span>`:''}</button>`).join('')}</div>
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.steps[0][2]||s.steps[0][1]||'')}</p></div>`,
 compare:s=>`<div class="vizPickWrap"><div class="vizCompare">${[s.left,s.right].map((p,j)=>`
  <button type="button" class="vizPick vizPanel${j===0?' lit':''}" data-detail="${vEsc(p.detail||'')}" onclick="vizPick(this)" aria-pressed="${j===0}">
   <b class="vizPanelTitle" dir="auto">${vEsc(p.t)}</b>
   ${(p.items||[]).map(x=>`<span class="vizPanelItem" dir="auto">${vEsc(x)}</span>`).join('')}
   ${p.code?`<code class="vizPanelCode" dir="ltr">${vEsc(p.code)}</code>`:''}
  </button>`).join('<span class="vizVs" aria-hidden="true">vs</span>')}</div>
  ${s.verdict?`<div class="vizVerdict" dir="auto">${vEsc(s.verdict)}</div>`:''}
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.left.detail||'')}</p></div>`,
 table:s=>`<div class="vizTableWrap"><table class="vizTable"><thead><tr>${s.cols.map(c=>`<th dir="auto">${vEsc(c)}</th>`).join('')}</tr></thead>
  <tbody>${s.rows.map(r=>`<tr>${r.map(c=>`<td dir="auto">${vEsc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
 bars:s=>{const max=s.max||Math.max(...s.items.map(x=>x[1]));
  return `<div class="vizPickWrap"><div class="vizBars">${s.items.map(([label,val,detail])=>`
   <button type="button" class="vizPick vizBar" data-detail="${vEsc(detail||label+': '+val)}" onclick="vizPick(this)" aria-pressed="false">
    <span class="vizBarLabel" dir="auto">${vEsc(label)}</span>
    <span class="vizBarTrack"><i style="width:${Math.max(2,Math.round(val*100/max))}%"></i></span>
    <b class="vizBarVal" dir="ltr">${vEsc(s.fmt?val.toLocaleString('en-US'):val)}</b>
   </button>`).join('')}</div>
   <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap a bar · دوس على أي شريط')}</p></div>`},
 class:s=>`<div class="vizClassWrap">
  <div class="vizBlueprint" role="img" aria-label="Class ${vEsc(s.name)}: private ${(s.priv||[]).join(', ')}; public ${(s.pub||[]).join(', ')}">
   <div class="vizClassName" dir="ltr">class ${vEsc(s.name)}</div>
   ${(s.pub||[]).length?`<div class="vizCompartment pub"><span class="vizCompTag">public · مفتوح</span>${s.pub.map(m=>`<code dir="ltr">${vEsc(m)}</code>`).join('')}</div>`:''}
   ${(s.priv||[]).length?`<div class="vizCompartment priv"><span class="vizCompTag">private · مقفول</span>${s.priv.map(m=>`<code dir="ltr">${vEsc(m)}</code>`).join('')}</div>`:''}
  </div>
  ${(s.objects||[]).length?`<div class="vizObjects">${s.objects.map(o=>`<div class="vizObject"><b dir="ltr">${vEsc(o[0])}</b>${o.slice(1).map(v=>`<span dir="ltr">${vEsc(v)}</span>`).join('')}</div>`).join('')}</div>`:''}
  ${(s.access||[]).length?`<div class="vizAccess">${s.access.map(([from,to,ok])=>`<div class="vizAccessRow ${ok?'ok':'no'}"><code dir="ltr">${vEsc(from)}</code><span aria-hidden="true">${ok?'✓':'✕'}</span><span dir="auto">${vEsc(to)}</span></div>`).join('')}</div>`:''}
 </div>`,
 memory:s=>vizCells(s.zones,s.arrows,s.highlight)+(s.note?`<p class="vizNote" dir="auto">${vEsc(s.note)}</p>`:''),
 stepper:(s,id)=>vizStepperHTML(id),
 array:s=>`<div class="vizPickWrap">${vizArrayInner(s)}</div>`,
 anatomy:s=>`<div class="vizPickWrap"><div class="vizAnatomy" dir="ltr">${s.parts.map(p=>`
   <button type="button" class="vizPick vizPart" data-detail="${vEsc(p[1])}" onclick="vizPick(this)" aria-pressed="false"><code>${vEsc(p[0])}</code><span dir="auto">${vEsc(p[2]||'')}</span></button>`).join('')}</div>
  ${s.result?`<div class="vizVerdict" dir="auto">${vEsc(s.result)}</div>`:''}
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap a part · دوس على أي جزء')}</p></div>`
};
function vizHTML(spec,id){
 if(!spec||!vizRenderers[spec.type])return '';
 vizSpecs[id]=spec;if(vizState[id]===undefined)vizState[id]=0;
 return `<figure class="viz" id="viz-${id}" data-viz="${spec.type}">
  <figcaption class="vizHead"><span class="vizTitle" dir="auto">${vEsc(spec.title||'Visualize · شوفها بعينك')}</span>${spec.caption?`<span class="vizCaption" dir="rtl" lang="ar">${vEsc(spec.caption)}</span>`:''}</figcaption>
  <div class="vizBody">${vizRenderers[spec.type](spec,id)}</div>
 </figure>`;
}
let vizResizeTimer;
function vizInit(){
 vizDrawArrows(document);
 // Fonts/layout can shift cell positions after first paint; redraw once settled.
 requestAnimationFrame(()=>vizDrawArrows(document));
 if(document.fonts?.ready)document.fonts.ready.then(()=>vizDrawArrows(document));
}
window.addEventListener('resize',()=>{clearTimeout(vizResizeTimer);vizResizeTimer=setTimeout(()=>vizDrawArrows(document),120)},{passive:true});
