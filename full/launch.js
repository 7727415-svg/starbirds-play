'use strict';
(function(){
 const resources={"godot.pck": {"size": 14144260, "part": [["birds-00-b1eb337d60.bin", 1598662, 2097152, 420038020], ["birds-01-b7b756f35c.bin", 2097152, 2097152, 3693148029], ["birds-02-4bfee21a28.bin", 2097152, 2097152, 3319782897], ["birds-03-3b919409dd.bin", 2097152, 2097152, 1860150382], ["birds-04-a819c4e662.bin", 2097152, 2097152, 4047717199], ["birds-05-b36ae24e19.bin", 2097152, 2097152, 2712131560], ["birds-06-d1924ab70d.bin", 1481994, 1561348, 718978636]]}, "godot.wasm": {"size": 39514754, "part": [["sky-00-f750b4cb84.bin", 1297612, 4194304, 1173184920], ["sky-01-9860d317fd.bin", 1176993, 4194304, 724334688], ["sky-02-e36d845c6d.bin", 1085102, 4194304, 182975945], ["sky-03-ce75595664.bin", 855015, 4194304, 3587351036], ["sky-04-90ca8c712c.bin", 789408, 4194304, 2804987997], ["sky-05-7e2d82d562.bin", 953742, 4194304, 3605279290], ["sky-06-eee05be40e.bin", 773731, 4194304, 522181125], ["sky-07-2f5f097729.bin", 1044291, 4194304, 320081665], ["sky-08-8da27e5f17.bin", 1380631, 4194304, 3171919140], ["sky-09-3f9e2e8a37.bin", 730716, 1766018, 3075866210]]}};
 const el=id=>document.getElementById(id);
 const cover=el('cover'),note=el('note'),bar=el('bar'),canvas=el('game'),retry=el('retry');
 const address=new URL(location.href);
 const compat=window.birdsCompat=address.searchParams.get('compat')==='1';
 const kit=window.birdsKit=/AppleWebKit/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg/.test(navigator.userAgent);
 window.birdsScale=()=>Math.min(window.devicePixelRatio||1,compat?1.15:2,Math.sqrt((compat?860000:1550000)/(Math.max(1,window.innerWidth*window.innerHeight))));
 window.birdsReady=false;
 let started=false,failed=false,loaded=0,last=Date.now(),waitTimer;
 const total=Object.values(resources).reduce((sum,item)=>sum+item.part.reduce((a,b)=>a+b[1],0),0);
 const sleep=delay=>new Promise(r=>setTimeout(r,delay));
 const controllers=new Set();
 const words={
  network:'有一组游戏资源没有下载完整。请检查网络后重试。',
  engine:'浏览器没能启动游戏引擎。可以用兼容模式重试，或返回轻量版。',
  runtime:'当前浏览器不支持完整版，请返回轻量版。',
  display:'当前设备的图形功能暂不可用。请关闭其他页面后重试，或返回轻量版。',
  slow:'游戏启动时间较长。请检查网络后重试，或先玩轻量版。',
  start:'游戏未能正常启动。请试试兼容模式，或返回轻量版。',
  compat:'兼容模式未能启动。请返回轻量版，或在系统浏览器中打开。'
 };
 const show=(text,percent)=>{if(!failed&&!started){note.textContent=text;bar.style.width=percent+'%';last=Date.now()}};
 const enter=el('enter'),label=el('enterLabel'),hint=el('soundState');
 let invited=false,ready=false,shared=null,promptSample=null,preview=null,preflight=null;
 function fail(code,reason){
  if(failed)return;
  failed=true;
  clearInterval(waitTimer);
  for(const task of controllers)task.abort();
  if(window.starAudio)window.starAudio.suspend().catch(()=>{});
  if(reason)console.warn('启动异常',code,reason);
  cover.classList.remove('done');cover.removeAttribute('aria-hidden');
  el('track').hidden=true;
  enter.hidden=hint.hidden=true;
  el('light').hidden=false;
  note.textContent=words[compat&&['engine','start'].includes(code)?'compat':code]||words.start;
  retry.hidden=code==='runtime';
  const original=code==='network'||compat;
  retry.textContent=original?'重新加载':'兼容模式重试';
  retry.onclick=()=>{
   if(!original)address.searchParams.set('compat','1');
   location.replace(address.href);
  };
 }
 window.birdsFail=fail;
 const AudioAPI=window.AudioContext||window.webkitAudioContext;
 window.birdsNoAudio=!AudioAPI;
 window.birdsScriptAudio=compat;
 function prepareAudio(opts){
  if(shared||!AudioAPI)return shared;
  try{shared=new AudioAPI(opts)}catch(e){try{shared=new AudioAPI()}catch(ignore){window.birdsNoAudio=true;return null}}
  window.birdsNoAudio=false;
  const ctx=shared;
  if(!ctx.audioWorklet||!window.AudioWorkletNode)window.birdsScriptAudio=true;
  if(window.birdsScriptAudio&&!ctx.createScriptProcessor&&ctx.audioWorklet)window.birdsScriptAudio=false;
  if(!window.birdsScriptAudio){
   const mod=new URL('godot.audio.worklet.js',document.baseURI).href;
   preflight=Promise.resolve().then(()=>ctx.audioWorklet.addModule(mod)).then(()=>true,()=>false);
  }
  const data=Uint8Array.from(atob(el('cue').getAttribute('src').split(',')[1]),x=>x.charCodeAt(0));
  try{
   const pr=ctx.decodeAudioData(data.buffer,buf=>{promptSample=buf},()=>{});
   if(pr&&pr.catch)pr.catch(()=>{});
  }catch(e){}
  ctx.addEventListener('statechange',()=>{
   if(ctx.state==='running'&&invited)finish();
  });
  return ctx;
 }
 window.birdsAudio=opts=>prepareAudio(opts);
 function finish(){
  if(!ready||failed||started||!invited)return;
  if(window.starAudio&&window.starAudio.state!=='running'&&!giveUp){
   label.textContent='点此恢复声音';
   hint.textContent='浏览器暂停了声音，请再点一次';
   el('skip').hidden=false;return;
  }
  started=true;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!failed){
    cover.classList.add('done');cover.setAttribute('aria-hidden','true');
    cover.inert=true;
    canvas.focus({preventScroll:true});
   }
  }));
 }
 let giveUp=false;
 function cue(){
  try{
   if(!promptSample||!shared)throw Error();
   if(preview)preview.stop();
   const src=shared.createBufferSource();
   src.buffer=promptSample;src.connect(shared.destination);src.start();
   preview=src;
   src.onended=()=>{src.disconnect();if(preview===src)preview=null};
  }catch(e){
   try{
    const clip=el('cue');clip.currentTime=0;
    const result=clip.play();
    if(result&&result.catch)result.catch(()=>{if(!started)hint.textContent='试听未播放，请检查媒体音量'});
   }catch(ignore){}
  }
 }
 const unlock=()=>{
  const audio=window.starAudio||shared;
  if(!audio||failed||audio.state==='closed')return;
  if(audio.state!=='running'){
   try{audio.resume().then(finish).catch(()=>{})}catch(e){}
  }
 };
 enter.onclick=()=>{
  if(failed||started)return;
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  const ctx=prepareAudio();
  invited=true;
  unlock();
  cue();
  if(ctx){
   label.textContent='再听一次';
   hint.textContent='加载完成后自动进入游戏';
  }else{
   label.textContent='继续进入';
   hint.textContent='暂不支持游戏音乐，请用系统浏览器打开';
  }
  finish();
 };
 el('skip').onclick=()=>{giveUp=true;invited=true;finish()};
 for(const kind of ['touchstart','touchend','pointerdown','click','keydown'])document.addEventListener(kind,()=>{
  if(started||invited)unlock();
 },{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{last=Date.now();if(!document.hidden&&invited)unlock()});
 window.addEventListener('pageshow',e=>{if(e.persisted&&invited){last=Date.now();unlock()}});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('display')});
 window.addEventListener('unhandledrejection',event=>{
  if(!started&&!failed)fail('start',event.reason);
 });
 window.addEventListener('error',event=>{
  if(event.filename&&(/godot|launch\.js|wasm:/.test(event.filename))&&!failed)fail('start',event.message);
 });
 const rng=()=>Math.random();
 el('stars').style.backgroundImage=Array.from({length:62},()=>('radial-gradient(circle at '+Math.round(rng()*100)+'% '+Math.round(rng()*100)+'%, rgba(233,241,255,'+(rng()*.45+.18)+') 0,'+ (rng()*.9+.25)+'px, transparent 2px)')).join(',');
 function script(src){
  return new Promise((resolve,reject)=>{
   const s=document.createElement('script');
   s.onload=resolve;s.onerror=()=>reject(new Error(src));
   s.src=src;
   document.head.append(s);
  });
 }
 const receiving=new Map();
 let displayed=-1;
 function progress(){
  if(loaded>=total)show('正在唤醒小鸟…',96);
  else{
   let current=loaded;
   for(const n of receiving.values())current+=n;
   const percent=Math.floor(current*93/total);
   const unit=Math.floor(current/100000);
   if(displayed===unit)return;
   displayed=unit;
   show('加载完整版  '+(unit/10).toFixed(1)+' / '+(total/1000000).toFixed(1)+' MB',Math.max(1,percent));
  }
 }
 const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let k=0;k<8;k++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;
  return i>>>0;
 });
 function crc(arr){
  let n=-1;
  for(let k=0;k<arr.length;k++)n=crcTable[(n^arr[k])&255]^(n>>>8);
  return (~n)>>>0;
 }
 let inflater;
 async function unpack(bytes){
  if(!compat&&window.DecompressionStream){
   try{
    const stream=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
   }catch(err){console.warn('改用兼容解压',err)}
  }
  if(!inflater)inflater=script('inflate.js').catch(e=>{inflater=null;throw e});
  await inflater;
  return window.birdsInflate(bytes);
 }
 async function part(record){
  const [name,packed,size,hash]=record;
  for(let turn=0;turn<3;turn++){
   if(failed)throw Error('cancelled');
   const task=new AbortController();
   controllers.add(task);
   let timer;
   const active=()=>{
    last=Date.now();
    clearTimeout(timer);
    timer=setTimeout(()=>task.abort(),35000);
   };
   active();
   try{
    const res=await fetch(name,{signal:task.signal,cache:turn?'reload':'default'});
    if(!res.ok)throw Error('HTTP '+res.status);
    active();
    let bytes;
    if(res.body && typeof res.body.getReader==='function'){
     const reader=res.body.getReader();
     bytes=new Uint8Array(packed);
     let offset=0;
     try{
      for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       if(!value.length)continue;
       if(offset+value.length>packed){task.abort();throw Error('length')}
       bytes.set(value,offset);
       offset+=value.length;
       active();receiving.set(task,offset);progress();
      }
     }finally{reader.releaseLock()}
     if(offset!==packed)throw Error('length');
    }else{
     bytes=new Uint8Array(await res.arrayBuffer());
     if(bytes.length!==packed)throw Error('length');
    }
    clearTimeout(timer);
    if(size!==packed)bytes=await unpack(bytes);
    if(bytes.length!==size||crc(bytes)!==hash)throw Error('CRC');
    receiving.delete(task);loaded+=packed;progress();
    return bytes;
   }catch(e){
    receiving.delete(task);displayed=-1;
    if(failed)throw e;
    if(turn===2){fail('network',e);throw e}
    show('网络波动，正在重试…',Math.max(1,Math.floor(loaded*93/total)));
    await sleep(400+turn*800);
   }finally{
    controllers.delete(task);clearTimeout(timer);
   }
  }
 }
 window.birdsLoad=async(file,raw)=>{
  const info=resources[file];
  if(!info)throw Error('未知资源');
  const next=[];
  let issued=0;
  function fill(){
   const limit=compat?1:2;
   while(!failed&&issued<info.part.length&&next.length<limit){
    const request=part(info.part[issued++]);
    request.catch(()=>{});
    next.push(request);
   }
  }
  async function receive(){
   fill();
   const data=await next.shift();
   if(failed)throw Error('cancelled');
   fill();
   return data;
  }
  if(raw&&window.ReadableStream&&WebAssembly.instantiateStreaming&&!compat){
   let index=0;
   const stream=new ReadableStream({
    async pull(out){
     if(index===info.part.length){out.close();return}
     index++;out.enqueue(await receive());
    }
   });
   return new Response(stream,{headers:{'Content-Type':'application/wasm'}});
  }
  const buf=new Uint8Array(info.size);
  let offset=0;
  for(const card of info.part){
   const bytes=await receive();
   buf.set(bytes,offset);offset+=bytes.length;
  }
  return raw?{arrayBuffer:()=>Promise.resolve(buf.buffer)}:buf.buffer;
 };
 async function boot(){
  if(!window.WebAssembly||!window.fetch||!window.AbortController||!window.WebGL2RenderingContext){fail('runtime');return}
  if(!canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})){fail('display');return}
  prepareAudio();
  if(!shared)hint.textContent='暂不支持游戏音乐，请用系统浏览器打开';
  setTimeout(()=>{if(!started&&!ready)el('light').hidden=false},15000);
  waitTimer=setInterval(()=>{if(!document.hidden&&Date.now()-last>41000)fail('slow')},1600);
  try{await script('godot.js')}catch(e){fail('network',e);return}
  if(!window.Engine&&typeof Engine==='undefined'){fail('engine');return}
  if(preflight&&shared.createScriptProcessor){
   const ok=await Promise.race([preflight,sleep(2000).then(()=>false)]);
   if(!ok)window.birdsScriptAudio=true;
  }
  const engine=new Engine({executable:'godot',canvas,canvasResizePolicy:2,focusCanvas:true,locale:'zh_CN',ensureCrossOriginIsolationHeaders:false,serviceWorker:'',onExit:()=>fail('start'),persistentPaths:compat?[]:['/userfs']});
  await engine.startGame();
  while(!failed&&!window.birdsReady)await sleep(80);
  if(failed)return;
  clearInterval(waitTimer);
  show('星岛已就绪',100);
  ready=true;
  label.textContent=window.starAudio?'开启声音并进入':'进入游戏';
  hint.textContent=window.starAudio?'电脑好友版原声 · 三至七连均可试听':'暂不支持游戏音乐，请用系统浏览器打开';
  if(!window.starAudio&&shared&&!invited)el('skip').hidden=false;
  finish();
 }
 boot().catch(e=>fail('start',e));
})();

