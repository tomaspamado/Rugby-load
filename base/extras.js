/* ============ scorecard, GPS targets, match log, carbs ============ */
const TESTS=[
 {id:'cmj',n:'Countermovement jump',u:'cm',t:55,hi:true,dp:1},
 {id:'s10',n:'10 m sprint',u:'s',t:1.70,hi:false,dp:2},
 {id:'s40',n:'40 m sprint',u:'s',t:5.00,hi:false,dp:2},
 {id:'vmax',n:'Top speed (GPS)',u:'km/h',t:34,hi:true,dp:1},
 {id:'bronco',n:'Bronco 1.2 km',u:'min',t:280,hi:false,time:true},
 {id:'bench',n:'Bench press',u:'× BW',t:1.40,hi:true,dp:2,ratio:'bench'},
 {id:'squat',n:'Back squat',u:'× BW',t:2.00,hi:true,dp:2,ratio:'squat'},
 {id:'chin',n:'Weighted chin-up',u:'× BW',t:1.50,hi:true,dp:2,ratio:'pullup'},
 {id:'s8',n:'Skinfolds (8 sites)',u:'mm',t:60,hi:false,dp:1},
];
const mmss=s=>Math.floor(s/60)+':'+pad(Math.round(s%60));
function testVal(T){
  if(T.ratio){const L=S.lifts[T.ratio];if(!L)return null;const bw=S.profile.bw;return {v:L.added?(bw+L.e1rm)/bw:L.e1rm/bw,date:null,auto:true}}
  if(T.id==='s8'){const i=S.isak.slice(-1)[0];const own=(S.tests.s8||[]).slice(-1)[0];return own&&(!i||own.date>=i.date)?own:i?{v:i.s8,date:i.date}:null}
  const xs=(S.tests[T.id]||[]);return xs.length?xs[xs.length-1]:null;
}
const tFmt=(T,v)=>v==null?'–':T.time?mmss(v):(+v).toFixed(T.dp||0);
function scorecardCard(d){
  let met=0,have=0,lastDate=null;
  const rows=TESTS.map(T=>{const x=testVal(T);if(x){have++;if(x.date&&(!lastDate||x.date>lastDate))lastDate=x.date}
    const ok=x&&(T.hi?x.v>=T.t:x.v<=T.t);if(ok)met++;
    const pct=x?Math.max(0,Math.min(100,T.hi?x.v/T.t*100:T.t/x.v*100)):0;
    return '<button class="item" data-act="testOpen" data-arg="'+T.id+'" style="display:block"><div class="between"><span class="t">'+T.n+'</span><span style="font-size:14px">'+(x?tFmt(T,x.v)+' <span class="small">'+T.u+'</span>':'<span class="small">add result</span>')+'</span></div>'+
      '<div style="height:5px;border-radius:3px;background:#2c2c30;margin:8px 0 4px;overflow:hidden"><div style="height:100%;width:'+pct+'%;background:'+(ok?'#f2f2f2':'#77777d')+'"></div></div><div class="between small"><span>target '+(T.hi?'':'under ')+tFmt(T,T.t)+' '+T.u+'</span><span class="'+(ok?'ok':'')+'">'+(x?(ok?'at standard':r0(100-pct)+'% to go'):'')+'</span></div></button>'});
  const next=lastDate?addD(lastDate,42):null;
  return '<div class="sect label">Selection scorecard</div><div class="card"><div class="row" style="gap:14px;align-items:flex-end"><span class="dot" style="font-size:52px">'+met+'/'+TESTS.length+'</span><span class="small" style="padding-bottom:6px">tests at international scrum-half standard'+(next?'<br>Retest by '+niceD(next).slice(5):'')+'</span></div><div class="small faint" style="margin:8px 0 12px">Reference targets for elite backs. Tap a test to log a result or change its target with your S&C.</div>'+rows.join('')+'</div>';
}
function pctl(xs,p){const s=xs.slice().sort((a,b)=>a-b);if(!s.length)return null;const i=(s.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return s[lo]+(s[hi]-s[lo])*(i-lo)}
function gpsTargetsCard(){
  const P=S.pos.slice(-1)[0]; if(!P) return '';
  const me=P.rows.find(r=>r.me),o=P.rows.filter(r=>!r.me);
  const maxRef=Math.max(33.4,...S.gps.map(g=>g.sp||0)), spT=r1(maxRef*.95);
  const rows=[['Distance','rd','m'],['Fast running','hsr','m']].map(([n,k,u])=>{const p50=pctl(o.map(r=>r[k]),.5),p75=pctl(o.map(r=>r[k]),.75),v=me[k],ok=v>=p75;
    return '<div style="margin-top:12px"><div class="between"><span style="font-size:14px;font-weight:400">'+n+'</span><span style="font-size:14px">'+r0(v)+' '+u+'</span></div><div class="between small"><span>P50 '+r0(p50)+' · P75 '+r0(p75)+'</span><span class="'+(ok?'ok':'warn')+'">'+(ok?'ready (top 25%)':r0(p75-v)+' '+u+' to P75')+'</span></div></div>'});
  const wk=S.gps.filter(g=>g.date>=addD(S.gps.slice(-1)[0].date,-6)), bestSp=Math.max(...wk.map(g=>g.sp||0));
  const hist=S.pos.map(p=>{const m=p.rows.find(r=>r.me),oo=p.rows.filter(r=>!r.me);return {w:p.week,ok:m.rd>=pctl(oo.map(r=>r.rd),.75)&&m.hsr>=pctl(oo.map(r=>r.hsr),.75)}});
  return '<div class="sect label">Selection readiness · GPS</div><div class="card"><div class="small">Your coach\u2019s rule: top 25% of the backs on distance and fast running = ready for the week. Week '+P.week+'.</div>'+rows.join('')+
   '<div style="margin-top:12px"><div class="between"><span style="font-size:14px;font-weight:400">Top speed</span><span style="font-size:14px">'+r1(bestSp)+' km/h</span></div><div class="between small"><span>target 95% of max = '+spT+'</span><span class="'+(bestSp>=spT?'ok':'warn')+'">'+(bestSp>=spT?'hit':r1(spT-bestSp)+' km/h short')+'</span></div></div>'+
   '<hr><div class="row small" style="gap:8px;flex-wrap:wrap">'+hist.map(h=>'<span class="tag" style="'+(h.ok?'background:#f2f2f2;color:#111':'')+'">W'+h.w+(h.ok?' ✓':'')+'</span>').join('')+'</div><div class="small faint" style="margin-top:8px">Send Claude each weekly GPS report and it lands here.</div></div>';
}
function matchSection(d){
  const L=(S.matchLog||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const open=[];L.forEach(m=>(m.fix||[]).forEach((f,i)=>{if(f&&!(m.fixed||[])[i])open.push({m,f,i})}));
  let h='<div class="sect label">Matches & feedback</div><button class="pill w" data-act="matchNew">+ Log a match</button>';
  h+='<div class="card" style="margin-top:12px"><div class="between"><span class="label">Work-ons</span><span class="small">'+open.length+' open</span></div>'+(open.length?open.map(o=>'<div class="between" style="padding:11px 0;border-top:1px solid var(--line)"><div style="min-width:0"><div style="font-size:14px">'+esc(o.f)+'</div><div class="small">from '+esc(o.m.opp||'match')+' · '+niceD(o.m.date).slice(5)+'</div></div><button class="chip" data-act="fixDone" data-arg="'+o.m.id+'|'+o.i+'" style="flex:none">Fixed</button></div>').join(''):'<div class="small" style="margin-top:10px">Nothing open. After each match, list 3 things to fix and they stay here until you tick them off. Use film sessions to work on them.</div>')+'</div>';
  if(L.length) h+='<div class="card list">'+L.slice(0,5).map(m=>'<div><span>'+esc(m.opp||'Match')+'<div class="small">'+niceD(m.date).slice(5)+' · '+(m.min||0)+' min'+(m.rate?' · '+m.rate+'/10':'')+'</div></span><span class="small" style="text-align:right;max-width:55%">'+esc((m.coach||'').slice(0,60))+'</span></div>').join('')+'</div>';
  return h;
}
function carbPlan(d){
  const P=dayPlan(d),bw=S.profile.bw,team=S.teamDays[d],lm=lastMatch(d),since=lm?diffD(lm.date,d):99;
  let lo,hi,why;
  if(P.md===0){lo=7;hi=8;why='Match day. Carb up from breakfast.'}
  else if(P.md===1){lo=6;hi=7;why='Day before the match. Top up the tank.'}
  else if(since===1){lo=5;hi=6;why='Day after the match. Refuel.'}
  else if(team==='rest'){lo=3;hi=4;why='Rest day. Lighter on carbs.'}
  else if(team==='lus'&&P.it.some(x=>x.k==='gym')){lo=6;hi=7;why='Team session plus gym. Heavy day.'}
  else if(team==='lus'||P.it.some(x=>x.k==='gym')){lo=5;hi=6;why='Training day.'}
  else {lo=4;hi=5;why='Light day.'}
  return {lo:r0(lo*bw),hi:r0(hi*bw),gkg:lo+'\u2013'+hi+' g/kg',why};
}
function carbCard(d){
  const C=carbPlan(d),got=foodTotals(d).c,mx=C.hi*1.15;
  return '<div class="card"><div class="between"><span class="label">Carbs today</span><span class="small">'+C.gkg+'</span></div><div class="row" style="gap:10px;align-items:baseline;margin:10px 0 4px"><span class="num">'+r0(got)+'</span><span class="small">of '+C.lo+'\u2013'+C.hi+' g</span></div>'+
   '<div style="position:relative;height:8px;border-radius:4px;background:#26262a;margin:8px 0 6px"><div style="position:absolute;left:'+(C.lo/mx*100)+'%;width:'+((C.hi-C.lo)/mx*100)+'%;top:0;bottom:0;background:rgba(255,255,255,.12);border-radius:4px"></div><div style="position:absolute;left:0;top:0;bottom:0;width:'+Math.min(100,got/mx*100)+'%;background:#f2f2f2;border-radius:4px"></div></div><div class="small">'+esc(C.why)+'</div></div>';
}
Object.assign(ACT,{
  testOpen:id=>{const T=TESTS.find(t=>t.id===id),x=testVal(T),hist=(S.tests[id]||[]).slice().reverse();
    openSheet('<div class="label">Scorecard</div><h1 style="font-size:26px;margin:6px 0">'+T.n+'</h1><div class="row" style="gap:10px;align-items:flex-end"><span class="big" style="font-size:56px">'+tFmt(T,x&&x.v)+'</span><span class="small" style="padding-bottom:8px">'+T.u+'</span></div>'+
     (T.ratio?'<p class="small">Worked out from your estimated max in Train and your bodyweight. It updates as you lift.</p>':'<div class="f2" style="margin-top:14px"><div class="field"><label>New result ('+(T.time?'m:ss':T.u)+')</label><input id="tv" inputmode="decimal" placeholder="'+(T.time?'4:40':'')+'"></div><div class="field"><label>Date</label><input type="date" id="td" value="'+today()+'"></div></div>')+
     '<div class="field"><label>Target ('+(T.time?'seconds':T.u)+')</label><input id="tt" inputmode="decimal" value="'+T.t+'"></div><button class="pill w" data-act="testSave" data-arg="'+id+'">Save</button>'+
     (hist.length?'<div class="card list" style="margin-top:12px">'+hist.map(h=>'<div><span class="small">'+niceD(h.date).slice(5)+'</span><span>'+tFmt(T,h.v)+' '+T.u+'</span></div>').join('')+'</div>':''))},
  testSave:id=>{const T=TESTS.find(t=>t.id===id),r=$('#sheetBody');const tv=val(r,'tv');if(tv){let v=tv.includes(':')?tv.split(':').reduce((a,b)=>a*60+ +b,0):parseFloat(tv.replace(',','.'));if(!isNaN(v))(S.tests[id]=S.tests[id]||[]).push({date:val(r,'td')||today(),v})}
    const tt=parseFloat(val(r,'tt').replace(',','.'));if(tt){S.testT=S.testT||{};S.testT[id]=tt;T.t=tt}save();closeSheet();render();toast('Saved')},
  matchNew:()=>{const lm=lastMatch(addD(today(),1));openSheet('<h1 style="font-size:24px;margin-top:0">Log a match</h1><div class="f2"><div class="field"><label>Date</label><input type="date" id="md" value="'+(lm?lm.date:today())+'"></div><div class="field"><label>Minutes played</label><input id="mm" inputmode="numeric"></div></div><div class="field"><label>Opponent</label><input id="mo" value="'+esc(lm?lm.opp.split('(')[0].trim():'')+'"></div><div class="field"><label>How did you play, 1\u201310</label><input id="mr" inputmode="numeric"></div><div class="label" style="margin:6px 0">3 things that worked</div>'+[0,1,2].map(i=>'<input id="mw'+i+'" style="margin-bottom:6px">').join('')+'<div class="label" style="margin:10px 0 6px">3 things to fix</div>'+[0,1,2].map(i=>'<input id="mf'+i+'" style="margin-bottom:6px">').join('')+'<div class="field" style="margin-top:8px"><label>What the coach said</label><textarea id="mc" rows="3"></textarea></div><button class="pill w" data-act="matchSave">Save</button>')},
  matchSave:()=>{const r=$('#sheetBody');S.matchLog=S.matchLog||[];S.matchLog.push({id:uid(),date:val(r,'md'),min:+val(r,'mm')||0,opp:val(r,'mo'),rate:+val(r,'mr')||null,worked:[0,1,2].map(i=>val(r,'mw'+i)).filter(Boolean),fix:[0,1,2].map(i=>val(r,'mf'+i)).filter(Boolean),fixed:[],coach:val(r,'mc')});save();closeSheet();render();toast('Match saved')},
  fixDone:a=>{const[id,i]=a.split('|');const m=S.matchLog.find(x=>x.id===id);m.fixed=m.fixed||[];m.fixed[+i]=true;save();render();toast('Fixed. Nice.')},
});

/* ============ today's routines ============ */
function routinesToday(d){
  const ws=weekStart(d),left=diffD(d,addD(ws,6))+1,P=dayPlan(d),md=P.md,lm=lastMatch(d),since=lm?diffD(lm.date,d):99,rt=S.routines[d]||{};
  const film=since>=1&&since<=2?'Review your last match: tag 5 clips (passes, box kicks, defence) and write one fix.':md>=1&&md<=3?'Next opponent: their 9, kick exits, defensive line speed. 20 min.':'Study a top international 9 for 20 min. Note 3 habits to copy.';
  const R=[
    {k:'prehab',n:'Prehab',s:(footOn()?'15 min, light. Foot isometrics 5 \u00d7 45 s, band eversion, calf raises, hips. No Nordics.':'15 min, light. Hips, groin, hamstrings, shoulders. No Nordics.'),skip:md===0},
    {k:'mental',n:'Mental',s:md===0?'Match routine: 5 min box breathing, picture your first 3 involvements.':md===1?'10 min: visualise kick-off, first scrum, first box kick. Then breathing.':'10 min: box breathing, then replay one good and one bad moment from training.'},
    {k:'film',n:'Film study',s:film,skip:md===0},
    {k:'skills',n:'Skills',s:md===1?'Light: 20 passes each side, 5 box kicks. Sharp, not tired.':'Box kick 20 reps (hang time), passing 50 each side off the floor.',skip:md===0},
  ];
  return R.filter(r=>!r.skip).map(r=>{const t=S.targets[r.k]||0,c=weekCount(r.k,ws),doneToday=!!rt[r.k],need=Math.max(0,t-c+(doneToday?1:0));
    const due=doneToday||need>0&&(need>=left||need/left>=.34||(r.k==='film'&&(since<=2||md<=3))||r.k==='mental');return Object.assign(r,{t,c,doneToday,due})}).filter(r=>r.due);
}
function routinesTodayHtml(d){
  const R=routinesToday(d); if(!R.length) return '';
  return '<div class="sect label">Also today</div>'+R.map(r=>'<div class="item" style="align-items:flex-start;opacity:'+(r.doneToday?.55:1)+'"><div style="min-width:0;flex:1"><div class="t">'+r.n+' <span class="small">'+r.c+' / '+r.t+' this week</span></div><div class="s" style="margin-top:2px">'+esc(r.s)+'</div></div><button class="chip '+(r.doneToday?'on':'')+'" style="flex:none" data-act="rtToggle" data-arg="'+r.k+'">'+(r.doneToday?'Done \u2713':'Done')+'</button></div>').join('');
}
ACT.rtToggle=k=>{const d=today();S.routines[d]=S.routines[d]||{};if(S.routines[d][k]){delete S.routines[d][k];toast('Undone')}else{S.routines[d][k]=1;toast('Nice. Logged.')}save();render()};
