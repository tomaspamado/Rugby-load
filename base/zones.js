/* ============ heart-rate zones ============ */
const ZN=['Z1','Z2','Z3','Z4','Z5'], ZNAME=['Easy','Aerobic','Tempo','Threshold','Max'];
function zoneBounds(){const m=S.profile.maxHR;return [.5,.6,.7,.8,.9].map(p=>Math.round(m*p))}
function zoneOf(hr){const b=zoneBounds();let z=-1;b.forEach((v,i)=>{if(hr>=v)z=i});return z}
const ZBASE0={easy:[150,180],z3:[60,80],z4:[25,35],z5:[8,12],above85:35}, ZBASE={easy:[120,180],z3:[60,90],z4:[40,60],z5:[15,25],above85:35}, ZSTART='2027-01-04';
function weekHit(ws,T){const z=zones7(addD(ws,6)).z;return z[3]>=T.z4[0]&&z[4]>=T.z5[0]}
const zpMemo={};
function zoneProgress(ws){
  if(ws<=ZSTART) return {f:1,deload:false,n:0};
  if(zpMemo[ws]) return zpMemo[ws];
  const n=Math.round(diffD(ZSTART,ws)/7), prev=addD(ws,-7), P=zoneProgress(prev);
  let f=P.baseF||1; const Tp=zoneTargets(prev);
  if(!P.deload&&weekHit(prev,Tp)) f=Math.min(1.4,f+.07);
  const deload=n%4===3;
  return zpMemo[ws]={f:deload?f*.7:f,baseF:f,deload,n};
}
function zoneTargets(ws){
  if(S.zoneT) return S.zoneT;
  if(ws<ZSTART) return ZBASE0;
  const P=zoneProgress(ws),sc=a=>a.map(v=>Math.round(v*P.f));
  return {easy:ZBASE.easy,z3:sc(ZBASE.z3),z4:sc(ZBASE.z4),z5:sc(ZBASE.z5),above85:Math.round(35*Math.min(P.f,1.2)),f:P.f,deload:P.deload};
}
function sessZones(s){
  if(s.z&&s.z.some(v=>v>0)) return {z:s.z.map(v=>+v||0),est:false};
  if(!s.min) return null;
  let zi; if(s.avgHR) zi=zoneOf(s.avgHR); else if(s.rpe) zi=s.rpe<=3?0:s.rpe<=5?1:s.rpe<=6?2:s.rpe<=8?3:4; else return null;
  if(zi<0) return {z:[0,0,0,0,0],est:true};
  const z=[0,0,0,0,0]; z[zi]+=s.min*.6; if(zi>0) z[zi-1]+=s.min*.2; else z[zi]+=s.min*.2; if(zi<4) z[zi+1]+=s.min*.2; else z[zi]+=s.min*.2;
  return {z,est:true};
}
function weekZones(ws,upto){const z=[0,0,0,0,0];let est=false;const end=upto||addD(ws,6);
  S.sessions.filter(s=>s.date>=ws&&s.date<=end).forEach(s=>{const r=sessZones(s);if(!r)return;r.z.forEach((v,i)=>z[i]+=v);if(r.est)est=true});return {z,est}}
function zones7(d){
  const imp=(S.zoneImport||[]).filter(x=>x.date<=d&&x.date>addD(d,-7)).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const z=[0,0,0,0,0];let est=false,from=addD(d,-6);
  if(imp){const keep=(7-diffD(imp.date,d))/7;imp.z.forEach((v,i)=>z[i]+=v*keep);from=addD(imp.date,1)}
  S.sessions.filter(s=>s.date>=from&&s.date<=d).forEach(s=>{const r=sessZones(s);if(!r)return;r.z.forEach((v,i)=>z[i]+=v);if(r.est)est=true});
  return {z,est,imp};
}
function hardDays(ws,upto){const set=new Set();S.sessions.filter(s=>s.date>=ws&&s.date<=(upto||addD(ws,6))).forEach(s=>{const r=sessZones(s);if(r&&r.z[3]+r.z[4]>=10)set.add(s.date)});return set}
function teamZoneAvg(){const rs=S.sessions.filter(s=>/rugby|team/i.test(s.title)).map(sessZones).filter(Boolean);
  if(!rs.length) return [10,20,20,12,4]; const a=[0,0,0,0,0];rs.forEach(r=>r.z.forEach((v,i)=>a[i]+=v/rs.length));return a}
function zonePlan(d){
  const ws=weekStart(d),T=zoneTargets(ws),W=zones7(d),z=W.z.slice();
  const ta=teamZoneAvg(), teamToday=S.teamDays[d]==='lus'&&!S.sessions.some(x=>x.date===d&&/rugby|team/i.test(x.title));
  const proj=z.map((v,i)=>v+(teamToday?ta[i]:0));
  const matchWeek=S.matches.some(m=>m.date>=ws&&m.date<=addD(ws,6));
  const hard=hardDays(addD(d,-6),d), hardToday=hard.has(d), hardYday=hard.has(addD(d,-1));
  const gap={z5:Math.max(0,T.z5[0]-proj[4]),z4:Math.max(0,T.z4[0]-proj[3]),z3:Math.max(0,T.z3[0]-proj[2]),easy:W.imp?0:Math.max(0,T.easy[0]-proj[0]-proj[1])};
  const rd=readiness(d);
  let top=null,why='';
  if(matchWeek&&(gap.z4||gap.z5)){why='Match week: the match covers the hard minutes. No extra conditioning.'}
  else if(gap.z4||gap.z5){
    if(hardToday) why='You already went hard today.';
    else if(hardYday) why='Hard yesterday. Top up tomorrow if still short.';
    else if(hard.size>=3) why='Already 3 hard days in the last 7. Stop there.';
    else if(rd!=null&&rd<55) why='Recovery is low. No top-up today.';
    else if(gap.z5>0&&gap.z4<=gap.z5*3) top={t:'Top-up: Z5 repeats',s:'Bike, 2 sets of 6 \u00d7 30 s hard / 20 s easy, 4 min between sets. Keep going until HR passes '+zoneBounds()[4]+'. About '+r0(gap.z5)+' min short of Z5.'};
    else top={t:'Top-up: 4 \u00d7 4 min at threshold',s:'Bike at '+zoneBounds()[3]+'\u2013'+(zoneBounds()[4]-1)+' bpm, 3 min easy between. About '+r0(gap.z4)+' min short of Z4.'};
  } else if((()=>{const L=loadState('c',d);return L.v!=null&&L.r<1&&!matchWeek&&!hardToday&&(rd==null||rd>=55)})()) top={t:'Aerobic ride 45 min',s:'Z2\u2013Z3 ('+zoneBounds()[1]+'\u2013'+(zoneBounds()[3]-1)+' bpm). Cardio load is under your fitness, so this keeps it climbing.'};
  else if(gap.easy>30) top={t:'Easy spin',s:r0(gap.easy)+' min short of easy aerobic time. Z2 ride, nose breathing.',easy:true};
  if(!top&&!why) why='On track. No extra conditioning needed.';
  return {ws,T,W,z,proj,gap,top,why,matchWeek,hard};
}
function zonesCard(d,compact){
  const P=zonePlan(d),z=P.z,tot=z.reduce((a,b)=>a+b,0)||0,T=P.T,b=zoneBounds();
  const rows=[['Z1\u20132 easy',z[0]+z[1],T.easy,b[0]+'\u2013'+(b[2]-1)],['Z3 tempo',z[2],T.z3,b[2]+'\u2013'+(b[3]-1)],['Z4 threshold',z[3],T.z4,b[3]+'\u2013'+(b[4]-1)],['Z5 max',z[4],T.z5,b[4]+'+']];
  let h='<div class="card"><div class="between"><span class="label">Heart-rate zones · last 7 days</span><button class="small" data-act="zImport" style="text-decoration:underline">Update from Bevel</button></div><div class="small" style="margin-top:4px">'+hm(tot)+' total'+(P.W.imp?' · from Bevel '+niceD(P.W.imp.date).slice(5):'')+'</div>';
  rows.forEach(([n,v,t,bp],ri)=>{if(ri===0&&P.W.imp){t=[v,v];}const pct=tot?r0(v/tot*100):0,mx=Math.max(t[1]*1.25,v*1.05,1),ok=v>=t[0];
    h+='<div style="margin-top:14px"><div class="between"><span style="font-size:14px;font-weight:400">'+n+' <span class="small">'+bp+'</span></span><span style="font-size:14px">'+r0(v)+' min <span class="small">· '+pct+'%</span></span></div>'+
    '<div style="position:relative;height:8px;border-radius:4px;background:#26262a;margin-top:7px"><div style="position:absolute;left:'+(t[0]/mx*100)+'%;width:'+((t[1]-t[0])/mx*100)+'%;top:0;bottom:0;background:rgba(255,255,255,.12);border-radius:4px"></div><div style="position:absolute;left:0;top:0;bottom:0;width:'+Math.min(100,v/mx*100)+'%;background:'+(ok?'#f2f2f2':'#8d8d93')+';border-radius:4px"></div></div>'+
    '<div class="small faint" style="margin-top:4px">'+(ri===0&&P.W.imp?'all-day time, includes daily life':'target '+t[0]+'\u2013'+t[1]+' min'+(ok?' · <span class="ok">done</span>':''))+'</div></div>'});
  const above=z[3]+z[4];
  h+='<hr><div class="between"><span class="small">Above 85% of max (match intensity)</span><span style="font-size:14px">'+r0(above)+' / '+T.above85+' min</span></div>';
  h+='<div class="small" style="margin-top:10px;color:var(--tx)">'+esc(P.top?P.top.t+'. '+P.top.s:P.why)+'</div>';
  if(P.W.est) h+='<div class="small faint" style="margin-top:6px">Some sessions are estimated from average HR. Add zone minutes from Zepp when you log for exact numbers.</div>';
  if(S.zoneRef) h+='<div class="small faint" style="margin-top:8px">Last 30 days, per week: Z3 '+S.zoneRef.z3+' min · Z4 '+S.zoneRef.z4+' min · Z5 '+S.zoneRef.z5+' min</div>';
  if(!compact){const hist=[];const lab=[];for(let i=5;i>=0;i--){const w=addD(P.ws,-7*i);const x=weekZones(w).z;hist.push(x[3]+x[4]);lab.push(niceD(w).slice(5).replace(/^[A-Za-z]+ /,''))}
    h+='<div class="small" style="margin:14px 0 6px">Minutes above 85%, last 6 weeks</div>'+bars(hist,{h:50,labels:lab,goal:T.above85,max:Math.max(T.above85*1.5,...hist)});}
  return h+'</div>';
}
function betterCard(d){
  const c0=fitness('c',d),c1=fitness('c',addD(d,-7)),m0=fitness('m',d),m1=fitness('m',addD(d,-7));
  const lift=Object.entries(S.lifts).filter(([k,L])=>!L.acc).map(([k,L])=>{const h=liftHist(k);const old=h.filter(x=>x.date<=addD(d,-28)).pop();return old?{n:L.name,dlt:r1(h[h.length-1].e-old.e)}:null}).filter(Boolean);
  const w0=zones7(d).z,w1=zones7(addD(d,-7)).z;
  const f=(a,b)=>a==null||b==null?'–':(a-b>=0?'+':'')+r0(a-b);
  const up=[c0-c1,m0-m1].filter(x=>!isNaN(x));const good=up.length&&up.every(x=>x>=0);
  return '<div class="card"><div class="label">Getting better?</div><div style="font-size:20px;margin:8px 0 12px">'+(!up.length?'Not enough weeks yet.':good?'Yes. Fitness is up on last week.':up.some(x=>x>=0)?'Partly. One load is up, one is down.':'Not this week. Fitness dipped.')+'</div>'+
   '<div class="grid2"><div><div class="small">Cardio fitness</div><div class="num" style="font-size:22px">'+(c0!=null?r0(c0):'–')+' <span class="small">'+f(c0,c1)+' vs last week</span></div></div><div><div class="small">Muscle fitness</div><div class="num" style="font-size:22px">'+(m0!=null?r0(m0):'–')+' <span class="small">'+f(m0,m1)+'</span></div></div></div>'+
   '<div class="small" style="margin-top:10px">Minutes above 85%, last 7 days '+r0(w0[3]+w0[4])+' (7 days before '+r0(w1[3]+w1[4])+')'+(lift.length?' · '+lift.map(l=>l.n+' '+(l.dlt>=0?'+':'')+l.dlt+' kg in 4 weeks').join(' · '):'')+'</div></div>';
}


Object.assign(ACT,{
  zImport:()=>{const I=(S.zoneImport||[]).slice(-1)[0];openSheet('<div class="label">From Bevel \u2192 Heart Rate Zones \u2192 7D</div><h1 style="font-size:26px;margin:6px 0">Last 7 days</h1><p class="small">Type each zone\u2019s time as shown (like 3h37 or 83).</p>'+[1,2,3,4,5].map(i=>'<div class="between" style="padding:6px 0"><span style="font-size:15px">Zone '+i+' <span class="small">'+ZNAME[i-1]+'</span></span><input id="zi'+i+'" style="width:110px;text-align:right" placeholder="0h00"></div>').join('')+'<button class="pill w" data-act="zSave" style="margin-top:14px">Save</button>')},
  zSave:()=>{const r=$('#sheetBody');const pm=t=>{t=t.trim().toLowerCase();if(!t)return 0;const h=t.match(/(\d+)\s*h/),m=t.match(/(\d+)\s*m?$/);if(h)return +h[1]*60+(t.replace(/.*h/,'').match(/\d+/)?+t.replace(/.*h/,'').match(/\d+/)[0]:0);return m?+m[1]:0};
    const z=[1,2,3,4,5].map(i=>pm(val(r,'zi'+i)));S.zoneImport=(S.zoneImport||[]).filter(x=>x.date!==today());S.zoneImport.push({date:today(),z});save();closeSheet();render();toast('Zones updated')},
});

function climbCard(d){
  const L=loadState('c',d); if(L.f==null) return '';
  const lo=r0(L.f),hi=r0(L.f*1.2),gain=r1(L.f*.12/6),T=zoneTargets(weekStart(d));
  const st=L.v==null?'':L.r<1?'Under your fitness: you hold or lose fitness.':L.r<=1.3?'In the climbing zone.':'Above 1.3 \u00d7 fitness: too much, injury risk goes up.';
  return '<div class="card"><div class="label">Keep climbing</div><div style="font-size:18px;margin:8px 0 6px">Keep cardio load between '+lo+' and '+hi+'.</div><div class="small">'+st+' Holding about '+r0(L.f*1.12)+' lifts cardio fitness roughly '+gain+' a week. Hit your zone targets and the targets step up 7% the next week. Every 4th week is lighter (70%) so the gains stick.'+(T.deload?' <b>This is a lighter week.</b>':'')+'</div></div>';
}
