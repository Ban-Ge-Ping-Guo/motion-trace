'use strict';
// Four-connected color blobs. The first frame requires the clicked component itself.
const Tracker = (() => {
  function locate(image,color,previous,threshold,axis='X') {
    const {data,width:w,height:h}=image;
    const ok=new Uint8Array(w*h);
    for(let i=0;i<w*h;i++){
      const r=data[i*4]-color[0],g=data[i*4+1]-color[1],b=data[i*4+2]-color[2];
      ok[i]=Number(r*r+g*g+b*b<=threshold*threshold);
    }
    const queue=new Int32Array(w*h);
    let winner=null,loss=Infinity,tail;
    function append(p) {
      if (ok[p]) {ok[p]=0;queue[tail++]=p}
    }
    for(let i=0;i<w*h;i++) {
      if (!ok[i]) continue;
      let sx=0,sy=0,hit=false;
      tail=0;append(i);
      for(let j=0;j<tail;j++){
        const p=queue[j],x=p%w,y=Math.floor(p/w);
        sx+=x;sy+=y;
        if (x===previous.x&&y===previous.y) hit=true;
        if (x>0) append(p-1);
        if (x+1<w) append(p+1);
        if (y>0) append(p-w);
        if (y+1<h) append(p+w);
      }
      if (tail<6||tail>w*h*.48) continue;
      const x=sx/tail,y=sy/tail,dx=x-previous.x,dy=y-previous.y;
      if (!previous.area) {
        if (hit) return {x,y,area:tail};
        continue;
      }
      const ratio=tail/previous.area;
      const [along,across,length,breadth]=axis==='X'?[dx,dy,w,h]:[dy,dx,h,w];
      if (ratio<.4||ratio>2.5||Math.abs(along)>.4*length||Math.abs(across)>.15*breadth) continue;
      const score=Math.hypot(along,3*across)+Math.abs(Math.log(ratio))*length*.13;
      if (score<loss) {loss=score;winner={x,y,area:tail}}
    }
    if (!winner) throw Error('目标丢失或太小。请点选纯色条内部，调整色差或缩短片段。');
    return winner;
  }
  return {locate};
})();
if (typeof module!=='undefined') module.exports=Tracker;
