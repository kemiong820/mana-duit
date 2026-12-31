/* Plans tab: savings goals, instalments, money lent and borrowed, payments to claim back. Uses helpers from the main script (window.MDA). */
(()=>{'use strict';
const A=window.MDA,$=s=>document.querySelector(s),esc=A.esc,RM=A.RM,rm=A.rm;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const num=v=>parseFloat(String(v).replace(/[^\d.,]/g,'').replace(/^(\d+),(\d{1,2})$|^(0),(\d+)$/,'$1$3.$2$4').replace(/,/g,''))||0;
const r2=n=>Math.round(n*100)/100;
const S=()=>A.S;
const L=k=>{const s=S();if(!s[k])s[k]=[];return s[k]};
const ICONS=['🎯','✈️','🏠','🚗','💍','🎓','📱','💻','🎁','🛟','👶','🐶'];
const dnum=d=>{const x=new Date(d+'T00:00:00');return x.getFullYear()*12+x.getMonth()};
const mname=i=>A.MN[((i%12)+12)%12].slice(0,3)+' '+Math.floor(i/12);
const day=d=>{const x=new Date(d+'T00:00:00');return x.getDate()+' '+A.MN[x.getMonth()].slice(0,3)+(d.slice(0,4)!==A.today.slice(0,4)?' '+d.slice(0,4):'')};
const bar=(p,c)=>'<div class="pbar"><i style="width:'+Math.max(0,Math.min(100,p)).toFixed(1)+'%'+(c?';background:'+c:'')+'"></i></div>';
let ed=null;

/* instalments: i = {id,name,monthly,months,first:'YYYY-MM',pday} */
const dim=()=>new Date(+A.today.slice(0,4),+A.today.slice(5,7),0).getDate();
function instState(i){const t=A.today,tm=dnum(t),td=+t.slice(8),last=td>=Math.min(i.pday,dim())?tm:tm-1,f=dnum(i.first+'-01');
  const paid=Math.max(0,Math.min(i.months,last-f+1)),left=i.months-paid;
  return{paid,left,leftAmt:r2(left*i.monthly),total:r2(i.months*i.monthly),end:f+i.months-1,due:f<=tm&&tm<=f+i.months-1,next:left>0?Math.max(f,last+1):null}}
const goalLeft=g=>Math.max(0,r2(g.target-g.saved));
const iouLeft=o=>Math.max(0,r2(o.amt-(o.back||[]).reduce((a,b)=>a+b.a,0)));
const claims=()=>S().tx.filter(t=>t.claim&&t.dir==='out'&&t.cat!=='moved'&&t.cat!=='in');

function render(){return A.masked(render0)}
function render0(){const host=$('#tabPlans');if(!host)return;
  const goals=L('goals'),inst=L('inst'),iou=L('iou'),cl=claims(),clOpen=cl.filter(t=>t.claim==='open'),clDone=cl.filter(t=>t.claim==='done');
  const saved=goals.reduce((a,g)=>a+g.saved,0),IS=inst.map(i=>({i,s:instState(i)})),live=IS.filter(z=>z.s.left>0),over=IS.filter(z=>z.s.left<=0);
  const monthDue=IS.filter(z=>z.s.due).reduce((a,z)=>a+z.i.monthly,0),instLeft=live.reduce((a,z)=>a+z.s.leftAmt,0);
  const lentOpen=iou.filter(o=>o.dir==='lent'&&iouLeft(o)>0.004),borOpen=iou.filter(o=>o.dir==='bor'&&iouLeft(o)>0.004),iouDone=iou.filter(o=>iouLeft(o)<=0.004);
  const lent=lentOpen.reduce((a,o)=>a+iouLeft(o),0),bor=borOpen.reduce((a,o)=>a+iouLeft(o),0),clSum=clOpen.reduce((a,t)=>a+t.amt,0);
  const empty=!goals.length&&!inst.length&&!iou.length&&!cl.length;
  const goalCard=g=>{const p=g.target>0?g.saved/g.target*100:0,left=goalLeft(g);let hint='';
    if(left>0&&g.by){const m=dnum(g.by)-dnum(A.today);hint=m>0?' · put in '+RM(left/m)+' a month to reach it by '+mname(dnum(g.by)):m===0?' · due this month':' · the date has passed'}
    return'<div class="plan"><button class="xrow" data-p="goal" data-x="'+esc(g.id)+'"><span class="nm">'+esc(g.icon||'🎯')+' '+esc(g.name)+'</span><span class="am">'+RM(g.saved)+'</span><span class="mt">of '+RM(g.target)+' · '+(left>0?Math.floor(p)+'% · '+RM(left)+' to go'+hint:'Reached 🎉')+'</span></button>'+bar(p,left>0?'':'var(--good,#1BA39C)')+'<div class="row2" style="margin-top:8px"><button class="btn" data-p="gadd" data-x="'+esc(g.id)+'">Add money</button><button class="btn" data-p="gtake" data-x="'+esc(g.id)+'">Take out</button></div></div>'};
  const instCard=z=>{const i=z.i,s=z.s;return'<div class="plan"><button class="xrow" data-p="inst" data-x="'+esc(i.id)+'"><span class="nm">'+esc(i.name)+' <span class="pill">'+s.paid+'/'+i.months+'</span></span><span class="am">'+RM(i.monthly)+'<small class="muted" style="font-weight:500"> /month</small></span><span class="mt">'+(s.left>0?RM(s.leftAmt)+' left · '+s.left+(s.left===1?' payment':' payments')+' to go · ends '+mname(s.end)+' · day '+i.pday:'Finished '+mname(s.end)+' · '+RM(s.total)+' in total')+'</span></button>'+bar(s.paid/i.months*100)+'</div>'};
  const iouCard=o=>{const left=iouLeft(o),got=r2(o.amt-left);return'<div class="plan"><button class="xrow" data-p="iou" data-x="'+esc(o.id)+'"><span class="nm">'+esc(o.name)+'</span><span class="am">'+RM(left>0.004?left:o.amt)+'</span><span class="mt">'+(o.dir==='lent'?'You lent ':'You borrowed ')+RM(o.amt)+' on '+day(o.date)+(o.note?' · '+esc(o.note):'')+(got>0.004&&left>0.004?' · '+RM(got)+' paid back':'')+(left<=0.004?' · settled':'')+'</span></button>'+(left>0.004?'<div class="row2" style="margin-top:8px"><button class="btn" data-p="iback" data-x="'+esc(o.id)+'">'+(o.dir==='lent'?'Paid me back':'I paid back')+'</button><button class="btn" data-p="iall" data-x="'+esc(o.id)+'">All settled</button></div>':'')+'</div>'};
  const clRow=t=>'<div class="orow"><div class="who"><span class="nm">'+esc(t.desc)+'</span> <span class="muted">'+day(t.date)+' · '+RM(t.amt)+'</span></div><button class="'+(t.claim==='done'?'pill ok':'btn')+'" data-p="cdone" data-x="'+t.id+'" style="min-height:38px;padding:6px 14px">'+(t.claim==='done'?'Claimed ✓':'Got it back')+'</button></div>';
  host.innerHTML='<header class="hero"><div class="hero-in"><p class="small" style="margin:0;color:var(--hero-muted)">Your goals, instalments and money owed. Nothing here changes your spending total.</p><div><div class="eyebrow">Saved towards your goals</div><p class="total"><small>RM</small>'+rm(saved)+'</p></div>'+
    '<div class="ptiles"><div><span>Instalments this month</span><b>'+RM(monthDue)+'</b></div><div><span>Owed to you</span><b>'+RM(lent+clSum)+'</b></div><div><span>You owe</span><b>'+RM(bor)+'</b></div></div></div></header><main class="wrap">'+
    (empty?'<div class="card banner"><p><b>Plan ahead here.</b> <span class="muted">Save towards something, see when an instalment ends, and remember who owes who. Tap a button below to start.</span></p></div>':'')+
    '<div class="grid">'+
    '<section class="card span2"><h2>Savings goals</h2>'+(goals.length?goals.map(goalCard).join(''):'<p class="muted" style="margin:0">Nothing yet. A goal can be a trip, a phone, or an emergency fund.</p>')+'<button class="btn" data-p="newgoal" style="margin-top:10px;width:100%">＋ New goal</button></section>'+
    '<section class="card span2"><h2>Instalments</h2>'+(live.length?'<p class="small muted" style="margin:0 0 4px">'+RM(instLeft)+' still to pay in total.</p>'+live.map(instCard).join(''):'<p class="muted" style="margin:0">Nothing yet. Add a phone plan, a 0% card plan, a loan or yearly insurance paid monthly.</p>')+(over.length?'<details class="fold" style="margin-top:8px"><summary><span class="small muted">Finished · '+over.length+'</span></summary>'+over.map(instCard).join('')+'</details>':'')+'<button class="btn" data-p="newinst" style="margin-top:10px;width:100%">＋ New instalment</button></section>'+
    '<section class="card span2"><h2>Lent and borrowed</h2>'+(lentOpen.length?'<h3 class="psub">Owed to you · '+RM(lent)+'</h3>'+lentOpen.map(iouCard).join(''):'')+(borOpen.length?'<h3 class="psub">You owe · '+RM(bor)+'</h3>'+borOpen.map(iouCard).join(''):'')+(!lentOpen.length&&!borOpen.length?'<p class="muted" style="margin:0">Nobody owes anybody right now. For a meal you paid for friends, use the Bills tab instead.</p>':'')+(iouDone.length?'<details class="fold" style="margin-top:8px"><summary><span class="small muted">Settled · '+iouDone.length+'</span></summary>'+iouDone.map(iouCard).join('')+'</details>':'')+'<button class="btn" data-p="newiou" style="margin-top:10px;width:100%">＋ Lent or borrowed</button></section>'+
    '<section class="card span2"><h2>To claim back</h2>'+(clOpen.length?'<p class="small muted" style="margin:0 0 4px">'+RM(clSum)+' waiting, from work, insurance or anyone who pays you back.</p>'+clOpen.map(clRow).join(''):'<p class="muted" style="margin:0">Nothing waiting. To add one, open a payment in Spending and tap <b style="color:var(--ink)">To claim back</b>.</p>')+(clDone.length?'<details class="fold" style="margin-top:8px"><summary><span class="small muted">Claimed · '+clDone.length+' · not counted as your spending</span></summary>'+clDone.map(clRow).join('')+'</details>':'')+'</section>'+
    '</div></main>'}

/* sheets */
function goalSheet(id){const g=id?L('goals').find(z=>z.id===id):null;ed={id:g?g.id:null,icon:g?g.icon:'🎯'};
  A.open(A.hd(g?'Edit goal':'New goal')+'<label class="field">What are you saving for?<input id="gName" maxlength="40" placeholder="e.g. Japan trip" value="'+esc(g?g.name:'')+'"></label>'+
  '<div class="row2"><label class="field">Target (RM)<input id="gTarget" inputmode="decimal" placeholder="0" value="'+(g?g.target:'')+'"></label><label class="field">Saved so far (RM)<input id="gSaved" inputmode="decimal" placeholder="0" value="'+(g?g.saved:'')+'"></label></div>'+
  '<label class="field">Reach it by (optional)<input id="gBy" type="date" value="'+esc(g&&g.by||'')+'"></label>'+
  '<div class="field">Picture<div class="chips">'+ICONS.map(c=>'<button class="chip" data-p="gicon" data-x="'+c+'" aria-pressed="'+(ed.icon===c)+'" aria-label="Picture '+c+'">'+c+'</button>').join('')+'</div></div>'+
  '<button class="btn primary" data-p="savegoal">'+(g?'Save changes':'Add goal')+'</button>'+(g?'<button class="btn" data-p="delgoal" style="color:var(--warn)">Delete this goal</button>':''))}
function moneySheet(id,take){const g=L('goals').find(z=>z.id===id);if(!g)return;ed={id,take};
  A.open(A.hd((take?'Take out of ':'Add to ')+esc(g.name))+'<p class="muted" style="margin:0">Saved '+RM(g.saved)+' of '+RM(g.target)+'.</p><label class="field">Amount (RM)<input id="gAmt" inputmode="decimal" placeholder="0"></label><button class="btn primary" data-p="savemoney">'+(take?'Take out':'Add')+'</button>',true)}
function instSheet(id){const i=id?L('inst').find(z=>z.id===id):null,s=i?instState(i):null;ed={id:i?i.id:null};
  A.open(A.hd(i?'Edit instalment':'New instalment')+'<label class="field">What is it for?<input id="nName" maxlength="40" placeholder="e.g. iPhone, car loan" value="'+esc(i?i.name:'')+'"></label>'+
  '<div class="row2"><label class="field">Each month (RM)<input id="nMonthly" inputmode="decimal" placeholder="0" value="'+(i?i.monthly:'')+'"></label><label class="field">How many months<input id="nMonths" inputmode="numeric" placeholder="e.g. 24" value="'+(i?i.months:'')+'"></label></div>'+
  '<div class="row2"><label class="field">Payments made so far<input id="nPaid" inputmode="numeric" placeholder="0" value="'+(s?s.paid:'')+'"></label><label class="field">Day of the month<input id="nDay" inputmode="numeric" placeholder="1 to 31" value="'+(i?i.pday:'')+'"></label></div>'+
  '<p id="nSum" class="small muted" style="margin:0;min-height:19px"></p><p class="small muted" style="margin:0">The count moves up by itself each month. It is not added to Spending, because your statement already shows each payment.</p>'+
  '<button class="btn primary" data-p="saveinst">'+(i?'Save changes':'Add instalment')+'</button>'+(i?'<button class="btn" data-p="delinst" style="color:var(--warn)">Delete this instalment</button>':''));instSum()}
function instSum(){const el=$('#nSum');if(!el)return;const m=num($('#nMonthly').value),n=Math.floor(num($('#nMonths').value)),k=Math.min(n,Math.floor(num($('#nPaid').value)));
  el.textContent=m&&n?'Total '+RM(m*n)+' · '+RM(m*(n-k))+' left after '+k+(k===1?' payment':' payments'):''}
function iouSheet(id){const o=id?L('iou').find(z=>z.id===id):null;ed={id:o?o.id:null,dir:o?o.dir:'lent'};
  A.open(A.hd(o?'Edit':'Lent or borrowed')+'<div class="field">Which way?<div class="chips"><button class="chip" data-p="idir" data-x="lent" aria-pressed="'+(ed.dir==='lent')+'">I lent money</button><button class="chip" data-p="idir" data-x="bor" aria-pressed="'+(ed.dir==='bor')+'">I borrowed money</button></div></div>'+
  '<label class="field">Who?<input id="oName" maxlength="40" placeholder="Name" value="'+esc(o?o.name:'')+'"></label>'+
  '<div class="row2"><label class="field">Amount (RM)<input id="oAmt" inputmode="decimal" placeholder="0" value="'+(o?o.amt:'')+'"></label><label class="field">Date<input id="oDate" type="date" value="'+esc(o?o.date:A.today)+'"></label></div>'+
  '<label class="field">Note (optional)<input id="oNote" maxlength="60" placeholder="e.g. for car repair" value="'+esc(o&&o.note||'')+'"></label>'+
  '<p class="small muted" style="margin:0">This is only a reminder. It does not change your spending total.</p>'+
  '<button class="btn primary" data-p="saveiou">'+(o?'Save changes':'Add')+'</button>'+(o?'<button class="btn" data-p="deliou" style="color:var(--warn)">Delete</button>':''))}
function backSheet(id){const o=L('iou').find(z=>z.id===id);if(!o)return;ed={id};const left=iouLeft(o);
  A.open(A.hd(o.dir==='lent'?esc(o.name)+' paid you back':'You paid '+esc(o.name)+' back')+'<p class="muted" style="margin:0">'+RM(left)+' still open.</p><label class="field">How much? (RM)<input id="oBack" inputmode="decimal" value="'+left+'"></label><button class="btn primary" data-p="saveback">Save</button>',true)}

function done(msg,u){A.save();A.close();render();if(msg)A.toast(msg,u)}
const bad=()=>{for(const id of['gTarget','gSaved','gAmt','nMonthly','nMonths','nPaid','nDay','oAmt','oBack']){const el=$('#'+id);if(el&&/[a-z]/i.test(el.value.replace(/^\s*rm\s*/i,''))){el.focus();A.toast('Use numbers only there, for example 5000 and not 5k.');return true}}return false};
document.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;const a=b.dataset.p,x=b.dataset.x;if(/^save/.test(a)&&bad())return;
  if(a==='add'||a==='newgoal')return a==='add'?addSheet():goalSheet();
  if(a==='newinst')return instSheet();if(a==='newiou')return iouSheet();
  if(a==='goal')return goalSheet(x);if(a==='inst')return instSheet(x);if(a==='iou')return iouSheet(x);
  if(a==='gadd'||a==='gtake')return moneySheet(x,a==='gtake');if(a==='iback')return backSheet(x);
  if(a==='gicon'){ed.icon=x;document.querySelectorAll('[data-p="gicon"]').forEach(z=>z.setAttribute('aria-pressed',z.dataset.x===x));return}
  if(a==='idir'){ed.dir=x;document.querySelectorAll('[data-p="idir"]').forEach(z=>z.setAttribute('aria-pressed',z.dataset.x===x));return}
  if(a==='savegoal'){const name=$('#gName').value.trim().slice(0,40),target=r2(num($('#gTarget').value)),saved=r2(num($('#gSaved').value)),by=$('#gBy').value;
    if(!name)return A.toast('Type what you are saving for.');if(!(target>0))return A.toast('Type the target amount.');
    const gs=L('goals'),g=gs.find(z=>z.id===ed.id);if(g)Object.assign(g,{name,target,saved,by:by||null,icon:ed.icon});else gs.push({id:uid(),name,target,saved,by:by||null,icon:ed.icon});return done(g?'Goal updated':'Goal added')}
  if(a==='delgoal'){const u=A.mark();S().goals=L('goals').filter(z=>z.id!==ed.id);return done('Goal deleted',u)}
  if(a==='savemoney'){const g=L('goals').find(z=>z.id===ed.id),v=r2(num($('#gAmt').value));if(!g)return;if(!(v>0))return A.toast('Type an amount.');
    if(ed.take&&v>g.saved+0.004)return A.toast('Only '+RM(g.saved)+' is saved in this goal.');const u=A.mark(),was=goalLeft(g)>0;g.saved=r2(g.saved+(ed.take?-v:v));
    return done(ed.take?RM(v)+' taken out':was&&goalLeft(g)<=0?'Goal reached. Well done!':RM(v)+' added. '+RM(goalLeft(g))+' to go',u)}
  if(a==='saveinst'){const name=$('#nName').value.trim().slice(0,40),monthly=r2(num($('#nMonthly').value)),months=Math.floor(num($('#nMonths').value)),k=Math.floor(num($('#nPaid').value)),pd=$('#nDay').value.trim()?Math.floor(num($('#nDay').value)):1;
    if(!name)return A.toast('Type what the instalment is for.');if(!(monthly>0))return A.toast('Type the amount you pay each month.');if(!(months>=1&&months<=600))return A.toast('Type how many months, from 1 to 600.');
    if(k>months)return A.toast('Payments made cannot be more than '+months+'.');if(!(pd>=1&&pd<=31))return A.toast('Day of the month must be from 1 to 31.');
    const tm=dnum(A.today),last=+A.today.slice(8)>=Math.min(pd,dim())?tm:tm-1,f=k>=1?last-(k-1):last+1;
    const is=L('inst'),i=is.find(z=>z.id===ed.id),same=i&&i.months===months&&i.pday===pd&&instState(i).paid===k,first=same?i.first:Math.floor(f/12)+'-'+String(f%12+1).padStart(2,'0');if(i)Object.assign(i,{name,monthly,months,first,pday:pd});else is.push({id:uid(),name,monthly,months,first,pday:pd});return done(i?'Instalment updated':'Instalment added')}
  if(a==='delinst'){const u=A.mark();S().inst=L('inst').filter(z=>z.id!==ed.id);return done('Instalment deleted',u)}
  if(a==='saveiou'){const name=$('#oName').value.trim().slice(0,40),amt=r2(num($('#oAmt').value)),date=$('#oDate').value||A.today,note=$('#oNote').value.trim().slice(0,60);
    if(!name)return A.toast('Type the name.');if(!(amt>0))return A.toast('Type the amount.');
    const os=L('iou'),o=os.find(z=>z.id===ed.id);if(o){const got=r2(o.amt-iouLeft(o));if(amt<got-0.004)return A.toast(RM(got)+' was already paid back, so the amount cannot be less.');Object.assign(o,{name,amt,date,note,dir:ed.dir})}else os.push({id:uid(),name,amt,date,note,dir:ed.dir,back:[]});return done(o?'Updated':'Added')}
  if(a==='deliou'){const u=A.mark();S().iou=L('iou').filter(z=>z.id!==ed.id);return done('Deleted',u)}
  if(a==='saveback'||a==='iall'){const o=L('iou').find(z=>z.id===(a==='iall'?x:ed.id));if(!o)return;const left=iouLeft(o),v=a==='iall'?left:r2(num($('#oBack').value));
    if(!(v>0))return A.toast('Type an amount.');if(v>left+0.004)return A.toast('Only '+RM(left)+' is still open.');const u=A.mark();o.back=(o.back||[]).concat({d:A.today,a:Math.min(v,left)});return done(iouLeft(o)<=0.004?'All settled':RM(v)+' recorded. '+RM(iouLeft(o))+' still open',u)}
  if(a==='cdone'){const t=S().tx.find(z=>z.id===+x);if(!t)return;const u=A.mark();t.claim=t.claim==='done'?'open':'done';A.save();A.render();render();return A.toast(t.claim==='done'?'Claimed. It is no longer counted as your spending.':'Waiting again. It is counted as your spending.',u)}
});
document.addEventListener('input',e=>{if(e.target&&/^n(Monthly|Months|Paid)$/.test(e.target.id))instSum()});
function addSheet(){A.open(A.hd('Add to Plans')+'<button class="btn big" data-p="newgoal">🎯 A savings goal</button><button class="btn big" data-p="newinst">📅 An instalment</button><button class="btn big" data-p="newiou">🤝 Money lent or borrowed</button><p class="small muted" style="margin:0">To claim a payment back, open it in Spending and tap To claim back.</p>')}
window.MDP={render,instState};
if(A.ready&&$('#tabPlans')&&!$('#tabPlans').hidden)render();
})();
