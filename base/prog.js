/* ============ S&C programme ============ */
const r25=w=>Math.round(w/2.5)*2.5;
function footOn(){return activeInj().some(i=>/foot|ankle|achilles|calf/i.test(i.area+' '+i.name))}
function progDay(){const P=S.prog,W=S.plan&&S.plan.weeks[P.week-1];return W?W.days[P.day]:null}
function itemView(it){if(it.foot&&footOn())return Object.assign({},it,{n:it.foot.n,rx:it.foot.rx,swapped:it.n});return it}
function mainPlan(lift){
  const P=S.prog,M=S.plan.main[P.week],tm=P.tm[lift],low=(readiness(today())??70)<55,f=low?.9:1;
  const w=p=>r25(tm*p/100*f);
  const warm=M.warm.map(([p,r])=>({p,r,w:w(p)}));
  const work=M.sets.map(s=>s[1]===0?{kind:'max',p:s[0],w:w(s[0]),r:s[2],min:s[2],aim:s[3]}:{kind:'work',p:s[0],w:w(s[0]),r:s[1]});
  const jok=low?[]:M.jokers.map(([p,r])=>({kind:'joker',p,w:w(p),r}));
  const back=M.back?Array.from({length:M.back[1]},()=>({kind:'back',p:M.back[0],w:w(M.back[0]),r:M.back[2]})):[];
  return {M,warm,work,jok,back,low,tm};
}
function curItem(k){const G=S.cur;G.items[k]=G.items[k]||{sets:[],done:false};return G.items[k]}
function startSession(){if(!S.cur||S.cur.date!==today())S.cur={date:today(),week:S.prog.week,day:S.prog.day,items:{},start:Date.now()};save()}
function sessionSheet(){
  startSession(); const d=progDay(); if(!d){toast('No programme loaded');return}
  const M=S.plan.main[S.prog.week], foot=footOn();
  let h='<div class="label">Week '+S.prog.week+' · '+M.label+' · cycle '+S.prog.cycle+'</div><h1 style="font-size:28px;margin:6px 0 4px">'+esc(d.name)+'</h1><p class="small" style="margin:0 0 16px">'+esc(M.note)+((readiness(today())??70)<55?' Recovery is low, so main lifts are 10% lighter and no jokers.':'')+'</p>';
  d.items.forEach(raw=>{const it=itemView(raw),c=curItem(raw.k),done=c.done;
    let sub=it.t==='main'?mainSub(raw.lift):it.t==='kg'?kgSub(raw):it.rx;
    if(it.swapped) sub+=' · instead of '+it.swapped;
    h+='<button class="item" data-act="pItem" data-arg="'+raw.k+'" style="opacity:'+(done?.55:1)+'"><span style="width:22px;height:22px;border-radius:50%;flex:none;display:grid;place-items:center;border:1.5px solid '+(done?'#f2f2f2':'#48484d')+';background:'+(done?'#f2f2f2':'none')+';color:#111;font-size:13px">'+(done?'✓':'')+'</span><div style="min-width:0"><div class="t">'+esc(it.n)+'</div><div class="s">'+esc(sub)+'</div></div><span class="go">›</span></button>';});
  const n=Object.values(S.cur.items).filter(x=>x.done).length;
  h+='<button class="pill w" data-act="pFinish" style="margin-top:8px">Finish session · '+n+' / '+d.items.length+'</button><button class="pill full sm" data-act="progSheet" style="margin-top:8px">Change week or day</button>';
  openSheet(h);
}
function mainSub(lift){const m=mainPlan(lift);return m.work.map(s=>fmtW(s.w)+(s.kind==='max'?'×'+s.min+'+':'×'+s.r)).join(' · ')+(m.back.length?' · back-off '+m.back.length+'×'+m.back[0].r+' @ '+fmtW(m.back[0].w):'')}
function lastSets(k){const s=S.sessions.filter(x=>x.sets&&x.sets.some(y=>y.lift===k)).sort((a,b)=>a.date.localeCompare(b.date)).pop();return s?s.sets.filter(y=>y.lift===k):null}
function kgTarget(it){
  const k=it.lift||it.k,ls=lastSets(k),step=it.step||2.5;
  if(!ls) return {w:null,why:'First time: pick a weight. Base remembers it.'};
  let w=Math.max(...ls.map(x=>+x.w));
  if(it.reps==='max'){const tot=ls.reduce((a,x)=>a+x.reps,0);if(tot>=it.goal){w+=step;return{w,why:'Hit '+tot+' reps last time. Up '+step+'.'}}return{w,why:tot+' reps last time. Aim for '+it.goal+'.'}}
  if(ls.some(x=>x.rpe>=10)) return {w:w-step,why:'Last time was all out. Down '+step+'.'};
  if(ls.every(x=>x.reps>=it.reps&&(x.rpe||8)<=8)&&ls.some(x=>(x.rpe||8)<=6)) return {w:w+step,why:'Easy last time. Up '+step+'.'};
  if(ls.every(x=>x.reps>=it.reps&&(x.rpe||8)<=8)) return {w:w+step,why:'All reps done. Up '+step+'.'};
  return {w,why:'Same as last time. Own it.'};
}
function kgSub(it){const t=kgTarget(it);return it.sets+' × '+(it.reps==='max'?'max':it.reps)+(t.w!=null?' · '+fmtW(t.w)+' kg':'')}
let P2=null;
function findItem(k){return progDay().items.find(x=>x.k===k)}
function itemSheet(k){
  const raw=findItem(k),it=itemView(raw),c=curItem(k);
  if(it.t==='fixed'){openSheet('<div class="label">'+(it.swapped?'Swapped for your foot':'Today')+'</div><h1 style="font-size:28px;margin:6px 0">'+esc(it.n)+'</h1><div class="num" style="margin:10px 0 6px">'+esc(it.rx)+'</div>'+(it.swapped?'<p class="small">Instead of '+esc(it.swapped)+' ('+esc(raw.rx)+') while the foot settles.</p>':'')+'<button class="pill w" data-act="pDone" data-arg="'+k+'" style="margin-top:18px">'+(c.done?'Mark not done':'Done')+'</button><button class="pill full sm" data-act="pBack" style="margin-top:8px">Back to session</button>');return}
  if(it.t==='main') return mainSheet(raw);
  return kgSheet(raw);
}
function mainSheet(raw){
  const k=raw.k,c=curItem(k),m=mainPlan(raw.lift),L=S.lifts[raw.lift];
  const seq=m.work.concat(c.jok?m.jok:[]).concat(m.back);
  const i=c.sets.length, maxDone=c.sets[m.work.length-1], maxIdx=m.work.length-1;
  let h='<div class="label">Week '+S.prog.week+' · training max '+fmtW(m.tm)+' kg</div><h1 style="font-size:28px;margin:6px 0 2px">'+esc(L.name)+'</h1>';
  if(m.warm.length) h+='<div class="small" style="margin-bottom:10px">Warm-up: '+m.warm.map(s=>fmtW(s.w)+'×'+s.r).join(' · ')+'</div>'; else h+='<div class="small" style="margin-bottom:10px">Warm-up: bar + 2 easy sets</div>';
  // decision point after max set
  if(i===m.work.length&&c.jok===undefined&&m.jok.length&&maxDone){
    const hit=maxDone.reps>=m.work[maxIdx].min;
    if(hit){h+='<div class="card" style="text-align:center"><div class="num">'+maxDone.reps+' reps at '+fmtW(maxDone.w)+'</div><p class="small">Target hit. Jokers only if the bar was still fast.</p><div class="f2"><button class="pill full" data-act="pJok" data-arg="'+k+'|1">Bar was fast: jokers</button><button class="pill full" data-act="pJok" data-arg="'+k+'|0">Go to back-off</button></div></div><button class="pill full sm" data-act="pBack">Back to session</button>'+mainList(seq,c,m);openSheet(h);return}
    c.jok=false;
  }
  if(i>=seq.length){h+='<div class="card" style="text-align:center"><div class="num">All sets done.</div><p class="small">'+c.sets.map(s=>fmtW(s.w)+'×'+s.reps).join(' · ')+'</p></div><button class="pill w" data-act="pDone" data-arg="'+k+'">Done, back to session</button>'+mainList(seq,c,m);c.done=true;save();openSheet(h);return}
  const s=seq[i]; if(P2==null||P2.k!==k||P2.i!==i)P2={k,i,w:s.w,r:s.r};
  const tag=s.kind==='max'?'Max reps · at least '+s.min+' · aim '+s.aim:s.kind==='joker'?'Joker · stop when bar speed drops':s.kind==='back'?'Back-off':(S.prog.week===4?'Deload · no extra reps':'Working set');
  h+='<div class="between" style="margin-top:8px"><span class="label">Set '+(i+1)+' of '+seq.length+'</span><span class="small">'+s.p+'% of TM</span></div><div class="small">'+tag+'</div>'+
   '<div style="text-align:center;margin:10px 0 0"><span class="big" style="font-size:92px">'+fmtW(P2.w)+'</span><span class="unit">kg</span></div>'+ruler(P2.w,2.5)+
   '<div class="row" style="justify-content:center;gap:10px;margin:6px 0 14px"><button class="pill sm" data-act="p2w" data-arg="-2.5">− 2.5</button><button class="pill sm" data-act="p2w" data-arg="2.5">+ 2.5</button></div>'+
   '<div class="stepper"><button data-act="p2r" data-arg="-1" aria-label="Fewer reps">−</button><div style="text-align:center"><span class="dot" style="font-size:48px">'+P2.r+'</span><div class="small">reps done</div></div><button data-act="p2r" data-arg="1" aria-label="More reps">+</button></div>'+
   '<div id="restBox" hidden style="text-align:center;margin:14px 0"><div class="label">Rest</div><div class="big" style="font-size:64px" id="restN"></div><div class="row" style="justify-content:center;gap:8px;margin-top:8px"><button class="pill sm" data-act="restAdj" data-arg="-15">15 less</button><button class="pill sm" data-act="restAdj" data-arg="15">15 more</button><button class="pill sm" data-act="restSkip">Skip</button></div></div>'+
   '<div id="logBox" style="margin-top:14px"><button class="pill w" data-act="p2log" data-arg="'+k+'">Log set '+(i+1)+'</button></div><button class="pill full sm" data-act="pBack" style="margin-top:8px">Back to session</button>'+mainList(seq,c,m);
  openSheet(h);
}
function mainList(seq,c,m){return '<div class="card list" style="margin-top:14px">'+seq.map((s,j)=>{const d=c.sets[j];return '<div><span class="small">'+(s.kind==='max'?'Max':s.kind==='joker'?'Joker':s.kind==='back'?'Back-off':'Set')+' · '+s.p+'%</span><span style="'+(d?'':'color:var(--faint)')+'">'+(d?fmtW(d.w)+' × '+d.reps+' ✓':fmtW(s.w)+' × '+(s.kind==='max'?s.min+'+':s.r))+'</span></div>'}).join('')+'</div>'}
function kgSheet(raw){
  const k=raw.k,c=curItem(k),it=raw,t=kgTarget(it),lid=it.lift||k,L=S.lifts[lid];
  const i=c.sets.length, n=it.sets;
  if(P2==null||P2.k!==k||P2.i!==i){const prev=c.sets[i-1];P2={k,i,w:prev?prev.w:(t.w!=null?t.w:(L&&L.added?0:20)),r:it.reps==='max'?(prev?prev.reps:12):it.reps}}
  let h='<div class="label">'+(it.note?esc(it.note):'Today')+'</div><h1 style="font-size:28px;margin:6px 0 2px">'+esc(it.n)+'</h1><div class="small">'+esc(t.why)+'</div>';
  if(i>=n){c.done=true;save();h+='<div class="card" style="text-align:center;margin-top:14px"><div class="num">All '+n+' sets done.</div><p class="small">'+c.sets.map(s=>fmtW(s.w)+'×'+s.reps).join(' · ')+(it.goal?' · '+c.sets.reduce((a,s)=>a+s.reps,0)+' of '+it.goal+' reps':'')+'</p></div><button class="pill w" data-act="pBack">Back to session</button>';openSheet(h);return}
  h+='<div class="between" style="margin-top:12px"><span class="label">Set '+(i+1)+' of '+n+'</span><span class="small">'+(it.reps==='max'?'max reps':it.reps+' reps')+'</span></div>'+
   '<div style="text-align:center;margin:10px 0 0"><span class="big" style="font-size:88px">'+fmtW(P2.w)+'</span><span class="unit">kg'+(L&&L.added?' added':'')+'</span></div>'+
   '<div class="row" style="justify-content:center;gap:10px;margin:10px 0 14px"><button class="pill sm" data-act="p2w" data-arg="-2.5">− 2.5</button><button class="pill sm" data-act="p2w" data-arg="2.5">+ 2.5</button></div>'+
   '<div class="stepper"><button data-act="p2r" data-arg="-1" aria-label="Fewer reps">−</button><div style="text-align:center"><span class="dot" style="font-size:48px">'+P2.r+'</span><div class="small">reps</div></div><button data-act="p2r" data-arg="1" aria-label="More reps">+</button></div>'+
   '<div id="rpeBox" hidden style="margin-top:14px"><div class="label" style="margin-bottom:8px">How was that set?</div><div class="f3"><button class="pill full" data-act="p2rpe" data-arg="'+k+'|6">Easy</button><button class="pill full" data-act="p2rpe" data-arg="'+k+'|8">About right</button><button class="pill full" data-act="p2rpe" data-arg="'+k+'|10">All out</button></div></div>'+
   '<div id="restBox" hidden style="text-align:center;margin:14px 0"><div class="label">Rest</div><div class="big" style="font-size:64px" id="restN"></div><div class="row" style="justify-content:center;gap:8px;margin-top:8px"><button class="pill sm" data-act="restAdj" data-arg="-15">15 less</button><button class="pill sm" data-act="restAdj" data-arg="15">15 more</button><button class="pill sm" data-act="restSkip">Skip</button></div></div>'+
   '<div id="logBox" style="margin-top:14px"><button class="pill w" data-act="p2ask">Log set '+(i+1)+'</button></div><button class="pill full sm" data-act="pBack" style="margin-top:8px">Back to session</button>';
  openSheet(h);
}
function runRest(sec,after){const rb=$('#restBox'),lb=$('#logBox');if(!rb)return;rb.hidden=false;if(lb)lb.hidden=true;let left=sec;
  const upd=()=>{const n=$('#restN');if(!n){stopRest();return}n.textContent=Math.floor(left/60)+':'+pad(left%60);if(left<=0){stopRest();rb.hidden=true;if(lb)lb.hidden=false;if(navigator.vibrate)navigator.vibrate(200)}left--};
  stopRest();upd();restT=setInterval(upd,1000);ACT._rest=n=>{left=Math.max(0,left+n)};ACT._skip=()=>{left=0;upd()}}
Object.assign(ACT,{
  openGym:()=>{if(S.plan&&S.plan.weeks)sessionSheet();else gymSheet()},
  pItem:k=>{P2=null;itemSheet(k)},
  pBack:()=>{stopRest();sessionSheet()},
  pDone:k=>{const c=curItem(k);c.done=!c.done;save();sessionSheet()},
  pJok:a=>{const[k,v]=a.split('|');curItem(k).jok=v==='1';save();P2=null;mainSheet(findItem(k))},
  p2w:n=>{P2.w=Math.max(0,P2.w+ +n);const raw=findItem(P2.k);raw.t==='main'?mainSheet(raw):kgSheet(raw)},
  p2r:n=>{P2.r=Math.max(0,P2.r+ +n);const raw=findItem(P2.k);raw.t==='main'?mainSheet(raw):kgSheet(raw)},
  p2log:k=>{const raw=findItem(k),c=curItem(k),m=mainPlan(raw.lift),seq=m.work.concat(c.jok?m.jok:[]).concat(m.back),s=seq[c.sets.length];
    c.sets.push({w:P2.w,reps:P2.r,rpe:s.kind==='max'?9:s.kind==='joker'?9.5:7,kind:s.kind});
    if(s.kind==='max'&&P2.r<s.min){S.prog.missed[raw.lift]=true;toast('Under the minimum. Training max drops 10% next cycle.')}
    save();P2=null;mainSheet(raw);runRest(s.kind==='back'?150:210)},
  p2ask:()=>{$('#logBox').hidden=true;$('#rpeBox').hidden=false},
  p2rpe:a=>{const[k,v]=a.split('|');const raw=findItem(k),c=curItem(k);c.sets.push({w:P2.w,reps:P2.r,rpe:+v});save();const last=c.sets.length>=raw.sets;P2=null;kgSheet(raw);if(!last)runRest(raw.reps==='max'?180:120)},
  restSkip:()=>ACT._skip&&ACT._skip(),
  pFinish:()=>{const G=S.cur,d=progDay();if(!G)return closeSheet();const sets=[];
    d.items.forEach(raw=>{const c=G.items[raw.k];if(!c)return;const lid=raw.lift||raw.k;
      (c.sets||[]).forEach(x=>sets.push({lift:lid,w:x.w,reps:x.reps,rpe:x.rpe}));
      if(raw.t==='kg'&&!S.lifts[lid]&&c.sets&&c.sets.length){const e=Math.max(...c.sets.map(x=>x.w*(1+(x.reps+Math.max(0,10-(x.rpe||8)))/30)));S.lifts[lid]={name:raw.n,e1rm:r1(e)||20,step:raw.step||2.5,acc:true}}});
    const fixedDone=d.items.filter(r=>r.t==='fixed'&&G.items[r.k]&&G.items[r.k].done).length;
    if(!sets.length&&!fixedDone){toast('Nothing logged yet');return}
    S.sessions.push({id:uid(),date:G.date,kind:'gym',title:'W'+G.week+' '+d.name.split(' ·')[0],sets,min:null,fixedDone,prog:{week:G.week,day:G.day}});
    updMax(sets.filter(x=>S.lifts[x.lift]&&!S.lifts[x.lift].acc));
    const P=S.prog;P.day++;if(P.day>2){P.day=0;P.week++;if(P.week>4){P.week=1;P.cycle++;['squat','bench'].forEach(l=>{P.tm[l]=P.missed[l]?r25(P.tm[l]*.9):P.tm[l]+S.plan.tmAdd[l]});P.missed={};toast('New cycle. Training max: squat '+fmtW(P.tm.squat)+', bench '+fmtW(P.tm.bench))}}
    S.cur=null;save();closeSheet();render();if(!toast.t||1)toast('Session saved. Next: week '+P.week+', '+S.plan.weeks[P.week-1].days[P.day].name.split(' ·')[0]+'.')},
  progSheet:()=>{const P=S.prog;openSheet('<h1 style="font-size:26px;margin-top:0">Programme</h1><div class="small" style="margin-bottom:14px">'+esc(S.plan.name)+'</div><div class="label" style="margin-bottom:8px">Week</div><div class="chips" style="margin-bottom:14px">'+[1,2,3,4].map(w=>'<button class="chip '+(P.week===w?'on':'')+'" data-act="pWeek" data-arg="'+w+'">'+w+' · '+S.plan.main[w].label+'</button>').join('')+'</div><div class="label" style="margin-bottom:8px">Next day</div><div class="chips" style="margin-bottom:18px">'+[0,1,2].map(d=>'<button class="chip '+(P.day===d?'on':'')+'" data-act="pDay" data-arg="'+d+'">Day '+(d+1)+'</button>').join('')+'</div><div class="f2"><div class="field"><label>Squat 1RM (kg)</label><input id="q1" inputmode="decimal" value="'+r1(P.tm.squat/.9)+'"></div><div class="field"><label>Bench 1RM (kg)</label><input id="b1" inputmode="decimal" value="'+r1(P.tm.bench/.9)+'"></div></div><div class="small faint" style="margin:-4px 0 14px">Training max = 90% of your 1RM. Now: squat '+fmtW(P.tm.squat)+', bench '+fmtW(P.tm.bench)+'. Cycle '+P.cycle+'.</div><button class="pill w" data-act="pSave">Save</button>')},
  pWeek:w=>{S.prog.week=+w;S.cur=null;save();ACT.progSheet()},
  pDay:d=>{S.prog.day=+d;S.cur=null;save();ACT.progSheet()},
  pSave:()=>{const r=$('#sheetBody'),q=parseFloat(val(r,'q1')),b=parseFloat(val(r,'b1'));if(q)S.prog.tm.squat=r1(q*.9);if(b)S.prog.tm.bench=r1(b*.9);save();closeSheet();render();toast('Saved')},
  planSheet:()=>ACT.progSheet(),
});

