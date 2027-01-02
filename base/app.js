/* ============ storage ============ */
const KEY='base1', SEEDV=6;
const $=s=>document.querySelector(s);
let S=load();
function load(){try{return JSON.parse(localStorage.getItem(KEY))||null}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function blank(){return {seedV:0,profile:{},lifts:{},injuries:[],checkins:{},health:{},sessions:[],food:{},repeats:[
  {name:'Greek yogurt + honey',p:20,c:25,f:5,kcal:230},{name:'Protein shake',p:25,c:5,f:2,kcal:140},{name:'Mimosa protein milk',p:20,c:12,f:2,kcal:150},
  {name:'Chicken, rice, veg',p:45,c:80,f:12,kcal:620},{name:'4 eggs on toast',p:30,c:30,f:22,kcal:440},{name:'Fruit pouch',p:0,c:20,f:0,kcal:85}],
  routines:{},targets:{prehab:3,mental:4,film:2,skills:4},plan:null,bevel:{},gps:[],pos:[],matches:[],isak:[],teamDays:{},cal:{c:1,m:1},pickedLift:'bench'}}
async function boot(){
  if(!S) S=blank();
  if((S.seedV||0)<SEEDV){
    try{const r=await fetch('seed.json',{cache:'no-store'});const d=await r.json();
      S.profile=Object.assign({sleepNeed:480,wake:'06:00'},d.profile,S.profile);
      const keep={};Object.entries(S.lifts||{}).forEach(([k,v])=>{if(k!=='boxsquat'&&!d.lifts[k])keep[k]=v});
      S.lifts=Object.assign({},d.lifts,keep);
      if(!S.injuries.length) S.injuries=d.injuries;
      ['bevel','bevelPrior','gps','pos','matches','isak','teamDays'].forEach(k=>S[k]=d[k]);
      if((S.seedV||0)<2){S.plan=d.program; if(!S.prog) S.prog=Object.assign({missed:{}},d.prog); S.cur=null;}
      if(d.zepp) Object.entries(d.zepp).forEach(([dt,v])=>{const h=S.health[dt]=S.health[dt]||{};Object.entries(v).forEach(([k,x])=>{if(h[k]==null)h[k]=x});h.src=h.src||'zepp'});
      if(!S.profile.restHR||S.profile.restHR===50) S.profile.restHR=d.profile.restHR;
      S.tests=S.tests||{}; if(d.tests) Object.entries(d.tests).forEach(([k,v])=>{if(!S.tests[k])S.tests[k]=v}); S.matchLog=S.matchLog||[];
      if(d.zoneImport&&!(S.zoneImport||[]).length) S.zoneImport=d.zoneImport; if(d.zoneRef) S.zoneRef=d.zoneRef;
      S.seedV=SEEDV; save();
    }catch(e){}
  }
  S.profile=Object.assign({bw:80,maxHR:195,restHR:50,proteinG:160,kcal:3000,sleepNeed:480,wake:'06:00'},S.profile);
  S.tests=S.tests||{};S.matchLog=S.matchLog||[];if(S.testT&&typeof TESTS!=='undefined')TESTS.forEach(t=>{if(S.testT[t.id])t.t=S.testT[t.id]});
  render(); maybeMorning();
}

/* ============ dates ============ */
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date());
const addD=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const diffD=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const niceD=s=>{const d=new Date(s+'T12:00');return DOW[d.getDay()]+', '+MON[d.getMonth()]+' '+d.getDate()};
const weekStart=s=>{const d=new Date(s+'T12:00');const k=(d.getDay()+6)%7;return addD(s,-k)};
const hm=min=>{if(min==null||isNaN(min))return '–';min=Math.round(min);return Math.floor(min/60)+':'+pad(min%60)};
const r1=x=>Math.round(x*10)/10, r0=x=>Math.round(x);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ============ load model (Bevel method) ============ */
function trimp(min,hr,rpe){
  const P=S.profile; let x;
  if(hr) x=(hr-P.restHR)/(P.maxHR-P.restHR); else if(rpe) x=.3+.058*rpe; else return 0;
  x=Math.max(0,Math.min(1,x)); return min*x*.64*Math.exp(1.92*x);
}
function liftBase(id){const L=S.lifts[id];return L||{e1rm:100,step:2.5}}
function setLoad(id,w,reps){
  const L=liftBase(id), bw=S.profile.bw;
  const rel=L.added?(bw+ +w)/(bw+L.e1rm):(+w)/L.e1rm;
  return reps*Math.pow(Math.max(0,rel),2)*10;
}
function sessLoads(s){
  let c=0,m=0;
  if(s.min) c=trimp(s.min,s.avgHR,s.rpe);
  (s.sets||[]).forEach(x=>m+=setLoad(x.lift,x.w,x.reps));
  return {c,m};
}
function dayRaw(d){
  let c=0,m=0,any=false;
  S.sessions.filter(s=>s.date===d).forEach(s=>{const l=sessLoads(s);c+=l.c;m+=l.m;any=true});
  if(S.health[d]) any=true;
  return {c,m,any};
}
function handover(){
  const ds=S.sessions.map(s=>s.date).concat(Object.keys(S.health)).sort();
  const lb=Object.keys(S.bevel).sort().pop();
  return lb?addD(lb,1):(ds[0]||'9999-12-31');
}
const memo={};
function L7(kind,d){
  const k=kind+d; if(k in memo) return memo[k];
  if(d===today()&&!dayRaw(d).any&&d>=handover()) return memo[k]=L7(kind,addD(d,-1));
  let v=null; const H=handover();
  if(d<H){ const b=S.bevel[d]; v=b&&b[kind]!=null?b[kind]:null; }
  else{ let sum=0,n=0; for(let i=0;i<7;i++){const x=addD(d,-i); if(x<H){const b=S.bevel[x]; if(b&&b[kind]!=null){sum+=b[kind];n++} continue} const r=dayRaw(x); sum+=r[kind]; n++;}
    v=n?sum/n*(kind==='c'?S.cal.c:S.cal.m):null;
    if(kind==='c'||kind==='m'){ let seen=false; for(let i=0;i<7;i++){const x=addD(d,-i); if(x<H?S.bevel[x]:dayRaw(x).any) seen=true} if(!seen) v=null; }
  }
  return memo[k]=v;
}
function fitnessRaw(kind,d){const pr=S.bevelPrior,H=handover();let s=0,n=0;for(let i=0;i<42;i++){const x=addD(d,-i);let v=L7(kind,x);if(v==null&&pr&&x<H)v=pr[kind];if(v!=null){s+=v;n++}}return n?s/n:null}
function fitness(kind,d){const k='F'+kind+d;if(k in memo)return memo[k];const f=fitnessRaw(kind,d),pr=S.bevelPrior;let o=0;
  if(pr&&f!=null&&d>=pr.date){const w=Math.max(0,1-diffD(pr.date,d)/42);if(w>0){const f0=fitnessRaw(kind,pr.date);if(f0!=null)o=(pr[kind]-f0)*w}}
  return memo[k]=f==null?null:f+o}
const BAND={c:[.8,1.3],m:[.7,1.5]};
function loadState(kind,d){
  const v=L7(kind,d), f=fitness(kind,d);
  if(v==null||f==null) return {v,f,lo:null,hi:null,st:'No data',cls:'faint'};
  const B=BAND[kind]||BAND.c, lo=f*B[0], hi=f*B[1], r=v/f;
  let st,cls; if(r<B[0]){st='Detraining';cls='warn'} else if(r<1){st='Maintaining';cls=''} else if(r<=B[1]){st='Productive';cls='ok'} else {st='Overreaching';cls='bad'}
  return {v,f,lo,hi,r,st,cls};
}

/* ============ health, readiness ============ */
function baseline(key,d,n=14){const xs=[];for(let i=1;i<=n;i++){const h=S.health[addD(d,-i)];if(h&&h[key]!=null)xs.push(+h[key])}return xs.length>=3?xs.reduce((a,b)=>a+b,0)/xs.length:null}
function readiness(d){
  const h=S.health[d]||{}, feel=S.checkins[d]; let sc=70, parts=0;
  if(h.sleepMin){sc+=Math.max(-15,Math.min(12,(h.sleepMin-S.profile.sleepNeed)/5));parts++}
  const hb=baseline('hrv',d); if(h.hrv&&hb){sc+=Math.max(-15,Math.min(15,(h.hrv/hb-1)*100));parts++}
  const rb=baseline('rhr',d); if(h.rhr&&rb){sc-=Math.max(-8,Math.min(10,(h.rhr-rb)*2));parts++}
  if(feel){sc+=(feel-6)*3.5;parts++}
  const lc=loadState('c',d); if(lc.r>1.3){sc-=6}
  return parts?Math.max(1,Math.min(99,Math.round(sc))):null;
}
function nextMatch(d){return S.matches.filter(m=>m.date>=d).sort((a,b)=>a.date.localeCompare(b.date))[0]}
function lastMatch(d){return S.matches.filter(m=>m.date<d).sort((a,b)=>b.date.localeCompare(a.date))[0]}
function activeInj(){return S.injuries.filter(i=>i.active)}
function dayPlan(d){
  const nm=nextMatch(d), lm=lastMatch(d), md=nm?diffD(d,nm.date):99, since=lm?diffD(lm.date,d):99;
  const team=S.teamDays[d], inj=activeInj(), rd=readiness(d), foot=inj.some(i=>/foot|ankle|achilles|calf/i.test(i.area+i.name));
  const it=[];
  if(md===0) it.push({t:'Match day',s:nm.opp,k:'match'});
  else if(since===1) it.push({t:'Recovery',s:'Bike 20 min easy, mobility, sleep early',k:'rec'});
  if(since>=1&&since<=3&&lm&&!(S.matchLog||[]).some(x=>x.date===lm.date)) it.push({t:'Log the match',s:'Minutes, 3 that worked, 3 to fix, coach notes',k:'matchlog'});
  else if(md===1) it.push({t:'Captain\u2019s run',s:'Short and sharp. No gym.',k:'light'});
  if(team==='lus') it.push({t:'Team training',s:'Lusitanos',k:'team'});
  if(team==='rest') it.push({t:'Rest day',s:'Walk, stretch, eat well',k:'rest'});
  if(md>2&&since>1&&team!=='rest'){
    it.push({t:'Start lifting',s:planToday(d),k:'gym'});
  }
  try{const Z=zonePlan(d);if(Z.top&&md>1&&since>1) it.push({t:Z.top.t,s:Z.top.s,k:'cardio'})}catch(e){}
  return {it,md,nm,rd,foot};
}
function planToday(d){
  const p=S.plan; if(!p||!p.weeks) return 'Bench, squat, weighted chin-up';
  const P=S.prog, day=p.weeks[P.week-1].days[P.day]; return 'Week '+P.week+' · '+day.name;
}
function headline(d){
  const P=dayPlan(d), rd=P.rd;
  if(P.md===0) return ['Match day.','Fuel early, warm up long. You\u2019ve done the work.'];
  const first=P.it[0], after=P.foot?'ride.':'run.';
  let b='Check in first.'; if(first){ if(first.k==='gym') b=(rd==null?'Lift':rd>=75?'Push':rd>=55?'Lift':'Lift light')+', then '+(rd!=null&&rd<55?'spin easy.':after); else if(first.k==='rec') b='Recover, move a little.'; else if(first.k==='team') b='Team session, then extras.'; else if(first.k==='rest') b='Rest properly.'; else if(first.k==='light') b='Light. Match tomorrow.';}
  let sub='';
  const lc=loadState('c',d);
  if(rd!=null){ const h=S.health[d], hb=baseline('hrv',d);
    if(h&&h.hrv&&hb) sub='HRV '+(h.hrv>=hb?'is '+r0(h.hrv-hb)+' over':'is '+r0(hb-h.hrv)+' under')+' your usual. ';
    sub+=rd>=75?'Go for the extra rep.':rd>=55?'Nothing has to go up today.':'Weights drop 10% today.';
  } else sub='How do you feel this morning? One tap and the day adapts.';
  if(lc.st==='Overreaching') sub='Cardio load is above your range. '+sub;
  return [b, sub];
}

/* ============ charts ============ */
function bars(vals,{h=90,hiLast=true,max=null,labels=null,goal=null}={}){
  const n=vals.length,W=300,g=3,bw=(W-g*(n-1))/n, mx=max||Math.max(1,...vals.filter(v=>v!=null));
  let s='<svg viewBox="0 0 '+W+' '+(h+(labels?16:0))+'" width="100%" preserveAspectRatio="none" style="display:block">';
  if(goal!=null){const y=h-goal/mx*h;s+='<line x1="0" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="#777" stroke-dasharray="2 4" stroke-width="1"/>'}
  vals.forEach((v,i)=>{const x=i*(bw+g);const bh=v==null?2:Math.max(2,v/mx*h);const last=hiLast&&i===n-1;
    s+='<rect x="'+x+'" y="'+(h-bh)+'" width="'+bw+'" height="'+bh+'" rx="'+Math.min(3,bw/2)+'" fill="'+(v==null?'#242427':last?'#f2f2f2':'#4a4a50')+'"/>';
    if(labels) s+='<text x="'+(x+bw/2)+'" y="'+(h+13)+'" font-size="9" fill="#66666c" text-anchor="middle">'+labels[i]+'</text>'});
  return s+'</svg>';
}
function bandChart(kind,d,days=42){
  const W=300,H=110,xs=[];for(let i=days-1;i>=0;i--){const x=addD(d,-i);const st=loadState(kind,x);xs.push({x,...st})}
  const vals=xs.flatMap(p=>[p.v,p.hi]).filter(v=>v!=null); if(!vals.length) return '<div class="small faint" style="padding:30px 0;text-align:center">No load yet</div>';
  const mx=Math.max(...vals)*1.08, X=i=>i/(days-1)*W, Y=v=>H-v/mx*H;
  let band='',top='',bot='';xs.forEach((p,i)=>{if(p.lo!=null){top+=(top?'L':'M')+X(i)+','+Y(p.hi);}});
  const rev=xs.map((p,i)=>[p,i]).reverse().filter(([p])=>p.lo!=null); rev.forEach(([p,i])=>{bot+='L'+X(i)+','+Y(p.lo)});
  if(top) band='<path d="'+top+bot+'Z" fill="rgba(255,255,255,.07)"/>';
  let line='';xs.forEach((p,i)=>{if(p.v!=null) line+=(line&&xs[i-1]&&xs[i-1].v!=null?'L':'M')+X(i)+','+Y(p.v)});
  const last=xs[xs.length-1];
  return '<svg viewBox="-4 -6 '+(W+8)+' '+(H+24)+'" width="100%" style="display:block">'+band+
    '<path d="'+line+'" fill="none" stroke="#f2f2f2" stroke-width="1.6" stroke-linejoin="round"/>'+
    (last.v!=null?'<circle cx="'+X(days-1)+'" cy="'+Y(last.v)+'" r="3.5" fill="#fff"/>':'')+
    '<text x="0" y="'+(H+16)+'" font-size="9" fill="#66666c">'+niceD(xs[0].x).slice(5)+'</text><text x="'+W+'" y="'+(H+16)+'" font-size="9" fill="#66666c" text-anchor="end">Today</text></svg>';
}
function ruler(w,step){
  let s='<svg class="ruler" viewBox="0 0 300 34" width="100%" preserveAspectRatio="none">';
  for(let i=0;i<=40;i++){const x=i*7.5;const mj=i%5===0;s+='<line x1="'+x+'" x2="'+x+'" y1="'+(mj?6:12)+'" y2="26" stroke="'+(i===20?'#fff':'#48484d')+'" stroke-width="'+(i===20?2:1)+'"/>'}
  return s+'<text x="0" y="34" font-size="8" fill="#66666c">'+fmtW(w-step*4)+'</text><text x="300" y="34" font-size="8" fill="#66666c" text-anchor="end">'+fmtW(w+step*4)+'</text></svg>';
}
const fmtW=w=>(Math.round(w*10)/10).toString();

/* ============ tabs ============ */
let tab='today';
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));render();scrollTo({top:0})});
function render(){
  for(const k in memo) delete memo[k]; if(typeof zpMemo!=='undefined') for(const k in zpMemo) delete zpMemo[k];
  const d=today(); $('#topDate').textContent=niceD(d);
  const m=$('#main'); m.innerHTML='<div class="page">'+({today:vToday,train:vTrain,load:vLoad,recover:vRecover,food:vFood}[tab])(d)+'</div>';
  bind(m);
}
function bind(root){root.querySelectorAll('[data-act]').forEach(el=>el.onclick=e=>{e.stopPropagation();ACT[el.dataset.act](el.dataset.arg,el)})}

/* ---------- TODAY ---------- */
function vToday(d){
  const [h1,sub]=headline(d), P=dayPlan(d), rd=P.rd, feel=S.checkins[d];
  const wc=diffD(d,'2027-10-04');
  let s='<h1>'+esc(h1)+'</h1><p class="lede">'+esc(sub)+'</p>';
  s+='<div class="card"><div class="label" style="margin-bottom:12px">How do you feel this morning?</div><div class="scale10">'+
    [1,2,3,4,5,6,7,8,9,10].map(n=>'<button data-act="feel" data-arg="'+n+'" class="'+(feel===n?'on':'')+'">'+n+'</button>').join('')+'</div>'+
    (feel?'<div class="small" style="margin-top:10px">Saved. Tap another number to change it.</div>':'')+'</div>';
  P.it.forEach(x=>{
    const act=x.k==='matchlog'?'matchNew':x.k==='gym'?'openGym':x.k==='cardio'?'openCardio':x.k==='match'||x.k==='team'?'openRugby':'';
    s+='<button class="item" '+(act?'data-act="'+act+'"':'')+'><div><div class="t">'+esc(x.t)+'</div><div class="s">'+esc(x.s)+'</div></div>'+
      (x.k==='gym'?'<span class="play"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg></span>':'<span class="go">›</span>')+'</button>';
  });
  s+=routinesTodayHtml(d);
  // recovery card
  const hh=S.health[d]; const rows=[];for(let i=13;i>=0;i--)rows.push(readiness(addD(d,-i)));
  s+='<div class="card" style="margin-top:4px"><div class="between"><span class="label">Recovery</span><span class="small">out of 100</span></div>'+
    '<div class="row" style="margin:14px 0 6px;gap:16px"><span class="dot" style="font-size:64px">'+(rd??'--')+'</span><span class="small" style="max-width:20ch">'+
    (rd==null?'Check in and add last night (heart button, top right) to see it.':recoveryNote(d,rd))+'</span></div>'+
    '<div class="between small" style="margin:10px 0 6px"><span>Last 14 days</span></div>'+bars(rows,{h:60})+'</div>';
  // quick stats
  const sl=hh&&hh.sleepMin, pr=foodTotals(d).p, lc=loadState('c',d), lm=loadState('m',d);
  s+='<div class="grid2">'+
    tile('Sleep',sl?hm(sl):'–','',sl?(sl>=S.profile.sleepNeed?'enough':'under '+hm(S.profile.sleepNeed)):'no data','recover')+
    tile('Protein',r0(pr),'of '+S.profile.proteinG+' g',r0(Math.max(0,S.profile.proteinG-pr))+' g to go','food')+
    tile('Cardio load',lc.v!=null?r0(lc.v):'–','',lc.st,'load',lc.cls)+
    tile('Muscle load',lm.v!=null?r0(lm.v):'–','',lm.st,'load',lm.cls)+'</div>';
  s+=zonesCard(d,true);
  // patterns
  s+=patternsCard(d);
  // world cup
  const nm=P.nm;
  s+='<div class="card"><div class="between"><span class="label">World Cup</span><span class="small">Ireland · 4 Oct</span></div><div class="row" style="margin-top:10px;gap:10px"><span class="dot" style="font-size:44px">'+wc+'</span><span class="small">days to go</span></div>'+
    (nm?'<hr><div class="between"><span class="small">Next match</span><span style="font-size:14px">'+esc(nm.opp.split('(')[0])+' · '+(P.md===0?'today':P.md===1?'tomorrow':'in '+P.md+' days')+'</span></div>':'')+'</div>';
  return s;
}
function tile(l,v,u,s,go,cls){return '<button class="tile" style="text-align:left" data-act="go" data-arg="'+go+'"><div class="label">'+l+'</div><div style="margin:8px 0 2px"><span class="num">'+v+'</span>'+(u?'<span class="unit">'+u+'</span>':'')+'</div><div class="small '+(cls||'')+'">'+esc(s)+'</div></button>'}
function recoveryNote(d,rd){
  const xs=[];for(let i=1;i<=7;i++){const v=readiness(addD(d,-i));if(v!=null)xs.push(v)}
  if(!xs.length) return 'Your first score. It gets sharper every morning.';
  const av=xs.reduce((a,b)=>a+b,0)/xs.length;
  return rd>=av?'At or over your usual of the last '+xs.length+' days.':r0(av-rd)+' under your usual. Go lighter.';
}
function pearson(a,b){const n=a.length;if(n<3)return 0;const ma=a.reduce((x,y)=>x+y)/n,mb=b.reduce((x,y)=>x+y)/n;let num=0,da=0,db=0;for(let i=0;i<n;i++){num+=(a[i]-ma)*(b[i]-mb);da+=(a[i]-ma)**2;db+=(b[i]-mb)**2}return da&&db?num/Math.sqrt(da*db):0}
function patternsCard(d){
  const days=Object.keys(S.checkins).sort();
  const need=10;
  if(days.length<need) return '<div class="card"><div class="label">What your good mornings share</div><div class="row" style="margin-top:12px;gap:14px"><span class="dot" style="font-size:38px">'+(need-days.length)+'</span><span class="small">more mornings of check-ins and Base starts finding your patterns. Sleep, bedtime, HRV, load and food all get tested.</span></div></div>';
  const feats=[
    ['sleep',x=>S.health[x]&&S.health[x].sleepMin,'sleep',v=>hm(v)+' of sleep or more'],
    ['bed',x=>{const h=S.health[x];if(!h||!h.bed)return null;const[a,b]=h.bed.split(':').map(Number);let m=a*60+b;if(m<720)m+=1440;return m},'bedtime',v=>'lights out before '+hm(v%1440)],
    ['hrv',x=>S.health[x]&&S.health[x].hrv,'HRV',v=>'HRV of '+r0(v)+' ms or more'],
    ['cload',x=>dayRaw(addD(x,-1)).c,'yesterday\u2019s cardio',v=>'a lighter cardio day before'],
    ['prot',x=>foodTotals(addD(x,-1)).p||null,'protein',v=>r0(v)+' g of protein the day before'],
  ];
  const out=[];
  feats.forEach(([k,f,name,txt])=>{
    const pts=days.map(x=>[f(x),S.checkins[x]]).filter(p=>p[0]!=null&&p[0]!==0); if(pts.length<8) return;
    const r=pearson(pts.map(p=>p[0]),pts.map(p=>p[1])); if(Math.abs(r)<.3) return;
    const sorted=pts.map(p=>p[0]).sort((a,b)=>a-b), med=sorted[Math.floor(sorted.length/2)];
    const hiSide=k==='bed'||k==='cload'?pts.filter(p=>p[0]<med):pts.filter(p=>p[0]>=med), lo=pts.filter(p=>!hiSide.includes(p));
    if(!hiSide.length||!lo.length) return;
    const diff=hiSide.reduce((a,p)=>a+p[1],0)/hiSide.length-lo.reduce((a,p)=>a+p[1],0)/lo.length;
    if(diff>0.4) out.push({diff,txt:'You feel '+r1(diff)+' better after '+txt(med)+'.'});
  });
  out.sort((a,b)=>b.diff-a.diff);
  return '<div class="card"><div class="label">What your good mornings share</div>'+(out.length?out.slice(0,3).map(o=>'<div class="row" style="margin-top:14px;align-items:flex-start"><span class="num" style="font-size:20px;min-width:48px">+'+r1(o.diff)+'</span><span class="small" style="color:var(--tx)">'+esc(o.txt)+'</span></div>').join('')+'<div class="small faint" style="margin-top:12px">These go together. That doesn\u2019t prove one causes the other.</div>':'<div class="small" style="margin-top:10px">No strong pattern yet. Keep checking in.</div>')+'</div>';
}

/* ---------- TRAIN ---------- */
function vTrain(d){
  const ws=weekStart(d); let s='<h1>'+trainHead(d)+'</h1><p class="lede">'+esc(planToday(d))+'</p>';
  const pd=S.plan&&S.plan.weeks?progDay():null;
  if(pd){const M=S.plan.main[S.prog.week];s+='<div class="card"><div class="between"><span class="label">Week '+S.prog.week+' · '+M.label+'</span><span class="small">'+esc(M.note)+'</span></div><div class="list" style="margin-top:6px">'+pd.items.map(r=>{const it=itemView(r),c=S.cur&&S.cur.items[r.k];return '<div><span>'+(c&&c.done?'✓ ':'')+esc(it.n)+'</span><span class="small" style="text-align:right">'+esc(it.t==='main'?mainSub(r.lift).split(' · back')[0]:it.t==='kg'?kgSub(r):it.rx.split(' · ')[0])+'</span></div>'}).join('')+'</div></div>';}
  s+='<button class="pill w" data-act="openGym">'+(S.cur&&S.cur.date===d?'Continue session':'Start lifting')+'</button><div class="grid2" style="margin:10px 0 0"><button class="pill full" data-act="quickGym">Log a past session</button><button class="pill full" data-act="openCardio">Log cardio</button></div>';
  // lifts
  s+='<div class="sect label">Your lifts</div>';
  Object.entries(S.lifts).forEach(([id,L])=>{
    const t=target(id), hist=liftHist(id);
    s+='<button class="item" data-act="liftDetail" data-arg="'+id+'"><div style="min-width:0"><div class="t">'+esc(L.name)+'</div><div class="s">'+(S.prog&&S.prog.tm[id]?'Training max '+fmtW(S.prog.tm[id])+' kg':'Next '+fmtW(t.w)+' kg × '+t.reps)+' · est. max '+(L.added?'+':'')+r0(L.e1rm)+' kg</div></div><span style="margin-left:auto;width:70px">'+bars(hist.slice(-8).map(h=>h.e),{h:26,hiLast:true})+'</span></button>';
  });
  s+='<button class="pill sm" data-act="addLift" style="margin-top:2px">+ Add lift</button> <button class="pill sm" data-act="planSheet">'+(S.plan?'Programme · week '+S.prog.week+', day '+(S.prog.day+1):'Add S&C plan')+'</button>';
  // routines
  s+='<div class="sect label">This week</div><div class="card">';
  const R=[['skills','Skills','box kick, passing, defence'],['prehab','Prehab','light, no Nordics'],['mental','Mental','breathing, visualisation'],['film','Film','own games, next opponent']];
  R.forEach(([k,n,hint],i)=>{
    const c=weekCount(k,ws), t=S.targets[k];
    s+=(i?'<hr>':'')+'<div class="between"><div><div style="font-size:14.5px;font-weight:400">'+n+'</div><div class="small">'+hint+'</div></div><div class="row" style="gap:10px"><span class="small">'+c+' / '+t+'</span><button class="pill sm" data-act="routine" data-arg="'+k+'">+ Done</button></div></div>'+
      '<div class="row" style="gap:5px;margin-top:10px">'+Array.from({length:t},(_,j)=>'<span style="flex:1;height:6px;border-radius:3px;background:'+(j<c?'#f2f2f2':'#2c2c30')+'"></span>').join('')+'</div>';
  });
  s+='</div>';
  // recent
  const rec=S.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6);
  s+='<div class="sect label">Recent sessions</div>'+(rec.length?'<div class="card list">'+rec.map(x=>{const l=sessLoads(x);return '<div><span>'+esc(x.title)+' <span class="small">· '+niceD(x.date)+'</span></span><span class="small">'+(l.m?r0(l.m)+' muscle':'')+(l.m&&l.c?' · ':'')+(l.c?r0(l.c)+' cardio':'')+' <button class="small faint" data-act="delSess" data-arg="'+x.id+'" aria-label="Delete">✕</button></span></div>'}).join('')+'</div>':'<div class="card small">Nothing logged yet. Your first session starts your own load history.</div>');
  s+=matchSection(d)+scorecardCard(d);
  return s;
}
function trainHead(d){const P=dayPlan(d);if(P.md===0)return 'Match today.';if(P.md===1)return 'Light today. Match tomorrow.';const rd=P.rd;return rd!=null&&rd<55?'Lift, but lighter.':'Time to lift.'}
function weekCount(k,ws){let c=0;for(let i=0;i<7;i++){const r=S.routines[addD(ws,i)];if(r&&r[k])c+=r[k]}return c}
function liftHist(id){
  const out=[];S.sessions.filter(s=>s.sets).sort((a,b)=>a.date.localeCompare(b.date)).forEach(s=>{const xs=s.sets.filter(x=>x.lift===id);if(!xs.length)return;
    const top=xs.reduce((a,b)=>+b.w>+a.w?b:a);const e=Math.max(...xs.map(x=>est1rm(id,x.w,x.reps,x.rpe)));out.push({date:s.date,top,e,sets:xs})});
  return out;
}
function est1rm(id,w,reps,rpe){const L=liftBase(id),bw=S.profile.bw;const rir=rpe?Math.max(0,10-rpe):0;const load=L.added?bw+ +w:+w;const e=load*(1+(reps+rir)/30);return L.added?e-bw:e}
function target(id){
  const L=liftBase(id), step=L.step||2.5, h=liftHist(id), d=today(), rd=readiness(d);
  let w,reps=5,why;
  if(!h.length){w=L.added?Math.max(0,(S.profile.bw+L.e1rm)*.8-S.profile.bw):L.e1rm*.8;why='80% of your max to start'}
  else{const last=h[h.length-1].top;w=+last.w;reps=last.reps||5;
    if(last.rpe&&last.rpe<=7){w+=step;why='Last time felt easy. Up '+step+'.'} else if(last.rpe&&last.rpe>=9.5){w-=step;why='Last time was all out. Down '+step+'.'} else why='Same as last time. Own it.';}
  if(rd!=null&&rd<55){w*=.9;why='Recovery is low. 10% lighter today.'}
  const inj=activeInj().find(i=>(i.lifts||[]).includes(id)); if(inj){w*=.8;why=inj.name+': 20% lighter.'}
  w=Math.max(0,Math.round(w/step)*step);
  return {w,reps,why,last:h.length?h[h.length-1]:null};
}

/* ---------- LOAD ---------- */
function vLoad(d){
  const c=loadState('c',d), m=loadState('m',d);
  const h1=c.v==null&&m.v==null?'No load logged this week.':c.st==='Overreaching'||m.st==='Overreaching'?'Load is high. Ease off.':c.st==='Productive'&&m.st==='Productive'?'Building fitness.':c.st==='Detraining'&&m.st==='Detraining'?'Load is dropping.':'Load is steady.';
  const lb=Object.keys(S.bevel).sort().pop();let s='<h1>'+h1+'</h1><p class="lede">7-day load against your 6-week fitness. The shaded band is your optimal range.'+(c.v==null&&lb?' Bevel history runs to '+niceD(lb).slice(5)+'. Your first session or Health paste takes over from there.':'')+'</p>';
  [['c','Cardio load','Heart rate × minutes (TRIMP)'],['m','Muscle load','Weight vs your max × volume']].forEach(([k,n,how])=>{
    const st=k==='c'?c:m;
    s+='<div class="card"><div class="between"><span class="label">'+n+'</span><span class="small '+st.cls+'">'+st.st+'</span></div>'+
      '<div class="row" style="margin:12px 0 4px;gap:14px;align-items:flex-end"><span class="dot" style="font-size:56px">'+(st.v!=null?r0(st.v):'--')+'</span><span class="small" style="padding-bottom:6px">'+(st.lo!=null?'optimal '+r0(st.lo)+'–'+r0(st.hi)+'<br>fitness '+r0(st.f):'')+'</span></div>'+
      bandChart(k,d)+'<div class="small faint" style="margin-top:6px">'+how+(S.bevel[addD(d,-1)]||handover()>d?' · history from Bevel':'')+'</div></div>';
  });
  s+=betterCard(d)+climbCard(d)+zonesCard(d);
  // GPS
  const g=S.gps.slice(-1)[0];
  if(g){
    const last12=S.gps.slice(-12);
    s+='<div class="sect label">GPS · last session</div><div class="card"><div class="between"><span style="font-size:14px">'+niceD(g.date)+'</span><span class="tag">'+esc(g.team)+'</span></div>'+
      '<div class="grid4" style="margin-top:14px">'+[['Distance',g.rd,'m',g.arD],['Fast',g.hsr,'m',g.arH],['Accels',g.acc,'',g.arA],['Top',g.sp,'km/h',null]].map(([l,v,u,a])=>'<div><div class="small">'+l+'</div><div class="num" style="font-size:20px">'+r0(v)+'</div><div class="small faint">'+(a!=null?'avg '+r0(a):u)+'</div></div>').join('')+'</div>'+
      '<div class="small" style="margin:16px 0 6px">Distance, last 12 sessions</div>'+bars(last12.map(x=>x.rd),{h:50})+'</div>';
  }
  const P=S.pos.slice(-1)[0];
  if(P){
    const me=P.rows.find(r=>r.me), nines=P.rows.filter(r=>r.sh&&!r.me), backs=P.rows.filter(r=>!r.me), av=(xs,k)=>xs.reduce((a,r)=>a+r[k],0)/xs.length;
    s+='<div class="sect label">You vs your position · week '+P.week+'</div><div class="card"><div class="f4 small" style="margin-bottom:6px"><span></span><span>You</span><span>Other 9s</span><span>Backs</span></div>'+
      [['Distance','rd'],['Fast running','hsr'],['Accels','acc'],['Top speed','sp']].map(([l,k])=>{const y=me[k],n=av(nines,k),b=av(backs,k);return '<div class="f4" style="padding:9px 0;border-top:1px solid var(--line);font-size:14px"><span class="small">'+l+'</span><span style="font-weight:'+(y>=n?500:300)+'">'+(k==='sp'?r1(y):r0(y))+'</span><span class="small">'+(k==='sp'?r1(n):r0(n))+'</span><span class="small">'+(k==='sp'?r1(b):r0(b))+'</span></div>'}).join('')+'</div>';
  }
  s+=gpsTargetsCard();
  // matches
  const up=S.matches.filter(x=>x.date>=d).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  s+='<div class="sect label">Matches</div><div class="card list">'+up.map(x=>'<div><span>'+esc(x.opp.split('(')[0])+'<div class="small">'+esc((x.opp.match(/\((.*)\)/)||[])[1]||'')+'</div></span><span class="small" style="white-space:nowrap">'+niceD(x.date).slice(5)+' · '+diffD(d,x.date)+'d</span></div>').join('')+'</div>';
  return s;
}

/* ---------- RECOVER ---------- */
function vRecover(d){
  const h=S.health[d]||{}, need=S.profile.sleepNeed;
  const h1=!h.sleepMin?'Last night isn\u2019t in yet.':h.sleepMin>=need?'You got the sleep you needed.':'Short night. Protect tonight.';
  let s='<div class="label" style="margin-top:18px">Last night</div><h1 style="margin-top:6px">'+h1+'</h1>';
  if(h.sleepMin){
    const st=[['Deep',h.deep],['REM',h.rem],['Light',h.light],['Awake',h.awake]].filter(x=>x[1]);
    const tot=st.reduce((a,x)=>a+x[1],0)||1;
    s+='<div class="between" style="margin:10px 0 0;align-items:flex-end"><div><span class="big">'+hm(h.sleepMin)+'</span><div class="small" style="margin-top:6px">asleep'+(h.bed?', '+h.bed+' to '+(h.wakeT||''):'')+'</div></div>'+(readiness(d)!=null?'<div style="text-align:right"><span class="dot" style="font-size:44px">'+readiness(d)+'</span><div class="small">recovery</div></div>':'')+'</div>';
    if(st.length) s+='<div class="seg">'+st.map((x,i)=>'<span style="flex:'+x[1]+';background:'+['#f2f2f2','#a9a9ae','#5a5a60','#2e2e32'][i]+'"></span>').join('')+'</div><div class="row small" style="justify-content:space-between">'+st.map(x=>'<span>'+hm(x[1])+'<br>'+x[0]+'</span>').join('')+'</div>';
  } else s+='<p class="lede">Add it in ten seconds from your Zepp numbers.</p><button class="pill" data-act="mdOpen">Add last night</button>';
  // tonight
  const [wh,wm]=S.profile.wake.split(':').map(Number); const bedMin=(wh*60+wm-need-15+1440)%1440;
  s+='<div class="card" style="margin-top:22px"><div class="label">Tonight</div><div class="row" style="margin:10px 0 4px;gap:8px;align-items:baseline"><span class="big" style="font-size:48px">'+hm(bedMin)+'</span><span class="small">lights out</span></div><div class="small">'+hm(need)+' of sleep plus 15 minutes to fall asleep, up at '+S.profile.wake+'.</div></div>';
  const nights=[];for(let i=13;i>=0;i--){const x=S.health[addD(d,-i)];nights.push(x&&x.sleepMin?x.sleepMin:null)}
  s+='<div class="card"><div class="between"><span class="label">Sleep, two weeks</span><span class="small">line = your need</span></div><div style="margin-top:12px">'+bars(nights,{h:70,goal:need,max:Math.max(need*1.25,...nights.filter(Boolean))})+'</div></div>';
  // body
  const ws=Object.keys(S.health).filter(x=>S.health[x].weight).sort(), lw=ws.length?S.health[ws[ws.length-1]]:null, is=S.isak.slice(-1)[0];
  s+='<div class="sect label">Body</div><div class="grid2">'+
    '<button class="tile" style="text-align:left" data-act="scaleSheet"><div class="label">Weight</div><div style="margin:8px 0 2px"><span class="num">'+(lw?r1(lw.weight):is?r1(is.weight):'–')+'</span><span class="unit">kg</span></div><div class="small">'+(lw?'scale · '+niceD(ws[ws.length-1]).slice(5):'tap to log the scale')+'</div></button>'+
    '<div class="tile"><div class="label">Skinfolds</div><div style="margin:8px 0 2px"><span class="num">'+(is?r1(is.s8):'–')+'</span><span class="unit">mm</span></div><div class="small">ISAK · '+(is?niceD(is.date).slice(5):'')+' · goal under 78</div></div></div>';
  if(ws.length>1) s+='<div class="card"><div class="small" style="margin-bottom:8px">Weight, last '+Math.min(28,ws.length)+' weigh-ins</div>'+bars(ws.slice(-28).map(x=>S.health[x].weight-Math.min(...ws.slice(-28).map(y=>S.health[y].weight))+0.3),{h:50})+'</div>';
  // injuries
  s+='<div class="sect label">Injuries</div>';
  S.injuries.forEach(i=>{s+='<div class="item"><div style="min-width:0"><div class="t">'+esc(i.name)+'</div><div class="s">'+esc(i.note||'')+'</div></div><button class="chip '+(i.active?'on':'')+'" data-act="injToggle" data-arg="'+i.id+'" style="margin-left:auto;flex:none">'+(i.active?'Active':'Healed')+'</button></div>'});
  s+='<button class="pill sm" data-act="injAdd">+ Add injury</button><div class="small faint" style="margin-top:8px">Active injuries change the day\u2019s plan and make matching lifts lighter.</div>';
  return s;
}

/* ---------- FOOD ---------- */
function foodTotals(d){return (S.food[d]||[]).reduce((a,x)=>({p:a.p+(+x.p||0),c:a.c+(+x.c||0),f:a.f+(+x.f||0),kcal:a.kcal+(+x.kcal||0)}),{p:0,c:0,f:0,kcal:0})}
function vFood(d){
  const T=foodTotals(d), P=S.profile, left=Math.max(0,P.proteinG-T.p);
  let s='<h1>'+(T.p===0?'Nothing logged yet.':left?r0(left)+' grams of protein to go.':'Protein done for today.')+'</h1>';
  s+='<div class="row" style="gap:10px;align-items:flex-end;margin:6px 0 18px"><span class="dot" style="font-size:72px">'+r0(T.p)+'</span><span class="small" style="padding-bottom:8px">of '+P.proteinG+' g protein</span></div>';
  s+='<button class="pill w" data-act="foodAdd">+ Add</button>';
  s+='<div class="sect label">Repeats</div>'+S.repeats.map((r,i)=>'<button class="item" data-act="foodRepeat" data-arg="'+i+'"><span style="font-size:20px;color:var(--faint)">+</span><div><div class="t">'+esc(r.name)+'</div><div class="s">'+r.p+' g protein · '+r.kcal+' kcal</div></div></button>').join('');
  s+='<div class="card" style="margin-top:14px"><div class="grid4">'+[['Calories',T.kcal,'of '+P.kcal],['Carbs',T.c+' g',''],['Fat',T.f+' g',''],['Protein',T.p+' g','']].map(([l,v,u])=>'<div><div class="small">'+l+'</div><div class="num" style="font-size:20px">'+v+'</div><div class="small faint">'+u+'</div></div>').join('')+'</div></div>';
  s+=carbCard(d);
  const wk=[];const lab=[];for(let i=6;i>=0;i--){const x=addD(d,-i);wk.push(foodTotals(x).p);lab.push(DOW[new Date(x+'T12:00').getDay()][0])}
  const logged=wk.filter(v=>v>0);
  s+='<div class="card"><div class="between"><span class="label">Protein, seven days</span><span class="small">'+(logged.length?r0(logged.reduce((a,b)=>a+b,0)/logged.length)+' g on days you logged':'')+'</span></div><div style="margin-top:12px">'+bars(wk,{h:70,labels:lab,goal:P.proteinG,max:P.proteinG*1.3})+'</div></div>';
  const items=S.food[d]||[];
  if(items.length) s+='<div class="sect label">Today</div><div class="card list">'+items.map((x,i)=>'<div><span>'+esc(x.name)+'</span><span class="small">'+x.p+' g · '+x.kcal+' kcal <button class="faint" data-act="foodDel" data-arg="'+i+'" aria-label="Remove">✕</button></span></div>').join('')+'</div>';
  return s;
}

/* ============ sheets ============ */
function openSheet(html,onBind){const sc=$('#scrim'),sh=$('#sheet');$('#sheetBody').innerHTML=html;sc.hidden=false;requestAnimationFrame(()=>{sc.classList.add('show');sh.classList.add('show')});bind($('#sheetBody'));onBind&&onBind($('#sheetBody'))}
function closeSheet(){const sc=$('#scrim'),sh=$('#sheet');sc.classList.remove('show');sh.classList.remove('show');setTimeout(()=>{sc.hidden=true},300);stopRest()}
$('#scrim').onclick=closeSheet;
(function(){let y0=null;const sh=$('#sheet');sh.addEventListener('touchstart',e=>{if(sh.scrollTop<=0)y0=e.touches[0].clientY},{passive:true});sh.addEventListener('touchend',e=>{if(y0!=null&&e.changedTouches[0].clientY-y0>90)closeSheet();y0=null},{passive:true})})();
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),1800)}
const val=(root,id)=>{const e=root.querySelector('#'+id);return e?e.value.trim():''};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* guided gym */
let G=null, restT=null;
function stopRest(){clearInterval(restT);restT=null}
function gymSheet(){
  const id=S.pickedLift in S.lifts?S.pickedLift:Object.keys(S.lifts)[0]; if(!G) G={id:uid(),date:today(),sets:[],start:Date.now()};
  if(!G.cur||G.cur.lift!==id){const t=target(id);G.cur={lift:id,w:t.w,reps:t.reps,why:t.why}}
  const L=S.lifts[id], t=target(id), done=G.sets.filter(x=>x.lift===id).length;
  const last=t.last?t.last.sets.map(x=>x.reps).join(', '):'';
  openSheet('<div class="chips" style="margin-bottom:16px">'+Object.entries(S.lifts).map(([k,l])=>'<button class="chip '+(k===id?'on':'')+'" data-act="pickLift" data-arg="'+k+'">'+esc(l.name)+'</button>').join('')+'</div>'+
    '<div class="label">Set '+(done+1)+'</div><div style="font-size:24px;margin:4px 0 2px">'+esc(L.name)+'</div><div class="small">'+esc(G.cur.why)+'</div>'+
    '<div style="text-align:center;margin:18px 0 0"><span class="big" style="font-size:96px" id="gw">'+fmtW(G.cur.w)+'</span><span class="unit">kg'+(L.added?' added':'')+'</span></div>'+
    ruler(G.cur.w,L.step||2.5)+
    '<div class="row" style="justify-content:center;gap:10px;margin:6px 0 16px"><button class="pill sm" data-act="wAdj" data-arg="-1">− '+(L.step||2.5)+'</button><button class="pill sm" data-act="wAdj" data-arg="1">+ '+(L.step||2.5)+'</button></div>'+
    '<div class="stepper"><button data-act="rAdj" data-arg="-1" aria-label="Fewer reps">−</button><div style="text-align:center"><span class="dot" style="font-size:48px">'+G.cur.reps+'</span><div class="small">reps</div></div><button data-act="rAdj" data-arg="1" aria-label="More reps">+</button></div>'+
    '<div class="between small" style="margin:12px 4px 16px"><span>'+(t.last?'Last time, '+niceD(t.last.date).slice(5):'First time in Base')+'</span><span>'+(t.last?fmtW(t.last.top.w)+' × '+last:'')+'</span></div>'+
    '<div id="rpeBox" hidden><div class="label" style="margin-bottom:8px">How was that set?</div><div class="f3"><button class="pill full" data-act="rpe" data-arg="6">Easy</button><button class="pill full" data-act="rpe" data-arg="8">About right</button><button class="pill full" data-act="rpe" data-arg="10">All out</button></div></div>'+
    '<div id="restBox" hidden style="text-align:center;margin:8px 0 14px"><div class="label">Rest</div><div class="big" style="font-size:72px" id="restN">2:30</div><div class="row" style="justify-content:center;gap:8px;margin-top:8px"><button class="pill sm" data-act="restAdj" data-arg="-15">15 less</button><button class="pill sm" data-act="restAdj" data-arg="15">15 more</button></div></div>'+
    '<div id="logBox"><button class="pill w" data-act="logSet">Log set '+(done+1)+'</button></div>'+
    '<div class="f3" style="margin-top:10px"><button class="pill full sm" data-act="finishGym">Finish</button><button class="pill full sm" data-act="cancelGym">Discard</button><span class="small" style="align-self:center;text-align:center">'+G.sets.length+' sets</span></div>');
}
const ACT={
  go:t=>{tab=t;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x.dataset.tab===t));render();scrollTo({top:0})},
  feel:n=>{S.checkins[today()]=+n;save();render();toast('Saved. '+n+' out of 10.')},
  openGym:()=>gymSheet(),
  pickLift:id=>{S.pickedLift=id;save();gymSheet()},
  wAdj:dir=>{const L=S.lifts[G.cur.lift];G.cur.w=Math.max(0,G.cur.w+dir*(L.step||2.5));gymSheet()},
  rAdj:dir=>{G.cur.reps=Math.max(1,G.cur.reps+ +dir);gymSheet()},
  logSet:()=>{$('#logBox').hidden=true;$('#rpeBox').hidden=false},
  rpe:v=>{G.sets.push({lift:G.cur.lift,w:G.cur.w,reps:G.cur.reps,rpe:+v});
    if(+v>=10)G.cur.w=Math.max(0,G.cur.w-(S.lifts[G.cur.lift].step||2.5)); gymSheet();
    $('#logBox').hidden=true;$('#restBox').hidden=false; let left=150; const upd=()=>{const n=$('#restN');if(!n){stopRest();return}n.textContent=Math.floor(left/60)+':'+pad(left%60);if(left<=0){stopRest();$('#restBox').hidden=true;$('#logBox').hidden=false;if(navigator.vibrate)navigator.vibrate(200)}left--};
    stopRest();upd();restT=setInterval(upd,1000); ACT._rest=n=>{left=Math.max(0,left+n)}; },
  restAdj:n=>ACT._rest&&ACT._rest(+n),
  finishGym:()=>{if(G&&G.sets.length){const min=Math.max(10,Math.round((Date.now()-G.start)/60000));S.sessions.push({id:G.id,date:G.date,kind:'gym',title:'Gym',sets:G.sets,min:null});updMax(G.sets);save();toast(G.sets.length+' sets saved')}G=null;closeSheet();render()},
  cancelGym:()=>{G=null;closeSheet()},
  quickGym:()=>{openSheet('<h1 style="font-size:24px;margin-top:0">Log a past session</h1><div class="f2"><div class="field"><label>Date</label><input type="date" id="qd" value="'+today()+'"></div><div class="field"><label>Name</label><input id="qn" value="Gym"></div></div><div id="qrows"></div><button class="pill sm" data-act="qRow">+ Add set</button><div class="small faint" style="margin:8px 0 14px">RPE: 6 easy, 8 about right, 10 all out.</div><button class="pill w" data-act="qSave">Save</button>',r=>{ACT.qRow();ACT.qRow();ACT.qRow()})},
  qRow:()=>{const box=$('#qrows');const d=document.createElement('div');d.className='f4';d.style.marginBottom='8px';d.innerHTML='<select class="ql">'+Object.entries(S.lifts).map(([k,l])=>'<option value="'+k+'">'+esc(l.name)+'</option>').join('')+'</select><input class="qw" inputmode="decimal" placeholder="kg"><input class="qr" inputmode="numeric" placeholder="reps"><input class="qp" inputmode="numeric" placeholder="RPE">';box.appendChild(d)},
  qSave:()=>{const sets=[...document.querySelectorAll('#qrows .f4')].map(r=>({lift:r.querySelector('.ql').value,w:parseFloat(r.querySelector('.qw').value.replace(',','.')),reps:parseInt(r.querySelector('.qr').value),rpe:parseFloat(r.querySelector('.qp').value)||null})).filter(x=>x.w>=0&&x.reps>0);
    if(!sets.length){toast('Add at least one set');return} S.sessions.push({id:uid(),date:val($('#sheetBody'),'qd'),kind:'gym',title:val($('#sheetBody'),'qn')||'Gym',sets});updMax(sets);save();closeSheet();render();toast('Saved')},
  openCardio:()=>openSheet('<h1 style="font-size:24px;margin-top:0">Log cardio</h1><div class="chips" id="ctype" style="margin-bottom:14px">'+['Bike','Run','Elliptical','SkiErg','Row','Rugby','Swim'].map((t,i)=>'<button class="chip '+(i?'':'on')+'" data-act="ctype" data-arg="'+t+'">'+t+'</button>').join('')+'</div><div class="f2"><div class="field"><label>Date</label><input type="date" id="cd" value="'+today()+'"></div><div class="field"><label>Minutes</label><input id="cm" inputmode="numeric" placeholder="60"></div><div class="field"><label>Average HR</label><input id="ch" inputmode="numeric" placeholder="142"></div><div class="field"><label>Or effort 1–10</label><input id="cr" inputmode="numeric" placeholder="7"></div></div><div class="label" style="margin:2px 0 6px">Time in zones from Zepp (min, optional)</div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:10px">'+ZN.map((z,i)=>'<input id="cz'+i+'" style="padding:12px 4px;text-align:center" inputmode="numeric" placeholder="'+z+'" aria-label="'+z+' minutes">').join('')+'</div><div class="small faint" style="margin-bottom:14px">Zone minutes give exact numbers. Otherwise Base estimates from average HR or effort.</div><button class="pill w" data-act="cSave">Save</button>'),
  ctype:(t,el)=>{document.querySelectorAll('#ctype .chip').forEach(c=>c.classList.toggle('on',c===el))},
  cSave:()=>{const r=$('#sheetBody');const zz=[0,1,2,3,4].map(i=>+val(r,'cz'+i)||0),zs=zz.reduce((a,b)=>a+b,0);let min=+val(r,'cm')||zs,hr=+val(r,'ch')||null,rpe=+val(r,'cr')||null;if(!min||(!hr&&!rpe&&!zs)){toast('Add minutes and HR, effort or zones');return}if(!hr&&!rpe&&zs){hr=Math.round(zz.reduce((a,v,i)=>a+v*(zoneBounds()[i]+9),0)/zs)}
    const t=(document.querySelector('#ctype .chip.on')||{}).textContent||'Cardio';S.sessions.push({id:uid(),date:val(r,'cd'),kind:'cardio',title:t,min,avgHR:hr,rpe,z:zs?zz:null});save();closeSheet();render();toast(t+' saved · '+r0(trimp(min,hr,rpe))+' load')},
  openRugby:()=>ACT.openCardio(),
  delSess:id=>{S.sessions=S.sessions.filter(s=>s.id!==id);save();render()},
  routine:k=>{const d=today();S.routines[d]=S.routines[d]||{};S.routines[d][k]=(S.routines[d][k]||0)+1;save();render();toast('Nice. Logged.')},
  liftDetail:id=>{const L=S.lifts[id],h=liftHist(id),t=target(id);openSheet('<div class="label">Progress</div><h1 style="font-size:26px;margin:6px 0">'+esc(L.name)+'</h1><div class="row" style="gap:12px;align-items:flex-end"><span class="big">'+r0(L.e1rm)+'</span><span class="small" style="padding-bottom:8px">kg estimated max'+(L.added?' (added)':'')+'</span></div><div class="card" style="margin-top:14px">'+(h.length?bars(h.slice(-16).map(x=>x.e),{h:70})+'<div class="small faint" style="margin-top:6px">Estimated max per session</div>':'<div class="small">No sessions yet.</div>')+'</div><div class="card"><div class="label">Next time</div><div class="num" style="margin-top:6px">'+fmtW(t.w)+' kg × '+t.reps+'</div><div class="small">'+esc(t.why)+'</div></div><div class="f2"><div class="field"><label>Estimated max (kg)</label><input id="le" inputmode="decimal" value="'+r0(L.e1rm)+'"></div><div class="field"><label>Step (kg)</label><input id="ls" inputmode="decimal" value="'+(L.step||2.5)+'"></div></div><button class="pill w" data-act="liftSave" data-arg="'+id+'">Save</button>'+(h.length?'<div class="list card" style="margin-top:12px">'+h.slice(-6).reverse().map(x=>'<div><span class="small">'+niceD(x.date).slice(5)+'</span><span>'+x.sets.map(s=>fmtW(s.w)+'×'+s.reps).join('  ')+'</span></div>').join('')+'</div>':''))},
  liftSave:id=>{const r=$('#sheetBody');S.lifts[id].e1rm=parseFloat(val(r,'le').replace(',','.'))||S.lifts[id].e1rm;S.lifts[id].step=parseFloat(val(r,'ls').replace(',','.'))||2.5;save();closeSheet();render()},
  addLift:()=>openSheet('<h1 style="font-size:24px;margin-top:0">Add a lift</h1><div class="field"><label>Name</label><input id="an" placeholder="Romanian deadlift"></div><div class="f2"><div class="field"><label>Estimated max (kg)</label><input id="ae" inputmode="decimal"></div><div class="field"><label>Step (kg)</label><input id="as" inputmode="decimal" value="2.5"></div></div><button class="pill w" data-act="liftNew">Add</button>'),
  liftNew:()=>{const r=$('#sheetBody');const n=val(r,'an');if(!n)return;S.lifts[n.toLowerCase().replace(/\W+/g,'')]={name:n,e1rm:parseFloat(val(r,'ae'))||50,step:parseFloat(val(r,'as'))||2.5};save();closeSheet();render()},
  planSheet:()=>openSheet('<h1 style="font-size:24px;margin-top:0">S&C plan</h1><p class="small">Send the PDF or photo of your plan to Claude and it gets loaded here. You can also paste plan text Claude gives you.</p><textarea id="pt" rows="8" placeholder=\'{"name":"Block 1","days":[{"name":"Lower A","items":[{"lift":"boxsquat","sets":4,"reps":5}]}]}\'>'+(S.plan?esc(JSON.stringify(S.plan)):'')+'</textarea><button class="pill w" data-act="planSave" style="margin-top:12px">Save plan</button>'),
  planSave:()=>{try{const v=$('#pt').value.trim();S.plan=v?JSON.parse(v):null;save();closeSheet();render();toast('Plan saved')}catch(e){toast('That plan text isn\u2019t valid')}},
  foodAdd:()=>openSheet('<h1 style="font-size:24px;margin-top:0">Add food</h1><div class="field"><label>What</label><input id="fn" placeholder="Chicken wrap"></div><div class="f4"><div class="field"><label>Protein</label><input id="fp" inputmode="decimal"></div><div class="field"><label>Carbs</label><input id="fc" inputmode="decimal"></div><div class="field"><label>Fat</label><input id="ff" inputmode="decimal"></div><div class="field"><label>kcal</label><input id="fk" inputmode="numeric"></div></div><label class="row small" style="margin:4px 0 16px;gap:8px"><input type="checkbox" id="fr" style="width:auto"> Save as a repeat</label><button class="pill w" data-act="foodSave">Add</button>'),
  foodSave:()=>{const r=$('#sheetBody');const n=val(r,'fn')||'Food',p=+val(r,'fp')||0,c=+val(r,'fc')||0,f=+val(r,'ff')||0;let k=+val(r,'fk');if(!k)k=r0(p*4+c*4+f*9);const it={name:n,p,c,f,kcal:k};addFood(it);if($('#fr').checked)S.repeats.unshift(it);save();closeSheet();render()},
  foodRepeat:i=>{addFood(Object.assign({},S.repeats[i]));save();render();toast(S.repeats[i].name+' added')},
  foodDel:i=>{S.food[today()].splice(+i,1);save();render()},
  sleepSheet:()=>openSheet('<h1 style="font-size:24px;margin-top:0">Last night</h1><div class="f2"><div class="field"><label>Lights out</label><input type="time" id="sb" value="22:30"></div><div class="field"><label>Up at</label><input type="time" id="sw" value="'+S.profile.wake+'"></div><div class="field"><label>Awake in the night (min)</label><input id="sa" inputmode="numeric" value="15"></div><div class="field"><label>HRV (optional)</label><input id="sh" inputmode="numeric"></div></div><button class="pill w" data-act="sleepSave">Save</button>'),
  sleepSave:()=>{const r=$('#sheetBody');const[b1,b2]=val(r,'sb').split(':').map(Number),[w1,w2]=val(r,'sw').split(':').map(Number);let m=(w1*60+w2)-(b1*60+b2);if(m<0)m+=1440;m-=+val(r,'sa')||0;const d=today();S.health[d]=Object.assign(S.health[d]||{},{sleepMin:m,bed:val(r,'sb'),wakeT:val(r,'sw'),awake:+val(r,'sa')||0});if(val(r,'sh'))S.health[d].hrv=+val(r,'sh');save();closeSheet();render()},
  scaleSheet:()=>openSheet('<h1 style="font-size:24px;margin-top:0">Morning weigh-in</h1><div class="f2"><div class="field"><label>Weight (kg)</label><input id="kw" inputmode="decimal"></div><div class="field"><label>Fat %</label><input id="kf" inputmode="decimal"></div><div class="field"><label>Muscle %</label><input id="km" inputmode="decimal"></div><div class="field"><label>Water %</label><input id="kh" inputmode="decimal"></div></div><div class="small faint" style="margin-bottom:14px">Home scales are less precise than the ISAK measurements. Watch the trend, not the day.</div><button class="pill w" data-act="scaleSave">Save</button>'),
  scaleSave:()=>{const r=$('#sheetBody'),n=id=>parseFloat(val(r,id).replace(',','.'))||null;const w=n('kw');if(!w){toast('Add your weight');return}const d=today();S.health[d]=Object.assign(S.health[d]||{},{weight:w,fat:n('kf'),muscle:n('km'),water:n('kh')});save();closeSheet();render();toast('Weigh-in saved')},
  injToggle:id=>{const i=S.injuries.find(x=>x.id===id);i.active=!i.active;save();render()},
  injAdd:()=>openSheet('<h1 style="font-size:24px;margin-top:0">Add injury</h1><div class="field"><label>What and where</label><input id="in" placeholder="Left hamstring tightness"></div><div class="field"><label>Area</label><input id="ia" placeholder="hamstring, shoulder, foot..."></div><div class="field"><label>Note</label><input id="io" placeholder="What makes it worse, what helps"></div><div class="field"><label>Lifts to make lighter</label><div class="chips" id="il">'+Object.entries(S.lifts).map(([k,l])=>'<button class="chip" data-act="chipT" data-arg="'+k+'">'+esc(l.name)+'</button>').join('')+'</div></div><button class="pill w" data-act="injSave">Add</button>'),
  chipT:(k,el)=>el.classList.toggle('on'),
  injSave:()=>{const r=$('#sheetBody');const n=val(r,'in');if(!n)return;const lifts=[...document.querySelectorAll('#il .chip.on')].map(c=>c.dataset.arg);S.injuries.push({id:uid(),name:n,area:val(r,'ia'),note:val(r,'io'),lifts,since:today(),active:true});save();closeSheet();render()},
};
function addFood(it){const d=today();(S.food[d]=S.food[d]||[]).push(it)}
function updMax(sets){sets.forEach(x=>{const L=S.lifts[x.lift];if(!L)return;const e=est1rm(x.lift,x.w,x.reps,x.rpe);if(e>L.e1rm)L.e1rm=r1(e)})}

/* ============ Health paste ============ */
$('#btnHealth').onclick=()=>{MD=null;morningData()};
function healthSheet(){
  openSheet('<div class="label">Apple Health</div><h1 style="font-size:26px;margin:6px 0">Paste last night.</h1><p class="small">Run your Base shortcut, then paste here. It brings sleep, HRV, resting heart rate, weight and workouts from your Amazfit.</p><textarea id="hj" rows="6" placeholder="Paste the shortcut result here"></textarea><div class="f2" style="margin-top:12px"><button class="pill full" data-act="hPaste">Paste</button><button class="pill w" data-act="hSave" style="height:46px">Import</button></div><button class="small" data-act="hGuide" style="margin-top:16px;text-decoration:underline">How to set up the shortcut</button>');
}
ACT.hPaste=async()=>{try{$('#hj').value=await navigator.clipboard.readText()}catch(e){toast('Long-press the box and tap Paste');$('#hj').focus()}};
ACT.hSave=()=>{try{const n=importHealth($('#hj').value);save();closeSheet();render();toast(n+' day'+(n===1?'':'s')+' imported')}catch(e){toast('Couldn\u2019t read that. Check the shortcut output.')}};
ACT.hGuide=()=>openSheet('<h1 style="font-size:24px;margin-top:0">Base shortcut</h1><div class="small" style="color:var(--tx);line-height:1.6">Base reads plain text, one value per line:<pre style="background:var(--card2);padding:12px;border-radius:12px;white-space:pre-wrap;color:var(--dim)">date 2027-01-02\nsleep 431\nbed 22:41\nwake 06:12\nhrv 85\nrhr 47\nweight 80.3</pre>Sleep can be minutes, hours or seconds. Any line can be missing. Ask Claude for the step-by-step.</div>');
function importHealth(txt){
  txt=txt.trim(); let days=[];
  if(txt.startsWith('{')||txt.startsWith('[')){const j=JSON.parse(txt);days=Array.isArray(j)?j:[j]}
  else{let cur=null;txt.split(/\n+/).forEach(l=>{const [k,...v]=l.trim().split(/\s+/);if(!k)return;const key=k.toLowerCase();
    if(key==='date'){const m=v.join(' ').match(/\d{4}-\d{2}-\d{2}/);cur={date:m?m[0]:today(),workouts:[]};days.push(cur);return} if(!cur){cur={date:today(),workouts:[]};days.push(cur)}
    const raw=v.join(' ');if(key==='workout'){cur.workouts.push({type:v[0],min:+v[1],avgHR:+v[2]||null});return}
    if(key==='bed'||key==='wake'){const m=raw.match(/(\d{1,2})[:h.](\d{2})/);if(m)cur[key]=pad(+m[1])+':'+m[2];return}
    const num=parseFloat(raw.replace(',','.').replace(/[^\d.\-]/g,''));cur[key]=isNaN(num)?raw:num})}
  days.forEach(x=>{const d=x.date||today();const h=S.health[d]=Object.assign(S.health[d]||{},{});
    const sl=x.sleep&&typeof x.sleep==='object'?x.sleep:x;
    let sm=+sl.sleep||+sl.asleep||+sl.minutes; if(sm>1440) sm=sm/60; if(sm>0&&sm<20) sm=sm*60; if(sm) h.sleepMin=Math.round(sm); if(sl.deep)h.deep=+sl.deep;if(sl.rem)h.rem=+sl.rem;if(sl.light)h.light=+sl.light;if(sl.awake!=null)h.awake=+sl.awake;
    if(sl.bed)h.bed=String(sl.bed).slice(-5); if(sl.wake)h.wakeT=String(sl.wake).slice(-5);
    if(!h.sleepMin&&h.deep)h.sleepMin=(h.deep||0)+(h.rem||0)+(h.light||0);
    ['hrv','rhr','weight'].forEach(k=>{if(x[k])h[k]=+x[k]});
    (x.workouts||[]).forEach(w=>{const id='hk'+d+w.type+w.min;if(S.sessions.some(s=>s.id===id))return;S.sessions.push({id,date:d,kind:'cardio',title:w.type,min:+w.min,avgHR:+w.avgHR||null,rpe:w.avgHR?null:6,source:'health'})});
  });
  return days.length;
}

/* ============ settings ============ */
$('#btnSettings').onclick=()=>{const P=S.profile;openSheet('<h1 style="font-size:26px;margin-top:0">Settings</h1><div class="f2">'+
  [['bw','Bodyweight (kg)'],['maxHR','Max HR'],['restHR','Resting HR'],['proteinG','Protein target (g)'],['kcal','Calorie target'],['sleepNeed','Sleep need (min)']].map(([k,l])=>'<div class="field"><label>'+l+'</label><input id="p_'+k+'" inputmode="numeric" value="'+P[k]+'"></div>').join('')+
  '<div class="field"><label>Wake time</label><input type="time" id="p_wake" value="'+P.wake+'"></div><div class="field"><label>Cardio scale</label><input id="p_cc" inputmode="decimal" value="'+S.cal.c+'"></div></div>'+
  '<div class="small faint" style="margin:-4px 0 14px">Cardio and muscle scale line Base up with your Bevel numbers. Leave at 1 unless Claude tells you otherwise.</div>'+
  '<div class="label" style="margin-bottom:6px">Weekly targets</div><div class="f4">'+['skills','prehab','mental','film'].map(k=>'<div class="field"><label>'+k+'</label><input id="t_'+k+'" inputmode="numeric" value="'+S.targets[k]+'"></div>').join('')+'</div>'+
  '<button class="pill w" data-act="setSave">Save</button><hr><div class="label" style="margin-bottom:8px">Backup</div><div class="f2"><button class="pill full" data-act="bCopy">Copy backup</button><button class="pill full" data-act="bRestore">Restore</button></div><textarea id="bt" rows="3" placeholder="Paste a backup here, then tap Restore" style="margin-top:10px"></textarea><div class="small faint" style="margin-top:10px">Your data lives on this phone only. Copy a backup now and then.</div>')};
ACT.setSave=()=>{const r=$('#sheetBody');['bw','maxHR','restHR','proteinG','kcal','sleepNeed'].forEach(k=>{const v=parseFloat(val(r,'p_'+k));if(v)S.profile[k]=v});S.profile.wake=val(r,'p_wake')||S.profile.wake;S.cal.c=parseFloat(val(r,'p_cc'))||1;['skills','prehab','mental','film'].forEach(k=>{const v=parseInt(val(r,'t_'+k));if(v>=0)S.targets[k]=v});save();closeSheet();render();toast('Saved')};
ACT.bCopy=async()=>{const t=JSON.stringify(S);try{await navigator.clipboard.writeText(t);toast('Backup copied')}catch(e){$('#bt').value=t;$('#bt').select();toast('Select all and copy')}};
ACT.bRestore=()=>{try{const j=JSON.parse($('#bt').value);if(!j.profile)throw 0;S=j;save();closeSheet();render();toast('Restored')}catch(e){toast('That backup isn\u2019t valid')}};

/* ============ morning ============ */
function maybeMorning(){
  const d=today(),h=new Date().getHours(); if(h>=11||S.checkins[d]) return;
  try{if(sessionStorage.getItem('asked'+d))return;sessionStorage.setItem('asked'+d,1)}catch(e){}
  openSheet('<div class="label">'+niceD(d)+'</div><h1 style="margin:8px 0 18px">Good morning. How do you feel?</h1><div class="scale10">'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<button data-act="mFeel" data-arg="'+n+'">'+n+'</button>').join('')+'</div><div class="between small" style="margin:8px 6px 0"><span>wrecked</span><span>flying</span></div>');
}
ACT.mFeel=n=>{S.checkins[today()]=+n;save();render();morningData()};
let MD=null;
function lastVal(k,def){const ds=Object.keys(S.health).sort().reverse();for(const d of ds){const v=S.health[d][k];if(v!=null&&v!=='')return v}return def}
function morningData(){
  if(!MD){const h=S.health[today()]||{};const bm=(h.bed||lastVal('bed','22:45')).split(':').map(Number);
    MD={sleep:h.sleepMin||lastVal('sleepMin',450),bed:bm[0]*60+bm[1],hrv:h.hrv||lastVal('hrv',80),rhr:h.rhr||lastVal('rhr',50)}}
  const row=(k,label,val,step)=>'<div class="between" style="padding:10px 0;border-top:1px solid var(--line)"><span style="font-size:15px;font-weight:400">'+label+'</span><div class="row" style="gap:10px"><button class="pill sm" style="width:44px;padding:0" data-act="mdAdj" data-arg="'+k+'|-'+step+'" aria-label="Less">−</button><span class="num" style="min-width:76px;text-align:center;font-size:24px">'+val+'</span><button class="pill sm" style="width:44px;padding:0" data-act="mdAdj" data-arg="'+k+'|'+step+'" aria-label="More">+</button></div></div>';
  openSheet('<div class="label">From your Zepp app</div><h1 style="font-size:26px;margin:6px 0 4px">Last night</h1><p class="small" style="margin:0 0 10px">Starts from yesterday\u2019s numbers. Nudge what changed.</p>'+
    row('sleep','Sleep',hm(MD.sleep),10)+row('bed','Lights out',hm(((MD.bed%1440)+1440)%1440),5)+row('hrv','HRV (ms)',MD.hrv,1)+row('rhr','Resting HR',MD.rhr,1)+
    '<button class="pill w" data-act="mdSave" style="margin-top:16px">Save</button><div class="f2" style="margin-top:8px"><button class="pill full sm" data-act="mdSkip">Skip today</button><button class="pill full sm" data-act="mdPaste">Paste from Health</button></div>');
}
ACT.mdAdj=a=>{const[k,v]=a.split('|');MD[k]=Math.max(0,MD[k]+ +v);morningData()};
ACT.mdSave=()=>{const d=today(),bed=((MD.bed%1440)+1440)%1440,wake=(bed+MD.sleep+15)%1440;S.health[d]=Object.assign(S.health[d]||{},{sleepMin:MD.sleep,bed:hm(bed).padStart(5,'0'),wakeT:hm(wake).padStart(5,'0'),hrv:MD.hrv,rhr:MD.rhr});MD=null;save();closeSheet();render();toast('Saved. Recovery '+(readiness(d)??'--'))};
ACT.mdOpen=()=>{MD=null;morningData()};
ACT.mdSkip=()=>{MD=null;closeSheet()};
ACT.mdPaste=()=>{MD=null;healthSheet()};


