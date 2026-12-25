'use strict';
const $ = id => document.getElementById(id);
function download(name, data, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

const set=(id,v)=>{$(id).textContent=v};
const templates={fast:'快回弹',slow:'慢回弹',jitter:'末尾抖动'};
const formatMs=x=>x===null?'不足 60 ms':Number(x.toFixed(1))+' ms';
let selected=null, exported, preview, previewAnimation;
const actions=['play','copy','json','csv','css'];

function present(samples,name,template='') {
  const normalized=Trace.progress(samples);
  selected={samples,name,normalized};
  set('notice','');
  set('source',name);
  for(const id of Object.keys(templates)) $(id).setAttribute('aria-pressed',id===template);
  const metrics=Trace.metrics(normalized.points);
  set('peak',(metrics.overshoot*100).toFixed(1)+'%');
  set('cross',formatMs(metrics.cross));
  set('peakAt',formatMs(metrics.peakAt));
  set('settled',formatMs(metrics.settled));
  processTrace();
}

function processTrace() {
  if(!selected)return;
  const {points,duration}=selected.normalized;
  const distance=Number($('distance').value);
  const {keys,error}=Trace.simplify(points,Number($('limit').value)/100);
  selected.keys=keys;
  set('epsilon',Number($('limit').value).toFixed(1)+'%');
  set('size',points.length+' → '+keys.length+' KEYS');
  set('error','最大误差 '+(error*100).toFixed(3)+'%');
  plotTrace($('plot'),points,keys);
  try {
    exported=Trace.animation(keys,distance,$('outputAxis').value);
    $('output').value=exported.css;
    set('copy','复制 CSS');
    set('journey',formatMs(duration)+' · '+distance+' px · 峰值位移 '+
      Number((distance*(1+Trace.metrics(points).overshoot)).toFixed(2))+' px');
    if($('notice').dataset.validation==='true')set('notice','');
    $('notice').dataset.validation='false';
    for(const id of actions)$(id).disabled=false;
    setupPreview();
  } catch(err) {
    set('notice',err.message);
    $('notice').dataset.validation='true';
    $('output').value='';set('journey','调整位移后重新预览。');
    for(const id of actions)$(id).disabled=true;
    previewAnimation?.cancel();
    exported=preview=null;
  }
}

function setupPreview() {
  if(!exported)return;
  previewAnimation?.cancel();
  const vertical=$('outputAxis').value==='Y', lane=$('puck').parentElement;
  const sign=Math.sign(+$('distance').value), keys=selected.keys;
  const values=keys.map(p=>p.y*sign);
  const min=Math.min(...values),max=Math.max(...values);
  lane.style.height=vertical?'175px':'94px';
  const length=vertical?lane.clientHeight:lane.clientWidth;
  const factor=(length-58)/(max-min),origin=29-factor*min;
  for(const id of ['from','to','puck']){
    const pos=origin+(id==='to'?sign*factor:0);
    $(id).style.left=vertical?'50%':pos+'px';
    $(id).style.top=vertical?pos+'px':'50%';
  }
  preview=Trace.animation(keys,factor*sign,vertical?'Y':'X');
}
$('play').onclick=()=>{
  previewAnimation?.cancel();
  previewAnimation=$('puck').animate(preview.keyframes,preview.options);
};
$('limit').oninput=$('distance').oninput=$('outputAxis').onchange=processTrace;
$('css').onclick=()=>download('traced-motion.css',exported.css,'text/css');
$('json').onclick=()=>download('traced-motion.json',JSON.stringify({
  keyframes:exported.keyframes,options:exported.options
},null,2),'application/json');
$('csv').onclick=()=>download('trajectory.csv','time_ms,position\n'+selected.samples.map(p=>p.t+','+p.x).join('\n'),'text/csv');
$('copy').onclick=async()=>{
  try {await navigator.clipboard.writeText(exported.css);set('copy','已复制')}
  catch { $('output').focus();$('output').select();set('copy','请按 Ctrl/Cmd+C') }
};
new ResizeObserver(()=>{
  if(selected){plotTrace($('plot'),selected.normalized.points,selected.keys);setupPreview()}
}).observe($('plotBox'));

// Cancel old seeks and imports before another source or window can replace them.
let job=null,videoUrl='',picked=null,stillImage=null,loaded=false;
const video=$('video'),still=$('still');
function nextJob() {
  job?.abort();
  job=new AbortController();
  return job.signal;
}
function resetClip() {
  nextJob();
  loaded=false;picked=null;stillImage=null;
  video.removeAttribute('src');video.load();
  if(videoUrl)URL.revokeObjectURL(videoUrl);
  videoUrl='';
  $('clip').hidden=true;
  controls(false);
}
function controls(busy) {
  for (const id of ['start','end','axis','rate','tolerance'])$(id).disabled=busy;
  $('extract').disabled=busy||!picked;
  still.style.pointerEvents=busy?'none':'auto';
}
function message(text) {
  $('notice').dataset.validation='false';
  set('notice',text);
}
function showSample(id) {
  resetClip();
  present(Trace.example(id),'示例 · '+templates[id],id);
}
for(const id of Object.keys(templates)) $(id).onclick=()=>showSample(id);
$('importCsv').onclick=()=>$('csvFile').click();
$('importVideo').onclick=()=>$('videoFile').click();
$('csvFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if (!file)return;
  resetClip();
  const signal=nextJob();
  try {
    if(file.size>1024*1024)throw Error('CSV 不得超过 1 MiB。');
    const text=await file.text();
    if(!signal.aborted)present(Trace.fromCsv(text),'本地 CSV');
  } catch(err){if(!signal.aborted)message(err.message+' 仍显示上一组轨迹。')}
};
function positionDot(x,y) {
  $('dot').hidden=false;
  $('dot').style.left=100*(x+.5)/still.width+'%';
  $('dot').style.top=100*(y+.5)/still.height+'%';
}
async function seekStart() {
  if(!loaded)return;
  picked=stillImage=null;$('dot').hidden=true;
  const signal=nextJob(), t=$('start').valueAsNumber;
  controls(true);
  try {
    if(!Number.isFinite(t)||t<0||t>=video.duration)throw Error('起点须在视频内。');
    const image=await frameAt(video,still,t,signal);
    if(signal.aborted)return;
    stillImage=image;message('');set('work','点选画面中的目标');
  } catch(err){if(!signal.aborted)message(err.message)}
  finally {if(!signal.aborted)controls(false)}
}
$('videoFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  resetClip();
  const signal=nextJob();
  try {
    if(file.size>250*1024*1024)throw Error('视频不得超过 250 MiB。');
    videoUrl=URL.createObjectURL(file);
    message('正在读取录屏，提取完成前保留上一次曲线。');
    const ready=eventOnce(video,'loadeddata',signal);
    video.src=videoUrl;
    await ready;
    if(signal.aborted)return;
    if(!Number.isFinite(video.duration)){
      const done=eventOnce(video,'seeked',signal);
      video.currentTime=1e7;
      await done;
    }
    if(signal.aborted)return;
    if(!Number.isFinite(video.duration)||video.duration<.1||!video.videoWidth) throw Error('无法读取有效视频长度。');
    const factor=Math.min(1,720/video.videoWidth,540/video.videoHeight);
    still.width=Math.max(1,Math.round(video.videoWidth*factor));
    still.height=Math.max(1,Math.round(video.videoHeight*factor));
    $('start').value=0;
    $('end').value=Math.min(1,Math.floor(video.duration*1000)/1000);
    $('clip').hidden=false;
    set('meta',video.videoWidth+' × '+video.videoHeight+' · '+video.duration.toFixed(3)+' 秒 · 提取成功后替换下方曲线');
    loaded=true;
    await seekStart();
  } catch(err) {if(!signal.aborted){resetClip();message(err.message)}}
};
$('start').onchange=seekStart;
$('tolerance').oninput=()=>{$('rgb').value=$('tolerance').value};
$('tolerance').oninput();
$('close').onclick=()=>{resetClip();message('')};
still.onclick=e=>{
  if(!stillImage)return;
  const rect=still.getBoundingClientRect();
  const x=Math.min(still.width-1,Math.floor((e.clientX-rect.left)*still.width/rect.width));
  const y=Math.min(still.height-1,Math.floor((e.clientY-rect.top)*still.height/rect.height));
  const index=4*(y*still.width+x);
  picked={point:{x,y},color:[...stillImage.data.slice(index,index+3)]};
  positionDot(x,y);
  controls(false);set('work','RGB '+picked.color.join(' · '));
};
$('extract').onclick=async()=>{
  if(!picked||!loaded)return;
  const signal=nextJob();
  const config={...picked,start:$('start').valueAsNumber,end:$('end').valueAsNumber,
    axis:$('axis').value,rate:+$('rate').value,tolerance:+$('tolerance').value};
  message('');controls(true);
  try {
    const samples=await trackClip(video,still,config,signal,(pos,n,total)=>{
      positionDot(pos.x,pos.y);set('work','请求 '+n+' / '+total);
    });
    if(!signal.aborted) {
      $('outputAxis').value=config.axis;
      present(samples,'录屏 · '+config.axis+' 轴');
      set('work','已提取 '+samples.length+' 点');
    }
  } catch(err) {
    if(!signal.aborted) {message(err.message+' 仍显示上一组轨迹。');set('work','请重选或重试')}
  } finally {
    if(!signal.aborted) {
      still.getContext('2d').putImageData(stillImage,0,0);
      positionDot(picked.point.x,picked.point.y);
      controls(false);
    }
  }
};
showSample('fast');
