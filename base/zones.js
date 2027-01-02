/* ============ heart-rate zones ============ */
const ZN=['Z1','Z2','Z3','Z4','Z5'], ZNAME=['Easy','Aerobic','Tempo','Threshold','Max'];
function zoneBounds(){const m=S.profile.maxHR;return [.5,.6,.7,.8,.9].map(p=>Math.round(m*p))}
function zoneOf(hr){const b=zoneBounds();let z=-1;b.forEach((v,i)=>{if(hr>=v)z=i});return z}
function zoneTargets(ws){
  if(S.zoneT) return S.zoneT;
  return ws<'2027-01-05'?{easy:[150,180],z3:[60,80],z4:[25,35],z5:[8,12],above85:35}:{easy:[120,180],z3:[60,90],z4:[40,60],z5:[15,25],above85:35};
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
function hardDays(ws,upto){const set=new Set();S.sessions.filter(s=>s.date>=ws&&s.date<=(upto||addD(ws,6))).forEach(s=>{const r=sessZones(s);if(r&&r.z[3]+r.z[4]>=10)set.add(s.date)});return set}
function teamZoneAvg(){const rs=S.sessions.filter(s=>/rugby|team/i.test(s.title)).map(sessZones).filter(Boolean);
  if(!rs.length) return [10,20,20,12,4]; const a=[0,0,0,0,0];rs.forEach(r=>r.z.forEach((v,i)=>a[i]+=v/rs.length));return a}
function zonePlan(d){
  const ws=weekStart(d),T=zoneTargets(ws),W=weekZones(ws,d),z=W.z.slice();
  const left=[];for(let i=1;i<=diffD(d,addD(ws,6));i++)left.push(addD(d,i));
  const team=left.filter(x=>S.teamDays[x]==='lus').length, ta=teamZoneAvg();
  const proj=z.map((v,i)=>v+ta[i]*team);
  const matchWeek=S.matches.some(m=>m.date>=ws&&m.date<=addD(ws,6));
  const hard=hardDays(ws,d), hardToday=hard.has(d), hardYday=hard.has(addD(d,-1));
  const gap={z5:Math.max(0,T.z5[0]-proj[4]),z4:Math.max(0,T.z4[0]-proj[3]),z3:Math.max(0,T.z3[0]-proj[2]),easy:Math.max(0,T.easy[0]-proj[0]-proj[1])};
  const rd=readiness(d);
  let top=null,why='';
  if(matchWeek&&(gap.z4||gap.z5)){why='Match week: the match covers the hard minutes. No extra conditioning.'}
  else if(gap.z4||gap.z5){
    if(hardToday) why='You already went hard today.';
    else if(hardYday) why='Hard yesterday. Top up tomorrow if still short.';
    else if(hard.size>=3) why='Already 3 hard days this week. Stop there.';
    else if(rd!=null&&rd<55) why='Recovery is low. No top-up today.';
    else if(gap.z5>=gap.z4/2&&gap.z5>0) top={t:'Top-up: repeat sprints',s:'Bike, 2 sets of 6 × 30 s all out / 20 s easy. About '+r0(gap.z5)+' min short of Z5.'};
    else top={t:'Top-up: 4 × 4 min at threshold',s:'Bike at '+zoneBounds()[3]+'\u2013'+(zoneBounds()[4]-1)+' bpm, 3 min easy between. About '+r0(gap.z4)+' min short of Z4.'};
  } else if(gap.easy>30&&left.length<=3) top={t:'Easy spin',s:r0(gap.easy)+' min short of easy aerobic time. Z2 ride, nose breathing.',easy:true};
  if(!top&&!why) why='On track. No extra conditioning needed this week.';
  return {ws,T,W,z,proj,gap,top,why,matchWeek,team,hard};
}
function zonesCard(d,compact){
  const P=zonePlan(d),z=P.z,tot=z.reduce((a,b)=>a+b,0)||0,T=P.T,b=zoneBounds();
  const rows=[['Z1\u20132 easy',z[0]+z[1],T.easy,b[0]+'\u2013'+(b[2]-1)],['Z3 tempo',z[2],T.z3,b[2]+'\u2013'+(b[3]-1)],['Z4 threshold',z[3],T.z4,b[3]+'\u2013'+(b[4]-1)],['Z5 max',z[4],T.z5,b[4]+'+']];
  let h='<div class="card"><div class="between"><span class="label">Heart-rate zones · this week</span><span class="small">'+hm(tot)+' total</span></div>';
  rows.forEach(([n,v,t,bp])=>{const pct=tot?r0(v/tot*100):0,mx=t[1]*1.25,ok=v>=t[0];
    h+='<div style="margin-top:14px"><div class="between"><span style="font-size:14px;font-weight:400">'+n+' <span class="small">'+bp+'</span></span><span style="font-size:14px">'+r0(v)+' min <span class="small">· '+pct+'%</span></span></div>'+
    '<div style="position:relative;height:8px;border-radius:4px;background:#26262a;margin-top:7px"><div style="position:absolute;left:'+(t[0]/mx*100)+'%;width:'+((t[1]-t[0])/mx*100)+'%;top:0;bottom:0;background:rgba(255,255,255,.12);border-radius:4px"></div><div style="position:absolute;left:0;top:0;bottom:0;width:'+Math.min(100,v/mx*100)+'%;background:'+(ok?'#f2f2f2':'#8d8d93')+';border-radius:4px"></div></div>'+
    '<div class="small faint" style="margin-top:4px">target '+t[0]+'\u2013'+t[1]+' min'+(ok?' · <span class="ok">done</span>':'')+'</div></div>'});
  const above=z[3]+z[4];
  h+='<hr><div class="between"><span class="small">Above 85% of max (match intensity)</span><span style="font-size:14px">'+r0(above)+' / '+T.above85+' min</span></div>';
  h+='<div class="small" style="margin-top:10px;color:var(--tx)">'+esc(P.top?P.top.t+'. '+P.top.s:P.why)+'</div>';
  if(P.W.est) h+='<div class="small faint" style="margin-top:6px">Some sessions are estimated from average HR. Add zone minutes from Zepp when you log for exact numbers.</div>';
  if(!compact){const hist=[];const lab=[];for(let i=5;i>=0;i--){const w=addD(P.ws,-7*i);const x=weekZones(w).z;hist.push(x[3]+x[4]);lab.push(niceD(w).slice(5).replace(/^[A-Za-z]+ /,''))}
    h+='<div class="small" style="margin:14px 0 6px">Minutes above 85%, last 6 weeks</div>'+bars(hist,{h:50,labels:lab,goal:T.above85,max:Math.max(T.above85*1.5,...hist)});}
  return h+'</div>';
}
function betterCard(d){
  const c0=fitness('c',d),c1=fitness('c',addD(d,-7)),m0=fitness('m',d),m1=fitness('m',addD(d,-7));
  const lift=Object.entries(S.lifts).filter(([k,L])=>!L.acc).map(([k,L])=>{const h=liftHist(k);const old=h.filter(x=>x.date<=addD(d,-28)).pop();return old?{n:L.name,dlt:r1(h[h.length-1].e-old.e)}:null}).filter(Boolean);
  const w0=weekZones(weekStart(addD(d,-7))).z,w1=weekZones(weekStart(addD(d,-14))).z;
  const f=(a,b)=>a==null||b==null?'–':(a-b>=0?'+':'')+r0(a-b);
  const up=[c0-c1,m0-m1].filter(x=>!isNaN(x));const good=up.length&&up.every(x=>x>=0);
  return '<div class="card"><div class="label">Getting better?</div><div style="font-size:20px;margin:8px 0 12px">'+(!up.length?'Not enough weeks yet.':good?'Yes. Fitness is up on last week.':up.some(x=>x>=0)?'Partly. One load is up, one is down.':'Not this week. Fitness dipped.')+'</div>'+
   '<div class="grid2"><div><div class="small">Cardio fitness</div><div class="num" style="font-size:22px">'+(c0!=null?r0(c0):'–')+' <span class="small">'+f(c0,c1)+' vs last week</span></div></div><div><div class="small">Muscle fitness</div><div class="num" style="font-size:22px">'+(m0!=null?r0(m0):'–')+' <span class="small">'+f(m0,m1)+'</span></div></div></div>'+
   '<div class="small" style="margin-top:10px">Hard minutes last week '+r0(w0[3]+w0[4])+' (week before '+r0(w1[3]+w1[4])+')'+(lift.length?' · '+lift.map(l=>l.n+' '+(l.dlt>=0?'+':'')+l.dlt+' kg in 4 weeks').join(' · '):'')+'</div></div>';
}

