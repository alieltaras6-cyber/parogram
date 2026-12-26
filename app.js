'use strict';
['gesturestart','gesturechange','dblclick'].forEach(n=>document.addEventListener(n,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
const $=s=>document.querySelector(s),m=$('#m');
let db,P=[],view='home',cur=null,edit=null,q='',zoom=3,full=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const z=n=>String(n).padStart(2,'0'),hm=t=>{const d=new Date(t);return z(d.getHours())+':'+z(d.getMinutes())};
const day=t=>{const d=new Date(t);return z(d.getDate())+'/'+z(d.getMonth()+1)},dt=t=>day(t)+'/'+new Date(t).getFullYear()+' '+hm(t);
const dur=ms=>{const n=Math.max(0,Math.floor(ms/6e4));return Math.floor(n/60)+'h '+z(n%60)+'m'};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2);
const get=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const sorted=p=>[...p.exams].sort((a,b)=>a.t-b.t),last=p=>sorted(p).pop();
const tx=(mode,fn)=>new Promise((ok,no)=>{const t=db.transaction('p',mode),r=fn(t.objectStore('p'));t.oncomplete=()=>ok(r&&r.result);t.onabort=t.onerror=()=>no(t.error)});
async function load(){P=await tx('readonly',s=>s.getAll())}
async function save(p){try{await tx('readwrite',s=>s.put(p));await load()}catch(e){alert('NOT SAVED: '+e);await load();throw e}}
const val=v=>v===''||v==null?'—':v;
const who=p=>esc(`${val(p.age)} y, ${val(p.gw)}+${val(p.gd)} wk, G${val(p.g)} P${val(p.p)}`);
const status=p=>p.completed?'Monitoring completed':p.exams.length?'In monitoring':'Awaiting first exam';
const F=[['d','Dilatation (cm)',[0,1,2,3,4,5,6,7,8,9,10]],['e','Effacement (%)',[0,10,20,30,40,50,60,70,80,90,100]],['pos','Cervix position',['Anterior','Central','Posterior']],['st','Station of head',['-3','-2','-1','0','+1','+2','+3']],['pres','Presentation',['Cephalic','Breech','Other']]];
function card(p){const e=last(p),lim=+get('late',240),late=!p.archived&&!p.completed&&lim>0&&Date.now()-(e?e.t:p.created)>lim*6e4;
return `<article class="card${late?' late':''}" data-open="${p.id}"><div class="row"><div><b>${esc(p.name)}</b><div class="muted">${who(p)}<br>${status(p)}</div></div><span class="big">${e?e.d+' cm':'—'}</span></div>
${e?`<dl>${[['Effacement',e.e+'%'],['Station',e.st],['Cervix',e.pos],['Presentation',e.pres],['Last exam',hm(e.t)+' '+day(e.t)],['Elapsed',dur(Date.now()-e.t)]].map(x=>`<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl>`:''}
${late?'<p class="muted">Update reminder: no entry within your set period</p>':''}
<div class="row"><button class="pri" data-add="${p.id}">+ Exam</button><button data-chart="${p.id}">Progress</button><button data-rec="${p.id}">Records</button></div>
${get('sort','recent')=='manual'&&!p.archived?`<div class="row"><button data-up="${p.id}">Move up</button><button data-down="${p.id}">Move down</button></div>`:''}</article>`}
function list(){const s=get('sort','recent'),a=P.filter(p=>!p.archived==(view=='home')&&p.name.toLowerCase().includes(q.toLowerCase()));
const t=p=>last(p)?.t??p.created;a.sort(s=='name'?(x,y)=>x.name.localeCompare(y.name):s=='manual'?(x,y)=>x.order-y.order:s=='wait'?(x,y)=>t(x)-t(y):(x,y)=>t(y)-t(x));return a}
const cards=()=>list().map(card).join('')||'<p class="muted">No patients here.</p>';
function render(){const p=P.find(x=>x.id==cur);
if(view=='home'||view=='arch'){m.innerHTML=`<h1>${view=='home'?'Labour ward overview':'Archived patients'}</h1>${view=='home'?'<button class="pri" data-go="new" style="width:100%">+ Add new patient</button>':''}
<div class="row"><input id="q" placeholder="Search by name" value="${esc(q)}"><select id="sort">${[['recent','Latest exam'],['wait','Longest waiting'],['name','Name'],['manual','Manual']].map(o=>`<option value="${o[0]}"${get('sort','recent')==o[0]?' selected':''}>${o[1]}</option>`).join('')}</select></div><div id="list">${cards()}</div>`}
else if(view=='new'||view=='info'){const v=view=='info'?p:{};m.innerHTML=`<h1>${view=='new'?'New patient':'Edit patient'}</h1><form id="pf">${[['name','Patient name','text'],['age','Age (years)','number',10,60],['gw','Gestational age (weeks)','number',20,45],['gd','Gestational age (extra days)','number',0,6],['g','Gravidity (G)','number',1,25],['p','Parity (P)','number',0,24]].map(f=>`<label>${f[1]}<input name="${f[0]}" type="${f[2]}" min="${f[3]??''}" max="${f[4]??''}" value="${esc(v[f[0]]??'')}"></label>`).join('')}<div class="row"><button type="button" data-go="${view=='new'?'home':'pat'}">Cancel</button><button class="pri">Save patient</button></div></form>`}
else if(view=='pat'){const x=sorted(p),e=p.exams.find(a=>a.id==edit);
m.innerHTML=`<h1>${esc(p.name)}</h1><div class="muted">${who(p)}<br>${status(p)}<br>${x.length} exams${x.length?`, ${dur(Date.now()-x[0].t)} since first, ${dur(Date.now()-x.at(-1).t)} since last`:''}</div>
<div class="row"><button data-go="info">Edit info</button><button data-act="done">${p.completed?'Resume monitoring':'Mark completed'}</button><button data-act="arch">${p.archived?'Reopen case':'Archive'}</button></div>
<h2 id="form">${e?'Edit assessment of '+dt(e.t):'Labour assessment'}</h2><form id="ef">${F.map(f=>`<fieldset><legend>${f[1]}</legend><div class="chips">${f[2].map(o=>`<label><input type="radio" name="${f[0]}" value="${o}" required${e&&String(e[f[0]])==String(o)?' checked':''}><span>${o}</span></label>`).join('')}</div></fieldset>`).join('')}
<label>Notes (optional)<textarea name="note">${esc(e?.note)}</textarea></label>${e?'<label>Correct the time (leave empty to keep the original)<input type="datetime-local" name="time"></label>':''}
<button class="pri" style="width:100%">${e?'Save changes':'Save assessment'}</button>${e?'<button type="button" data-act="cancel">Cancel edit</button>':''}</form>
<div id="cbox"><h2>Labour progress</h2><div class="row"><button data-act="out">Zoom out</button><button data-act="in">Zoom in</button><button data-act="full">${full?'Close':'Full screen'}</button></div><div class="wrap"><canvas id="ax"></canvas><div class="scroll" id="sc"><canvas id="ch"></canvas></div></div><div id="tip" class="muted">Tap a point for details.</div></div>
<h2 id="records">Examination history</h2><div class="tw"><table><tr><th>Time<th>Dil.<th>Eff.<th>Cervix<th>Station<th>Presentation<th>Notes<th></tr>${x.map(a=>`<tr><td>${hm(a.t)} <span class="muted">${day(a.t)}</span><td>${a.d} cm<td>${a.e}%<td>${a.pos}<td>${a.st}<td>${a.pres}<td>${esc(a.note)}<td><button data-edit="${a.id}">Edit</button> <button class="bad" data-del="${a.id}">Delete</button></tr>`).join('')}</table></div>
<h2>General clinical notes</h2><textarea id="gn" rows="4">${esc(p.notes)}</textarea>
<div class="row"><button data-act="pdf">PDF report</button><button data-act="csv">CSV</button><button class="bad" data-act="remove">Delete patient</button></div>${full?'':''}`;
if(full)$('#cbox').className='fs';chart()}
else m.innerHTML=`<h1>Settings</h1><label>Highlight if not updated for (minutes, 0 = off)<input id="late" type="number" min="0" value="${get('late',240)}"></label>
<h2>Data</h2><div class="row"><button data-act="allcsv">Export CSV</button><button data-act="backup">Back up (JSON)</button></div><label>Restore from backup<input type="file" id="rs" accept=".json,application/json"></label>
<h2>About</h2><p>Partogram 1.1. Data stays on this device.</p><p class="warn">A documentation and monitoring tool only. It is not a substitute for clinical assessment or an approved labour monitoring protocol, and it does not diagnose or recommend intervention.</p>`}
function draw(c,w,h,x,pm,r){const s=c.getContext('2d'),t0=x[0]?.t??Date.now(),y=d=>h-42-d*(h-66)/10,X=t=>24+(t-t0)/6e4*pm;
c.width=w*r;c.height=h*r;c.style.width=w+'px';c.style.height=h+'px';s.scale(r,r);s.fillStyle='#fff';s.fillRect(0,0,w,h);s.font='11px system-ui';s.textAlign='center';s.strokeStyle='#e3ecee';
const line=(a,b,c,d)=>{s.beginPath();s.moveTo(a,b);s.lineTo(c,d);s.stroke()};for(let d=0;d<=10;d++)line(0,y(d),w,y(d));
const step=[5,15,30,60,120,240,360,720,1440].find(v=>v*pm>=50)||2880,o=new Date(t0).getTimezoneOffset()*6e4,S=step*6e4;
for(let t=Math.ceil((t0-o)/S)*S+o;X(t)<w;t+=S){line(X(t),y(10),X(t),y(0));s.fillStyle='#5b717c';s.fillText(hm(t),X(t),h-27);s.fillText(day(t),X(t),h-15)}
s.fillText('Time',Math.min(w,360)/2,h-3);s.strokeStyle='#0f6e78';s.lineWidth=2;s.beginPath();x.forEach(e=>s.lineTo(X(e.t),y(e.d)));s.stroke();
return x.map((e,i)=>{const a=X(e.t),b=y(e.d);s.fillStyle='#0f6e78';s.beginPath();s.arc(a,b,5,0,7);s.fill();s.fillStyle='#14303f';s.fillText(e.d+' cm',a,b-9);s.fillText(hm(e.t),a,b+(i%2?28:17));return{a,b,e}})}
function axis(c,h,r){const s=c.getContext('2d');c.width=34*r;c.height=h*r;c.style.width='34px';c.style.height=h+'px';s.scale(r,r);s.fillStyle='#14303f';s.font='11px system-ui';for(let d=0;d<=10;d++)s.fillText(d,20,h-38-d*(h-66)/10);s.translate(10,h/2+70);s.rotate(-Math.PI/2);s.fillText('Cervical Dilatation (cm)',0,0)}
let pts=[];
function chart(){const sc=$('#sc');if(!sc)return;const x=sorted(P.find(a=>a.id==cur)),h=full?Math.max(280,innerHeight-190):320,span=x.length?(x.at(-1).t-x[0].t)/6e4:0;
const w=Math.min(5000,Math.max(sc.clientWidth,span*zoom+70)),pm=span?Math.min(zoom,(w-70)/span):zoom,r=Math.min(2,devicePixelRatio||1);
pts=draw($('#ch'),w,h,x,pm,r);axis($('#ax'),h,r);
$('#ch').onclick=ev=>{const b=ev.target.getBoundingClientRect(),n=pts.map(p=>[Math.hypot(p.a-ev.clientX+b.left,p.b-ev.clientY+b.top),p.e]).sort((a,b)=>a[0]-b[0])[0];if(n&&n[0]<30){const e=n[1];$('#tip').innerHTML=`<div class="card"><b>${dt(e.t)}</b><br>Dilatation ${e.d} cm, effacement ${e.e}%<br>Cervix ${e.pos}, station ${e.st}, ${e.pres}<br>${esc(e.note)}</div>`}};
let d0=0;const gap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
sc.ontouchstart=e=>{if(e.touches.length==2)d0=gap(e.touches)};sc.ontouchend=e=>{if(d0&&e.changedTouches.length){d0=0}};
sc.ontouchmove=e=>{if(d0&&e.touches.length==2){const k=gap(e.touches)/d0;if(k>1.25||k<.8){d0=gap(e.touches);zoom=Math.min(20,Math.max(.25,zoom*k));chart()}}}}
function go(v,id){if(id&&id!=cur)edit=null;view=v;if(id)cur=id;if(v!='pat'){edit=null;full=false}q='';render();scrollTo(0,0);const s=$('#sc');if(s)s.scrollLeft=s.scrollWidth}
async function share(name,blob){const f=new File([blob],name,{type:blob.type});try{if(navigator.canShare?.({files:[f]}))return await navigator.share({files:[f]})}catch(e){if(e.name=='AbortError')return}
const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove()}
function csv(ps,name){const c=v=>{v=String(v??'');if(/^[=@\t\r]|^[+-](?!\d)/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};
const rows=[['Name','Age','GA weeks','GA days','G','P','Status','Archived','General notes','Date and time','Dilatation','Effacement','Cervix','Station','Presentation','Exam notes']];
ps.forEach(p=>(p.exams.length?sorted(p):[null]).forEach(e=>rows.push([p.name,p.age,p.gw,p.gd,p.g,p.p,status(p),p.archived?'Yes':'No',p.notes,e?dt(e.t):'',e?.d,e?.e,e?.pos,e?.st,e?.pres,e?.note])));
share(name,new Blob(['\ufeff'+rows.map(r=>r.map(c).join(',')).join('\r\n')],{type:'text/csv'}))}
function pdf(p){const W=1240,H=1754,pages=[];let c,s,y;const x=sorted(p);
const page=()=>{c=document.createElement('canvas');c.width=W;c.height=H;s=c.getContext('2d');s.fillStyle='#fff';s.fillRect(0,0,W,H);s.fillStyle='#14303f';y=80;pages.push(c)};
const text=(v,size=24)=>{s.font=size+'px system-ui';let l='';const out=()=>{if(y>H-70){page();s.font=size+'px system-ui'}s.fillText(l,70,y);y+=size*1.5;l=''};
for(const part of String(v).split('\n')){for(let w of part.split(' ')){if(l&&s.measureText(l+' '+w).width>W-140)out();while(s.measureText(w).width>W-140){l=w.slice(0,60);out();w=w.slice(60)}l+=(l?' ':'')+w}out()}};
page();text('Partogram labour report',40);text(p.name,32);text(`${who(p)}. ${status(p)}. Printed ${dt(Date.now())}`);
const g=document.createElement('canvas'),span=x.length>1?(x.at(-1).t-x[0].t)/6e4:0;draw(g,550,320,x,span?480/span:2,2);s.drawImage(g,70,y,1100,640);y+=690;
x.forEach(e=>{text(`${dt(e.t)}   ${e.d} cm, ${e.e}%, ${e.pos}, station ${e.st}, ${e.pres}`);if(e.note)text('Note: '+e.note,20)});
if(p.notes)text('General notes: '+p.notes);text('Documentation aid only; not a substitute for clinical assessment or an approved protocol.',18);
const parts=[],off=[];let len=0;const add=a=>{const b=typeof a=='string'?new TextEncoder().encode(a):a;parts.push(b);len+=b.length};
const obj=(n,head,bin)=>{off[n]=len;add(`${n} 0 obj\n${head}\n`);if(bin){add('stream\n');add(bin);add('\nendstream\n')}add('endobj\n')};
add('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}]>>`);
pages.forEach((c,i)=>{const n=3+i*3,j=Uint8Array.from(atob(c.toDataURL('image/jpeg',.92).split(',')[1]),a=>a.charCodeAt(0)),cmd='q 595 0 0 842 0 0 cm /I Do Q';
obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`);obj(n+1,`<</Length ${cmd.length}>>`,cmd);
obj(n+2,`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>`,j)});
const xr=len;add(`xref\n0 ${off.length}\n0000000000 65535 f \n`+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${off.length}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
share('parogram-report.pdf',new Blob(parts,{type:'application/pdf'}))}
const valid=p=>p&&typeof p.id=='string'&&/^\w+$/.test(p.id)&&typeof p.name=='string'&&Array.isArray(p.exams)&&p.exams.every(e=>/^\w+$/.test(e.id)&&Number.isFinite(e.t)&&F.every(f=>f[2].map(String).includes(String(e[f[0]]))));
document.addEventListener('click',async ev=>{const b=ev.target.closest('button,[data-open]');if(!b)return;const d=b.dataset;
if(d.go)return go(d.go);if(d.open)return go('pat',d.open);
const jump=d.add||d.chart||d.rec;if(jump){go('pat',jump);if(d.add){edit=null;render()}$(d.add?'#form':d.chart?'#cbox':'#records').scrollIntoView();return}
if(d.up||d.down){const a=list(),i=a.findIndex(p=>p.id==(d.up||d.down)),j=i+(d.up?-1:1);if(a[j]){[a[i],a[j]]=[a[j],a[i]];for(let k=0;k<a.length;k++){a[k].order=k;await save(a[k])}render()}return}
const p=P.find(x=>x.id==cur),act=d.act;
if(d.edit){edit=d.edit;render();$('#form').scrollIntoView()}
if(d.del&&confirm('Delete this examination?')){p.exams=p.exams.filter(e=>e.id!=d.del);edit=null;await save(p);render()}
if(act=='cancel'){edit=null;render()}
if(act=='done'){p.completed=!p.completed;await save(p);render()}
if(act=='arch'){p.archived=!p.archived;await save(p);go(p.archived?'arch':'home')}
if(act=='in'||act=='out'){zoom=Math.min(20,Math.max(.25,zoom*(act=='in'?1.5:1/1.5)));chart()}
if(act=='full'){full=!full;$('#cbox').className=full?'fs':'';b.textContent=full?'Close':'Full screen';chart()}
if(act=='pdf')pdf(p);if(act=='csv')csv([p],'parogram-patient.csv');if(act=='allcsv')csv(P,'parogram-all.csv');
if(act=='backup')share(`parogram-backup-${new Date().toISOString().slice(0,10)}.json`,new Blob([JSON.stringify({app:'PAROGRAM',patients:P})],{type:'application/json'}));
if(act=='remove'&&confirm(`Permanently delete ${p.name} and all examinations?`)){await tx('readwrite',s=>s.delete(p.id));await load();go('home')}});
document.addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,v=Object.fromEntries(new FormData(f)),btn=f.querySelector('.pri');if(btn.disabled)return;btn.disabled=true;
try{if(f.id=='pf'){v.name=v.name.trim();if(!v.name)v.name=(view=='info'&&P.find(x=>x.id==cur).name)||'Patient '+hm(Date.now());if(v.g!==''&&v.p!==''&&+v.p>=+v.g&&!confirm('Parity is not lower than gravidity. Save anyway?'))return;
const p=view=='info'?P.find(x=>x.id==cur):{id:uid(),exams:[],notes:'',created:Date.now(),order:P.length};await save(Object.assign(p,v));go('pat',p.id)}
else{const p=P.find(x=>x.id==cur),{time,...data}=v,old=p.exams.find(e=>e.id==edit);data.d=+data.d;data.e=+data.e;
if(time&&new Date(time)>Date.now()){alert('The time is in the future');return}
if(old){Object.assign(old,data);if(time)old.t=new Date(time).getTime()}else p.exams.push({id:uid(),t:Date.now(),...data});
edit=null;await save(p);render();$('#cbox').scrollIntoView();const s=$('#sc');s.scrollLeft=s.scrollWidth}}finally{btn.disabled=false}});
document.addEventListener('input',e=>{if(e.target.id=='q'){q=e.target.value;$('#list').innerHTML=cards()}});
document.addEventListener('change',async e=>{const t=e.target;if(t.id=='sort'){put('sort',t.value);render()}if(t.id=='late')put('late',t.value);
if(t.id=='gn'){const p=P.find(x=>x.id==cur);p.notes=t.value;await save(p)}
if(t.id=='rs'&&t.files[0]){try{const d=JSON.parse(await t.files[0].text());if(d.app!='PAROGRAM'||!d.patients.every(valid))throw 0;
if(confirm(`Restore ${d.patients.length} patients? Records with the same ID are replaced; others are kept.`)){await tx('readwrite',s=>{d.patients.forEach(p=>s.put(p))});await load();go('home')}}catch{alert('This is not a valid Partogram backup. Nothing was changed.')}t.value=''}});
setInterval(()=>{if((view=='home'||view=='arch')&&$('#list'))$('#list').innerHTML=cards()},30000);
addEventListener('resize',()=>{if(view=='pat')chart()});
const open=indexedDB.open('parogram',1);open.onupgradeneeded=()=>open.result.createObjectStore('p',{keyPath:'id'});
open.onsuccess=async()=>{db=open.result;await load();render();navigator.storage?.persist?.()};open.onerror=()=>m.textContent='Storage unavailable. Do not use private browsing.';
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
