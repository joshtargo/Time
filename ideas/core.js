'use strict';
const KEY='tb-ideas';
const START=[['Work',480,'#5b8cff','goal'],['Gym',60,'#2dd4bf','goal'],['Chores',120,'#3ddc84','goal'],['Eat',120,'#ff9a4d','limit'],['Drive',60,'#ffd84d','limit'],['Free time',120,'#e879f9','limit']];
const fresh=()=>({day:'',wake:'07:00',sleep:480,plan:START.map(([name,min,color,type],i)=>({id:'t'+i,name,min,color,type})),log:[],run:null});
let S; try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){} S=S||fresh();
const today=()=>{const d=new Date(Date.now()-4*36e5);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function roll(){if(S.day!==today()){S.day=today();S.log=[];S.run=null;save()}}
const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const task=id=>S.plan.find(t=>t.id===id);
const running=id=>S.run&&S.run.id===id?(Date.now()-S.run.since)/6e4:0;
const spent=id=>S.log.reduce((n,e)=>n+(e.id===id?e.min:0),0)+running(id);
const left=t=>t.min-spent(t.id);
function hm(m){m=Math.round(Math.abs(m));const h=Math.floor(m/60),r=m%60;return h?h+'h'+(r?' '+r+'m':''):r+'m'}
function wakeMs(){const [h,m]=S.wake.split(':').map(Number),d=new Date(Date.now()-4*36e5);d.setHours(h,m,0,0);return d.getTime()}
const bedMs=()=>wakeMs()+(1440-S.sleep)*6e4;
const clock=ms=>new Date(ms).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
/* the honest check: do the must-dos still fit before bedtime? */
function verdict(){const awake=Math.max(0,(bedMs()-Math.max(Date.now(),wakeMs()))/6e4),owed=S.plan.reduce((n,t)=>n+(t.type==='goal'?Math.max(0,left(t)):0),0);
 const head=hm(awake)+' until bed at '+clock(bedMs());
 if(owed<1)return{ok:true,head,text:'Everything you meant to do is done.'};
 if(owed>awake)return{ok:false,head,text:hm(owed-awake)+' of your must-dos no longer fits.'};
 return{ok:true,head,text:hm(owed)+' of must-dos left, '+hm(awake-owed)+' spare.'}}
/* the whole 24 hours as one bar: width is budget, solid part is used */
function daybar(){const tot=Math.max(1440,S.sleep+S.plan.reduce((n,t)=>n+t.min,0));
 return '<div class="day" role="img" aria-label="How the 24 hours are budgeted">'+S.plan.map(t=>'<i style="width:'+t.min/tot*100+'%;--c:'+t.color+'"><b style="width:'+(t.min?Math.min(1,spent(t.id)/t.min)*100:0)+'%"></b></i>').join('')+'<i style="width:'+S.sleep/tot*100+'%;--c:#8b8d98"></i></div>'}
function log(id,min){if(min<0&&spent(id)<1)return;S.log.push({id,min:Math.max(min,-spent(id)),t:Date.now()});save();draw();toast((min>0?'+':'−')+hm(min)+' '+task(id).name,()=>{S.log.pop();save();draw()})}
function stop(){if(!S.run)return;const m=running(S.run.id);if(m>=.5)S.log.push({id:S.run.id,min:m,t:Date.now()});S.run=null;save()}
let tt;
function toast(msg,undo){let d=$('toast');if(!d){d=document.createElement('div');d.id='toast';d.setAttribute('role','status');document.body.appendChild(d)}
 d.innerHTML='<span>'+esc(msg)+'</span>'+(undo?'<button>Undo</button>':'');d.className='on';clearTimeout(tt);tt=setTimeout(()=>d.className='',4000);if(undo)d.querySelector('button').onclick=()=>{d.className='';undo()}}
/* plan editor, shared by all three */
function editPlan(){let g=$('plan');if(!g){g=document.createElement('dialog');g.id='plan';document.body.appendChild(g);g.addEventListener('close',draw)}
 const paint=()=>{const tot=S.sleep+S.plan.reduce((n,t)=>n+t.min,0);
  const step=(id,v)=>'<span class="st"><button data-m="'+id+'" aria-label="Less">−</button><b>'+hm(v)+'</b><button data-p="'+id+'" aria-label="More">+</button></span>';
  g.innerHTML='<h2>Daily plan</h2><p class="'+(tot>1440?'bad':'')+'">'+(tot>1440?hm(tot-1440)+' more than a day holds':tot<1440?hm(1440-tot)+' unplanned':'All 24 hours planned')+'</p>'+daybar()+
  S.plan.map(t=>'<div class="pr"><i style="background:'+t.color+'"></i><input data-n="'+t.id+'" value="'+esc(t.name)+'" aria-label="Name">'+step(t.id,t.min)+'<button class="ty" data-y="'+t.id+'">'+(t.type==='goal'?'Min':'Max')+'</button><button data-x="'+t.id+'" aria-label="Remove">✕</button></div>').join('')+
  '<div class="pr"><i style="background:#8b8d98"></i><span class="nm">Sleep</span>'+step('sleep',S.sleep)+'</div><div class="pr"><span class="nm">Wake time</span><input id="wk" type="time" value="'+S.wake+'"></div><div class="pa"><button data-add="1">Add task</button><button data-reset="1">Reset all</button><button class="done" data-done="1">Done</button></div>'};
 g.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  const bump=(id,by)=>{if(id==='sleep')S.sleep=Math.min(960,Math.max(0,S.sleep+by));else{const t=task(id);t.min=Math.max(0,t.min+by)}};
  if(d.m)bump(d.m,-30);if(d.p)bump(d.p,30);if(d.y){const t=task(d.y);t.type=t.type==='goal'?'limit':'goal'}
  if(d.x){if(S.run&&S.run.id===d.x)S.run=null;S.plan=S.plan.filter(t=>t.id!==d.x)}
  if(d.add)S.plan.push({id:'t'+Date.now(),name:'New task',min:30,color:['#22d3ee','#a3e635','#fb7185','#c4a484'][S.plan.length%4],type:'goal'});
  if(d.reset){const day=S.day;S=fresh();S.day=day}
  save();if(d.done)return g.close();paint()};
 g.oninput=e=>{if(e.target.dataset.n)task(e.target.dataset.n).name=e.target.value;if(e.target.id==='wk'&&e.target.value)S.wake=e.target.value;save()};
 paint();g.showModal()}
function boot(){roll();draw();setInterval(()=>{roll();if(!$('plan')?.open)draw()},5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{S=JSON.parse(localStorage.getItem(KEY))||S}catch(e){}roll();draw()}})}
