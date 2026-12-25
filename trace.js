'use strict';
const Trace = (() => {
  function validate(samples) {
    if (!Array.isArray(samples)||samples.length<3||samples.length>5000) throw Error('需要 3 至 5,000 个采样点。');
    samples.forEach((p,i)=>{
      if (!Number.isFinite(p.t)||!Number.isFinite(p.x)||Math.abs(p.x)>1e8||
          p.t<0||p.t>1e9||(i && (p.t<=samples[i-1].t ||
          p.t-samples[i-1].t+Number.EPSILON*Math.max(1,p.t)<.0001)))
        throw Error('第 '+(i+1)+' 个数据点无效。时间须非负、严格递增，间隔至少 0.0001 ms。');
    });
    const duration=samples.at(-1).t-samples[0].t;
    if (duration<1||duration>60000) throw Error('片段长度须介于 1 ms 与 60 秒。');
    const span=samples.at(-1).x-samples[0].x;
    if (Math.abs(span)<1e-6) throw Error('首末位置太接近，无法按位移归一化。请重新裁选片段。');
    return {duration,span};
  }

  function fromCsv(text) {
    const rows=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
    if (/^(time_ms|t_ms|ms)\s*,\s*(position|x|y|position_px)$/i.test(rows[0])) rows.shift();
    const samples=rows.map((line,i)=>{
      const cols=line.split(',').map(x=>x.trim());
      if (cols.length!==2||cols.some(x=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x)))
        throw Error('第 '+(i+1)+' 行应为时间毫秒、位置两列数字。');
      return {t:Number(cols[0]), x:Number(cols[1])};
    });
    validate(samples);
    return samples;
  }

  function progress(samples) {
    const {span,duration}=validate(samples);
    const points=samples.map(p=>({t:p.t-samples[0].t,y:(p.x-samples[0].x)/span||0}));
    if(points.some(p=>Math.abs(p.y)>50)) throw Error('位移归一后超出 50 倍行程，检查起止点。');
    return {points,span,duration};
  }

  function interpolate(a,b,t) {
    return a.y+(b.y-a.y)*(t-a.t)/(b.t-a.t);
  }

  // Preserve peaks and flat turning points. Split at the worst time-aligned error.
  function simplify(points, tolerance) {
    if(!Number.isFinite(tolerance)||tolerance<0||tolerance>.2) throw Error('误差限无效。');
    const last=points.length-1, required=[0];
    for(let i=1;i<last;i++) {
      const left=points[i].y-points[i-1].y, right=points[i+1].y-points[i].y;
      if(left*right<=0&&(left||right))required.push(i);
    }
    required.push(last);
    const keep=new Set(required), pending=required.slice(1).map((x,i)=>[required[i],x]);
    while(pending.length) {
      const [a,b]=pending.pop();
      let worst=tolerance,index=-1;
      for(let i=a+1;i<b;i++) {
        const error=Math.abs(interpolate(points[a],points[b],points[i].t)-points[i].y);
        if(error>worst+1e-12) {worst=error;index=i}
      }
      if(index!==-1) {
        keep.add(index);
        pending.push([a,index],[index,b]);
      }
    }
    const keys=points.filter((_,i)=>keep.has(i));
    let error=0,j=1;
    for(const p of points) {
      while(j<keys.length-1&&p.t>keys[j].t) j++;
      error=Math.max(error,Math.abs(interpolate(keys[j-1],keys[j],p.t)-p.y));
    }
    return {keys,error};
  }

  function metrics(points) {
    let peak=points[0],cross=null,settled=0;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i];
      if (b.y>peak.y) peak=b;
      if (cross===null&&a.y<1&&b.y>=1) cross=a.t+(1-a.y)*(b.t-a.t)/(b.y-a.y);
      if (Math.abs(b.y-1)>.020000000001) settled=b.t;
      else if (Math.abs(a.y-1)>.020000000001) {
        const edge=a.y>1?1.02:.98;
        settled=a.t+(edge-a.y)*(b.t-a.t)/(b.y-a.y);
      }
    }
    if(points.at(-1).t-settled<60) settled=null;
    return {peakAt:peak.t,overshoot:peak.y-1,cross,settled};
  }

  function animation(keys, distance, axis='X') {
    if(!Number.isFinite(distance)||distance===0||Math.abs(distance)>3000||!['X','Y'].includes(axis))
      throw Error('请设置 −3000 至 3000 px 的非零目标位移。');
    const duration=keys.at(-1).t;
    const keyframes=keys.map(k=>({
      offset:k.t/duration, transform:'translate'+axis+'('+Number((k.y*distance).toFixed(6))+'px)'
    }));
    const css=['@keyframes traced-motion {',...keyframes.map(k=>
      '  '+Number((100*k.offset).toFixed(9))+'% { transform: '+k.transform+'; }'),
      '}','.traced-motion { animation: traced-motion '+Number(duration.toFixed(6))+'ms linear both; }',
      '@media (prefers-reduced-motion: reduce) {',
      '  .traced-motion { animation: none; transform: '+keyframes.at(-1).transform+'; }','}'].join('\n');
    return {css,keyframes,options:{duration,easing:'linear',fill:'both'}};
  }

  // Explicit samples rather than a physics model; the fast example peaks at 180 ms.
  function example(type) {
    const anchors=type==='slow'?[[0,0],[140,42],[340,96],[460,107],[650,98],[850,100],[970,100]]:
      [[0,0],[40,17],[90,61],[140,100],[180,112],[230,104],[280,97],[335,99],[380,101],[420,100],[540,100]];
    if (type==='jitter') anchors.splice(-1,1,[440,102.8],[460,98.1],[480,101.6],[500,97.5],[520,100],[540,100]);
    const samples=[{t:0,x:0}];
    for(let i=1;i<anchors.length;i++) {
      const [a,x]=anchors[i-1],[b,y]=anchors[i];
      const steps=Math.ceil((b-a)/10);
      for(let k=1;k<=steps;k++) {
        const u=k/steps;
        samples.push({t:a+(b-a)*u,x:x+(y-x)*u*u*(3-2*u)});
      }
    }
    return samples;
  }
  return {fromCsv,progress,simplify,metrics,animation,example};
})();
if (typeof module!=='undefined') module.exports=Trace;
