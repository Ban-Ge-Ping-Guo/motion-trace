'use strict';
function eventOnce(video,event,signal) {
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>fail('等待视频超时，试用较短的 WebM 文件。'),8000);
    const cleanup=()=>{
      clearTimeout(timeout);
      signal.removeEventListener('abort',abort);
      video.removeEventListener('error',error);
      video.removeEventListener(event,ready);
    };
    function ready(){cleanup();resolve()}
    function fail(message){cleanup();reject(Error(message))}
    function abort(){fail('已取消')}
    function error(){fail('此浏览器不能解码该视频。请尝试 WebM 或兼容的 MP4。')}
    if(signal.aborted) return abort();
    signal.addEventListener('abort',abort);
    video.addEventListener('error',error);
    video.addEventListener(event,ready);
  });
}

async function frameAt(video,canvas,time,signal) {
  if(signal.aborted) throw Error('已取消');
  if (Math.abs(video.currentTime-time)>1e-6||video.seeking) {
    const done=eventOnce(video,'seeked',signal);
    video.currentTime=time;
    await done;
  }
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  return ctx.getImageData(0,0,canvas.width,canvas.height);
}
async function trackClip(video,canvas,config,signal,onStep) {
  const {start,end,rate,color,point,tolerance,axis}=config;
  // Decimal timestamps such as 0.3 - 0.2 can round just below 100 ms.
  const timeEpsilon=4*Number.EPSILON*Math.max(1,start,end);
  if(![start,end,rate,tolerance].every(Number.isFinite)||start<0||end-start<.1-timeEpsilon||end-start>5.000001||
     end>video.duration+.001||![15,30,60].includes(rate))throw Error('片段须在视频内，长度 0.1 至 5 秒。');
  const count=Math.max(2,Math.round((end-start)*rate));
  const samples=[];
  let position=point;
  for(let i=0;i<=count;i++) {
    const t=start+(end-start)*i/count;
    const image=await frameAt(video,canvas,t,signal);
    if (signal.aborted) throw Error('已取消');
    try {
      position=Tracker.locate(image,color,position,tolerance,axis);
    } catch (err) {
      throw Error(t.toFixed(3)+' s · '+err.message);
    }
    const x=axis==='X'?position.x*video.videoWidth/canvas.width:position.y*video.videoHeight/canvas.height;
    samples.push({t:(t-start)*1000,x});
    onStep(position,i+1,count+1);
  }
  return samples;
}
