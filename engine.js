const MEMBERS=[['규민','공급',{사과:3200,빵:1600},{}],['김수민','만새기',{만새기:200},{만새기:100,민트:100,사과:800}],['루미티','만새기',{만새기:200},{만새기:100,민트:100,사과:800}],['바엘리사','만새기',{만새기:200},{만새기:100,민트:100,사과:800}],['서월','민트',{민트:200},{민트:100,만새기:100,사과:800}],['아고야','새알·버섯',{새알:100,버섯:100},{새알:50,버섯:50,빵:800}],['이장','민트',{민트:200},{민트:100,만새기:100,사과:800}],['제이케이','만새기',{만새기:200},{만새기:100,민트:100,사과:800}],['채고애','새알·버섯',{새알:100,버섯:100},{새알:50,버섯:50,빵:800}],['허브링','민트',{민트:200},{민트:100,만새기:100,사과:800}],['로로시','민트',{민트:200},{민트:100,만새기:100,사과:800}]].map(([name,team,base,penalty])=>({name,team,base,penalty}));
const ITEMS=['사과','빵','만새기','민트','새알','버섯'];
const kdate=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(d));
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const total=o=>Object.values(o).reduce((a,b)=>a+b,0), plus=(o,k,n)=>{if(n)o[k]=(o[k]||0)+n}, clone=o=>({...o});
function calculate(member,events,start,asof=kdate(),forecast=31){
 const rows={}, pool={}, donations={}, details={}, all=[];let yesterday=null;
 if(start>asof)return {rows,pool,donations,details,all,remaining:{}};
 const active=events.filter(e=>e.member===member.name&&!e.voided_at&&kdate(e.submitted_at)>=start&&kdate(e.submitted_at)<=asof).sort((a,b)=>Date.parse(a.submitted_at)-Date.parse(b.submitted_at)||String(a.id).localeCompare(String(b.id)));
 const by={}; for(const e of active)(by[kdate(e.submitted_at)]??=[]).push(e);
 function allocate(item,qty,day,arr,source){for(const r of all){if(qty<=0)break;const n=Math.min(qty,r.remaining[item]||0);if(n){r.remaining[item]-=n;plus(r.filled,item,n);arr.push({day:r.day,item,qty:n,source});qty-=n;if(!total(r.remaining)&&!r.completed)r.completed=day;}}return qty;}
 for(let d=start;d<=asof;d=shift(d,1)){
  const penalty=yesterday?.missed?clone(member.penalty):{}, required=clone(member.base);for(const [k,v] of Object.entries(penalty))plus(required,k,v);
  const r={day:d,base:clone(member.base),penalty,required,remaining:clone(required),filled:{},prepaid:{},submitted:{},donated:{},carried:{},completed:null,missed:false,onTime:false};rows[d]=r;all.push(r);
  for(const item of ITEMS){if(pool[item]){const a=[];pool[item]=allocate(item,pool[item],d,a,'이월');for(const v of a)plus(rows[v.day].prepaid,item,v.qty)}}
  for(const e of by[d]||[]){const applied=[];const left=allocate(e.item,e.quantity,d,applied,'납품');plus(r.submitted,e.item,e.quantity);if(e.mode==='carry'){plus(pool,e.item,left);plus(r.carried,e.item,left)}else{plus(donations,e.item,left);plus(r.donated,e.item,left)}details[e.id]={applied,surplus:left,mode:e.mode};}
  r.onTime=!total(r.remaining);r.missed=d<asof&&!r.onTime;yesterday=r;
 }
 const remaining={};for(const r of all)for(const [k,v] of Object.entries(r.remaining))plus(remaining,k,v);
 const projectionPool=clone(pool);const future=[];
 for(let i=1;i<=forecast;i++){const day=shift(asof,i),penalty=i===1&&!yesterday.onTime?clone(member.penalty):{},required=clone(member.base),covered={};for(const [k,v] of Object.entries(penalty))plus(required,k,v);for(const [k,v] of Object.entries(required)){const n=Math.min(projectionPool[k]||0,v);if(n){projectionPool[k]-=n;covered[k]=n;}}future.push({day,required,covered,penalty});}
 return {rows,pool,donations,details,all,remaining,future};
}

export { MEMBERS, ITEMS, kdate, shift, total, plus, calculate };
