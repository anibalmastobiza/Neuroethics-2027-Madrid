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
// A slide starts at its authored state. The inference question starts unselected.
const sequence=slides.map(s=>{
  const first=Number(s.dataset.mode);
  const choices=qa('[data-option]',s);
  const action=q('.act',s);
  const last=action?1:choices.length?choices.length-1:first;
  return {first,last,choices,action};
});
const labels={
  outline:['Show the outline','Hide the outline'],
  zoom:['Magnify','Reset view'],
  criterion:['Show the criterion','Hide the criterion'],
  rows:['Compare the rows','Hide comparison']
};
function move(n,fromEnd=false){
  pos=Math.max(0,Math.min(slides.length-1,Number(n)||0));
  const now=slides[pos],seq=sequence[pos];
  slides.forEach((s,i)=>{s.classList.toggle('active',i===pos);s.setAttribute('aria-hidden',i!==pos?'true':'false');s.inert=i!==pos});
  q('#progress').style.width=((pos+1)/slides.length*100)+'%';
  q('#counter').textContent=(pos+1)+' / '+slides.length;
  q('#back').disabled=pos===0; q('#next').disabled=pos===slides.length-1;
  deck.dataset.dark=String(now.classList.contains('dark')&&!now.classList.contains('cover'));
  q('#status').textContent='Slide '+(pos+1)+'. '+now.dataset.name;
  if(location.hash!=='#'+(pos+1)){
    try{history.replaceState(null,'','#'+(pos+1))}catch(e){location.hash=String(pos+1)}
  }
  setMode(fromEnd?seq.last:seq.first);
}
function advance(direction,skip=false){
  const {first,last}=sequence[pos];
  const next=Number(slides[pos].dataset.mode)+direction;
  if(!skip&&next>=first&&next<=last){
    setMode(next);
    return;
  }
  const target=pos+direction;
  if(target>=0&&target<slides.length)move(target,direction<0&&!skip);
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
function stepDetail(s,mode){
  return (mode===1&&q('.reveal',s)?.textContent)||qa('.answers p',s)[mode]?.textContent||q('#expText',s)?.textContent||'';
}
function setMode(mode){
  const s=slides[pos],{choices,action,first,last}=sequence[pos];
  const changed=Number(s.dataset.mode)!==mode;
  s.dataset.mode=String(mode);
  choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(mode===j)));
  if(action){
    const type=action.dataset.action;
    qa('[data-action]',s).forEach(b=>b.setAttribute('aria-pressed',String(mode===1)));
    action.textContent=labels[type][mode];
    q('.reveal',s)?.setAttribute('aria-hidden',String(mode===0));
    if(type==='zoom'&&!mode){
      const lens=q('.lens',s);
      lens.style.removeProperty('--x');
      lens.style.removeProperty('--y');
    }
  }
  if(s.classList.contains('signals'))q('#expText',s).textContent=feedback[mode];
  const detail=stepDetail(s,mode);
  const step=last>first?'Step '+(mode-first+1)+' of '+(last-first+1):'';
  q('#status').textContent=['Slide '+(pos+1),s.dataset.name,step,changed?detail:''].filter(Boolean).join('. ');
  refreshPresenter();
}
function option(s,i){
  if(slides[pos]===s&&sequence[pos].choices[i])setMode(i);
}
function act(s){
  if(slides[pos]===s&&sequence[pos].action)setMode(1-Number(s.dataset.mode));
}
function interact(){
  const s=slides[pos],{action,choices}=sequence[pos];
  if(action)act(s);
  else if(choices.length)option(s,(Number(s.dataset.mode)+1)%choices.length);
  else advance(1);
}
function full(){
  try{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();p?.catch(()=>wake())}catch(e){wake()}
}
function keys(e){
  if(e.metaKey||e.ctrlKey||e.altKey||q('dialog[open]'))return;
  if(e.target.matches?.('input,textarea,select'))return;
  let k=e.key.toLowerCase(),native=e.target.closest?.('button,a');
  if(k==='enter'&&native)return;
  if(['arrowright','pagedown',' ','arrowdown'].includes(k))advance(1,e.shiftKey);
  else if(['arrowleft','pageup','arrowup','backspace'].includes(k))advance(-1,e.shiftKey);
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
  const doc=remoteDoc();
  if(!doc||!q('#script',doc))return;
  const s=slides[pos],np=slides[pos+1],current=q('#script',doc);
  const {first,last,choices,action}=sequence[pos];
  const mode=Number(s.dataset.mode),more=mode<last;
  const keys=q('#choices',doc),controls=action?[action]:choices;
  // Keep the speaker's buttons and scroll position stable between reveals.
  if(current.dataset.position!==String(pos)){
    current.dataset.position=pos;
    current.innerHTML=q('#n'+(pos+1)).innerHTML;
    keys.replaceChildren();
    controls.forEach(b=>{
      const copy=doc.createElement('button');
      copy.onclick=()=>b.dataset.action?act(s):option(s,Number(b.dataset.option));
      keys.append(copy);
    });
    doc.defaultView.scrollTo(0,0);
  }
  controls.forEach((b,i)=>{
    const copy=keys.children[i];
    copy.textContent=b.textContent;
    copy.classList.toggle('selected',b.getAttribute('aria-pressed')==='true');
    copy.setAttribute('aria-pressed',b.getAttribute('aria-pressed'));
  });
  const upcoming=more?(action?labels[action.dataset.action][0]:choices[mode+1].textContent):'';
  q('#step',doc).textContent=last>first?'Step '+(mode-first+1)+' of '+(last-first+1):'';
  q('#following',doc).textContent=more?'Next step / '+upcoming:np?'Next slide / '+np.dataset.name:'End of presentation';
  q('#skip',doc).disabled=!np;
  q('#advance',doc).disabled=!more&&!np;
  q('#prev',doc).disabled=pos===0&&mode===first;
  q('#detail',doc).textContent=stepDetail(s,mode);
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
  '*{box-sizing:border-box}body{margin:0;background:#111719;color:#fff;font:17px/1.45 system-ui,sans-serif;padding:26px}header,.row,#choices{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between}.panel{position:sticky;top:0;background:#111719;padding:12px 0 14px;border-bottom:1px solid #394649;z-index:2}body{padding-top:0}#cue{display:flex;align-items:baseline;gap:14px;margin-top:12px}#step{color:#ffcd57;font-weight:600;white-space:nowrap}#step:empty{display:none}#following{margin:0}#choices:not(:empty){margin-top:16px}#detail:not(:empty){margin:12px 0 0}#advance{background:#96e6d4;color:#101619;font-weight:600}#skip{font-size:15px;background:transparent}button:disabled{opacity:.42;cursor:default}#advance:hover{background:#b4ffed}button:focus-visible{outline:2px solid #ffcd57;outline-offset:3px}@media(max-width:800px){body{padding:0 14px 14px}header,.row{gap:7px}header button{padding:7px 10px}}#timer{font-size:29px;font-variant-numeric:tabular-nums}button{background:#242f32;color:#fff;padding:9px 14px;border:1px solid #53686c;border-radius:4px;font:inherit;cursor:pointer}button:focus-visible,button:hover,.selected{color:#8ce4d1;border-color:#8ce4d1}h2{font-size:27px;margin:6px 0}.time{color:#9cacae;font-size:16px;margin:24px 0 2px}.script{font-family:Georgia,serif;font-size:29px;line-height:1.38;margin:16px 0}#detail,#following{color:#9ae3d8;font-weight:600}a{color:inherit}li{margin:4px 0}h3{margin:16px 0 0;font-size:16px;color:#b9c9cc}ul{margin:4px 0;padding-left:22px;font-size:15px;color:#b9c9cc}#choices{gap:8px}#choices button{font-size:15px}#script{margin-bottom:20px}hr{border:none;border-top:1px solid #394649;margin:16px 0}</style>'+
  '<div class="panel"><header><div class="row"><button id="prev">Back</button><button id="advance">Next</button><button id="skip" title="Skip remaining steps (Shift + Page Down)">Next slide</button></div><b id="timer"></b><div class="row"><button id="toggle">Start timer</button><button id="reset">Reset</button></div></header>'+
  '<div id="cue"><span id="step"></span><p id="following"></p></div></div><div id="choices"></div><div id="detail"></div><main id="script"></main></html>');doc.close();
  q('#prev',doc).onclick=()=>advance(-1);
  q('#advance',doc).onclick=()=>advance(1);
  q('#skip',doc).onclick=()=>advance(1,true);
  const toggle=q('#toggle',doc);
  toggle.textContent=started?'Pause':'Start timer';
  toggle.onclick=()=>{if(started){elapsed+=Date.now()-started;started=0}else started=Date.now();toggle.textContent=started?'Pause':'Resume';timer()};
  q('#reset',doc).onclick=()=>{elapsed=0;started=0;toggle.textContent='Start timer';timer()};
  doc.addEventListener('keydown',e=>{if([' ','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Backspace','PageDown','PageUp','Home','End','1','2','3','4','Enter'].includes(e.key))keys(e)});
  clearInterval(tick);timer();tick=setInterval(timer,300);refreshPresenter();
}
window.addEventListener('pagehide',()=>{if(remoteDoc()) remote.close()});
window.addEventListener('resize',fit);
window.addEventListener('hashchange',()=>move((parseInt(location.hash.slice(1),10)||1)-1));
document.addEventListener('keydown',keys);
document.addEventListener('fullscreenchange',()=>{q('#full').textContent=document.fullscreenElement?'Exit full screen':'Full screen';fit()});
q('#next').onclick=()=>advance(1);q('#back').onclick=()=>advance(-1);q('#menu').onclick=index;
q('#support').onclick=()=>q('#help').showModal();q('#present').onclick=speaker;q('#full').onclick=full;
qa('.dismiss').forEach(el=>el.onclick=()=>el.closest('dialog').close());
qa('dialog').forEach(el=>el.addEventListener('click',e=>{if(e.target===el&&!e.target.getBoundingClientRect().toJSON)return;
if(e.target===el){let r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()}}));
qa('[data-to]').forEach(b=>b.onclick=()=>{q('#index').close();move(Number(b.dataset.to)-1)});
qa('[data-option]').forEach(b=>b.onclick=()=>option(b.closest('.slide'),Number(b.dataset.option)));
qa('[data-action]').forEach(b=>b.onclick=()=>act(b.closest('.slide')));
q('.micro').onclick=()=>act(q('.graft'));
q('.lens').onpointermove=e=>{let b=e.currentTarget,r=b.getBoundingClientRect();b.style.setProperty('--x',100*(e.clientX-r.left)/r.width+'%');b.style.setProperty('--y',100*(e.clientY-r.top)/r.height+'%')};
qa('.reveal').forEach(s=>s.setAttribute('aria-hidden','true'));
window.addEventListener('pointermove',wake,{passive:true});
document.addEventListener('click',e=>{
  if(e.target.closest('button,a,dialog,.micro,nav')||q('dialog[open]'))return;
  if(e.target.closest('.slide')&&getSelection().isCollapsed){
    const r=deck.getBoundingClientRect();
    let x=(e.clientX-r.left)/r.width;
    if(x<.12)advance(-1);else if(x>.88)advance(1);else wake();
  }
});
window.addEventListener('touchstart',e=>{finger=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{passive:true});
window.addEventListener('touchend',e=>{if(!finger||q('dialog[open]'))return;
const dx=e.changedTouches[0].clientX-finger[0],dy=e.changedTouches[0].clientY-finger[1];finger=null;
if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){if(e.cancelable)e.preventDefault();advance(dx<0?1:-1)}else wake()},{passive:false});
fit();move((parseInt(location.hash.slice(1),10)||1)-1);wake();

