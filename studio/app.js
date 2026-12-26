
const ink='#1c3443',bg='#edf2ee',plate='#d9e4e5',col='#d74614',col2='#245e89',B=false
let A=false,C=true,manual=false,axis='X',held=null,historyList=[],bounds,mode='view',pace=1
root.innerHTML=`<header><h1>回弹轨迹</h1><nav class=tabs>${btn('machine','行程试验机','active')}${btn('paper','网点图版')}</nav><div class="row push">${file('导入 CSV')}<label class=btn>从视频提取<input hidden type=file id=film accept="video/*"></label>${btn('csv','采样 CSV ↓')}</div></header>
<div class=flex><div class="stack grow rig"><div class=bar><div class=tabs>${btn('view','逐帧查看','active')}${btn('edit','手绘修正')}</div><small id=hint>横拖橙色滑块，松开试弹 · 下图拖动查看</small>${btn('undo','撤销')}</div>
${box('slide')}${box('stage')}<footer>${btn('play','▶　回放','hot')}${btn('prevKey','上帧')}${btn('nextKey','下帧')}${pick('speed',[[.25,'¼ 速'],[.5,'½ 速'],[1,'原速']],2)}<span id=clock class=mono></span>${range('clockSlider',180,0,540,.1)}</footer></div>
<aside class=rail><div class=line><h3>轨迹来源</h3><small id=source></small></div><div class=tabs>${['快回弹','慢回弹','末尾抖动'].map((n,i)=>btn('tab'+i,n,i?'':'active')).join('')}</div>
<div class="stack rule"><div class=line><b>弹簧阻尼比</b><b id=damping></b></div>${range('zeta',.34,.08,.99,.01)}<small>拖动滑块松手，试算此阻尼下的回弹。</small></div>
<div class="stack rule"><small>峰值位移</small><b class=big id=amp></b><div class=line><span id=over></span><span id=when></span></div><small id=meter></small></div>
<div class="stack rule"><div class=line>目标行程 <b id=meters></b></div>${range('dist',100,10,300)}<div class=line>允许误差 <b id=loss></b></div>${range('tol',1,0,10,.25)}<div class=line><span>保留关键帧</span><b id=nodes></b></div></div>
<div class="row rule">${pick('axis',[['X','横向 X'],['Y','纵向 Y']])}${btn('css','CSS ↓','hot')}${btn('json','JSON ↓')}</div><small>导入两列数字，依次为毫秒、位置。导出时按目标行程缩放。</small></aside></div>
<dialog id=clip><div class=stack><div class=line><h2>拾取运动色块</h2>${btn('closeClip','关闭')}</div><canvas id=filmCanvas></canvas><small id=msg></small><div class=row><label>起点 ${num('first',0,0,600)} 秒</label><label>终点 ${num('end',2,0,600)} 秒</label>${pick('vaxis',[['X','水平'],['Y','垂直']])}${pick('fps',[[15,'15 fps'],[30,'30 fps'],[60,'60 fps']],1)}</div>
<div class=row><label>颜色容差 ${num('delta',40,1,220)}</label><span id=color></span>${btn('track','跟踪并生成轨迹','hot push')}</div></div></dialog>`

let zoom=false,cropL=0,cropR=1;let source,signal,points,m,keys,dist=100,tol=1,t=180,playing=false,frame,start,x0,x1,y0,y1,min,max
function loadMotion(input,title){
 const next=Trace.progress(input);stash();out('source',title);zoom=false;if(B){out('zoom','放大峰段');$('zoom').className=''};source=title;signal=next;points=signal.points;m=Trace.metrics(points);t=m.peakAt;pause()
 min=Math.min(-.03,...points.map(a=>a.y));max=Math.max(1.03,...points.map(a=>a.y))
 if(!B)$('clockSlider').max=signal.duration
 update()
}
function update(){
 keys=Trace.simplify(points,tol/100).keys
 out('nodes',keys.length+' / '+points.length);out('loss',+tol.toFixed(2)+' %');out('meters',dist+' px')
 out('amp',+((1+m.overshoot)*dist).toFixed(2)+' px')
 out('over','超调 '+ +(m.overshoot*100).toFixed(1)+' %');out('when','峰时 '+ +m.peakAt.toFixed(1)+' ms')
 out('meter','首次到达 '+(m.cross==null?'—':+m.cross.toFixed(1)+' ms'));draw()
}
function valueAt(time,seq=points){
 let i=1;while(i<seq.length-1&&seq[i].t<time)i++
 let a=seq[i-1],b=seq[i]
 return lerp(a.y,b.y,lim((time-a.t)/(b.t-a.t)))
}
function draw(){
 if(!signal)return
 out('clock',Math.round(t)+' / '+Math.round(signal.duration)+' ms')
 if(!B)$('clockSlider').value=t
 if(C&&begin('slide'))drawCar()
 if(!begin('stage'))return
 const wide=W>590,small=W<500
 x0=wide?(A?94:66):A?51:44;x1=W-(wide?55:35);y0=C?22:B?H*.2:Math.max(63,H*.18);y1=H-(C?33:B?56:Math.max(46,H*.16))
 cropL=zoom?Math.max(0,m.peakAt-.16*signal.duration):0;cropR=zoom?Math.min(signal.duration,m.peakAt+.26*signal.duration):signal.duration
 const local=points.filter(s=>s.t>=cropL&&s.t<=cropR)
 if(zoom){
  if(local[0].t>cropL)local.unshift({t:cropL,y:valueAt(cropL)})
  if(local.at(-1).t<cropR)local.push({t:cropR,y:valueAt(cropR)})
 }
 let floor=zoom?Math.min(1,...local.map(i=>i.y))-.02:min
 const x=T=>lerp(x0,x1,(T-cropL)/(cropR-cropL)),y=a=>lerp(y1,y0,(a-floor)/(max-floor))
 const trace=local.map(s=>[x(s.t),y(s.y)]),sel=valueAt(t),ny=y(sel),nx=x(t)
 const ax=wide?6:3
 for(let i=0;i<=ax;i++){
  let u=lerp(x0,x1,i/ax)
  ln(u,y0-12,u,y1+6,ink+'23')
  txt(Math.round(lerp(cropL,cropR,i/ax)),u,y1+20,12,ink)
 }
 if(true)txt('ms',x1+23,y1+20,11)
 for(let i of zoom?[+((floor+1)*.5).toFixed(3),1]:[0,.5,1]){
  let yy=y(i)
  ctx.setLineDash(i===1?[5,5]:[]);ln(x0,yy,x1,yy,i===1?col2:ink+'40',i===1?1.5:1)
  ctx.setLineDash([]);txt(+(i*dist).toFixed(1),A&&i===0?x0-(wide?42:22):x0-8,yy,12,i===1?col2:ink,'right')
 }
 if(!C)txt('px',x0-9,y0-32,12,ink,'right')
 if(A){
  const steps=wide?16:9,r=Math.min((x1-x0)/steps*.55,H*.08)
  path(trace,ink,1.3)
  for(let i=0;i<=steps;i++){
   let tm=i*signal.duration/steps,xx=x(tm),yy=y(valueAt(tm)),a=lim(1-Math.abs(t-tm)/signal.duration)
   ln(xx,yy+r,xx,y1,ink+'29')
   dot(xx,yy,r,bg,col2,1.3)
   for(let u=-r;u<r;u+=4.1)for(let v=-r;v<r;v+=4.1){
    if(u*u+v*v>(r-1)**2)continue
    dot(xx+u,yy+v,(.39+.72*(u+v+2*r)/(3*r))*(.75+a),col2)
   }
  }
  path(trace,col,1.7)
  keys.forEach(pt=>dot(x(pt.t),y(pt.y),3,bg,col,1.3))
  dot(nx,ny,r,col,ink,1);dot(nx-r*.34,ny-r*.37,r*.13,bg)
  ln(nx,ny+r,nx,y1+7,col,1.6)
  let tag=lim(nx,x0+36,x1-38)
  txt((sel*dist).toFixed(1)+' px',tag,ny-r-20,15,col,'center',mono,700)
  for(let i=0;i<=100;i++)ln(lerp(x0,x1,i/100),y1,lerp(x0,x1,i/100),y1+(i%5?4:9),ink+'66')
  if(wide){txt('●  采样位置',x0,H-17,13,col2,'left');txt('○  导出关键帧',x0+124,H-17,13,col,'left');txt('可横拖逐帧查看，或手绘修正',x1,H-17,13,ink,'right')}
 }else{
  path([...trace,[x1,y1],[x0,y1]],null,1,col2+'1b')
  path(trace,col2,2)
  keys.forEach(k=>dot(x(k.t),y(k.y),3,bg,col2,1.3))
  ln(nx,0,nx,y1,col,1.5);dot(nx,ny,5,col,ink)
 }
}
function drawCar(){
 const w=W/980,h=H/380,s=Math.min(w,h),wide=W>530
 const center=H*.54
 const under='#76929e',lineColor='#27495a'
 const pos=held??valueAt(t),left=W*.105,span=(W*.77*Math.min(1,.55+.45*dist/160)),scale=span/(max-min)
 const tick=val=>left+(val-min)*scale+W*.075
 bounds={scale,tick};let cx=tick(pos),rackL=left-35*s,rackR=W*.94,depth=90*s
 function block(x,y,width,height,d,top,front,side){
  let a=d,b=-d*.52
  path([[x,y],[x+a,y+b],[x+a+width,y+b],[x+width,y]],ink,1,top)
  path([[x,y],[x+width,y],[x+width,y+height],[x,y+height]],ink,1,front)
  path([[x+width,y],[x+width+a,y+b],[x+width+a,y+b+height],[x+width,y+height]],ink,1,side)
 }
 dots(0,0,W,H,'#4254633d',18,1)
 let F=center+70*s
 block(rackL,F,rackR-rackL-88*s,29*s,depth,'#adc3cb','#92a8b4','#6d8795')
 for(let i=0;i<22;i++){let x=rackL+9*s+(rackR-rackL-105*s)*i/21;dot(x,F+15*s,4*s,'#415e6b','#b6cfda')}
 for(let dy of [16,-19]){
  let yy=center+dy*s,offset=-dy*1.95*s
  let a=rackL+47*s+offset,b=rackR-68*s+offset
  rect(a,yy,b-a,s*12,grad(0,yy,0,yy+12*s,'#4c7286','#fff','#6996a8','#41576a'))
  ln(a,yy,b,yy,lineColor)
 }
 block(rackL+4*s,center-27*s,31*s,94*s,depth,'#d8e4e8',under,'#7e9aa6')
 let start=rackL+66*s,end=cx-32*s,coil=[]
 for(let i=0;i<=420;i++){
  let a=14*tau*i/420,depth=Math.sin(a)*10*s
  coil.push([lerp(start,end,i/420)+depth-.15*Math.cos(a),center-10*s+Math.cos(a)*28*s-depth*.28])
 }
 path(coil,'#25465e',Math.max(2,6*s));path(coil.map(([u,v])=>[u,v-s]),'#bad1de',Math.max(.9,2.5*s))
 block(cx-65*s,center-39*s,73*s,100*s,56*s,'#fa9366','#e95e2a','#b03810')
 for(let i of [-1,1])for(let j of [-1,1]){
  let u=cx-28*s+i*25*s,v=center+11*s+j*35*s
  dot(u,v,5.5*s,'#d7e3e4',ink);ln(u-2*s,v-2*s,u+2*s,v+2*s,ink)
 }
 txt('X',cx-28*s,center+12*s,27*s,'#fff','center',sans,700)
 let yy=Math.max(38,center-127*s)
 ln(tick(0),yy,tick(1),yy,ink)
 for(let i=0;i<=10;i++)ln(tick(i/10),yy,tick(i/10),yy+(i%5?6:15),ink)
 ln(cx,yy-7,cx,center-75*s,col,2)
 txt((pos*dist).toFixed(1)+' px',cx,yy-27,wide?20:14,col,'center',mono,600)
 txt('0',tick(0),yy-14,12);if(Math.abs(cx-tick(1))>65)txt(dist,tick(1),yy-14,12)
 if(wide)txt('沿导轨拖动滑块，松手试弹',W*.064,H-18,13,ink,'left')
}
function pause(){playing=false;cancelAnimationFrame(frame);out('play','▶　回放')}
function step(now){
 t=lim((now-start)*pace,cropL,cropR);draw()
 if(t>=cropR)pause();else frame=requestAnimationFrame(step)
}
click('play',()=>{
 if(playing){pause();return}
 playing=true;let now=performance.now();start=now-cropL;out('play','Ⅱ　暂停');step(now)
})
{
 const single=direction=>{pause()
 let qq=direction<0?keys.slice().reverse():keys
 let k=qq.find(i=>direction*(i.t-t)>.001)
 t=(k||qq[0]).t;draw()}
 click('prevKey',()=>single(-1));click('nextKey',()=>single(1))
}
if(B)click('zoom',()=>{zoom=!zoom;pause();t=m.peakAt;out('zoom',zoom?'完整轨迹':'放大峰段');$('zoom').className=zoom?'selected':'';draw()})
if(!B)input('clockSlider',v=>{pause();t=v;draw()})
input('dist',n=>{dist=n;update()});input('tol',n=>{tol=n;update()})
function status(i){for(let j=0;j<3;j++)$('tab'+j).className=i===j?'active':''}
for(let i=0;i<3;i++)click('tab'+i,()=>{status(i);loadMotion(Trace.example(['fast','slow','jitter'][i]),$('tab'+i).textContent)})
$('open').onchange=async e=>{
 const f=e.target.files[0]
 if(!f)return
 try{
  if(f.size>1048576)throw Error('文件上限 1 MiB')
  loadMotion(Trace.fromCsv(await f.text()),f.name);status(-1)
 }catch(e){note(e.message)}e.target.value=''
}
for(let x of ['css','json'])click(x,()=>{let {css,keyframes,options}=Trace.animation(keys,dist,axis);save('motion.'+x,x==='css'?css:JSON.stringify({keyframes,options},null,2))})

function stash(){
 if(signal){historyList.push([source,points.map(a=>({t:a.t,x:a.y})),dist]);if(historyList.length>18)historyList.shift()}
 $('undo').disabled=!historyList.length
}
click('undo',()=>{
 if(!historyList.length)return
 let [name,data,D]=historyList.pop();signal=null;dist=D;$('dist').value=D;loadMotion(data,name);status(-1)
})
for(const k of ['machine','paper'])click(k,()=>{
 C=k==='machine';A=!C;$('slide').parentElement.hidden=A
 $('machine').className=C?'active':'';$('paper').className=A?'active':''
 guide();draw()
})
function guide(){out('hint',mode==='edit'?'在曲线上画出新的走势 · 首末位置固定':C?'横拖橙色滑块，松开试弹 · 下图拖动查看':'横拖图版逐帧查看 · 橙圈为导出关键帧')}
for(const k of ['view','edit'])click(k,()=>{mode=k;guide();for(const f of ['view','edit'])$(f).className=k===f?'active':''})
$('speed').onchange=e=>{pause();pace=+e.target.value}
$('axis').onchange=e=>{axis=e.target.value}
drag('stage',(x,y,w,h,st,start)=>{
 pause();t=lim((x-x0)/(x1-x0))*signal.duration
 if(mode==='edit'){
  if(start){stash();status(-1);source='手绘修正';out('source',source)}
  const v=lerp(min,max,lim((y1-y)/(y1-y0),-.1,1.1))
  let k=1;while(k<points.length-2&&Math.abs(points[k+1].t-t)<Math.abs(points[k].t-t))k++
  if(!st.k||k===st.k)points[k].y=v
  else for(let i=Math.min(st.k,k);i<=Math.max(st.k,k);i++)points[i].y=lerp(st.v,v,(i-st.k)/(k-st.k))
  st.k=k;st.v=v;m=Trace.metrics(points);update()
 }else draw()
},false,()=>{if(mode==='edit'){min=Math.min(-.03,...points.map(a=>a.y));max=Math.max(1.03,...points.map(a=>a.y));draw()}})
input('zeta',v=>out('damping',v.toFixed(2)));out('damping','0.34')
drag('slide',(x,y,w,h,st,start)=>{
 pause();held=lim((x-bounds.tick(0))/bounds.scale,0,max);draw()
},false,()=>{
 if(held===null)return
 let z=+$('zeta').value,omega=23,q=Math.sqrt(1-z*z),duration=Math.max(.51,6/(omega*z)),f=lim(held,0,1.6)
 held=null
 if(f<.05){draw();return}
 const curve=Array.from({length:121},(_,i)=>{
  const a=duration*i/120
  return {t:a*1000,x:i===120?1:1-Math.exp(-z*omega*a)*(Math.cos(q*omega*a)+z/q*Math.sin(q*omega*a))}
 })
 loadMotion(curve,'弹簧试算');dist=Math.round(lim(f*dist,10,300));$('dist').value=dist;update();status(-1);$('play').click()
})
click('csv',()=>save('motion.csv','time_ms,position\n'+points.map(p=>`${p.t},${p.y*dist}`).join('\n')))
const video=document.createElement('video'),cv=$('filmCanvas')
let ctrl,url,sample,rgb,point
$('clip').onclose=()=>{ctrl?.abort();if(url)URL.revokeObjectURL(url);video.removeAttribute('src');video.load();$('film').value=''}
click('closeClip',()=>$('clip').close())
async function chooseFrame(){
 point=null;out('color','');$('color').style.background='none'
 try{
  sample=await frameAt(video,cv,+$('first').value,ctrl.signal);out('msg','点选首帧中颜色独特的运动物体，片段长度 0.1 至 5 秒。')
 }catch(e){out('msg',e.message)}
}
$('film').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 pause();ctrl=new AbortController();$('clip').showModal();out('msg','正在读取视频…')
 try{
  url=URL.createObjectURL(f);video.muted=true;video.preload='auto';video.src=url;await eventOnce(video,'loadeddata',ctrl.signal)
  if(!Number.isFinite(video.duration)){const done=eventOnce(video,'seeked',ctrl.signal);video.currentTime=1e7;await done}
  if(!Number.isFinite(video.duration))throw Error('视频缺少时长信息，请换用可定位的文件。')
  let q=Math.min(1,640/video.videoWidth,400/video.videoHeight)
  cv.width=Math.round(video.videoWidth*q);cv.height=Math.round(video.videoHeight*q)
  $('first').step=$('end').step=.01;$('first').max=$('end').max=video.duration
  $('first').value=0;$('end').value=Math.min(video.duration,5)
  await chooseFrame()
 }catch(e){out('msg',e.message)}
}
$('first').onchange=chooseFrame
cv.onclick=e=>{
 if(!sample||$('track').disabled)return
 let r=cv.getBoundingClientRect(),x=Math.floor((e.clientX-r.x)*cv.width/r.width),y=Math.floor((e.clientY-r.y)*cv.height/r.height),i=4*(x+y*cv.width)
 point={x,y};rgb=Array.from(sample.data.slice(i,i+3))
 $('color').style.background=`rgb(${rgb})`;out('color','　　　')
 let c=cv.getContext('2d');c.putImageData(sample,0,0);c.strokeStyle='#ff6528';c.lineWidth=2;c.beginPath();c.arc(x,y,9,0,tau);c.stroke()
}
click('track',async()=>{
 if(!point)return out('msg','请先点选运动物体。')
 $('track').disabled=true
 try{
  const input=await trackClip(video,cv,{start:+$('first').value,end:+$('end').value,rate:+$('fps').value,color:rgb,point,tolerance:+$('delta').value,axis:$('vaxis').value},ctrl.signal,(p,n,N)=>out('msg',`跟踪色块　${n} / ${N}`))
  loadMotion(input,'视频跟踪');status(-1);axis=$('axis').value=$('vaxis').value;$('clip').close()
 }catch(e){out('msg',e.message);if(sample)cv.getContext('2d').putImageData(sample,0,0)}
 finally{$('track').disabled=false}
})
loadMotion(Trace.example('fast'),'快回弹');watch(draw)

