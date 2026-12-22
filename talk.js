'use strict';
const q=(v,root=document)=>root.querySelector(v), qa=(v,root=document)=>Array.from(root.querySelectorAll(v));
const deck=q('#deck'), slides=qa('.slide');
let pos=0, idle, remote=null, finger, tick, elapsed=0, started=0;
const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
function fit(){
  document.documentElement.style.setProperty('--scale',Math.min(innerWidth/1280,innerHeight/720));
}
function wake(){
  deck.classList.remove('rest'); clearTimeout(idle);
  idle=setTimeout(()=>deck.classList.add('rest'),2900);
}
function remoteDoc(){
  try{return remote&&!remote.closed?remote.document:null}catch(e){return null}
}
function move(n,rehash=true){
  pos=Math.max(0,Math.min(slides.length-1,Number(n)||0));
  const now=slides[pos];
  slides.forEach((s,i)=>{s.classList.toggle('active',i===pos);s.setAttribute('aria-hidden',i!==pos?'true':'false');s.inert=i!==pos});
  q('#progress').style.width=((pos+1)/slides.length*100)+'%';
  q('#counter').textContent=(pos+1)+' / '+slides.length;
  q('#back').disabled=pos===0; q('#next').disabled=pos===slides.length-1;
  deck.dataset.dark=String(now.classList.contains('dark')&&!now.classList.contains('cover'));
  q('#status').textContent='Slide '+(pos+1)+'. '+now.dataset.name;
  if(rehash&&location.hash!=='#'+(pos+1)){
    try{history.replaceState(null,'','#'+(pos+1))}catch(e){location.hash=String(pos+1)}
  }
  refreshPresenter();
}
function index(){
  const m=q('#index'); qa('button[data-to]',m).forEach(b=>b.toggleAttribute('aria-current',Number(b.dataset.to)===pos+1));
  m.showModal();q('[aria-current]',m)?.scrollIntoView({block:'center'});
}
const feedback=[
 'The two cultures receive identical signals. Time runs from left to right.',
 'A changes its next input. B still receives the recorded sequence.',
 'B receives a replay. Changing its activity leaves its next input unchanged.'
];
function option(s,i){
  const btns=qa('[data-option]',s);
  if(!btns[i])return;
  s.dataset.mode=i;
  if(btns.includes(document.activeElement)&&btns[i]!==document.activeElement)btns[i].focus({preventScroll:true});
  btns.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  if(s.classList.contains('signals')){
    q('#expText').textContent=feedback[i];
    q('#status').textContent=feedback[i];
  }
  refreshPresenter();
}
function act(s,action){
  let on=s.dataset.mode!=='1'; s.dataset.mode=on?'1':'0';
  const labels={outline:['Show the outline','Hide the outline'],zoom:['Magnify','Reset view'],criterion:['Show the criterion','Hide the criterion'],rows:['Compare the rows','Hide comparison']};
  qa('[data-action]',s).forEach(b=>{
    b.setAttribute('aria-pressed',String(on));
    if(labels[action]&&b.classList.contains('act'))b.textContent=labels[action][+on];
  });
  const result=q('.reveal',s);
  if(result){result.setAttribute('aria-hidden',String(!on));q('#status').textContent=on?result.textContent:''}
  refreshPresenter();
}
function interact(){
  let s=slides[pos], b=q('[data-action]',s), options=qa('[data-option]',s);
  if(b)act(s,b.dataset.action);
  else if(options.length)option(s,(Number(s.dataset.mode)+1)%options.length);
  else move(pos+1)
}
function full(){
  try{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();p?.catch(()=>wake())}catch(e){wake()}
}
function keys(e){
  if(e.metaKey||e.ctrlKey||e.altKey||q('dialog[open]'))return;
  if(e.target.matches?.('input,textarea,select'))return;
  let k=e.key.toLowerCase(),native=e.target.closest?.('button,a');
  if(k==='enter'&&native)return;
  if(['arrowright','pagedown',' ','arrowdown'].includes(k))move(pos+1);
  else if(['arrowleft','pageup','arrowup','backspace'].includes(k))move(pos-1);
  else if(k==='home')move(0);
  else if(k==='end')move(slides.length-1);
  else if(k==='f')full();
  else if(k==='o')index();
  else if(k==='p')speaker();
  else if(k==='h'||k==='?')q('#help').showModal();
  else if(k==='enter')interact();
  else if(/^[1-4]$/.test(k))option(slides[pos],Number(k)-1);
  else return;
  e.preventDefault();
}
function refreshPresenter(){
  const doc=remoteDoc(); if(!doc||!doc.querySelector('#script'))return;
  const s=slides[pos],np=slides[pos+1],current=q('#script',doc);
  if(current.dataset.position!==String(pos)){
  current.dataset.position=pos;
  current.innerHTML=q('#n'+(pos+1)).innerHTML;
  current.scrollTop=0;
  doc.defaultView.scrollTo(0,0);
  }
  q('#following',doc).textContent=np?'Next slide / '+np.dataset.name:'End of presentation';
  let keys=q('#choices',doc);keys.replaceChildren();
  qa('.act, [data-option]',s).forEach(b=>{
    let copy=doc.createElement('button');copy.textContent=b.textContent;
    copy.classList.toggle('selected',b.getAttribute('aria-pressed')==='true');
    copy.onclick=()=>b.dataset.action?act(s,b.dataset.action):option(s,Number(b.dataset.option));
    keys.append(copy)
  });
  let state=(s.dataset.mode==='1'&&q('.reveal',s)?.textContent)||q('.answers p:nth-child('+(Number(s.dataset.mode)+1)+')',s)?.textContent||q('#expText',s)?.textContent;
  q('#detail',doc).textContent=state||'';
}
function timer(){
  let doc=remoteDoc();
  if(!doc){clearInterval(tick);return}
  let t=Math.floor((elapsed+(started?Date.now()-started:0))/1000);
  let tbox=q('#timer',doc);
  if(tbox){tbox.textContent=clock(t)+' / 10:00';tbox.style.color=t>=600?'#fe817e':t>=540?'#ffcd57':'#78e2cf'}
}
function speaker(){
  if(remoteDoc()){remote.focus();return}
  remote=window.open('','neuroethics_speaker_'+Date.now(),'popup,width=875,height=815,resizable=yes,scrollbars=yes');
  if(!remote){q('#blocked').showModal();return}
  const doc=remote.document;
  doc.open();doc.write('<!doctype html><html lang="en"><title>Speaker notes, Neuroethics 2027</title><style>'+
  '*{box-sizing:border-box}body{margin:0;background:#111719;color:#fff;font:17px/1.45 system-ui,sans-serif;padding:26px}header,.row,#choices{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between}#timer{font-size:29px;font-variant-numeric:tabular-nums}button{background:#242f32;color:#fff;padding:9px 14px;border:1px solid #53686c;border-radius:4px;font:inherit;cursor:pointer}button:focus-visible,button:hover,.selected{color:#8ce4d1;border-color:#8ce4d1}h2{font-size:27px;margin:6px 0}.time{color:#9cacae;font-size:16px;margin:24px 0 2px}.script{font-family:Georgia,serif;font-size:29px;line-height:1.38;margin:16px 0}#detail,#following{color:#9ae3d8;font-weight:600}a{color:inherit}li{margin:4px 0}h3{margin:16px 0 0;font-size:16px;color:#b9c9cc}ul{margin:4px 0;padding-left:22px;font-size:15px;color:#b9c9cc}#choices{gap:8px}#choices button{font-size:15px}#script{margin-bottom:20px}hr{border:none;border-top:1px solid #394649;margin:16px 0}</style>'+
  '<header><div class="row"><button id="prev">Back</button><button id="advance">Next</button></div><b id="timer"></b><div class="row"><button id="toggle">Start timer</button><button id="reset">Reset</button></div></header>'+
  '<hr><div id="choices"></div><div id="detail"></div><main id="script"></main><hr><p id="following"></p></html>');doc.close();
  q('#prev',doc).onclick=()=>move(pos-1);q('#advance',doc).onclick=()=>move(pos+1);
  const toggle=q('#toggle',doc);
  toggle.textContent=started?'Pause':'Start timer';
  toggle.onclick=()=>{if(started){elapsed+=Date.now()-started;started=0}else started=Date.now();toggle.textContent=started?'Pause':'Resume';timer()};
  q('#reset',doc).onclick=()=>{elapsed=0;started=0;toggle.textContent='Start timer';timer()};
  doc.addEventListener('keydown',e=>{if([' ','ArrowLeft','ArrowRight','PageDown','PageUp','Home','End','1','2','3','4','Enter'].includes(e.key))keys(e)});
  clearInterval(tick);timer();tick=setInterval(timer,300);refreshPresenter();
}
window.addEventListener('pagehide',()=>{if(remoteDoc()) remote.close()});
window.addEventListener('resize',fit);
window.addEventListener('hashchange',()=>move((parseInt(location.hash.slice(1),10)||1)-1));
document.addEventListener('keydown',keys);
document.addEventListener('fullscreenchange',()=>{q('#full').textContent=document.fullscreenElement?'Exit full screen':'Full screen';fit()});
q('#next').onclick=()=>move(pos+1);q('#back').onclick=()=>move(pos-1);q('#menu').onclick=index;
q('#support').onclick=()=>q('#help').showModal();q('#present').onclick=speaker;q('#full').onclick=full;
qa('.dismiss').forEach(el=>el.onclick=()=>el.closest('dialog').close());
qa('dialog').forEach(el=>el.addEventListener('click',e=>{if(e.target===el&&!e.target.getBoundingClientRect().toJSON)return;
if(e.target===el){let r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()}}));
qa('[data-to]').forEach(b=>b.onclick=()=>{q('#index').close();move(Number(b.dataset.to)-1)});
qa('[data-option]').forEach(b=>b.onclick=()=>option(b.closest('.slide'),Number(b.dataset.option)));
qa('[data-action]').forEach(b=>b.onclick=()=>act(b.closest('.slide'),b.dataset.action));
q('.micro').onclick=()=>act(q('.graft'),'outline');
q('.lens').onpointermove=e=>{let b=e.currentTarget,r=b.getBoundingClientRect();b.style.setProperty('--x',100*(e.clientX-r.left)/r.width+'%');b.style.setProperty('--y',100*(e.clientY-r.top)/r.height+'%')};
qa('.reveal').forEach(s=>s.setAttribute('aria-hidden','true'));
window.addEventListener('pointermove',wake,{passive:true});
document.addEventListener('click',e=>{
  if(e.target.closest('button,a,dialog,.micro,nav')||q('dialog[open]'))return;
  if(e.target.closest('.slide')&&getSelection().isCollapsed){
    const r=deck.getBoundingClientRect();
    let x=(e.clientX-r.left)/r.width;
    if(x<.12)move(pos-1);else if(x>.88)move(pos+1);else wake();
  }
});
window.addEventListener('touchstart',e=>{finger=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{passive:true});
window.addEventListener('touchend',e=>{if(!finger||q('dialog[open]'))return;
const dx=e.changedTouches[0].clientX-finger[0],dy=e.changedTouches[0].clientY-finger[1];finger=null;
if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){if(e.cancelable)e.preventDefault();move(pos+(dx<0?1:-1))}else wake()},{passive:false});
fit();move((parseInt(location.hash.slice(1),10)||1)-1);wake();

