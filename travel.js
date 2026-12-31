/* Travel tab: trips, shared expenses, who owes what. Uses helpers from the main script (window.MDA). */
(()=>{'use strict';
const A=window.MDA,$=s=>document.querySelector(s),esc=A.esc,RM=A.RM,rm=A.rm;
const CUR=['JPY','THB','SGD','IDR','KRW','CNY','HKD','TWD','VND','PHP','USD','EUR','GBP','AUD','INR','MYR'];
const TC=[['food','Food & drinks'],['transport','Transport'],['stay','Stay'],['shopping','Shopping'],['fun','Tickets & fun'],['other','Other']];
const TCN=Object.fromEntries(TC);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const num=v=>parseFloat(String(v).replace(/[^\d.,]/g,'').replace(/^(\d+),(\d{1,2})$|^(0),(\d+)$/,'$1$3.$2$4').replace(/,/g,''))||0;
const r2=n=>Math.round(n*100)/100;
let ed=null,openOwes=false;

function E(date,desc,amt,cat,split,by){return{id:uid(),date,desc,amt,cur:'JPY',rate:0.0295,myr:null,by:by||'me',split:split||null,cat}}
function sampleTrip(){return{id:'sample',sample:true,name:'Sample: Tokyo with friends',cur:'JPY',rate:0.0295,rateOn:'',
  people:[{id:'a',name:'Aiman'},{id:'b',name:'Mei Ling'},{id:'c',name:'Raj'}],
  exp:[E('2026-12-01','Airbnb Shinjuku, 4 nights',96000,'stay'),E('2026-12-01','Suica cards top up',8000,'transport'),E('2026-12-02','Ichiran ramen',5200,'food'),E('2026-12-02','teamLab tickets',15200,'fun'),E('2026-12-03','Don Quijote snacks',6400,'shopping',['me','a']),E('2026-12-03','Izakaya dinner',18600,'food',null,'b'),E('2026-12-04','Airport limousine bus',12800,'transport')],
  pay:[{id:'p1',from:'a',amt:500,date:'2026-12-05',note:'DuitNow'}]}}
let ctx='travel'; // 'travel' or 'bills' (everyday split bills with colleagues)
function allTrips(){const s=A.S;if(!s.trips)s.trips=[];if(!s.trips.some(t=>!t.bills)){s.trips.push(sampleTrip());s.tripId='sample'}return s.trips}
function trips(){return allTrips().filter(t=>!t.bills)}
const cur0=()=>$('#xCur')?$('#xCur').value:'MYR';
const splitNames=v=>String(v||'').split(/[,\n;]+| and | & /i).map(z=>z.trim()).filter(Boolean);
function billsTrip(){const a=allTrips();let b=a.find(t=>t.bills);if(!b){b={id:'bills',bills:true,name:'Split bills',cur:'MYR',rate:1,people:[],exp:[],pay:[]};a.push(b)}return b}
function trip(){if(ctx==='bills')return billsTrip();const ts=trips();return ts.find(t=>t.id===A.S.tripId)||ts[ts.length-1]}
const ids=t=>['me',...t.people.map(p=>p.id)];
const nameOf=(t,id)=>id==='me'?'Me':id==='~'?'People without names':(t.people.find(p=>p.id===id)||{name:'?'}).name;
const val=e=>e.myr!=null?e.myr:e.cur==='MYR'?e.amt:e.amt*(e.rate||0);
const fx=(amt,cur)=>cur==='MYR'?RM(amt):cur+' '+(A.mask?'•••':amt.toLocaleString('en-MY',{maximumFractionDigits:2}));
const day=d=>{const x=new Date(d+'T00:00:00');return x.getDate()+' '+A.MN[x.getMonth()].slice(0,3)};
function parts(t,e){if(t.bills&&e.heads>=2){const m0=r2(val(e)),my=e.mine!=null&&e.amt>0?r2(m0*Math.min(1,Math.max(0,e.mine/e.amt))):r2(m0/e.heads);return{me:my,'~':r2(m0-my)}}
  const m=r2(val(e)),all=ids(t),sp=(e.split&&e.split.length?e.split:all).filter(i=>all.includes(i)),o={};
  if(e.shares){let s=0;for(const i of sp)s+=+e.shares[i]||0;for(const i of sp)o[i]=s?m*(+e.shares[i]||0)/s:0}else for(const i of sp)o[i]=m/sp.length;
  let tot=0;for(const i in o){o[i]=Math.round(o[i]*100)/100;tot+=o[i]}const d=Math.round((m-tot)*100)/100,k=d&&sp.length?('me' in o?'me':sp[0]):null;if(k)o[k]=Math.round((o[k]+d)*100)/100;return o}
const SMAP={food:'food',transport:'transport',stay:'fun',shopping:'shopping',fun:'fun',other:'other'};
function hideRow(x,e){if(x.cat!=='moved'){x.pcat=x.cat;x.cat='moved'}x.tripx=e.id}
/* a "to claim back" mark follows the money: it goes from the card payment to my share when they are matched, and back when they are separated */
const shareOf=x=>A.S.tx.find(z=>z!==x&&((z.auto&&x.bill&&z.bill===x.bill)||(z.trip&&x.tripx&&z.exp===x.tripx)));
function claimTo(x,s){if(!x||!x.claim)return;x.hcl=x.claim;delete x.claim;if(!s.claim){s.claim=x.hcl;s.clx=1}}
function claimBack(x,s){if(!x.hcl)return;if(s&&s.clx){if(s.claim)x.claim=s.claim;delete s.claim;delete s.clx}else x.claim=x.hcl;delete x.hcl}
const keepCl=o=>({...(o&&o.claim?{claim:o.claim}:{}),...(o&&o.clx?{clx:1}:{})});
function showRow(x,s){claimBack(x,s||shareOf(x));if(x.cat==='moved')x.cat=x.pcat||MD.categorise(x.desc,x.dir,x.src);delete x.pcat;delete x.tripx;delete x.bill;delete x.payx}
function pushShare(t,quiet,noRender){const S=A.S;if(S.sample){S.tx=[];S.sample=false}
  const old=new Map(S.tx.filter(x=>x.trip===t.id&&x.exp).map(x=>[x.exp,x]));
  S.tx=S.tx.filter(x=>x.trip!==t.id);let n=0,sum=0;
  for(const x of S.tx)if(x.tripx&&!allTrips().some(z=>z.exp.some(e=>e.id===x.tripx&&e.txId===x.id)))showRow(x,old.get(x.tripx));
  for(const e of t.exp){const p=r2(parts(t,e).me||0);
    if(e.txId){const x=S.tx.find(z=>z.id===e.txId);if(x)hideRow(x,e);else e.txId=null}
    if(p<0.005)continue;const o=old.get(e.id);S.tx.push({id:S.seq++,date:e.date,desc:e.desc+' (my share)',amt:p,dir:'out',src:'Trip: '+t.name,cat:o&&o.ucat?o.cat:SMAP[e.cat]||'other',ucat:!!(o&&o.ucat),trip:t.id,exp:e.id,...keepCl(o)});if(e.txId)claimTo(S.tx.find(z=>z.id===e.txId),S.tx[S.tx.length-1]);n++;sum+=p}
  t.pushed=A.today;if(!noRender){A.save();render()}if(!quiet)A.toast(n+(n===1?' item, ':' items, ')+RM(sum)+', added to Spending')}
/* After transactions are removed in Spending: drop dead links and put bill shares back. */
function relink(){const S=A.S,live=new Set(S.tx.map(x=>x.id));
  for(const t of allTrips())for(const e of t.exp){if(e.txId&&!live.has(e.txId)){e.txId=null;if(e.use==='full')e.use=null;if(e.myrTx){e.myr=null;e.myrTx=false}}}
  {const pays=new Set();for(const t of allTrips())for(const p of t.pay||[]){if(p.txId&&!live.has(p.txId))p.txId=null;if(p.txId)pays.add(p.id)}for(const x of S.tx)if(x.payx&&!pays.has(x.payx))showRow(x)}
  for(const t of allTrips())if(!t.bills&&t.pushed&&t.exp.length)pushShare(t,true,true);
  const b=allTrips().find(t=>t.bills);if(b)for(const e of b.exp)if(e.use!=='full'&&!S.tx.some(z=>z.bill===e.id&&z.auto))syncBill(b,e)}
function calc(t){
  const owes={},paid={},back={};for(const i of ids(t))owes[i]=paid[i]=back[i]=0;
  let total=0;
  for(const e of t.exp){const m=r2(val(e)),pt=parts(t,e);total+=m;
    if(e.by in paid)paid[e.by]+=m;for(const i in pt)owes[i]+=pt[i]}
  for(const p of t.pay)if(p.from in back)back[p.from]+=p.amt;
  const bal={};for(const p of t.people)bal[p.id]=r2(owes[p.id]-paid[p.id]-back[p.id]);
  const net={};let got=0;for(const i of ids(t))net[i]=owes[i]-paid[i];for(const p of t.people){net[p.id]-=back[p.id];got+=back[p.id]}net.me+=got;
  const thr=t.done?Math.max(Math.min(2,Math.max(0.05,total*0.02)),Math.min(20,total*0.03)):Math.min(2,Math.max(0.05,total*0.02)),ow={},key=(a,b)=>a+'\u0001'+b,all=ids(t),moves=[];
  for(const e of t.exp){const pt=parts(t,e);if(!all.includes(e.by))continue;for(const i in pt)if(i!==e.by)ow[key(i,e.by)]=(ow[key(i,e.by)]||0)+pt[i]}
  for(const p of t.pay){if(!all.includes(p.from))continue;if(p.amt>0)ow[key(p.from,'me')]=(ow[key(p.from,'me')]||0)-p.amt;else ow[key('me',p.from)]=(ow[key('me',p.from)]||0)+p.amt}
  for(let a=0;a<all.length;a++)for(let b=a+1;b<all.length;b++){const n=r2((ow[key(all[a],all[b])]||0)-(ow[key(all[b],all[a])]||0));if(n>=thr)moves.push({f:all[a],t:all[b],a:n});else if(n<=-thr)moves.push({f:all[b],t:all[a],a:-n})}
  moves.sort((x,y)=>((y.f==='me'||y.t==='me')-(x.f==='me'||x.t==='me'))||y.a-x.a);
  return{owes,paid,back,bal,total,net,moves,thr};
}

function render(){return A.masked(render0)}
function render0(){
  if(ctx==='bills')return renderBills();
  const t=trip(),c=calc(t),ts=trips(),host=$('#tabTravel');if(!host)return;
  const owedMe=t.people.reduce((s,p)=>s+Math.max(0,c.bal[p.id]),0),iOwe=t.people.reduce((s,p)=>s+Math.max(0,-c.bal[p.id]),0),due=owedMe>0.004||iOwe<0.005?owedMe:-iOwe,backAll=t.people.reduce((s,p)=>s+c.back[p.id],0);
  let h='<header class="hero"><div class="hero-in"><div class="top"><div class="months" style="flex-wrap:wrap"><select id="tripSel" aria-label="Trip">'+ts.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===t.id?' selected':'')+'>'+esc(x.name)+(x.done?' (finished)':'')+'</option>').join('')+'</select><button data-t="newtrip" style="padding:0 12px">New trip</button><button data-t="tripset" style="padding:0 12px">Edit trip</button></div></div>'+
    '<p class="small" style="margin:0;color:var(--hero-muted)">Trips with friends.</p><div><div class="eyebrow">'+(sumToMe(c)>0&&sumToMe(c)>=iOweSum(c)?'Friends still owe you':iOweSum(c)>0?'You owe':'You are all settled')+'</div><p class="total"><small>RM</small>'+rm(Math.max(sumToMe(c),iOweSum(c)))+'</p></div>'+
    '<p class="heroline">'+c.moves.slice(0,5).map(m=>(m.f==='me'?'You pay '+esc(nameOf(t,m.t)):esc(nameOf(t,m.f))+(m.t==='me'?' pays you':' still pays '+esc(nameOf(t,m.t))))+' <b>'+RM(m.a)+'</b><br>').join('')+'Trip total <b>'+RM(c.total)+'</b> · your own share <b>'+RM(c.owes.me)+'</b>'+(()=>{let inn=0,out=0;for(const p of t.pay){if(p.amt>0)inn+=p.amt;else out-=p.amt}return(inn?'<br>Friends paid you back <b>'+RM(inn)+'</b>':'')+(out?'<br>You paid friends back <b>'+RM(out)+'</b>':'')})()+'</p></div></header><main class="wrap">';
  if(t.sample)h+='<div class="card banner"><p><b>This is a sample trip.</b> <span class="muted">Start your own trip and the sample disappears.</span></p><button class="btn primary" data-t="newtrip">Start a trip</button></div>';
  h+='<div class="grid">';
  // who owes
  const nOwe=new Set(c.moves.flatMap(m=>[m.f,m.t]).filter(i=>i!=='me')).size;
  h+='<details class="card fold" id="owesBox"'+(openOwes?' open':'')+'><summary><span><h2>Who owes what</h2><span class="small muted">'+t.people.length+(t.people.length===1?' friend':' friends')+' · '+(nOwe?nOwe+' not settled':'all settled')+'</span></span></summary>'+(t.people.length?t.people.map(p=>{const b=c.bal[p.id];
    const mv=c.moves.filter(m=>m.f===p.id||m.t===p.id),pill=!mv.length?'<span class="pill ok">Settled</span>':mv.map(m=>m.f===p.id?'<span class="pill">Pays '+(m.t==='me'?'you':esc(nameOf(t,m.t)))+' '+RM(m.a)+'</span>':m.f==='me'?'<span class="pill rev">You owe '+esc(p.name)+' '+RM(m.a)+'</span>':'<span class="pill ok">Gets '+RM(m.a)+' from '+esc(nameOf(t,m.f))+'</span>').join(' ');
    return'<div class="orow"><div class="who"><div class="nm">'+esc(p.name)+'</div><div class="small muted">Share '+RM(c.owes[p.id])+(c.paid[p.id]?' · paid for the group '+RM(c.paid[p.id]):'')+(()=>{let a=0,b=0;for(const q of t.pay)if(q.from===p.id){if(q.amt>0)a+=q.amt;else b-=q.amt}return(a?' · paid you back '+RM(a):'')+(b?' · you paid them '+RM(b):'')})()+'</div></div><div class="rt">'+pill+'<button class="btn" data-t="pay" data-x="'+esc(p.id)+'">Record payment</button></div></div>'}).join(''):'<p class="empty">Add your friends in Settings.</p>')+
    '<button class="btn" data-t="copysum" style="width:100%;margin-top:12px">Copy summary to send to friends</button></details>';
  // categories
  const cm=new Map();for(const e of t.exp)cm.set(e.cat||'other',(cm.get(e.cat||'other')||0)+val(e));
  const cl=[...cm.entries()].sort((a,b)=>b[1]-a[1]),top=cl.length?cl[0][1]:1;
  h+='<section class="card"><h2>Where the trip money went</h2>'+(cl.length?cl.map(([k,v])=>'<div class="crow"><span class="hd"><span class="nm">'+esc(TCN[k]||k)+'<span class="pc">'+Math.round(v/(c.total||1)*100)+'%</span></span><span>'+RM(v)+'</span></span><span class="tr"><span style="width:'+(v/top*100).toFixed(1)+'%"></span></span></div>').join(''):'<p class="empty">No expenses yet.</p>')+(t.sample?'':'<p class="note small muted">When the trip is over, add only <b>your own share</b> ('+RM(c.owes.me)+') to Spending, sorted by type.'+(t.pushed?' Last added '+day(t.pushed)+'. It updates by itself when the trip changes.':'')+'</p><button class="btn" data-t="pushshare" style="width:100%">'+(t.pushed?'Update my share in Spending':'Add my share to Spending')+'</button>'+(n9=>n9?'<p class="note small" style="margin-top:10px"><b>'+n9+(n9===1?' expense':' expenses')+' you paid may also be on your card statement.</b> Until you match them they can be counted twice in Spending.</p>':'')(loose(t))+'<button class="btn" data-t="match" style="width:100%;margin-top:8px">Match with my card statement</button>')+'</section>';
  // rate
  if(t.cur!=='MYR'){const exact=t.exp.filter(e=>e.myr!=null).length;
    h+='<section class="card span2"><h2>Exchange rate</h2><div class="orow" style="border:0;padding:0"><div class="who"><b>1 '+esc(t.cur)+' = RM '+(t.rate?+t.rate.toPrecision(5):'not set')+'</b>'+(t.rateOn?' <span class="muted small">set '+day(t.rateOn)+'</span>':'')+'</div><button class="btn" data-t="liverate">Update rate</button></div>'+
      '<details><summary class="small">More: exact RM amounts and final rate</summary><p class="small muted" style="margin:6px 0 10px">Each expense keeps the rate from the day you added it'+(exact?' ('+exact+' already use the exact RM amount)':'')+'. After the trip, match your card statement to get the exact RM, or apply one final rate to the rest.</p><div class="tools"><button class="btn primary" data-t="match">Fill exact RM from my statements</button><button class="btn" data-t="typerate">Type a rate</button><button class="btn" data-t="applyrate">Apply this rate to all expenses</button></div></details></section>'}
  // expenses
  const ex=t.exp.slice().sort((a,b)=>b.date.localeCompare(a.date));
  h+='<section class="card span2"><h2>Expenses ('+ex.length+')</h2>'+(ex.length?ex.map(e=>{const sp=e.split&&e.split.length?e.split:null;
    return'<button class="xrow" data-t="editexp" data-x="'+esc(e.id)+'"><span class="nm">'+esc(e.desc)+'</span><span class="am">'+RM(val(e))+'</span><span class="mt">'+day(e.date)+(e.cur!=='MYR'?' · '+esc(fx(e.amt,e.cur)):'')+(e.myr!=null&&e.cur!=='MYR'?' · exact RM':'')+(lx=>lx?' · card: '+esc(lx.desc.slice(0,22)):'')(e.txId&&A.S.tx.find(z=>z.id===e.txId))+' · paid by '+esc(nameOf(t,e.by))+' · '+(e.shares?'own amounts: '+esc((sp||ids(t)).map(i=>nameOf(t,i)+' '+(A.mask?'•••':+e.shares[i]||0)).join(', ')):sp?'split: '+esc(sp.map(i=>nameOf(t,i)).join(', ')):'split by everyone')+'</span></button>'}).join(''):'<p class="empty">No expenses yet. Tap Add expense.</p>')+'</section>';
  // payments
  if(t.pay.length)h+='<section class="card span2"><h2>Payments recorded</h2>'+t.pay.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>'<div class="mrow" style="grid-template-columns:minmax(0,1fr) auto auto"><span class="nm">'+(p.amt>=0?esc(nameOf(t,p.from))+' paid you':'You paid '+esc(nameOf(t,p.from)))+'<span class="ct small muted">'+day(p.date)+(p.note?' · '+esc(p.note):'')+'</span></span><span>'+RM(Math.abs(p.amt))+'</span><button class="btn ghost" data-t="delpay" data-x="'+esc(p.id)+'" aria-label="Delete this payment" style="min-height:36px;padding:4px 10px">✕</button></div>').join('')+'</section>';
  host.innerHTML=h+'</div></main>';
}

/* Everyday split bills */
function syncBill(t,e){const S=A.S,o=S.tx.find(z=>z.bill===e.id&&z.auto);S.tx=S.tx.filter(z=>!(z.bill===e.id&&z.auto));if(e.use==='full')return;
  const my=r2(parts(t,e).me||0);if(my<0.005)return;if(S.sample){S.tx=[];S.sample=false}
  S.tx.push({id:S.seq++,date:(S.tx.find(z=>z.id===e.txId)||e).date,desc:e.desc+' (my share)',amt:my,dir:'out',src:'Split bill',cat:o&&o.ucat?o.cat:SMAP[e.cat]||'food',ucat:!!(o&&o.ucat),bill:e.id,auto:true,...keepCl(o)});if(e.txId)claimTo(S.tx.find(z=>z.id===e.txId),S.tx[S.tx.length-1])}
function unsyncBill(e){const S=A.S,o=S.tx.find(z=>z.bill===e.id&&z.auto);S.tx=S.tx.filter(z=>!(z.bill===e.id&&z.auto));for(const z of S.tx)if(z.bill===e.id)showRow(z,o)}
let bq=[];
function checkBills(tries){const t=billsTrip(),S=A.S;if(S.sample)return;
  if(!$('#scrim').hidden||!$('#lock').hidden){if((tries||0)<200)setTimeout(()=>checkBills((tries||0)+1),1500);return}bq=[];
  const words=d=>new Set(d.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=4)),taken=new Set();
  const cands=[];
  for(const e of t.exp){if(e.txId||e.use==='full')continue;const d0=new Date(e.date+'T00:00:00').getTime(),tot=val(e),ew=words(e.desc);
    for(const z of S.tx){if(z.dir!=='out'||z.auto||z.rec||z.bill||z.trip||z.tripx||z.payx||(e.nomatch||[]).includes(z.id))continue;
      const sd=Math.round((new Date(z.date+'T00:00:00').getTime()-d0)/864e5),dd=Math.abs(sd);if(sd<-31||sd>5)continue;
      const same=Math.abs(z.amt-tot)<=0.05,shop=[...words(z.desc)].some(w=>ew.has(w));if(z.man&&!shop&&dd>1)continue;const ce=MD.categorise(e.desc,'out',''),zc=z.cat==='moved'&&z.pcat?z.pcat:z.cat;if(!shop&&!(same&&dd===0)&&ce!=='other'&&zc!=='other'&&ce!==zc)continue;
      if(!((same&&(shop||(sd>=-7)))||(shop&&dd===0)||(shop&&dd<=3&&tot%1===0&&Math.abs(z.amt-tot)<1)||(tot%1===0&&Math.abs(z.amt-tot)<1&&sd>=0&&sd<=1)))continue;cands.push({x:z.id,e:e.id,p:shop&&dd===0,kc:(!shop&&ce!=='other'&&zc!=='other'&&ce!==zc)?1:0,sh:shop?0:1,ed:e.date,sd,sm:same?0:1,sc:(same?0:1)+dd*0.1-(shop?5:0)-(ce!=='other'&&ce===zc?0.5:0)})}}
  cands.sort((a,b)=>(a.sh-b.sh)||(a.kc-b.kc)||(a.sh?(a.ed.localeCompare(b.ed)||((a.sd<0)-(b.sd<0))||(Math.abs(a.sd)-Math.abs(b.sd))||(a.sm-b.sm)||(a.sc-b.sc)):(a.sc-b.sc)));{const fe=new Set(),fx=new Set();for(const c of cands)if(c.p&&!fe.has(c.e)&&!fx.has(c.x)){fe.add(c.e);fx.add(c.x);bq.push(c)}const rest=cands.filter(c=>!fe.has(c.e)&&!fx.has(c.x)),ch=A.assign(rest.map(c=>({l:c.e,r:c.x,c:1+c.sd*c.sd*0.5+Math.abs(c.sd)*0.5+(c.sd<0?0.5:0)+c.sm*0.3-(c.sh?0:0.4)+c.kc*30})));rest.forEach((c,i)=>{if(ch.has(i))bq.push(c)});bq.sort((a,b)=>(a.kc-b.kc)||a.ed.localeCompare(b.ed))}
  if(bq.length)return askBill();tripAsk()}
function tripAsk(n){if(A.S.sample)return;if(!$('#scrim').hidden||!$('#lock').hidden){if((n|0)<200)setTimeout(()=>tripAsk((n|0)+1),1500);return}if(payAsk())return;for(const t of allTrips())if(!t.bills&&!t.sample&&t.pushed&&matchSheet(t,true)!==0&&pairs.length)return;for(const t of allTrips()){const n9=loose(t),sg=''+A.S.tx.filter(x=>!x.man&&!x.rec&&!x.auto&&!x.trip).length;if(n9&&!t.done&&t.hintSig!==sg){const tid=t.id,cur=()=>allTrips().find(z=>z.id===tid),tick=k=>{const el=$('#toast');if(el&&!el.hidden&&el.querySelector('.undo')){if(k<12)setTimeout(()=>tick(k+1),1000);return}if(!$('#scrim').hidden)return;const t1=cur(),n1=t1?loose(t1):0;if(!n1||t1.done||t1.hintSig===sg)return;t1.hintSig=sg;A.save();A.toast(n1+' '+t1.name+(n1===1?' expense':' expenses')+' may be counted twice: in the trip and on your card statement.',()=>{const t2=cur();if(t2)matchSheet(t2,false)},'Match now')};setTimeout(()=>tick(0),1200);return}}}
function payAsk(){const S=A.S;const r1=payAsk1();if(r1)return true;
  let best=null;const hit=(k,d)=>{const a=k.replace(/[^a-z0-9]/g,'');return a.length>=2?new RegExp('\\b'+a+'\\b').test(d):k.length>=2&&d.includes(k)};
  for(const t of allTrips()){if(t.bills||t.sample||!t.pushed)continue;const c=calc(t),d1=(()=>{const q=t.exp.reduce((q,e)=>e.date<q?e.date:q,'9999');if(q==='9999')return q;const d=new Date(q+'T00:00:00');d.setDate(d.getDate()-3);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})();for(const m of c.moves){if(m.f!=='me')continue;const nm=nameOf(t,m.t),w=nm.toLowerCase().split(/\s+/).filter(z=>z.length>=2&&!/^(bin|binti|bt|bte|anak|a\/l|a\/p)$/.test(z));if(!w.length)continue;
    for(const z of S.tx){if(z.dir!=='out'||(z.cat!=='transfer'&&z.cat!=='other')||z.auto||z.trip||z.bill||z.tripx||z.payx||z.rec||z.amt>m.a*1.5+10||(t.payNo||[]).includes(z.id+'|'+m.t)||(z.date<d1&&Math.abs(z.amt-m.a)>0.05))continue;
      const d=(z.desc+' '+(z.orig||'')).toLowerCase(),sc=w.filter(k=>hit(k,d)).length;if(!sc||(w[0].length<3&&sc<w.length)||(z.cat==='other'&&sc<w.length))continue;const full=sc===w.length?1:0;if(!best||full>best.full||(full===best.full&&sc>best.sc))best={t,m,x:z,sc,full,nm}}}}
  if(best){const{t,m,x,nm}=best;
    A.open('<h2>Paying '+esc(nm)+' back?</h2><p style="margin:0">Your statement shows <b>'+esc(x.desc)+'</b>, '+RM(x.amt)+' on '+day(x.date)+' ('+esc(x.src)+').</p><p style="margin:0">In <b>'+esc(t.name)+'</b> you owe '+esc(nm)+' '+RM(m.a)+'.</p><p class="muted" style="margin:0">If this is you paying '+esc(nm)+' back, it is recorded in the trip and not counted again as spending.</p><button class="btn primary big" data-t="paynew" data-x="'+esc(t.id+'|'+m.t+'|'+x.id)+'">Yes, I was paying '+esc(nm)+' back</button><button class="btn" data-t="paynewno" data-x="'+esc(t.id+'|'+m.t+'|'+x.id)+'">No, something else</button>',true,true);return true}
  return false}
function payAsk1(){const S=A.S;for(const t of allTrips()){if(t.bills||t.sample||!t.pushed)continue;for(const p of t.pay||[]){if(!(p.amt<0)||p.txId)continue;const d0=new Date(p.date+'T00:00:00').getTime(),fw=nameOf(t,p.from).toLowerCase().split(/\s+/).filter(z=>z.length>=3),x=S.tx.filter(z=>z.cat==='transfer'||fw.some(k=>z.desc.toLowerCase().includes(k))).sort((a,b)=>fw.some(k=>b.desc.toLowerCase().includes(k))-fw.some(k=>a.desc.toLowerCase().includes(k))).find(z=>z.dir==='out'&&!z.auto&&!z.trip&&!z.bill&&!z.tripx&&!z.payx&&!z.rec&&z.cat!=='moved'&&(Math.abs(z.amt+p.amt)<=0.05||(fw.some(k=>z.desc.toLowerCase().includes(k))&&Math.abs(z.amt+p.amt)<=Math.max(5,-p.amt*0.05)))&&Math.abs(new Date(z.date+'T00:00:00').getTime()-d0)<=7*864e5+1&&!(p.nomatch||[]).includes(z.id));if(!x)continue;
    A.open('<h2>Paying '+esc(nameOf(t,p.from))+' back?</h2><p style="margin:0">Your statement shows <b>'+esc(x.desc)+'</b>, '+RM(x.amt)+' on '+day(x.date)+' ('+esc(x.src)+').</p><p style="margin:0">In <b>'+esc(t.name)+'</b> you recorded paying '+esc(nameOf(t,p.from))+' '+RM(-p.amt)+'.</p><p class="muted" style="margin:0">If it is the same payment it is not counted again, because your share of the trip is already in Spending.</p><button class="btn primary big" data-t="payyes" data-x="'+esc(t.id+'|'+p.id+'|'+x.id)+'">Yes, same payment</button><button class="btn" data-t="payno" data-x="'+esc(t.id+'|'+p.id+'|'+x.id)+'">No, something else</button>',true,true);return true}}return false}
function askBill(){const m=bq[0],t=billsTrip(),z=A.S.tx.find(q=>q.id===m.x),e=t.exp.find(q=>q.id===m.e);if(!z||!e){bq.shift();return bq.length?askBill():0}
  const my=r2(parts(t,e).me||0);
  A.open('<h2>Same bill?</h2>'+'<p style="margin:0">'+(z.man?'You typed':'Your statement shows')+' <b>'+esc(z.desc)+'</b>, '+RM(z.amt)+' on '+day(z.date)+(z.man?'':' ('+esc(z.src)+')')+'.</p><p style="margin:0">You split <b>'+esc(e.desc)+'</b>, '+RM(val(e))+' on '+day(e.date)+', and your own share was <b>'+RM(my)+'</b>.</p><p class="muted" style="margin:0">Which amount is your real spending?</p>'+
  '<button class="btn primary big" data-t="buse" data-x="share">Only my share, '+RM(my)+'</button><button class="btn big" data-t="buse" data-x="full">The full '+RM(z.amt)+'</button><button class="btn" data-t="buse" data-x="no">No, different payments</button>',true,true)}
function renderBills(){
  const t=billsTrip(),host=$('#tabBills');if(!host)return;
  const rows=t.exp.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>{const pt=parts(t,e),who=Object.keys(pt).filter(i=>i!=='me'&&pt[i]>0.004),left=who.filter(i=>!(e.paid&&e.paid[i]));return{e,pt,who,left,due:left.reduce((a,i)=>a+pt[i],0)}});
  const open=rows.filter(r=>r.left.length),done=rows.filter(r=>!r.left.length),due=open.reduce((a,r)=>a+r.due,0);
  const per=new Map();for(const r of open)for(const i of r.left)per.set(i,(per.get(i)||0)+r.pt[i]);
  const PN=per.size-(per.has('~')?1:0)+(per.has('~')?Math.max(...open.filter(r=>r.left.includes('~')).map(r=>r.e.heads-1)):0);
  const card=r=>'<div class="bill"><button class="xrow" data-t="editexp" data-x="'+esc(r.e.id)+'"><span class="nm">'+esc(r.e.desc)+'</span><span class="am">'+RM(val(r.e))+'</span><span class="mt">'+day(r.e.date)+' · your share '+RM(r.pt.me||0)+(r.e.txId?(r.e.use==='full'?' · statement counts in full':' · matched to statement'):'')+'</span></button>'+
    r.who.map(i=>{const pd=r.e.paid&&r.e.paid[i];return'<div class="orow"><div class="who"><span class="nm">'+(i==='~'?(r.e.heads-1)+(r.e.heads>2?' others':' other'):esc(nameOf(t,i)))+'</span> <span class="muted">'+RM(r.pt[i])+(i==='~'&&r.e.heads>2&&r.e.mine==null?' · '+RM(val(r.e)/r.e.heads)+' each':'')+'</span></div><button class="'+(pd?'pill ok':'btn')+'" data-t="bpaid" data-x="'+esc(r.e.id)+'|'+esc(i)+'" style="min-height:38px;padding:6px 14px">'+(pd?'Paid ✓':'Mark paid')+'</button></div>'}).join('')+
    (r.who.length?'<button class="linkbtn" style="color:var(--accent)" data-t="bcopy" data-x="'+esc(r.e.id)+'">Copy amounts to send</button>':'<p class="small muted" style="margin:6px 0 0">Only you on this bill.</p>')+'</div>';
  host.innerHTML='<header class="hero"><div class="hero-in"><p class="small" style="margin:0;color:var(--hero-muted)">Everyday meals and bills you paid first, in RM.</p><div><div class="eyebrow">Still to be paid back to you</div><p class="total"><small>RM</small>'+rm(due)+'</p></div><p class="heroline">'+(open.length?'<b>'+open.length+'</b> '+(open.length>1?'bills':'bill')+' waiting · <b>'+PN+'</b> '+(PN>1?'people':'person'):'Nobody owes you anything right now')+'</p>'+
    '<div class="row2"><button class="btn big" data-t="addscan" style="background:var(--pop);border-color:var(--pop);color:#13231F">Scan a receipt</button><button class="btn big" data-t="addmanual" style="background:transparent;color:var(--hero-ink);border-color:#ffffff50">Type it in</button></div></div></header><main class="wrap">'+
    (!t.exp.length?'<div class="card banner"><p><b>For meals and bills you pay first.</b> <span class="muted">Scan the receipt, choose who had what, and tick people off as they pay you back. Your own share goes into Spending by itself.</span></p></div>':'')+
    '<div class="grid">'+(per.size?'<section class="card span2"><h2>Who owes you</h2>'+[...per.entries()].sort((a,b)=>b[1]-a[1]).map(([i,v])=>'<div class="orow"><div class="who"><span class="nm">'+esc(nameOf(t,i))+'</span></div><div class="rt"><span class="pill">'+RM(v)+'</span><button class="btn" data-t="bremind" data-x="'+esc(i)+'" style="min-height:38px;padding:6px 14px">Copy reminder</button><button class="btn" data-t="bpaidall" data-x="'+esc(i)+'" style="min-height:38px;padding:6px 14px">Paid everything</button></div></div>').join('')+'</section>':'')+
    (open.length?'<section class="card span2"><h2>Waiting to be paid</h2>'+open.map(card).join('')+'</section>':'')+
    '<p class="span2" style="margin:0"><button class="linkbtn" style="color:var(--accent)" data-t="bppl">Manage names</button></p>'+(done.length?'<details class="card fold span2"><summary><span><h2>Settled</h2><span class="small muted">'+done.length+(done.length>1?' bills':' bill')+'</span></span></summary>'+done.map(card).join('')+'</details>':'')+'</div></main>';
}
function show(tab){ctx=tab==='bills'?'bills':'travel';if(tab==='bills'||tab==='travel')render()}
function chooser(){if(needTrip())return;const t=trip();
  A.open(A.hd(t.bills?'Add a bill':'Add expense')+'<p class="muted" style="margin:0">'+esc(t.name)+'</p><button class="btn primary big" data-t="addmanual">Type it in</button><button class="btn primary big" data-t="addscan">Scan a receipt</button><p class="small muted" style="margin:0">'+(t.bills?'Then choose who was there and who had what.':'Either way you can mark it as shared or only yours.')+'</p>',true)}
function boot(resume){let st='';try{st=localStorage.getItem('manaduit.start')||''}catch(e){}
  const viaLink=location.hash==='#add'||/[?&]add=1/.test(location.search);
  if(!viaLink&&(st!=='add'||resume===true))return;
  const act=trips().filter(t=>!t.sample&&!t.done);if(!act.length)return; // no trip running: open normally
  if(!act.some(z=>z.id===A.S.tripId))A.S.tripId=act[act.length-1].id;
  if(!$('#lock').hidden||!$('#scrim').hidden)return;
  A.setTab('travel');chooser();if(viaLink)try{history.replaceState(null,'',location.pathname)}catch(e){}}
function needTrip(){if(trip().sample){tripSheet();A.toast('Start your trip first, then add expenses.');return true}return false}
function curOpts(sel,list){return list.map(c=>'<option'+(c===sel?' selected':'')+'>'+c+'</option>').join('')}
const known=()=>[...new Set(allTrips().filter(t=>!t.sample).flatMap(t=>t.people.map(p=>p.name)))].slice(0,20);
function tripSheet(){
  A.open(A.hd('New trip')+'<label class="field">Trip name<input id="tName" placeholder="e.g. Bangkok March 2027"></label>'+
  '<label class="field">Friends on this trip, separated by commas<textarea id="tPeople" rows="2" placeholder="Aiman, Mei Ling, Raj"></textarea></label>'+
  (known().length?'<div class="field">Tap to add people you already have<div class="chips">'+known().map(n=>'<button class="chip sm" data-t="tpick" data-x="'+esc(n)+'">'+esc(n)+'</button>').join('')+'</div></div>':'')+
  '<div class="row2"><label class="field">Currency there<select id="tCur">'+curOpts('JPY',CUR)+'</select></label><label class="field"><span id="tRateLbl">1 JPY = RM</span><input id="tRate" inputmode="decimal" placeholder="e.g. 0.0295"></label></div>'+
  '<button class="btn" data-t="getrate">Get today\'s rate</button><p class="small muted" style="margin:0">You are counted automatically.</p>'+
  '<button class="btn primary" data-t="savetrip">Start trip</button>');
}
const startPref=()=>{try{return localStorage.getItem('manaduit.start')==='add'}catch(e){return false}};
const fixSplits=t=>{const all=ids(t);for(const e of t.exp)if(!e.split||!e.split.length)e.split=all.slice()};
function pplSheet(){const t=billsTrip();
  A.open(A.hd('People')+'<p class="muted" style="margin:0">Names you can pick when adding a bill. Tap a name to remove it. Names already on a bill stay.</p><div class="chips">'+(t.people.length?t.people.map(p=>'<button class="chip" data-t="rmperson" data-x="'+esc(p.id)+'">'+esc(p.name)+' ✕</button>').join(''):'<span class="muted">No names yet.</span>')+'</div><div class="row2" style="grid-template-columns:2fr 1fr"><input id="sAdd" class="plain" maxlength="30" placeholder="Add a name" aria-label="New name"><button class="btn" data-t="addperson">Add</button></div>')}
function setSheet(){const t=trip();
  A.open(A.hd('Edit trip')+'<label class="field">Trip name<input id="sName" value="'+esc(t.name)+'"></label>'+
  '<div class="field">Friends<div class="chips">'+t.people.map(p=>'<button class="chip" data-t="rmperson" data-x="'+esc(p.id)+'">'+esc(p.name)+' ✕</button>').join('')+'</div></div>'+
  '<div class="row2"><label class="field">Add a friend<input id="sAdd" placeholder="Name"></label><div class="field">&nbsp;<button class="btn" data-t="addperson">Add</button></div></div>'+
  '<label class="check"><input type="checkbox" id="sDone"'+(t.done?' checked':'')+'> This trip is finished</label><label class="check"><input type="checkbox" id="sStart"'+(startPref()?' checked':'')+'> Open the app straight on Add expense while a trip is running</label><button class="btn primary" data-t="saveset">Save</button><button class="btn" data-t="deltrip" style="color:var(--warn)">Delete this trip</button>');
}
function expSheet(id,keep){
  const t=trip();let e=id?t.exp.find(x=>x.id===id):null;
  if(!keep)rc=null;
  const B=!!t.bills;
  if(keep)e=ed.id?ed:null;else ed=e?JSON.parse(JSON.stringify(e)):{id:null,date:A.today,desc:'',amt:'',cur:t.cur,rate:t.rate,myr:null,by:'me',split:B?lastGroup(t):null,cat:B?'food':'other'};
  if(!keep&&B){if(!e){const l=t.exp[t.exp.length-1];ed.heads=l&&l.heads>=2?l.heads:1;if(ed.heads>=2)ed.split=['me']}else{ed.heads=ed.heads||1;if(ed.heads>=2&&ed.mine!=null)ed.shares={me:ed.mine}}}
  const sp=ed.split&&ed.split.length?ed.split:ids(t),cl=[...new Set([t.cur,'MYR',ed.cur,...CUR])];
  A.open(A.hd(B?(e?'Edit bill':'Add a bill'):e?'Edit expense':'Add expense')+
  '<button class="btn" data-t="scan">Scan a receipt or screenshot</button><input type="file" id="xImg" accept="image/*" hidden><div id="xScan" class="small"></div>'+
  '<div class="row2"><label class="field">Amount<input id="xAmt" inputmode="decimal" placeholder="0" value="'+esc(ed.amt)+'"></label><label class="field">Currency<select id="xCur">'+curOpts(ed.cur,cl)+'</select></label></div>'+
  '<p id="xPrev" class="small muted" style="margin:-4px 0 0;min-height:19px"></p>'+
  '<label class="field"'+(B?' hidden':'')+'>Who paid?<select id="xBy">'+ids(t).map(i=>'<option value="'+esc(i)+'"'+(ed.by===i?' selected':'')+'>'+esc(nameOf(t,i))+'</option>').join('')+'</select></label>'+
  '<label class="field">'+(B?'Where?':'What was it?')+'<input id="xDesc" placeholder="'+(B?'e.g. Lunch at Dong Feng':'e.g. Dinner at night market')+'" value="'+esc(ed.desc)+'"></label>'+
  (B?'<div class="field" id="xHeadBox">How many people, including you?<div class="stepper"><button class="btn" data-t="hminus" aria-label="One person fewer">−</button><b id="xHeads" aria-live="polite">'+(ed.heads||1)+'</b><button class="btn" data-t="hplus" aria-label="One more person">+</button></div><p id="xHeadSum" class="small muted" style="margin:0;min-height:19px"></p></div><div class="field"><span id="xNameLbl">Or use names, to tick people off one by one</span><div class="chips">':'<div class="field">Who is this for?<div class="chips"><button class="chip" data-t="xall">Everyone</button><button class="chip" data-t="xme">Only me</button></div></div><div class="field">Or tap names to choose<div class="chips">')+ids(t).map(i=>'<button class="chip" data-t="xsplit" data-x="'+esc(i)+'" aria-pressed="'+sp.includes(i)+'">'+esc(nameOf(t,i))+'</button>').join('')+'</div></div>'+
  (B?'<div class="row2" style="grid-template-columns:2fr 1fr"><input id="xNew" class="plain" maxlength="30" placeholder="Type a friend\'s name" aria-label="New person" enterkeyhint="done" onkeydown="if(event.key===\'Enter\'){event.preventDefault();this.nextElementSibling.click()}"><button class="btn" data-t="xaddp">Add</button></div>':'')+
  '<div class="field">Not an equal split?<div class="chips"><button class="chip" data-t="items" id="xItemBtn">By item: who had what</button><button class="chip" data-t="xmode" id="xModeBtn" aria-pressed="'+!!ed.shares+'">Type each person\'s amount</button></div></div><div id="xShares"></div>'+
  '<details'+(ed.myr!=null?' open':'')+'><summary id="xMoreSum">More details</summary><div style="display:flex;flex-direction:column;gap:12px;padding-top:6px">'+
  '<div class="field">Type<div class="chips">'+TC.map(([k,n])=>'<button class="chip" data-t="xcat" data-x="'+k+'" aria-pressed="'+(ed.cat===k)+'">'+n+'</button>').join('')+'</div></div>'+
  '<label class="field">Date<input id="xDate" type="date" value="'+esc(ed.date)+'"></label>'+
  '<div class="row2"><label class="field" id="xRateRow"><span id="xRateLbl">1 unit = RM</span><input id="xRate" inputmode="decimal" value="'+esc(ed.rate||'')+'"></label><label class="field">Exact RM charged (optional)<input id="xMyr" inputmode="decimal" placeholder="from card statement" value="'+(ed.myr!=null?esc(ed.myr):'')+'"></label></div></div></details>'+
  (()=>{const lx=e&&!B&&ed.txId&&A.S.tx.find(z=>z.id===ed.txId);return lx?'<p class="small muted" style="margin:0">Counted once with this card charge: <b>'+esc(lx.desc)+'</b> · '+day(lx.date)+' · '+RM(lx.amt)+'</p><button class="btn" data-t="xunlink">Not this card charge</button>':''})()+'<button class="btn primary" data-t="saveexp">'+(e?'Save changes':B?'Add bill':'Add expense')+'</button>'+(e?'<button class="btn" data-t="delexp" style="color:var(--warn)">Delete this '+(B?'bill':'expense')+'</button>':''));
  sharesUI();prev();moreSum();whoSync();headSum();
}
const lastGroup=t=>{const l=t.exp[t.exp.length-1],all=ids(t);return l&&l.split?l.split.filter(i=>all.includes(i)):['me']};
function guessType(d){const x=d.toLowerCase();
  if(/hotel|hostel|airbnb|inn\b|resort|homestay|lodg|accommodation|住宿|酒店/.test(x))return'stay';
  if(/taxi|tuk ?tuk|\bbts\b|songthaew|didi|grab|uber|train|metro|mrt|lrt|subway|bus\b|flight|airline|air ?asia|ferry|toll|petrol|parking|car rental|ticket to|transfer|shuttle|高铁|地铁/.test(x))return'transport';
  if(/ticket|tower|museum|theme park|disney|universal|show|tour|temple|zoo|aquarium|cruise|ski|spa|massage|karaoke|门票/.test(x))return'fun';
  if(/shop|mall|market|souvenir|uniqlo|outlet|duty free|clothes|shoes|gift|pharmacy|donki|don quijote/.test(x))return'shopping';
  if(/restaurant|cafe|coffee|tea|lunch|dinner|breakfast|supper|food|noodle|rice|dim sum|ramen|sushi|bbq|hotpot|bar\b|drink|snack|bakery|mcd|kfc|makan|饭|餐/.test(x))return'food';
  const c=MD.categorise(d,'out','');return{food:'food',groceries:'food',transport:'transport',shopping:'shopping',fun:'fun',sports:'fun',health:'other',bills:'other'}[c]||''}
function setCat(k){ed.cat=k;document.querySelectorAll('[data-t="xcat"]').forEach(z=>z.setAttribute('aria-pressed',z.dataset.x===k));moreSum()}
function moreSum(){const el=$('#xMoreSum');if(!el)return;const d=$('#xDate').value||ed.date,cur=$('#xCur').value;el.textContent='More details · '+(TCN[ed.cat]||'')+' · '+day(d);
  const rl=$('#xRateLbl'),rw=$('#xRateRow');if(rl)rl.textContent='1 '+cur+' = RM';if(rw)rw.hidden=cur==='MYR';const mr=$('#xMyr');if(mr)mr.closest('label').hidden=cur==='MYR'}
function whoSync(){const all=[...document.querySelectorAll('[data-t="xsplit"]')],on=all.filter(z=>z.getAttribute('aria-pressed')==='true').map(z=>z.dataset.x),a=$('[data-t="xall"]'),m=$('[data-t="xme"]');
  if(a)a.setAttribute('aria-pressed',on.length===all.length);if(m)m.setAttribute('aria-pressed',on.length===1&&on[0]==='me')}
const namesOn=()=>[...document.querySelectorAll('[data-t="xsplit"][aria-pressed="true"]')].some(z=>z.dataset.x!=='me');
const hm=()=>!!(trip().bills&&ed&&!namesOn()&&$('#xHeadBox'));
function headSum(){const bx=$('#xHeadBox');if(!bx)return;const nm=namesOn();bx.hidden=nm;const lb=$('#xNameLbl');if(lb)lb.textContent=nm?'Who was there? Tap a name to take it off':'Or use names, to tick people off one by one';const mb=$('#xModeBtn');if(mb)mb.textContent=nm?"Type each person's amount":'Type my share';const ib=$('#xItemBtn');if(ib)ib.textContent=nm?'By item: who had what':'By item: how many shared each';if(nm)return;
  const n=ed.heads||1,a=num($('#xAmt').value),el=$('#xHeadSum');$('#xHeads').textContent=n;if(!el)return;
  if(n<2){el.textContent='Only you. Tap + for each person who shared the bill.';return}if(!a){el.textContent=n+' people. Type the amount to see each share.';return}
  const cur=$('#xCur').value,sv=ed.shares?($('#xs_me')?$('#xs_me').value:ed.shares.me!=null?String(ed.shares.me):''):'',mine=ed.shares?Math.min(a,num(sv)):r2(a/n);if(ed.shares&&!sv.trim()){el.textContent=n+' people. Type your share below, 0 if you had nothing.';return}
  el.innerHTML=(ed.shares?'':'Each pays <b style="color:var(--ink)">'+esc(fx(r2(a/n),cur))+'</b> · ')+'Your share <b style="color:var(--ink)">'+esc(fx(mine,cur))+'</b> · the '+(n>2?(n-1)+' others owe':'other person owes')+' you <b style="color:var(--ink)">'+esc(fx(r2(a-mine),cur))+'</b>'}
function keepShares(){if(!ed.shares)return;document.querySelectorAll('[data-xs]').forEach(z=>ed.shares[z.dataset.xs]=z.value)}
function sharesUI(){const box=$('#xShares');if(!box)return;const t=trip();
  if(!ed.shares){box.innerHTML='';return}
  if(hm()){box.innerHTML='<label class="field" style="padding-top:8px">Your share of the bill<input data-xs="me" id="xs_me" inputmode="decimal" placeholder="0" value="'+esc(ed.shares.me!=null?ed.shares.me:'')+'" oninput="window.MDT&&MDT.headSum&&MDT.headSum()"></label>';return}
  const sel=[...document.querySelectorAll('[data-t="xsplit"][aria-pressed="true"]')].map(z=>z.dataset.x);
  box.innerHTML='<div class="row2" style="padding-top:8px">'+sel.map(i=>'<label class="field">'+esc(nameOf(t,i))+'<input data-xs="'+esc(i)+'" id="xs_'+esc(i)+'" inputmode="decimal" placeholder="0" value="'+esc(ed.shares[i]||'')+'"></label>').join('')+'</div>'}
function prev(){headSum();const p=$('#xPrev');if(!p)return;const a=num($('#xAmt').value),cur=$('#xCur').value,m=$('#xMyr').value.trim(),r=num($('#xRate').value);
  const n=document.querySelectorAll('[data-t="xsplit"][aria-pressed="true"]').length||1;
  const v=m?num(m):cur==='MYR'?a:a*r;
  if(hm()&&(ed.heads||1)>=2){p.textContent=a&&cur!=='MYR'?(!r&&!m?'Set the exchange rate below to see the RM amount.':'= '+RM(v)+(m?' exact':'')):'';return}
  if(ed&&ed.shares){let s=0;document.querySelectorAll('[data-xs]').forEach(z=>s+=num(z.value));const left=r2(a-s);
    p.textContent=a?'Typed '+fx(r2(s),cur)+' of '+fx(a,cur)+(Math.abs(left)<0.011?'':left>0?' · '+fx(left,cur)+' still to share':' · '+fx(-left,cur)+' too much'):'';if(a&&Math.abs(left)<0.011)p.textContent='All '+fx(a,cur)+' is shared out';return}
  p.textContent=a?(cur!=='MYR'&&!r&&!m?'Set the exchange rate below to see the RM amount.':'= '+RM(v)+(m?' exact':'')+' · '+RM(v/n)+' each for '+n+(n>1?' people':' person')):''}
const sumToMe=c=>r2(c.moves.reduce((q,m)=>q+(m.t==='me'?m.a:0),0)),iOweSum=c=>r2(c.moves.reduce((q,m)=>q+(m.f==='me'?m.a:0),0));
const moveMe=c=>r2(c.moves.reduce((q,m)=>q+(m.f==='me'?m.a:m.t==='me'?-m.a:0),0));
function payMsg(t,pid){const c=calc(t),nm=esc(nameOf(t,pid)),mine=c.moves.find(m=>m.f==='me'&&m.t===pid),theirs=c.moves.find(m=>m.f===pid&&m.t==='me'),other=c.moves.filter(m=>(m.f===pid||m.t===pid)&&m!==mine&&m!==theirs),a=mine?mine.a:theirs?theirs.a:0;
  A.open(A.hd(mine?'You paid '+nm:'Payment from '+nm)+'<p class="muted" style="margin:0">'+(mine?'You owe '+nm+' '+RM(a)+'.':theirs?nm+' still owes you '+RM(a)+'. Part payments and cash given in advance are fine, record each one as it comes.':'Nothing to settle between you and '+nm+'.'+other.map(m=>' '+esc(nameOf(t,m.f))+' pays '+esc(nameOf(t,m.t))+' '+RM(m.a)+'.').join(''))+'</p>'+
  '<div class="row2"><label class="field">Amount (RM)<input id="pAmt" inputmode="decimal" value="'+(a>0.005?a.toFixed(2):'')+'"></label><label class="field">Date<input id="pDate" type="date" value="'+A.today+'"></label></div>'+
  '<label class="field">Who paid whom?<select id="pDir"><option value="1"'+(mine?'':' selected')+'>'+nm+' paid me</option><option value="-1"'+(mine?' selected':'')+'>I paid '+nm+'</option></select></label><label class="field">Note (optional)<input id="pNote" placeholder="e.g. DuitNow, cash"></label><button class="btn primary" data-t="savepay" data-x="'+esc(pid)+'">Save payment</button>');
}
function summary(t){const c=calc(t);let s=t.name+' (all in RM)\nTrip total: '+RM(c.total)+'\n';
  for(const p of t.people){const b=c.bal[p.id];s+='\n'+p.name+': share '+RM(c.owes[p.id])+(c.paid[p.id]?', paid for group '+RM(c.paid[p.id]):'')+(c.back[p.id]>0.004?', paid me back '+RM(c.back[p.id]):c.back[p.id]<-0.004?', I already paid them '+RM(-c.back[p.id]):'')+' → '+(()=>{const o=r2(c.moves.reduce((q,m)=>q+(m.f===p.id?m.a:0),0)),g=r2(c.moves.reduce((q,m)=>q+(m.t===p.id?m.a:0),0));return!o&&!g?'settled':(o?'has to pay '+RM(o):'')+(o&&g?', ':'')+(g?'gets back '+RM(g):'')})()}
  if(c.moves.length)s+='\n\nTo settle up:'+c.moves.map(m=>'\n- '+(m.f==='me'?'I pay':nameOf(t,m.f)+' pays')+' '+(m.t==='me'?'me':nameOf(t,m.t))+' '+RM(m.a)).join('');
  if(t.cur!=='MYR')s+='\n\nRate: 1 '+t.cur+' = RM '+(+t.rate.toPrecision(5))+', or the exact card amount where known.';
  return s}

/* Pair trip expenses with charges in the uploaded statements, to pick up the exact RM amount. */
let pairs=[];
function kindOf(s,card){const K=[['spa',/massage|\bspa\b|onsen|wellness|reflexolog/],['ride',/\bgrab\b|grab\*|taxi|\bbolt\b|\buber\b|gojek|\bride/],['market',card?/big ?c\b|\btops\b|lotus|supercent|supermarket|hypermarket|\bmart\b|minimart|7.?eleven|family ?mart|lawson|grocer|donki|don quijote|watsons|boots/:/supermarket|snack|grocer|\bmart\b|convenience|7.?eleven|toiletr/],['food',card?/seafood|restaurant|restoran|\bresto\b|cafe|coffee|kitchen|bistro|grill|bbq|sushi|ramen|noodle|kopitiam|dining|eatery|starbucks|mcdonald|\bkfc\b|bakery|\bbar\b/:/dinner|lunch|breakfast|brunch|supper|seafood|restaurant|cafe|coffee|makan|\bfood\b|drinks|\bbar\b/]];for(const[k,r]of K)if(r.test(s))return k;return''}
function loose(t){if(!t||t.bills||t.sample||!t.pushed)return 0;const s=new Set(),late=new Set(t.exp.map(e=>e.date)).size===1;for(const c of findPairs(t,false))if((!c.ex||c.show)&&!(c.e.nomatch||[]).includes(c.x.id)&&!/\bcash\b|tunai/i.test(c.e.desc)&&(late||c.wm||c.sure||(c.dd>=-3&&c.dd<=5)))s.add(c.e.id);return s.size}
function findPairs(t,auto){const lateT=new Set(t.exp.map(e=>e.date)).size===1;
  const used=new Set();for(const z of trips())for(const e of z.exp)if(e.txId)used.add(e.txId);
  const words=d=>new Set(d.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=4)),cand=[];
  for(const e of t.exp){const fixed=e.cur==='MYR'||e.myr!=null;if(e.txId||e.by!=='me'||(!fixed&&!e.rate)||(auto&&e.noask===true))continue;
    const est=val(e),d0=new Date(e.date+'T00:00:00').getTime(),ew=words(e.desc);
    for(const x of A.S.tx){if(x.dir!=='out'||used.has(x.id)||x.trip||x.auto||x.bill||x.rec||x.recx||x.cat==='moved'||x.cat==='cash'||x.payx||(auto&&x.cat==='transfer')||(auto&&((e.nomatch||[]).includes(x.id)||(e.later||[]).includes(x.id))))continue;
      const dd=(new Date(x.date+'T00:00:00').getTime()-d0)/864e5;if(dd<-90||dd>(auto?5:14))continue;
      const GEN=/^(hotel|hotels|grab|restaurant|restoran|cafe|kedai|shop|store|mart|taxi|airport|food|lunch|dinner|ticket|tickets|tour|trip|travel|kuala|lumpur|bangkok|with|from|ride|rides)$/,tnw=new Set(String(t.name||'').toLowerCase().split(/[^a-z0-9]+/)),ok3=w=>w.length>=3&&!GEN.test(w)&&!tnw.has(w)&&!/^(the|and|for|from|with|day|one|two|new|tea|bar|spa|sdn|bhd|pte|ltd|inc|kl|at|to)$/.test(w),sp=d=>d.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean),wm=[...words(x.desc)].some(w=>ew.has(w)&&!GEN.test(w)&&!tnw.has(w))||(((dd>=-1&&dd<=5)||e.cat==='stay')&&((a,b)=>a.some((w,i)=>i+1<a.length&&ok3(w)&&ok3(a[i+1])&&b.some((v,j)=>v===w&&b[j+1]===a[i+1])))(sp(e.desc),sp(x.desc)));const EXL=/^(bills|fees|subs|cash|transfer|groceries)$/.test(x.cat)||/petronas|petron|shell|caltex|\bbhp\b|tenaga|\btnb\b|maxis|celcom|digi|unifi|astro|netflix/.test(x.desc.toLowerCase());const bk=/agoda|booking|airbnb|hotel|hostel|resort|homestay|trip\.com|expedia|traveloka|klook|air ?asia|airlines|batik air|firefly|scoot/.test(x.desc.toLowerCase());const bk2=(bk&&/^(stay|transport|other)$/.test(e.cat||'other'))||(x.cat==='fun'&&e.cat==='stay');if(dd<-1&&!(fixed||wm||bk2)&&(auto||dd<(lateT?-60:-21)))continue;if(auto&&e.skipSeq&&x.id<e.skipSeq)continue;
      if(!est)continue;const diff=Math.abs(x.amt-est)/est,rd=fixed&&Math.abs(x.amt-est)>0.05&&e.cur==='MYR'&&e.myr==null&&est%1===0&&Math.abs(x.amt-est)<1&&Math.abs(dd)<=1;if(fixed?(Math.abs(x.amt-est)>0.05&&!rd):diff>0.08)continue;
      const mk=!fixed&&x.amt>=est&&x.amt<=est*1.04;const el=e.desc.toLowerCase(),xl=x.desc.toLowerCase(),ke=kindOf(el,0),kx=kindOf(xl,1),th=!!ke&&ke===kx,tx0=!!ke&&!!kx&&ke!==kx;let sc=(mk?diff*0.25:diff)+(dd===0?0:0.03+Math.min(5,Math.abs(dd))*0.01);const ce0=MD.categorise(e.desc.replace(/\bcash\b|tunai/gi,' '),'out',''),clash=!wm&&ce0!=='other'&&x.cat!=='other'&&ce0!==x.cat&&(fixed||/^(health|shopping|groceries|bills|subs|fees)$/.test(x.cat)),cashE=/\bcash\b|tunai/i.test(e.desc);if(wm)sc-=0.05;if(th)sc-=0.001;if(rd)sc+=0.1;if(clash)sc+=0.2;if(tx0)sc+=0.05;
      cand.push({e,x,sc,wm,dd,cashE,cl:clash,fx:fixed,th:th&&!fixed&&Math.abs(dd)<=2&&(diff<=0.02||mk),tx0,nr:!fixed&&Math.abs(dd)<=1&&diff<=0.02,nr0:!fixed&&dd===0&&(diff<=0.02||mk),ex:EXL,tk:fixed&&Math.abs(dd)<=1&&ce0!=='other'&&ce0===x.cat,sure:(wm||(Math.abs(dd)<=1&&fixed&&!rd&&!clash)||(bk2&&e.cat==='stay'))&&(wm||!EXL),show:(wm||fixed||bk2||(dd>=-1&&!/^(bills|fees|subs|cash|transfer|groceries)$/.test(x.cat)&&!/petronas|petron|shell|caltex|\bbhp\b|tenaga|\btnb\b|maxis|celcom|digi|unifi|astro|netflix/.test(x.desc.toLowerCase())))&&(wm||!EXL||bk2)||(EXL&&dd>=-1&&((th&&Math.abs(dd)<=2)||(fixed&&Math.abs(dd)<=1)))})}}
  if(auto)for(let q=cand.length-1;q>=0;q--)if(!cand[q].sure&&!cand[q].show)cand.splice(q,1);
  {const cn={},c0={},x0={};for(const c of cand){if(c.nr&&c.show)cn[c.e.id]=(cn[c.e.id]||0)+1;if(c.nr0&&c.show&&!c.tx0){c0[c.e.id]=(c0[c.e.id]||0)+1;x0[c.x.id]=(x0[c.x.id]||0)+1}}const te={},tx={};for(const c of cand)if(c.th&&c.show){te[c.e.id]=(te[c.e.id]||0)+1;tx[c.x.id]=(tx[c.x.id]||0)+1}for(const c of cand){if(!c.show)continue;if(c.th){if(te[c.e.id]===1&&tx[c.x.id]===1&&!((c0[c.e.id]||0)-(c.nr0?1:0)))c.sure=true}else if(c.tx0||te[c.e.id]||tx[c.x.id]){if(!c.wm&&!c.fx)c.sure=false}else if(c.nr0&&!c.tx0){if(c0[c.e.id]===1&&x0[c.x.id]===1)c.sure=true}else if(c.nr&&cn[c.e.id]===1&&!c0[c.e.id]&&!x0[c.x.id])c.sure=true}}
  cand.sort((a,b)=>a.sc-b.sc);const out=[],se=new Set(),sx=new Set();
  if(!auto)cand.sort((a,b)=>(a.sc+(a.ex?1:0)+((a.e.nomatch||[]).includes(a.x.id)?2:0)-(a.sure?1:0))-(b.sc+(b.ex?1:0)+((b.e.nomatch||[]).includes(b.x.id)?2:0)-(b.sure?1:0)));const pe={};
  for(const c of cand){if(sx.has(c.x.id)||se.has(c.e.id))continue;if(c.cl&&!c.sure)continue;if(!auto&&(c.ex||(c.e.nomatch||[]).includes(c.x.id))&&!c.sure)continue;se.add(c.e.id);sx.add(c.x.id);pe[c.e.id]=1;c.first=1;out.push(c)}{const el=c=>(!c.cl||c.sure)&&(auto||c.sure||!(c.ex||(c.e.nomatch||[]).includes(c.x.id))),em=new Map(),xm=new Map();for(const o of out){em.set(o.e.id,o);xm.set(o.x.id,o)}const tryT=(eid,seen)=>{for(const c of cand){if(c.e.id!==eid||!c.fx||!el(c)||seen.has(c.x.id))continue;seen.add(c.x.id);const o=xm.get(c.x.id);if(!o||(o.fx&&!o.wm&&!o.sure&&tryT(o.e.id,seen))){xm.set(c.x.id,c);em.set(eid,c);return true}}return false};let ch=false;for(const eid of [...new Set(cand.filter(c=>c.fx).map(c=>c.e.id))]){if(em.has(eid))continue;if(tryT(eid,new Set()))ch=true}if(ch){for(const c of cand)delete c.first;out.length=0;se.clear();sx.clear();for(const k in pe)delete pe[k];for(const c of em.values()){c.first=1;out.push(c);se.add(c.e.id);sx.add(c.x.id);pe[c.e.id]=1}}}
  if(auto)for(const c of cand){if(!c.cl||se.has(c.e.id)||sx.has(c.x.id))continue;se.add(c.e.id);sx.add(c.x.id);pe[c.e.id]=1;c.first=1;out.push(c)}
  if(!auto)for(const c of cand){if(c.first)continue;pe[c.e.id]=(pe[c.e.id]||0)+1;if(pe[c.e.id]>3)continue;c.sure=false;out.push(c)}
  if(!auto)out.sort((a,b)=>(t.exp.indexOf(a.e)-t.exp.indexOf(b.e))||((b.first||0)-(a.first||0)));
  return out;
}
let pairsTrip=null,pairsAuto=false;
function matchSheet(t0,auto){const t=t0||trip();pairsTrip=t;pairsAuto=!!auto;pairs=findPairs(t,auto);if(auto)pairs=pairs.filter(c=>c.sure||c.show);
  if(!pairs.length)return auto?0: A.toast(A.S.sample?'Upload your card statement in Spending first.':t.exp.some(e=>e.by==='me'&&e.txId)&&!t.exp.some(e=>e.by==='me'&&!e.txId)?'All the expenses you paid are already matched.':'No matching charges found in your statements for the rest.');
  A.open(A.hd(auto?'Same as your trip?':'Match with my card statement')+'<p class="muted" style="margin:0">'+(auto?'Your statement has charges that look like expenses from <b>'+esc(t.name)+'</b>. Tick the ones that are the same, so they are not counted twice. A row you leave unticked stays counted as two payments.':'Tick the charge that is the same for each trip expense. One each: ticking another one swaps it.')+'</p>'+
  pairs.map((c,i)=>'<label class="check" style="align-items:flex-start;border-bottom:1px solid var(--line);padding:8px 0"><input type="checkbox" id="mk'+i+'"'+((c.sure||(c.tk&&c.first))&&!c.cashE&&!(c.cl&&!c.wm)&&!(c.e.nomatch||[]).includes(c.x.id)&&!(c.e.later||[]).includes(c.x.id)?' checked':'')+' style="margin-top:3px"><span><b>'+esc(c.e.desc)+'</b> · '+esc(fx(c.e.amt,c.e.cur))+' · '+day(c.e.date)+'<br><span class="small muted">'+esc(c.x.desc)+' · '+day(c.x.date)+' · '+esc(c.x.src)+'</span><br>'+(Math.abs(val(c.e)-c.x.amt)<0.006?'<b>'+RM(c.x.amt)+'</b>, same amount':(c.e.cur==='MYR'?'You typed '+RM(val(c.e))+' → card <b>'+RM(c.x.amt)+'</b>':RM(val(c.e))+' estimated → <b>'+RM(c.x.amt)+' exact</b>'))+'</span></label>').join('')+
  '<button class="btn primary" data-t="applymatch">'+'Count the ticked ones once'+'</button>'+'<button class="btn" data-t="nomatch">'+(auto?'No, they are different':'None of these are the same')+'</button>');
  pairs.forEach((c,i)=>{const b=$('#mk'+i);if(b)b.onchange=()=>{if(b.checked)pairs.forEach((d,j)=>{if(j!==i&&(d.e===c.e||d.x===c.x)&&$('#mk'+j))$('#mk'+j).checked=false})}});
}
async function fetchRate(cur){
  if(cur==='MYR')return 1;
  for(const u of['https://open.er-api.com/v6/latest/'+cur,'https://api.frankfurter.app/latest?from='+cur+'&to=MYR']){
    try{const j=await(await fetch(u)).json(),v=j&&j.rates&&j.rates.MYR;if(v>0)return v}catch(e){}}
  throw new Error('no rate');
}
/* Receipt reading, on the device. */
function amounts(text){
  const out=[];
  for(const line of text.split('\n')){
    if(/discount|item count|\/\s?each|change|table|receipt no|close at/i.test(line))continue;
    const tot=/total|jumlah|amount|grand|合計|合计|รวม|tổng|bayar|payment|paid/i.test(line)&&!/sub\s?-?total|tax|sst|gst|vat|service|change|cash|tunai|baki|round/i.test(line);
    const re=/\d{1,3}(?:[,.]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/g;let m;
    while(m=re.exec(line)){const s=m[0],b=line[m.index-1]||'',a=line[m.index+s.length]||'';
      if(/[\/:\-#]/.test(b)||/[\/:\-%]/.test(a))continue;
      if(/^\d+$/.test(s)&&s.length>7)continue;
      const dm=/[.,](\d{1,2})$/.exec(s);
      const v=dm?parseFloat(s.slice(0,dm.index).replace(/[.,]/g,'')+'.'+dm[1]):parseFloat(s.replace(/[.,]/g,''));
      if(v>0&&v<1e8)out.push({v,tot})}}
  const seen=new Set(),u=[];
  for(const o of out.sort((x,y)=>(y.tot-x.tot)||(y.v-x.v))){if(seen.has(o.v))continue;seen.add(o.v);u.push(o)}
  return u.slice(0,6);
}
function pnum(x){const dm=/[.,](\d{1,2})$/.exec(x);return dm?parseFloat(x.slice(0,dm.index).replace(/[.,]/g,'')+'.'+dm[1]):parseFloat(x.replace(/[.,]/g,''))}
/* Shop, date, currency, line items, tax and total from receipt text. Built for noisy on-device reading. */
function receipt(text,today){
  const L=text.split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  const dec=(text.match(/\d+\.\d{2}(?!\d)/g)||[]).length>=1; // prices carry cents, or whole numbers (yen, won, dong)
  const price=line=>{const re=dec?/-?\d{1,3}(?:,\d{3})*\.\d{2}(?!\d)/g:/-?\d{1,3}(?:[,.]\d{3})+(?!\d)|-?\d{2,7}(?!\d)/g;let m,last=null;
    while(m=re.exec(line)){const b=line[m.index-1]||'',a=line[m.index+m[0].length]||'';if(/[\/:#@\d]/.test(b)||/[\/:%]/.test(a))continue;last=m}
    if(!last||line.length-(last.index+last[0].length)>8)return null;
    return{v:pnum(last[0].replace('-',''))*(last[0][0]==='-'?-1:1),name:line.slice(0,last.index)}};
  const cap=t=>{const m=/[A-Z][A-Za-z'&.]*[a-z][A-Za-z'&.]*(?:\s+[A-Za-z'&.]{2,})*/.exec(t.replace(/\(.*?\)/g,' '));return m?m[0].trim():''};
  const items=[];let total=null,amountLine=null,rounding=0,tax=0,seenSum=false,cur=null,disc=0,paid=null;const taxNames=[],totals=[];
  for(let line of L){
    const low=line.toLowerCase();
    if(seenSum&&/payment|change|cash|tunai|baki|tender|summary|thank/.test(low))break; // past the totals: nothing more to read
    if(/item count|summary|receipt no|table|close (at|by)|tel\b|invoice|payment|change|cash|tunai|baki|tender|card|visa|master/.test(low)){if(/cash|tunai|tender|paid|bayar/.test(low)&&!/change|baki/.test(low)){const pp=price(line);if(pp&&pp.v>0)paid=pp.v}cur=null;continue}
    const each=/\/\s?each/.test(low);if(each)line=line.replace(/\(?[\d.,]+\s?\/\s?each\)?/i,' ');
    const p=each?null:price(line);
    if(!p){ // a line with no price can carry the item's readable name
      if(cur&&!seenSum&&!/^[+\-*]/.test(line)){const c=cap(line);if(c.length>=4&&cur.auto)cur.n=(cur.n?cur.n+' ':'')+c}
      continue}
    const n=p.name.toLowerCase();
    if(/sub\s?-?total|小計|小计/.test(n)){seenSum=true;cur=null;continue}
    if(/discount|diskaun|voucher|promo|rebate|redeem|potongan|\bless\b|member|deposit paid/.test(n)||(p.v<0&&!/round/.test(n))){tax-=Math.abs(p.v);disc+=Math.abs(p.v);cur=null;continue}
    if(/round/.test(n)){seenSum=true;rounding+=p.v;cur=null;continue}
    if(/tax|sst|gst|vat|service|svc|\bs\.?c\b|charge|cukai|caj|\btips?\b|gratuity|税|サービス/.test(n)&&!/内|incl/.test(n)){seenSum=true;tax+=p.v;taxNames.push(cap(p.name)||p.name.trim());cur=null;continue}
    if(/final|grand|total|jumlah|合計|合计|รวม|tổng|nett?\b|amount due/.test(n)){seenSum=true;totals.push(p.v);if(total===null||p.v>total)total=p.v;cur=null;continue}
    if(/^amount\b/.test(n)){seenSum=true;amountLine=p.v;cur=null;continue}
    if(seenSum||p.v<=0||!/[A-Za-z\u00c0-\uffff]/.test(p.name)){cur=null;continue}
    const own=cap(p.name),ok=own.length>=5||(own.length>=3&&/^[^A-Za-z0-9]*[A-Z]/.test(p.name));cur={n:ok?own:'',p:p.v,auto:!ok};items.push(cur);
  }
  items.forEach((it,i)=>{it.n=(it.n||'Item '+(i+1)).slice(0,48);delete it.auto});
  const sum=items.reduce((a,i)=>a+i.p,0);
  if(total===null&&amountLine!==null)total=r2(amountLine+rounding);
  if(total===null&&sum)total=r2(sum+tax+rounding);
  // shop name: readable lines at the top, before the receipt details start
  const head=[];for(const line of L.slice(0,10)){if(/receipt|\d{4,}|@|close|table/i.test(line))break;const c=cap(line);if(c.length>=6&&/\s/.test(c))head.push(c);else if(/^[A-Z][A-Z &'.-]{7,}$/.test(line)&&/\s/.test(line))head.push(line.toLowerCase().replace(/\b[a-z]/g,x=>x.toUpperCase()));if(head.length===2)break}
  let date='';const ym=/\b(20\d{2})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/.exec(text);if(ym&&+ym[2]>=1&&+ym[2]<=12&&+ym[3]>=1&&+ym[3]<=31){const iso=ym[1]+'-'+ym[2].padStart(2,'0')+'-'+ym[3].padStart(2,'0');if(iso<=(today||'9999'))date=iso}
  const dm=date?null:/\b(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})\b/.exec(text);
  if(dm){const q=dm[1].split(/[\/.-]/).map(Number),y=q[2]<100?2000+q[2]:q[2],iso=y+'-'+String(q[1]).padStart(2,'0')+'-'+String(q[0]).padStart(2,'0');if(q[1]>=1&&q[1]<=12&&q[0]>=1&&q[0]<=31&&iso<=(today||'9999'))date=iso}
  const ccy=/\bMYR\b|\bRM\s?\d/.test(text)?'MYR':/[¥￥円]|\byen\b/i.test(text)?'JPY':/\bRp\.?\s?\d/.test(text)?'IDR':/S\$\s?\d/.test(text)?'SGD':(/\b(JPY|THB|SGD|IDR|KRW|CNY|HKD|TWD|VND|PHP|USD|EUR|GBP|AUD|INR)\b/.exec(text)||[])[1]||(/฿/.test(text)?'THB':/₩/.test(text)?'KRW':/₫/.test(text)?'VND':'');
  const warns=[],f2=v=>(dec?v.toFixed(2):String(Math.round(v))),totalRead=totals.length>0||amountLine!==null;
  if(items.length&&totalRead){const exp=r2(sum+tax+rounding),gap=r2(total-exp);if(Math.abs(gap)>(dec?0.05:1))warns.push('The items and charges read come to '+f2(exp)+', but the total on the receipt is '+f2(total)+'. An item, a discount or a charge was probably missed or misread. Check the items before you use this split.');else if(sum>0&&(tax+disc)/sum>0.3)warns.push('Tax and service come to more than 30% of the items. An item may have been read as a charge: check the items.')}
  if(items.length&&!totalRead)warns.push('No total line was found, so the total is worked out from the items that were read. Compare it with your receipt.');
  if(!items.length&&totalRead)warns.push('Only the total was read, not the items. You can still split it equally, or type each person\'s amount.');
  {const ds=[...new Set(totals.map(v=>f2(v)))];if(ds.length>1)warns.push('More than one total is printed ('+ds.join(', ')+'). The largest was used: check it is the amount you paid.')}
  if(paid!==null&&total!==null&&totals.length===0&&Math.abs(paid-total)<0.005)warns.push('This amount is the cash handed over, not a total line. Check it against your receipt.');
  if(disc>0)warns.push('A discount or voucher of '+f2(disc)+' was found and taken off.');
  if(ccy&&ccy!=='MYR')warns.push('This receipt looks like '+ccy+', not ringgit. Check the currency before saving.');else if(!ccy&&!dec&&total!==null&&total>=500)warns.push('The prices have no sen and no RM. Is this receipt in another currency (yen, won, rupiah, dong)? Check the currency.');
  return{items,total,extra:total!==null?r2(total-sum):r2(tax+rounding),taxNames,shop:head.join(' ').slice(0,60),date,ccy,warns};
}
let rc=null;
function itemsSheet(){
  if(rc.hc){const cur=ed.cur;A.open(A.hd('How many shared each item')+'<p class="muted" style="margin:0">'+(rc.manual?'Type each item and its price. ':'Fix any name or price the scan got wrong. ')+'Set how many people shared it, and untick <b style="color:var(--ink)">I had this</b> for anything you did not have.'+(rc.total!==null?' Bill total: <b style="color:var(--ink)">'+esc(fx(rc.total,cur))+'</b>.':'')+'</p>'+
  rc.items.map((it,i)=>'<div class="irow"><div class="row2" style="grid-template-columns:2fr 1fr"><input data-in="'+i+'" aria-label="Item name" placeholder="Item '+(i+1)+'" value="'+esc(it.n)+'"><input data-ip="'+i+'" id="ip'+i+'" aria-label="Price" inputmode="decimal" placeholder="Price" value="'+esc(it.p||'')+'"></div><div class="hrow"><span class="small muted">Shared by</span><div class="stepper sm"><button class="btn" data-t="ikm" data-x="'+i+'" aria-label="One person fewer">−</button><b id="ik'+i+'">'+it.k+'</b><button class="btn" data-t="ikp" data-x="'+i+'" aria-label="One more person">+</button></div><button class="chip sm" data-t="ime" data-x="'+i+'" aria-pressed="'+!!it.me+'">I had this</button></div></div>').join('')+
  '<div class="chips"><button class="chip sm" data-t="iadd">＋ Add an item</button></div>'+
  '<label class="field">Tax, service charge and rounding ('+esc(cur)+')<input id="iExtra" inputmode="decimal" value="'+esc(rc.extra)+'"></label><p class="small muted" style="margin:-6px 0 0">'+(rc.taxNames.length?'Found on the receipt: '+esc(rc.taxNames.join(', '))+'. ':'')+(rc.total!==null?'Worked out for you as the bill total minus the items. ':'')+'It is shared in proportion to what each person had.</p>'+
  '<div id="iSum" class="small" style="font-weight:600"></div><button class="btn primary" data-t="iuse">Use this split</button><button class="btn" data-t="iback">Back</button>');isum();return}
  const t=trip(),P=ids(t).filter(q=>!rc.pool||rc.pool.includes(q)||rc.items.some(it=>it.who.includes(q))),cur=ed.cur;
  A.open(A.hd('Who had what')+(P.length<2?'<p style="margin:0;font-weight:600">Who was there? Add your friends first.</p>':'')+'<div class="row2" style="grid-template-columns:1fr auto"><input class="plain" id="iNew" placeholder="Add a name, e.g. Aida, Kumar" autocomplete="off"><button class="btn" data-t="iaddp">Add</button></div><p class="muted" style="margin:0">'+(rc.manual?'Type each item and its price, then tap names off for anyone who did not have it.':'Tap names off for anyone who did not have that item. Fix any name or price the scan got wrong.')+(rc.total!==null?' Bill total: <b style="color:var(--ink)">'+esc(fx(rc.total,cur))+'</b>.':'')+'</p>'+
  rc.items.map((it,i)=>'<div class="irow"><div class="row2" style="grid-template-columns:2fr 1fr"><input data-in="'+i+'" aria-label="Item name" placeholder="Item '+(i+1)+'" value="'+esc(it.n)+'"><input data-ip="'+i+'" id="ip'+i+'" aria-label="Price" inputmode="decimal" placeholder="Price" value="'+esc(it.p||'')+'"></div><div class="chips">'+P.map(q=>'<button class="chip sm" data-t="iwho" data-x="'+i+'|'+esc(q)+'" aria-pressed="'+it.who.includes(q)+'">'+esc(nameOf(t,q))+'</button>').join('')+'</div></div>').join('')+
  '<div class="chips"><button class="chip sm" data-t="iadd">＋ Add an item</button><button class="chip sm" data-t="inone">Untick everyone</button><button class="chip sm" data-t="ievery">Tick everyone</button></div>'+
  '<label class="field">Tax, service charge and rounding ('+esc(cur)+')<input id="iExtra" inputmode="decimal" value="'+esc(rc.extra)+'"></label><p class="small muted" style="margin:-6px 0 0">'+(rc.taxNames.length?'Found on the receipt: '+esc(rc.taxNames.join(', '))+'. ':'')+(rc.total!==null?'Worked out for you as the bill total minus the items. ':'')+'It is shared in proportion to what each person had.</p>'+
  '<div id="iSum" class="small" style="font-weight:600"></div><button class="btn primary" data-t="iuse">Use this split</button><button class="btn" data-t="iback">Back</button>');
  isum();
}
function ishares(){const t=trip(),o={};let sum=0;
  if(rc.hc){let my=0;for(const it of rc.items){if(!(it.p>0))continue;sum+=it.p;if(it.me)my+=it.p/Math.max(1,it.k)}const tot=sum+(+rc.extra||0),f=sum?tot/sum:0;return{o:{me:r2(my*f)},tot:r2(tot)}}for(const it of rc.items){if(!(it.p>0)||!it.who.length)continue;sum+=it.p;for(const q of it.who)o[q]=(o[q]||0)+it.p/it.who.length}
  const tot=sum+(+rc.extra||0),f=sum?tot/sum:0;for(const q in o)o[q]=r2(o[q]*f);
  const d=r2(tot-Object.values(o).reduce((a,b)=>a+b,0)),big=Object.keys(o).sort((a,b)=>o[b]-o[a])[0];if(big&&d)o[big]=r2(o[big]+d);
  return{o,tot:r2(tot)}}
function isum(){const el=$('#iSum');if(!el)return;
  if(rc.auto&&rc.total!==null){rc.extra=r2(rc.total-rc.items.reduce((a,i)=>a+(i.p>0?i.p:0),0));$('#iExtra').value=rc.extra}
  const t=trip(),{o,tot}=ishares();
  el.innerHTML='Total '+esc(fx(tot,ed.cur))+(rc.total!==null&&Math.abs(tot-rc.total)>0.011?' <span style="color:var(--warn)">(receipt says '+esc(fx(rc.total,ed.cur))+')</span>':'')+'<br>'+(rc.hc?'Your share '+esc(fx(o.me,ed.cur))+' · the others owe you '+esc(fx(r2(tot-o.me),ed.cur)):Object.keys(o).map(q=>esc(nameOf(t,q))+' '+esc(fx(o[q],ed.cur))).join(' · '))}
function grab(){if(!$('#xAmt'))return;ed.amt=$('#xAmt').value;ed.cur=$('#xCur').value;ed.desc=$('#xDesc').value;ed.date=$('#xDate').value;ed.by=$('#xBy').value;ed.rate=num($('#xRate').value);const m=$('#xMyr').value.trim();ed.myr=m?num(m):null}
async function scan(file){
  const box=$('#xScan');box.innerHTML='<p style="margin:8px 0 0;font-weight:600">Reading the receipt on your phone… <span id="xPct"></span></p><div class="prog"><span id="xBar" style="width:3%"></span></div>';
  try{
    const text=await A.ocr(file,pc=>{if($('#xBar')){$('#xBar').style.width=pc+'%';$('#xPct').textContent=pc+'%'}}),r=receipt(text,A.today),c=amounts(text).filter(o=>o.v!==r.total);if(!$('#xScan'))return;
    if(r.total===null&&!c.length){box.innerHTML='<p style="margin:8px 0">No amount could be read from that picture. Type it in below.</p>';return}
    const t=trip(),tot=r.total!==null?r.total:c[0].v;if(r.total===null)r.warns.unshift('No total line was found. This amount is the largest number read and may be the cash handed over. Check it against your receipt.');
    if(t.bills&&r.ccy&&r.ccy!=='MYR')A.toast('This receipt looks like '+r.ccy+', not ringgit. Bills are in RM. For a trip, use the Travel tab.');
    if(r.ccy&&[...$('#xCur').options].some(o=>o.value===r.ccy)&&$('#xCur').value!==r.ccy){$('#xCur').value=r.ccy;$('#xRate').value=r.ccy==='MYR'?1:r.ccy===t.cur?(t.rate||''):'';if(r.ccy!=='MYR'&&r.ccy!==t.cur)fetchRate(r.ccy).then(v=>{if($('#xRate')){$('#xRate').value=+v.toPrecision(5);prev()}},()=>{})}
    $('#xAmt').value=tot;if(r.shop&&!$('#xDesc').value){$('#xDesc').value=r.shop;if(!ed.catSet&&!ed.id){const k=guessType(r.shop);if(k)setCat(k)}}if(r.date)$('#xDate').value=r.date;moreSum();
    const cur=$('#xCur').value;
    rc=r.items.length>=1?{items:r.items.map(i=>({n:i.n,p:i.p,who:ids(t)})),extra:r.extra,total:tot,taxNames:r.taxNames}:null;
    box.innerHTML='<div class="scanres"><div class="small muted">Read from the receipt</div><div style="font:800 26px var(--display)">'+esc(fx(tot,cur))+'</div>'+(r.warns||[]).map(x=>'<p class="small" style="margin:6px 0 0;padding:8px 10px;border-radius:10px;background:rgba(240,180,0,.18);font-weight:600">'+esc(x)+'</p>').join('')+
      '<div class="small muted">'+(r.shop?esc(r.shop)+' · ':'')+(r.items.length?r.items.length+(r.items.length>1?' items':' item')+(r.extra>0.004?' · service, tax and rounding '+r.extra.toLocaleString('en-MY',{maximumFractionDigits:2}):''):'items could not be read, you can type them')+'</div>'+
      '<button class="btn primary" data-t="items" style="width:100%;margin-top:10px">Choose who had what</button><div class="small muted" style="margin-top:6px">Or leave it and everyone below shares it equally.</div>'+
      (c.length?'<details style="margin-top:4px"><summary class="small">Wrong amount? Other numbers found</summary><div class="chips" style="padding-top:6px">'+c.slice(0,5).map(o=>'<button class="chip sm" data-t="pick" data-x="'+o.v+'">'+o.v.toLocaleString('en-MY',{maximumFractionDigits:2})+'</button>').join('')+'</div></details>':'')+'<details><summary class="small">Show what the phone read</summary><pre style="white-space:pre-wrap;font-size:11px;margin:6px 0 0;max-height:220px;overflow:auto">'+esc(text)+'</pre></details></div>';
    prev();
  }catch(e){if($('#xScan'))box.innerHTML='<p style="margin:8px 0">The picture could not be read. Type the amount in below.</p>'}
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-t]');if(!b)return;
  const a=b.dataset.t,x=b.dataset.x,t=trip(),S=A.S,done=()=>{if(t&&!t.bills&&!t.sample&&t.pushed&&allTrips().includes(t))pushShare(t,true,true);A.save();render()};
  if(a==='newtrip')tripSheet();
  else if(a==='tripset'){if(!needTrip())setSheet()}
  else if(a==='addexp')chooser();
  else if(a==='addmanual')expSheet();
  else if(a==='addscan'){expSheet();$('#xImg').click()}
  else if(a==='xall'||a==='xme'){keepShares();document.querySelectorAll('[data-t="xsplit"]').forEach(z=>z.setAttribute('aria-pressed',a==='xall'||z.dataset.x==='me'));sharesUI();prev();whoSync()}
  else if(a==='editexp'){if(!needTrip())expSheet(x)}
  else if(a==='getrate'){const cur=$('#tCur').value;b.textContent='Getting rate…';fetchRate(cur).then(v=>{$('#tRate').value=+v.toPrecision(5);b.textContent='Get today\'s rate'},()=>{b.textContent='Get today\'s rate';A.toast('Could not get the rate. Check your internet or type it in.')})}
  else if(a==='savetrip'){const name=$('#tName').value.trim()||'My trip',cur=$('#tCur').value,rate=num($('#tRate').value);
    const people=[...new Set(splitNames($('#tPeople').value).filter(n=>!/^(me|i|myself)$/i.test(n)))].map(n=>({id:uid(),name:n.slice(0,30)}));
    const nt={id:uid(),name:name.slice(0,50),cur,rate:cur==='MYR'?1:rate,rateOn:rate?A.today:'',people,exp:[],pay:[]};
    S.trips=allTrips().filter(z=>!z.sample);S.trips.push(nt);S.tripId=nt.id;A.close();done();
    if(!nt.rate)fetchRate(cur).then(v=>{nt.rate=v;nt.rateOn=A.today;done();A.toast('Rate set: 1 '+cur+' = RM '+(+v.toPrecision(5)))},()=>A.toast('Set the exchange rate before adding expenses.'))}
  else if(a==='addperson'){const ns=splitNames($('#sAdd').value);if(!ns.length)return;fixSplits(t);for(const n of ns)if(!t.people.some(q=>q.name.toLowerCase()===n.toLowerCase()))t.people.push({id:uid(),name:n.slice(0,30)});if($('#sName'))t.name=$('#sName').value.trim()||t.name;done();A.clean();t.bills?pplSheet():setSheet()}
  else if(a==='bppl')pplSheet();
  else if(a==='rmperson'){fixSplits(t);if(t.exp.some(z=>z.by===x||(z.split&&z.split.includes(x)))||t.pay.some(z=>z.from===x))return A.toast('This person is part of recorded expenses, so cannot be removed.');
    t.people=t.people.filter(p=>p.id!==x);done();A.clean();t.bills?pplSheet():setSheet()}
  else if(a==='saveset'){t.done=$('#sDone').checked;try{if($('#sStart').checked)localStorage.setItem('manaduit.start','add');else localStorage.removeItem('manaduit.start')}catch(e){}t.name=$('#sName').value.trim()||t.name;const ns=splitNames($('#sAdd').value);if(ns.length){fixSplits(t);for(const n of ns)if(!t.people.some(q=>q.name.toLowerCase()===n.toLowerCase()))t.people.push({id:uid(),name:n.slice(0,30)})}A.close();done()}
  else if(a==='deltrip'){const u=A.mark();for(const e of t.exp)if(e.txId){const x0=S.tx.find(z=>z.id===e.txId);if(x0)showRow(x0)}for(const pp of t.pay||[])for(const z of S.tx)if(z.payx===pp.id)showRow(z);S.tx=S.tx.filter(z=>z.trip!==t.id);S.trips=allTrips().filter(z=>z.id!==t.id);S.tripId=null;A.close();done();A.toast('Trip deleted',u)}
  else if(a==='xaddp'){const ns=splitNames($('#xNew').value);if(!ns.length)return;grab();keepShares();const sel=[...document.querySelectorAll('[data-t="xsplit"][aria-pressed="true"]')].map(z=>z.dataset.x);
    for(const n of ns){if(/^(me|i|myself)$/i.test(n)){sel.push('me');continue}let pp=t.people.find(q=>q.name.toLowerCase()===n.toLowerCase());if(!pp){pp={id:uid(),name:n.slice(0,30)};t.people.push(pp)}sel.push(pp.id)}ed.split=[...new Set(sel)];A.save();expSheet(null,true)}
  else if(a==='bpaid'){const[eid,pid]=x.split('|'),e=t.exp.find(z=>z.id===eid);if(!e)return;e.paid=e.paid||{};if(e.paid[pid])delete e.paid[pid];else e.paid[pid]=A.today;done()}
  else if(a==='bpaidall'){const u=A.mark();for(const e of t.exp){const pt=parts(t,e);if(pt[x]>0.004){e.paid=e.paid||{};e.paid[x]=e.paid[x]||A.today}}done();A.toast('Marked as paid',u)}
  else if(a==='bremind'){const ls=[];let sum=0;for(const e of t.exp.slice().sort((p,q)=>p.date.localeCompare(q.date))){const pt=parts(t,e);if(pt[x]>0.004&&!(e.paid&&e.paid[x])){ls.push('- '+e.desc+' ('+day(e.date)+'): '+(x==='~'&&e.mine==null&&e.heads>2?RM(val(e)/e.heads)+' each, '+RM(pt[x])+' in total':RM(pt[x])));sum+=pt[x]}}
    navigator.clipboard.writeText('Hi '+(x==='~'?'all':nameOf(t,x))+', a quick reminder for '+(x==='~'?'these bills':RM(sum))+':\n'+ls.join('\n')+'\nThanks!').then(()=>A.toast('Reminder copied. Paste it into WhatsApp.'),()=>A.toast('Copying was blocked by the browser.'))}
  else if(a==='bcopy'){const e=t.exp.find(z=>z.id===x),pt=parts(t,e);navigator.clipboard.writeText(e.desc+' ('+day(e.date)+'), total '+RM(val(e))+'\n'+Object.keys(pt).filter(i=>i!=='me'&&pt[i]>0.004).map(i=>(i==='~'?(e.mine==null?'Split between '+e.heads+' people, '+RM(val(e)/e.heads)+' each':'To pay me back')+' · '+(e.heads-1)+(e.heads>2?' others':' other'):nameOf(t,i))+': '+RM(pt[i])+(e.paid&&e.paid[i]?' (paid)':'')).join('\n')).then(()=>A.toast('Copied. Paste it into WhatsApp.'),()=>A.toast('Copying was blocked by the browser.'))}
  else if(a==='buse'){const uB=window._bqU||(window._bqU=A.mark());const m=bq.shift();if(m){const tx=A.S.tx.find(z=>z.id===m.x),e=billsTrip().exp.find(z=>z.id===m.e);
      if(tx&&e){if(x==='share'){if(tx.cat!=='moved'){tx.pcat=tx.cat;tx.cat='moved'}tx.bill=e.id;e.txId=tx.id;e.use=null;syncBill(billsTrip(),e)}
        else if(x==='full'){e.use='full';e.txId=tx.id;tx.bill=e.id;if(!tx.claim&&A.S.tx.some(z=>z.bill===e.id&&z.auto&&z.claim))tx.claim='open';A.S.tx=A.S.tx.filter(z=>!(z.bill===e.id&&z.auto))}
        else{e.nomatch=(e.nomatch||[]).concat(tx.id)}}
      A.save()}
    if(bq.length)askBill();else{A.close();A.render();render();A.toast(x==='share'?'Counted once: only your share.':x==='full'?'Counted in full, as on your statement.':'Kept as separate payments.',uB);window._bqU=null;setTimeout(checkBills,400)}}
  else if(a==='tpick'){const ta=$('#tPeople'),have=ta.value.split(/[,\n]/).map(z=>z.trim().toLowerCase());if(!have.includes(x.toLowerCase()))ta.value=(ta.value.trim()?ta.value.trim().replace(/,\s*$/,'')+', ':'')+x;b.setAttribute('aria-pressed','true')}
  else if(a==='xcat'){ed.catSet=true;setCat(x)}
  else if(a==='xsplit'){keepShares();const h0=hm();b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');if(h0!==hm()&&ed.shares)ed.shares={};sharesUI();prev();whoSync();headSum()}
  else if(a==='xmode'){if(hm()&&!ed.shares&&(ed.heads||1)<2)ed.heads=2;ed.shares=ed.shares?null:{};b.setAttribute('aria-pressed',!!ed.shares);sharesUI();prev();headSum()}
  else if(a==='hminus'||a==='hplus'){ed.heads=Math.max(1,Math.min(50,(ed.heads||1)+(a==='hplus'?1:-1)));ed.soloOk=false;headSum()}
  else if(a==='payyes'||a==='payno'){const q=x.split('|'),tt=allTrips().find(z=>z.id===q[0]),pp=tt&&tt.pay.find(z=>z.id===q[1]),z=S.tx.find(z=>String(z.id)===q[2]);if(pp&&z){if(a==='payyes'){z.pcat=z.cat;z.cat='moved';z.payx=pp.id;pp.txId=z.id;pp.amt=-z.amt}else pp.nomatch=(pp.nomatch||[]).concat(z.id)}A.close();A.save();A.render();render();A.toast(a==='payyes'||a==='paynew'?'Recorded. It is not counted again as spending.':'Okay, kept as a separate payment.');setTimeout(tripAsk,700)}
  else if(a==='paynew'||a==='paynewno'){const q=x.split('|'),tt=allTrips().find(z=>z.id===q[0]),z=S.tx.find(z=>String(z.id)===q[2]);if(tt&&z){if(a==='paynew'){const pp={id:uid(),from:q[1],amt:-z.amt,date:z.date,note:'from statement',txId:z.id};tt.pay.push(pp);z.pcat=z.cat;z.cat='moved';z.payx=pp.id}else tt.payNo=(tt.payNo||[]).concat(z.id+'|'+q[1])}A.close();A.save();A.render();render();A.toast(a==='payyes'||a==='paynew'?'Recorded. It is not counted again as spending.':'Okay, kept as a separate payment.');setTimeout(tripAsk,700)}
  else if(a==='nomatch'){const u=A.mark();for(const c of pairs){c.e.nomatch=(c.e.nomatch||[]).concat(c.x.id);c.e.skipSeq=A.S.seq}if(!pairsAuto&&pairsTrip)for(let k=0;k<6;k++){const m=findPairs(pairsTrip,false).filter(c=>!(c.e.nomatch||[]).includes(c.x.id));if(!m.length)break;for(const c of m)c.e.nomatch=(c.e.nomatch||[]).concat(c.x.id)}A.close();A.save();render();A.toast('Okay, kept separate.',u);setTimeout(tripAsk,700)}
  else if(a==='pushshare'){if(!needTrip()){pushShare(t);setTimeout(tripAsk,500)}}
  else if(a==='scan')$('#xImg').click();
  else if(a==='pick'){$('#xAmt').value=x;prev()}
  else if(a==='items'&&hm()){grab();if((ed.heads||1)<2)ed.heads=2;const tot=num(ed.amt)||null,H=ed.heads;if(rc&&!rc.hc){for(const it of rc.items){it.k=H;it.me=true}}if(!rc)rc={items:[{n:'',p:0,who:[],k:H,me:true},{n:'',p:0,who:[],k:H,me:true}],extra:0,total:tot,taxNames:[],manual:true};else if(tot)rc.total=tot;rc.hc=true;rc.touched=true;rc.auto=rc.total!==null;itemsSheet()}
  else if(a==='items'){if(rc&&rc.hc){rc.hc=false;rc.touched=false}const sel=[...document.querySelectorAll('[data-t="xsplit"][aria-pressed="true"]')].map(z=>z.dataset.x);grab();const all=sel.length?sel:ids(t),tot=num(ed.amt)||null;
    if(rc){for(const it of rc.items){it.who=rc.touched?it.who.filter(q=>all.includes(q)):all.slice();if(!it.who.length&&!rc.touched)it.who=all.slice()}rc.touched=true}
    if(!rc)rc={items:[{n:'',p:0,who:all.slice()},{n:'',p:0,who:all.slice()}],extra:0,total:tot,taxNames:[],manual:true,touched:true,pool:all};else{rc.pool=all;if(tot)rc.total=tot}
    rc.auto=rc.total!==null;itemsSheet()}
  else if(a==='iaddp'){const ns=splitNames($('#iNew').value);if(!ns.length)return;for(const n of ns){if(/^(me|i|myself)$/i.test(n))continue;let pp=t.people.find(q=>q.name.toLowerCase()===n.toLowerCase());if(!pp){pp={id:uid(),name:n.slice(0,30)};t.people.push(pp)}if(rc.pool&&!rc.pool.includes(pp.id))rc.pool.push(pp.id);for(const it of rc.items)if(!it.who.includes(pp.id))it.who.push(pp.id);ed.split=[...new Set([...(ed.split||['me']),pp.id])]}A.save();itemsSheet()}
  else if(a==='iback')expSheet(null,true);
  else if(a==='iadd'){rc.items.push({n:'',p:0,who:rc.hc?[]:(rc.pool||ids(t)).slice(),k:ed.heads||2,me:true});itemsSheet()}
  else if(a==='ikm'||a==='ikp'){const it=rc.items[+x];it.k=Math.max(1,Math.min(50,(it.k||1)+(a==='ikp'?1:-1)));$('#ik'+x).textContent=it.k;isum()}
  else if(a==='ime'){const it=rc.items[+x];it.me=!it.me;b.setAttribute('aria-pressed',!!it.me);isum()}
  else if(a==='inone'||a==='ievery'){const pool=(rc.pool||ids(t));for(const it of rc.items)it.who=a==='ievery'?pool.slice():[];itemsSheet()}
  else if(a==='iwho'){const[i,q]=x.split('|'),it=rc.items[+i],on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);it.who=on?[...it.who,q]:it.who.filter(z=>z!==q);isum()}
  else if(a==='iuse'&&rc.hc){const{o,tot}=ishares();if(!(tot>0))return A.toast(tot<0?'The discount is bigger than the items. Check the tax and rounding box.':'Add at least one item with a price.');if(rc.items.some(it=>it.p>0&&it.me&&it.k<2&&(ed.heads||2)>1)&&rc.items.every(it=>!(it.p>0)||(it.me&&it.k<2)))return A.toast('Every item is yours alone, so nobody owes you. Tap + on the items you shared.');
    ed.amt=tot;ed.shares={me:o.me};ed.split=['me'];ed.heads=Math.max(ed.heads||2,...rc.items.filter(it=>it.p>0).map(it=>it.k+(it.me?0:1)));if(!ed.desc){const f=rc.items.find(it=>it.p>0&&it.n);ed.desc=f?f.n+(rc.items.length>1?' and more':''):''}
    expSheet(null,true);A.toast('Check, then tap '+(ed.id?'Save changes':'Add bill')+'.')}
  else if(a==='iuse'){
    if(rc.items.some(it=>it.p>0&&!it.who.length))return A.toast('One item has nobody chosen. Tap at least one name for it.');
    const{o,tot}=ishares();if(!(tot>0))return A.toast(tot<0?'The discount is bigger than the items. Check the tax and rounding box.':'Add at least one item with a price.');
    ed.amt=tot;ed.shares=o;ed.split=Object.keys(o);if(!ed.desc){const f=rc.items.find(it=>it.p>0&&it.n);ed.desc=f?f.n+(rc.items.length>1?' and more':''):''}
    expSheet(null,true);A.toast('Check, then tap '+(t.bills?(ed.id?'Save changes':'Add bill'):(ed.id?'Save changes':'Add expense'))+'.')}
  else if(a==='saveexp'){if($('#xNew')&&$('#xNew').value.trim()){const nb=document.createElement('button');nb.dataset.t='xaddp';$('#sheet').appendChild(nb);nb.click();const sb=document.querySelector('#sheet [data-t="saveexp"]');if(sb&&!$('#xNew').value.trim())sb.click();return}
    const amt=num($('#xAmt').value),cur=$('#xCur').value,rate=num($('#xRate').value),m=cur0()==='MYR'?'':$('#xMyr').value.trim();
    if(!amt)return A.toast('Type the amount first.');
    if(cur!=='MYR'&&!rate&&!m)return A.toast('Set the exchange rate, or type the exact RM amount.');
    const sp=[...document.querySelectorAll('[data-t="xsplit"][aria-pressed="true"]')].map(z=>z.dataset.x);
    if(!sp.length){if(hm()&&(ed.heads||1)>=2)sp.push('me');else return A.toast('Choose at least one person to split between.')}
    const HM=hm()&&(ed.heads||1)>=2;
    if(t.bills&&!ed.id&&sp.length===1&&sp[0]==='me'&&!HM&&!ed.soloOk){ed.soloOk=true;return A.toast('Only you are on this bill, so nobody will owe you. Tap + for each person, or tap Add bill again if that is right.')}
    let mine=null;if(HM&&ed.shares){keepShares();if(!String(ed.shares.me!=null?ed.shares.me:'').trim())return A.toast('Type your share, 0 if you had nothing. To split equally, tap Type my share again.');mine=num(ed.shares.me);if(mine>amt+0.011)return A.toast('Your share is more than the '+fx(amt,cur)+' total.');mine=Math.min(mine,amt);ed.shares=null}
    let shares=null;if(ed.shares){keepShares();shares={};let sum=0;for(const i of sp){shares[i]=num(ed.shares[i]);sum+=shares[i]}
      if(Math.abs(sum-amt)>0.011)return A.toast(sum<amt?'You typed '+RM(sum)+' of '+RM(amt)+'. '+RM(amt-sum)+' left to share out.':'The amounts add up to '+RM(sum)+', more than the '+RM(amt)+' total.')}
    const o={heads:HM?ed.heads:null,mine:HM?mine:null,shares,txId:(ed.myrTx&&!m&&cur!=='MYR')?null:(ed.txId||null),id:ed.id||uid(),date:$('#xDate').value||A.today,desc:$('#xDesc').value.trim().slice(0,80)||TCN[ed.cat],amt,cur,rate:cur==='MYR'?1:rate,myr:m?num(m):null,by:t.bills?'me':$('#xBy').value,split:sp.length===ids(t).length&&!shares&&!t.bills?null:sp,cat:ed.cat};
    if(t.bills){o.paid=ed.paid||{};if(!HM)delete o.paid['~'];o.use=ed.use||null;if(ed.nomatch)o.nomatch=ed.nomatch}if(!t.bills&&ed.nomatch)o.nomatch=ed.nomatch;if(ed.asked)o.asked=ed.asked;if(ed.skipSeq)o.skipSeq=ed.skipSeq;if(ed.later)o.later=ed.later;if(ed.myrTx&&o.myr===ed.myr)o.myrTx=true;{const e0=t.exp.find(z=>z.id===ed.id);if(e0&&cur==='MYR'&&e0.cur==='MYR'&&e0.myrTx&&e0.txId&&e0.myr!=null&&Math.abs(amt-num(e0.amt))<0.005){o.myr=e0.myr;o.myrTx=true}}
    const i=t.exp.findIndex(z=>z.id===o.id),dup=i<0&&t.exp.find(z=>z.date===o.date&&z.cur===o.cur&&Math.abs(z.amt-o.amt)<0.005);
    if(dup&&!b.dataset.sure){b.dataset.sure=1;b.textContent='Add it anyway';return A.toast('You already added '+dup.desc+' for the same amount on this date.')}
    if(i>=0)t.exp[i]=o;else t.exp.push(o);if(t.bills)syncBill(t,o);A.close();done();A.toast(t.bills?(i>=0?'Bill updated':'Bill added. Your share is in Spending.'):i>=0?'Expense updated':'Expense added');if(t.bills)setTimeout(checkBills,500);else if(t.pushed)setTimeout(tripAsk,700)}
  else if(a==='xunlink'){const u=A.mark();const e0=t.exp.find(z=>z.id===ed.id);if(e0&&e0.txId){window.MDT.unlink(e0.txId);if(t.pushed)pushShare(t,true,true)}A.close();done();A.toast('Okay. The card charge is counted by itself again.',u)}
  else if(a==='delexp'){const u=A.mark();if(t.bills)unsyncBill(ed);else if(ed.txId){const x0=A.S.tx.find(z=>z.id===ed.txId);if(x0)showRow(x0)}t.exp=t.exp.filter(z=>z.id!==ed.id);if(!t.bills&&t.pushed)pushShare(t,true);A.close();done();A.toast(t.bills?'Bill deleted':'Expense deleted',u)}
  else if(a==='pay'){if(!needTrip())payMsg(t,x)}
  else if(a==='savepay'){const amt=num($('#pAmt').value);if(!amt)return A.toast('Type the amount first.');
    t.pay.push({id:uid(),from:x,amt:amt*(+$('#pDir').value||1),date:$('#pDate').value||A.today,note:$('#pNote').value.trim().slice(0,40)});A.close();done();A.toast('Payment recorded');setTimeout(tripAsk,700)}
  else if(a==='delpay'){if(needTrip())return;const u=A.mark();t.pay=t.pay.filter(z=>z.id!==x);for(const z of S.tx)if(z.payx===x)showRow(z);done();A.toast('Payment removed',u)}
  else if(a==='copysum'){navigator.clipboard.writeText(summary(t)).then(()=>A.toast('Copied. Paste it into WhatsApp.'),()=>A.toast('Copying was blocked by the browser.'))}
  else if(a==='liverate'){if(needTrip())return;b.textContent='Getting rate…';fetchRate(t.cur).then(v=>{t.rate=v;t.rateOn=A.today;done();A.toast('1 '+t.cur+' = RM '+(+v.toPrecision(5)))},()=>{render();A.toast('Could not get the rate. Check your internet or type it in.')})}
  else if(a==='typerate'){if(needTrip())return;A.open(A.hd('Exchange rate')+'<label class="field">1 '+esc(t.cur)+' = RM<input id="rRate" inputmode="decimal" value="'+esc(t.rate||'')+'"></label><p class="small muted" style="margin:0">Use the rate your card or money changer really gave you.</p><button class="btn primary" data-t="saverate">Save rate</button>')}
  else if(a==='saverate'){const v=num($('#rRate').value);if(!v)return A.toast('Type a rate first.');t.rate=v;t.rateOn=A.today;A.close();done()}
  else if(a==='match'){if(!needTrip())matchSheet()}
  else if(a==='applymatch'){const uM=A.mark();let left=0;if(!pairs.some((c,i)=>$('#mk'+i)&&$('#mk'+i).checked))return A.toast('Tick the ones that are the same first. If none are, tap the button below.');let n=0;{const t=pairsTrip&&allTrips().includes(pairsTrip)?pairsTrip:trip();const ux=new Set();pairs.forEach((c,i)=>{if($('#mk'+i).checked&&!c.e.txId&&!ux.has(c.x.id)){ux.add(c.x.id);c.e.myr=c.x.amt;c.e.txId=c.x.id;c.e.myrTx=true;n++}else if(!pairsAuto){}else{left++;c.e.later=(c.e.later||[]).concat(c.x.id);c.e.skipSeq=A.S.seq}});if(t.pushed)pushShare(t,true,true)}A.close();A.save();A.render();render();setTimeout(tripAsk,700);A.toast((n?n+(n===1?' expense is':' expenses are')+' now counted once, at the exact RM from your statement.':'Nothing changed.')+(left?' '+left+' not ticked: still counted separately. Link them later with Match with my card statement, in the trip.':'')+(()=>{const tt=pairsTrip&&allTrips().includes(pairsTrip)?pairsTrip:t,rem=tt.exp.filter(e=>e.by==='me'&&!e.txId).length;const r2=pairsAuto?rem-left:rem;return r2>0?' '+r2+' other '+(r2===1?'expense you paid has':'expenses you paid have')+' no card charge linked yet.':''})(),uM)}
  else if(a==='applyrate'){if(needTrip())return;if(!t.rate)return A.toast('Set the rate first.');let n=0;for(const z of t.exp)if(z.cur===t.cur&&z.myr==null){z.rate=t.rate;n++}done();A.toast(n+' expenses now use 1 '+t.cur+' = RM '+(+t.rate.toPrecision(5)))}
});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='tripSel'){A.S.tripId=t.value;A.save();render()}
  else if(t.id==='xImg'&&t.files[0]){scan(t.files[0]);t.value=''}
  else if(t.id==='tCur'){const l=$('#tRateLbl');if(l)l.textContent='1 '+t.value+' = RM';$('#tRate').value='';l.closest('label').hidden=t.value==='MYR';const gb=document.querySelector('[data-t="getrate"]');if(gb)gb.hidden=t.value==='MYR'}
  else if(t.id==='xCur'){const cur=t.value,tr=trip();if(cur==='MYR')$('#xRate').value=1;else if(cur===tr.cur)$('#xRate').value=tr.rate||'';else{$('#xRate').value='';fetchRate(cur).then(v=>{if($('#xRate')&&$('#xCur').value===cur){$('#xRate').value=+v.toPrecision(5);prev()}},()=>{})}prev();moreSum()}
});
document.addEventListener('input',e=>{const g=e.target;if(/^x(Amt|Rate|Myr|s_.*)$/.test(g.id))prev();
  else if(g.id==='xDesc'&&ed&&!ed.catSet&&!ed.id){const k=guessType(g.value);if(k&&k!==ed.cat)setCat(k)}
  else if(g.id==='xDate')moreSum();
  else if(g.dataset.in!==undefined&&rc)rc.items[+g.dataset.in].n=g.value;
  else if(g.dataset.ip!==undefined&&rc){rc.items[+g.dataset.ip].p=num(g.value);isum()}
  else if(g.id==='iExtra'&&rc){rc.auto=false;rc.extra=num(g.value)*(/^\s*(rm)?\s*[-\u2212\u2013]/i.test(g.value)?-1:1);isum()}});
document.addEventListener('toggle',e=>{if(e.target.id==='owesBox')openOwes=e.target.open},true);
window.MDT={unlink:id=>{for(const t of allTrips())for(const e of t.exp)if(e.txId===id){e.txId=null;if(e.myrTx){e.myr=null;e.myrTx=false}e.nomatch=(e.nomatch||[]).concat(id)}const x=A.S.tx.find(z=>z.id===id);if(x)showRow(x)},relink,show,checkBills,boot,render,amounts,calc,findPairs,receipt,headSum,cur:()=>ed&&ed.cur||''};
if(!$('#tabTravel').hidden)show('travel');else if($('#tabBills')&&!$('#tabBills').hidden)show('bills');
addEventListener('hashchange',()=>boot());document.addEventListener('visibilitychange',()=>{if(!document.hidden&&A.ready)boot(true)});
if(A.ready)boot();
})();
