// Visualization layer: original, data-driven diagrams + interactives.
// A slide/problem carries a `visual` spec; vizHTML(spec, id) renders it.
// Types: concept | flow | compare | table | bars | class | memory |
//        stepper | array | anatomy | er | schema | kmap | gates |
//        timing | state | venn | tree | chart | cycle | pyramid | board.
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
  svg.querySelectorAll('.vizArrow,.vizArrowLabel,.vizArrowLabelBg').forEach(n=>n.remove());
  const NS='http://www.w3.org/2000/svg';
  // Cell rects (in svg coords) so labels can avoid covering boxes.
  const cellRects=[...mem.querySelectorAll('.vizCell')].map(c=>{
   const r=c.getBoundingClientRect();
   return {x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height};
  });
  const placed=[]; // label rects already positioned
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
                       Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  arrows.forEach(([from,to,label],ai)=>{
   const a=mem.querySelector(`[data-cell="${CSS.escape(from)}"]`),b=mem.querySelector(`[data-cell="${CSS.escape(to)}"]`);
   if(!a||!b)return;
   const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();
   const y1=ra.top-box.top+ra.height/2,y2=rb.top-box.top+rb.height/2;
   // Start/end on the edges that face each other so arrows never cross cells.
   const dir=(rb.left+rb.width/2)>=(ra.left+ra.width/2)?1:-1;
   const x1=(dir>0?ra.right:ra.left)-box.left;
   const x2=(dir>0?rb.left:rb.right)-box.left;
   const bend=Math.max(26,Math.abs(x2-x1)/2);
   const p=document.createElementNS(NS,'path');
   p.setAttribute('d',`M${x1} ${y1} C ${x1+bend*dir} ${y1}, ${x2-bend*dir} ${y2}, ${x2-3*dir} ${y2}`);
   p.setAttribute('class','vizArrow');p.dataset.from=from;p.dataset.to=to;
   p.setAttribute('marker-end','url(#vizHead)');
   svg.appendChild(p);
   if(label){
    // Shorten very long labels; full meaning stays in the step note.
    const text=label.length>14?label.replace(/->next$/,'→').replace(/next$/,'→'):label;
    const t=document.createElementNS(NS,'text');
    t.setAttribute('class','vizArrowLabel');t.setAttribute('text-anchor','middle');
    t.dataset.from=from;t.dataset.to=to;t.textContent=text;
    svg.appendChild(t);
    const bb=t.getBBox(),w=bb.width+14,h=bb.height+8;
    // Anchor near the curve midpoint, then search offsets for a spot that
    // overlaps neither cells nor previously placed labels.
    const mx=(x1+x2)/2,my=(y1+y2)/2;
    let best=null;
    for(const dy of [-16,22,-34,40,-52,58,-70,76,-92,98]){
     for(const dx of [0,-40,40,-80,80,-130,130,-190,190,-260,260,-340,340]){
      const cand={x:mx+dx-w/2,y:my+dy-h/2,w,h};
      let score=Math.abs(dy)*2+Math.abs(dx);
      for(const r of cellRects)score+=overlap(cand,r)*20;
      for(const r of placed)score+=overlap(cand,r)*40;
      if(cand.x<2)score+=(2-cand.x)*6;
      if(cand.x+w>box.width-2)score+=(cand.x+w-box.width+2)*6;
      if(!best||score<best.score)best={...cand,score};
     }
    }
    placed.push(best);
    const bg=document.createElementNS(NS,'rect');
    bg.setAttribute('x',best.x);bg.setAttribute('y',best.y);
    bg.setAttribute('width',w);bg.setAttribute('height',h);bg.setAttribute('rx',h/2);
    bg.setAttribute('class','vizArrowLabelBg');bg.dataset.from=from;bg.dataset.to=to;
    svg.insertBefore(bg,t);
    t.setAttribute('x',best.x+w/2);
    t.setAttribute('y',best.y+h/2);
    t.setAttribute('dominant-baseline','central');
   }
  });
 });
}
function vizCellTap(btn){
 const mem=btn.closest('.vizMem'),id=btn.dataset.cell;
 const was=btn.classList.contains('lit');
 mem.querySelectorAll('.vizCell').forEach(c=>c.classList.remove('lit'));
 mem.querySelectorAll('.vizArrow,.vizArrowLabel,.vizArrowLabelBg').forEach(p=>p.classList.remove('lit'));
 if(was)return;
 btn.classList.add('lit');
 mem.querySelectorAll('.vizArrow,.vizArrowLabel,.vizArrowLabelBg').forEach(p=>{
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
// Relation/result table: {name?,cols,rows,hlRows?,hlCols?,dimRows?}
function vizTableInner(t){
 const hlR=new Set(t.hlRows||[]),hlC=new Set(t.hlCols||[]),dim=new Set(t.dimRows||[]);
 return `<div class="vizRelTable">${t.name?`<div class="vizRelName" dir="ltr">${vEsc(t.name)}</div>`:''}
 <div class="vizTableWrap"><table class="vizTable vizData"><thead><tr>${t.cols.map((c,j)=>`<th dir="auto" class="${hlC.has(j)?'hl':''}">${vEsc(c)}</th>`).join('')}</tr></thead>
 <tbody>${t.rows.map((r,i)=>`<tr class="${hlR.has(i)?'hl':''}${dim.has(i)?' dim':''}">${r.map((c,j)=>`<td dir="auto" class="${hlC.has(j)?'hl':''}">${vEsc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
}
function vizStepperHTML(id){
 const spec=vizSpecs[id],i=Math.min(vizState[id]||0,spec.steps.length-1),step=spec.steps[i];vizState[id]=i;
 const code=spec.code.map((line,j)=>`<span class="vizCodeLine${j===step.line?' current':''}">${vEsc(line)||' '}</span>`).join('');
 return `<div class="vizStepCode" dir="ltr" aria-label="Code being traced">${code}</div>
 ${step.zones?vizCells(step.zones,step.arrows,step.highlight):''}
 ${step.array?vizArrayInner(step.array):''}
 ${step.table?vizTableInner(step.table):''}
 ${step.tables?step.tables.map(vizTableInner).join(''):''}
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

// --- Logic Design components: K-map, gates, timing, state ---
const vizGroupColors=['#0e7c66','#b45309','#6d28d9','#be185d','#0369a1','#a16207'];
function vizKmapInner(s){
 const groups=s.groups||[];
 const cellGroups={};
 groups.forEach((g,gi)=>(g.cells||[]).forEach(([r,c])=>{(cellGroups[r+','+c]=cellGroups[r+','+c]||[]).push(gi)}));
 const head=`<tr><th class="vizKCorner" dir="ltr">${vEsc(s.rowVar||'')}\\${vEsc(s.colVars||'')}</th>${(s.colLabels||[]).map(c=>`<th dir="ltr">${vEsc(c)}</th>`).join('')}</tr>`;
 const body=(s.cells||[]).map((row,r)=>`<tr><th dir="ltr">${vEsc((s.rowLabels||[])[r]??r)}</th>${row.map((v,c)=>{
  const gs=cellGroups[r+','+c]||[];
  const shadows=gs.map((gi,k)=>`inset 0 0 0 ${3+k*3}px ${vizGroupColors[gi%6]}`).join(',');
  const detail=`${s.rowVar||'row'}=${(s.rowLabels||[])[r]??r} · ${s.colVars||'col'}=${(s.colLabels||[])[c]??c} → ${v}${gs.length?' · group: '+gs.map(gi=>groups[gi].label).join(' + '):''}`;
  return `<td><button type="button" class="vizPick vizKCell v${v==='d'?'d':v}${gs.length?' grouped':''}" ${shadows?`style="box-shadow:${shadows}"`:''} data-detail="${vEsc(detail)}" onclick="vizPick(this)" aria-pressed="false" aria-label="${vEsc(detail)}">${vEsc(v)}</button></td>`;
 }).join('')}</tr>`).join('');
 const legend=groups.length?`<div class="vizKLegend">${groups.map((g,gi)=>`<span class="vizKPill" style="border-color:${vizGroupColors[gi%6]};color:${vizGroupColors[gi%6]}" dir="ltr">${vEsc(g.label)}</span>`).join('')}</div>`:'';
 return `<div class="vizPickWrap"><div class="vizTableWrap"><table class="vizKmap" dir="ltr"><thead>${head}</thead><tbody>${body}</tbody></table></div>${legend}
 <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap a cell · دوس على أي خانة')}</p></div>`;
}
function vizGateShape(kind,x,y){
 // gate body 46x40 centered at x,y; input pins at x-23, output at x+23(+bubble)
 const bubble=['NAND','NOR','XNOR','NOT'].includes(kind)?`<circle cx="${x+27}" cy="${y}" r="4.5" class="vizGateBody"/>`:'';
 let body='';
 if(kind==='AND'||kind==='NAND')body=`<path d="M${x-23} ${y-20} H${x} A20 20 0 0 1 ${x} ${y+20} H${x-23} Z" class="vizGateBody"/>`;
 else if(kind==='OR'||kind==='NOR'||kind==='XOR'||kind==='XNOR'){
  body=`<path d="M${x-23} ${y-20} Q${x-8} ${y} ${x-23} ${y+20} Q${x+8} ${y+14} ${x+23} ${y} Q${x+8} ${y-14} ${x-23} ${y-20} Z" class="vizGateBody"/>`;
  if(kind==='XOR'||kind==='XNOR')body+=`<path d="M${x-29} ${y-20} Q${x-14} ${y} ${x-29} ${y+20}" class="vizGateCurve"/>`;
 }
 else if(kind==='NOT')body=`<path d="M${x-20} ${y-18} L${x+23} ${y} L${x-20} ${y+18} Z" class="vizGateBody"/>`;
 return body+bubble;
}
function vizGatesInner(s){
 const gates=s.gates||[],inputs=s.inputs||[];
 const depth={};inputs.forEach(i=>depth[i]=0);
 let changed=true;
 while(changed){changed=false;gates.forEach(g=>{if(depth[g.id]===undefined&&(g.in||[]).every(i=>depth[i]!==undefined)){depth[g.id]=1+Math.max(...(g.in||[0]).map(i=>depth[i]));changed=true}})}
 gates.forEach(g=>{if(depth[g.id]===undefined)depth[g.id]=1});
 const maxD=Math.max(1,...gates.map(g=>depth[g.id]));
 const colX=d=>86+d*158, rowH=72;
 const rows={};const pos={};
 inputs.forEach((inp,i)=>{pos[inp]={x:44,y:44+i*rowH,outX:44}});
 const byDepth={};gates.forEach(g=>{(byDepth[depth[g.id]]=byDepth[depth[g.id]]||[]).push(g)});
 Object.entries(byDepth).forEach(([d,gs])=>gs.forEach((g,i)=>{
  const ys=(g.in||[]).map(inp=>pos[inp]?pos[inp].y:44);
  const want=ys.length?ys.reduce((a,b)=>a+b,0)/ys.length:44+i*rowH;
  pos[g.id]={x:colX(+d),y:Math.max(44,want),outX:colX(+d)+(['NAND','NOR','XNOR','NOT'].includes(g.kind)?32:23)};
 }));
 // de-collide same-column gates
 Object.values(byDepth).forEach(gs=>{gs.sort((a,b)=>pos[a.id].y-pos[b.id].y);for(let i=1;i<gs.length;i++){const p=pos[gs[i].id],q=pos[gs[i-1].id];if(p.y-q.y<rowH)p.y=q.y+rowH}});
 const maxY=Math.max(88,...Object.values(pos).map(p=>p.y+44));
 const W=colX(maxD)+118,H=maxY+18;
 let wires='',shapes='',labels='';
 inputs.forEach(inp=>{labels+=`<text x="40" y="${pos[inp].y+5}" text-anchor="end" class="vizGateLabel">${vEsc(inp)}</text><circle cx="44" cy="${pos[inp].y}" r="3" class="vizGateDot"/>`});
 gates.forEach(g=>{
  const p=pos[g.id],ins=g.in||[];
  ins.forEach((inp,k)=>{
   const src=pos[inp];if(!src)return;
   const ty=ins.length===1?p.y:p.y-11+k*(22/(ins.length-1||1));
   const tx=p.x-(g.kind==='NOT'?20:23)-(g.kind==='XOR'||g.kind==='XNOR'?6:0);
   const midX=Math.max(src.outX+14,(src.outX+tx)/2);
   wires+=`<path d="M${src.outX} ${src.y} H${midX} V${ty} H${tx}" class="vizWire"/>`;
  });
  shapes+=vizGateShape(g.kind,p.x,p.y);
  labels+=`<text x="${p.x}" y="${p.y+36}" text-anchor="middle" class="vizGateSub">${vEsc(g.label||g.kind)}</text>`;
 });
 const outSrc=pos[s.outputFrom];
 if(outSrc){wires+=`<path d="M${outSrc.outX} ${outSrc.y} H${W-58}" class="vizWire"/>`;
  labels+=`<text x="${W-50}" y="${outSrc.y+5}" class="vizGateLabel">${vEsc(s.output||'F')}</text>`}
 return `<div class="vizTableWrap"><svg class="vizGates" viewBox="0 0 ${W} ${H}" role="img" aria-label="Logic circuit: ${vEsc(gates.map(g=>g.kind+' '+(g.label||'')).join(', '))} → ${vEsc(s.output||'F')}">${wires}${shapes}${labels}</svg></div>${s.detail?`<p class="vizNote" dir="auto">${vEsc(s.detail)}</p>`:''}`;
}
function vizTimingInner(s){
 const sigs=s.signals||[],ticks=Math.max(...sigs.map(x=>(x.wave||'').length),1);
 const x0=Math.max(76,Math.max(...sigs.map(x=>(x.name||'').length))*10+24),tw=Math.max(26,Math.min(44,520/ticks)),rowH=52,W=x0+ticks*tw+16,H=sigs.length*rowH+26;
 let out='';
 for(let t=0;t<=ticks;t++)out+=`<line x1="${x0+t*tw}" y1="8" x2="${x0+t*tw}" y2="${H-18}" class="vizTick"/>`;
 sigs.forEach((sig,r)=>{
  const yTop=14+r*rowH,yBot=yTop+26;
  out+=`<text x="${x0-10}" y="${(yTop+yBot)/2+5}" text-anchor="end" class="vizGateLabel">${vEsc(sig.name)}</text>`;
  let d='',prev=null;
  [...(sig.wave||'')].forEach((ch,t)=>{
   const y=ch==='1'?yTop:ch==='0'?yBot:(yTop+yBot)/2;
   if(prev===null)d+=`M${x0+t*tw} ${y}`;
   else{if(y!==prev)d+=` V${y}`; }
   d+=` H${x0+(t+1)*tw}`;prev=y;
  });
  out+=`<path d="${d}" class="vizWave"/>`;
 });
 return `<div class="vizTableWrap"><svg class="vizTiming" viewBox="0 0 ${W} ${H}" role="img" aria-label="Timing diagram: ${vEsc(sigs.map(x=>x.name).join(', '))}">${out}</svg></div>${s.detail?`<p class="vizNote" dir="auto">${vEsc(s.detail)}</p>`:''}`;
}
function vizStateInner(s){
 const states=s.states||[],n=Math.max(states.length,1);
 const cols=Math.min(n,4),rows=Math.ceil(n/cols),cw=168,ch=118,W=cols*cw+20,H=rows*ch+16,pos={};
 states.forEach((st,i)=>{pos[st.id]={x:10+(i%cols)*cw+cw/2,y:8+Math.floor(i/cols)*ch+ch/2}});
 let arrows='',circles='';
 (s.transitions||[]).forEach((tr,ti)=>{
  const a=pos[tr.from],b=pos[tr.to];if(!a||!b)return;
  const label=tr.label||'';
  if(tr.from===tr.to){
   arrows+=`<path d="M${a.x-16} ${a.y-30} C ${a.x-34} ${a.y-74}, ${a.x+34} ${a.y-74}, ${a.x+16} ${a.y-30}" class="vizWire" marker-end="url(#vizHead)"/>`;
   if(label)arrows+=`<text x="${a.x}" y="${a.y-72}" text-anchor="middle" class="vizStateLabel">${vEsc(label)}</text>`;
  }else{
   const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
   const bend=(ti%2?1:-1)*Math.min(30,len/5);
   const mx=(a.x+b.x)/2-uy*bend,my=(a.y+b.y)/2+ux*bend;
   arrows+=`<path d="M${a.x+ux*34} ${a.y+uy*34} Q${mx} ${my} ${b.x-ux*38} ${b.y-uy*38}" class="vizWire" marker-end="url(#vizHead)"/>`;
   if(label)arrows+=`<text x="${mx}" y="${my-6}" text-anchor="middle" class="vizStateLabel">${vEsc(label)}</text>`;
  }
 });
 states.forEach(st=>{const p=pos[st.id];
  circles+=`<circle cx="${p.x}" cy="${p.y}" r="33" class="vizStateCircle"/><text x="${p.x}" y="${p.y+5}" text-anchor="middle" class="vizGateLabel">${vEsc(st.label||st.id)}</text>`});
 return `<div class="vizTableWrap"><svg class="vizState" viewBox="0 0 ${W} ${H}" role="img" aria-label="State diagram: ${vEsc(states.map(x=>x.label||x.id).join(', '))}"><defs><marker id="vizHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="vizHeadPath"/></marker></defs>${arrows}${circles}</svg></div>${s.detail?`<p class="vizNote" dir="auto">${vEsc(s.detail)}</p>`:''}`;
}
// --- Statistics components: Venn, probability tree, PMF/density chart ---
function vizVennInner(s){
 const t=(x,y,txt,cls)=>txt===undefined||txt===null||txt===''?'':`<text x="${x}" y="${y}" text-anchor="middle" class="${cls||'vizVennVal'}">${vEsc(txt)}</text>`;
 return `<div class="vizTableWrap"><svg class="vizVenn" viewBox="0 0 520 300" role="img" aria-label="Venn diagram: ${vEsc(s.aLabel||'A')} and ${vEsc(s.bLabel||'B')}">
 <rect x="14" y="14" width="492" height="272" rx="14" class="vizVennBox"/>
 <text x="36" y="42" class="vizVennSet">S</text>
 <circle cx="195" cy="152" r="104" class="vizVennA"/>
 <circle cx="325" cy="152" r="104" class="vizVennB"/>
 ${t(122,66,s.aLabel||'A','vizVennSet')}${t(398,66,s.bLabel||'B','vizVennSet')}
 ${t(138,158,s.onlyA)}${t(260,158,s.both)}${t(382,158,s.onlyB)}
 ${s.outside!==undefined?t(462,268,s.outside,'vizVennOut'):''}
</svg></div>${s.detail?`<p class="vizNote" dir="auto">${vEsc(s.detail)}</p>`:''}`;
}
function vizTreeInner(s){
 return `<div class="vizTree">
  ${s.root?`<div class="vizTreeRoot" dir="auto">${vEsc(s.root)}</div>`:''}
  <div class="vizTreeBranches">${(s.branches||[]).map(b=>`
   <div class="vizTreeBranch">
    <div class="vizTreeHead"><b dir="auto">${vEsc(b.label)}</b>${b.p?`<span class="vizTreeP" dir="ltr">${vEsc(b.p)}</span>`:''}</div>
    ${(b.children||[]).map(c=>`<div class="vizTreeChild">
      <span dir="auto">${vEsc(c.label)}</span>${c.p?`<span class="vizTreeP" dir="ltr">${vEsc(c.p)}</span>`:''}
      ${c.result?`<b class="vizTreeResult" dir="ltr">${vEsc(c.result)}</b>`:''}
     </div>`).join('')}
   </div>`).join('')}
  </div>
 </div>${s.detail?`<p class="vizNote" dir="auto">${vEsc(s.detail)}</p>`:''}`;
}
function vizChartInner(s){
 const W=560,H=320,L=58,R=18,T=26,B=48,pw=W-L-R,ph=H-T-B;
 const fmt=v=>{const n=+v;return Math.abs(n)>=100?String(Math.round(n)):String(+n.toFixed(3))};
 let body='',xTicks=[],yMax=0;
 if(s.kind==='pmf'||s.bars){
  const bars=s.bars||[];yMax=Math.max(...bars.map(b=>+b[1]),0.01)*1.18;
  const slot=pw/Math.max(bars.length,1),bw=Math.min(64,slot*0.62);
  body=bars.map((b,i)=>{const v=+b[1],h=ph*v/yMax,x=L+slot*i+(slot-bw)/2,y=T+ph-h;
   xTicks.push([L+slot*i+slot/2,b[0]]);
   return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4" class="vizChartBar"/><text x="${(L+slot*i+slot/2).toFixed(1)}" y="${(y-7).toFixed(1)}" text-anchor="middle" class="vizChartVal">${fmt(v)}</text>`}).join('');
 }else{
  const pts=(s.points||[]).map(p=>[+p[0],+p[1]]);
  const xs=pts.map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs);
  yMax=Math.max(...pts.map(p=>p[1]),0.01)*1.15;
  const X=v=>L+pw*(v-x0)/((x1-x0)||1),Y=v=>T+ph-ph*v/yMax;
  const interp=x=>{for(let i=1;i<pts.length;i++){if(x<=pts[i][0]){const[a,b]=[pts[i-1],pts[i]];return a[1]+(b[1]-a[1])*(x-a[0])/((b[0]-a[0])||1)}}return pts[pts.length-1][1]};
  if(s.shade){const[a,b]=s.shade.map(Number);
   const seg=[[a,interp(a)],...pts.filter(p=>p[0]>a&&p[0]<b),[b,interp(b)]];
   body+=`<path d="M${X(a).toFixed(1)} ${Y(0)} ${seg.map(p=>`L${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ')} L${X(b).toFixed(1)} ${Y(0)} Z" class="vizChartShade"/>`;}
  body+=`<polyline points="${pts.map(p=>`${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}" class="vizChartLine"/>`;
  body+=pts.filter((_,i)=>i%Math.ceil(pts.length/7)===0||i===pts.length-1).map(p=>`<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3.2" class="vizChartDot"/>`).join('');
  xTicks=[[X(x0),fmt(x0)],[X((x0+x1)/2),fmt((x0+x1)/2)],[X(x1),fmt(x1)]];
 }
 const grid=[0,0.5,1].map(f=>{const y=T+ph-ph*f;return `<line x1="${L}" y1="${y}" x2="${W-R}" y2="${y}" class="vizTick"/><text x="${L-8}" y="${y+4}" text-anchor="end" class="vizChartAxis">${fmt(yMax*f/1.0*(f===1?1:1))}</text>`}).join('');
 return `<div class="vizTableWrap"><svg class="vizChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart: ${vEsc(s.title||'distribution')}">
 ${grid}${body}
 <line x1="${L}" y1="${T+ph}" x2="${W-R}" y2="${T+ph}" class="vizChartBase"/>
 ${xTicks.map(([x,lab])=>`<text x="${(+x).toFixed(1)}" y="${T+ph+22}" text-anchor="middle" class="vizChartAxis">${vEsc(lab)}</text>`).join('')}
 ${s.yLabel?`<text x="${L+2}" y="${T-10}" text-anchor="start" class="vizChartAxisLab">${vEsc(s.yLabel)}</text>`:''}
 ${s.xLabel?`<text x="${W-R}" y="${H-6}" text-anchor="end" class="vizChartAxisLab">${vEsc(s.xLabel)}</text>`:''}
</svg></div>${s.note?`<p class="vizNote" dir="auto">${vEsc(s.note)}</p>`:''}`;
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
 table:s=>vizTableInner(s)+(s.note?`<p class="vizNote" dir="auto">${vEsc(s.note)}</p>`:''),
 er:s=>`<div class="vizPickWrap"><div class="vizER">${(s.entities||[]).map(e=>`
   <div class="vizEntity${e.weak?' weak':''}" role="group" aria-label="Entity ${vEsc(e.name)}${e.weak?', weak entity':''}">
    <div class="vizEntityName" dir="ltr">${vEsc(e.name)}${e.weak?'<span class="vizWeakTag">weak</span>':''}</div>
    <div class="vizAttrs">${(e.attrs||[]).map(a=>{
      const at=typeof a==='string'?{n:a}:a,kind=at.kind||'normal';
      const tag={key:'PK',partial:'partial key',derived:'derived',multi:'multivalued',composite:'composite'}[kind];
      return `<button type="button" class="vizPick vizAttr ${kind}" data-detail="${vEsc(at.detail||at.n+(tag?' — '+tag:''))}" onclick="vizPick(this)" aria-pressed="false"><span dir="ltr">${vEsc(at.n)}</span>${tag?`<i>${tag}</i>`:''}</button>`;
    }).join('')}</div>
   </div>`).join('')}</div>
  ${(s.rels||[]).length?`<div class="vizRels">${s.rels.map(r=>`
   <button type="button" class="vizPick vizRel" data-detail="${vEsc(r.detail||r.name)}" onclick="vizPick(this)" aria-pressed="false">
    <span class="vizRelEnd" dir="ltr">${vEsc(r.a)}${r.aPart?`<i>${vEsc(r.aPart)}</i>`:''}</span>
    <span class="vizRelLine" aria-hidden="true"></span>
    <span class="vizRelDiamond" dir="ltr">${vEsc(r.name)}</span>
    <span class="vizRelLine" aria-hidden="true"></span>
    <span class="vizRelEnd" dir="ltr">${vEsc(r.b)}${r.bPart?`<i>${vEsc(r.bPart)}</i>`:''}</span>
    ${r.card?`<b class="vizCard" dir="ltr">${vEsc(r.card)}</b>`:''}
    ${(r.attrs||[]).length?`<span class="vizRelAttrs" dir="ltr">${r.attrs.map(vEsc).join(' · ')}</span>`:''}
   </button>`).join('')}</div>`:''}
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap an attribute or relationship · دوس على أي أتريبيوت أو علاقة')}</p></div>`,
 schema:s=>`<div class="vizPickWrap"><div class="vizSchema">${(s.tables||[]).map(t=>`
   <div class="vizSchemaTable" role="group" aria-label="Table ${vEsc(t.name)}">
    <div class="vizSchemaName" dir="ltr">${vEsc(t.name)}</div>
    ${(t.cols||t.attrs||[]).map(c=>{
      let col=typeof c==='string'?{n:c}:c;
      if(typeof c==='string'){
       const m=c.match(/^(.*?)\s+—\s+(PK|FK)(?:\s*->\s*(.+))?$/);
       if(m)col={n:m[1],pk:m[2]==='PK',fk:m[2]==='FK',ref:m[3]};
      }
      if((t.pk||[]).includes(col.n))col={...col,pk:true};
      const badges=[col.pk?'PK':null,col.fk?'FK':null].filter(Boolean);
      const detail=col.detail||col.n+(col.pk?' — primary key':'')+(col.fk?' — foreign key'+(col.ref?' → '+col.ref:''):'')+(col.type?' · '+col.type:'');
      return `<button type="button" class="vizPick vizSchemaCol${col.pk?' pk':''}${col.fk?' fk':''}" data-detail="${vEsc(detail)}" onclick="vizPick(this)" aria-pressed="false">
       <span dir="ltr">${vEsc(col.n)}</span>${col.type?`<span class="vizColType" dir="ltr">${vEsc(col.type)}</span>`:''}
       ${badges.map(b=>`<b class="vizKeyBadge ${b.toLowerCase()}">${b}</b>`).join('')}
       ${col.ref?`<span class="vizRef" dir="ltr">→ ${vEsc(col.ref)}</span>`:''}
      </button>`;
    }).join('')}
   </div>`).join('')}</div>
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap a column · دوس على أي عمود')}</p></div>`,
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
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.detail||'Tap a part · دوس على أي جزء')}</p></div>`,
 kmap:s=>vizKmapInner(s),
 gates:s=>vizGatesInner(s),
 timing:s=>vizTimingInner(s),
 state:s=>vizStateInner(s),
 venn:s=>vizVennInner(s),
 tree:s=>vizTreeInner(s),
 chart:s=>vizChartInner(s),
 cycle:s=>`<div class="vizPickWrap">${s.center?`<div class="vizCenter" dir="auto">↻ ${vEsc(s.center)}</div>`:''}<div class="vizFlow">${s.steps.map((st,j)=>`${j?'<span class="vizFlowArrow" aria-hidden="true">→</span>':''}<button type="button" class="vizPick vizFlowStep${j===0?' lit':''}" data-detail="${vEsc(st[2]||st[1]||'')}" onclick="vizPick(this)" aria-pressed="${j===0}"><i>${j+1}</i><b dir="auto">${vEsc(st[0])}</b>${st[1]?`<span dir="auto">${vEsc(st[1])}</span>`:''}</button>`).join('')}<span class="vizFlowArrow vizLoopBack" aria-hidden="true">↩</span></div>
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.steps[0][2]||s.steps[0][1]||'')}</p></div>`,
 pyramid:s=>`<div class="vizPickWrap"><div class="vizPyramid">${s.levels.map((lv,j)=>{const w=s.levels.length>1?42+Math.round(58*j/(s.levels.length-1)):100;return `<button type="button" class="vizPick vizPyrLevel${j===s.levels.length-1?' lit':''}" style="width:${w}%" data-detail="${vEsc(lv[1]||lv[0])}" onclick="vizPick(this)" aria-pressed="${j===s.levels.length-1}"><b dir="auto">${vEsc(lv[0])}</b>${lv[2]?`<span dir="auto">${vEsc(lv[2])}</span>`:''}</button>`}).join('')}</div>
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.levels[s.levels.length-1][1]||'')}</p></div>`,
 board:s=>`<div class="vizPickWrap"><div class="vizBoard">${s.cols.map((c,j)=>`<button type="button" class="vizPick vizBoardCol${j===0?' lit':''}" data-detail="${vEsc(c[2]||c[0])}" onclick="vizPick(this)" aria-pressed="${j===0}"><b class="vizBoardHead" dir="auto">${vEsc(c[0])}</b>${(c[1]||[]).map(card=>`<span class="vizBoardCard" dir="auto">${vEsc(card)}</span>`).join('')}</button>`).join('')}</div>
  <p class="vizDetail" dir="auto" aria-live="polite">${vEsc(s.cols[0][2]||'')}</p></div>`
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
