'use strict';
function plotTrace(svg,points,keys) {
  const width=svg.clientWidth,height=svg.clientHeight;
  if (width<120||height<70) return;
  const max=Math.max(1.1,...points.map(p=>p.y))+.07,min=Math.min(-.05,...points.map(p=>p.y))-.04;
  const duration=points.at(-1).t,pad=width<400?41:48,right=width-12;
  const x=t=>pad+(right-pad)*t/duration;
  const y=v=>12+(height-43)*(max-v)/(max-min);
  const line=ps=>ps.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(2)+' '+y(p.y).toFixed(2)).join('');
  let markup='<g fill="#6e6786" font-size="12">';
  const ticks=[0,.5,1];
  if(max>1.33)ticks.push(Number((max-.08).toFixed(2)));
  if(min<-.3)ticks.push(Number((min+.05).toFixed(2)));
  for(const v of ticks){
    markup+='<text x="'+(pad-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+Math.round(v*100)+'%</text>'+
      '<path d="M'+pad+' '+y(v)+'H'+right+'" stroke="'+(v===1?'#968db3':'#ddd8ec')+'" stroke-dasharray="5 4"/>';
  }
  for(let i=0;i<=4;i++){
    const t=duration*i/4,u=x(t);
    const label=Number(t.toFixed(duration<10?2:0))+(i===4?' ms':'');
    markup+='<path d="M'+u+' 9V'+(height-27)+'" stroke="#eeeaf5"/>'+
      '<text x="'+(i===4?width-1:u)+'" y="'+(height-6)+'" text-anchor="'+(i===4?'end':'middle')+'">'+label+'</text>';
  }
  markup+='</g><path d="'+line(points)+'L'+right+' '+y(0)+'H'+pad+'Z" fill="#7253d8" opacity=".075"/>'+
    '<path d="'+line(points)+'" fill="none" stroke="#5e42c6" stroke-width="2.6"/>'+
    '<path d="'+line(keys)+'" fill="none" stroke="#d65c2c" stroke-width="1" stroke-dasharray="3 4"/>';
  svg.innerHTML=markup+keys.map(p=>'<circle cx="'+x(p.t)+'" cy="'+y(p.y)+'" r="'+
    (keys.length>100?1.6:3.5)+'" fill="#ed7438" stroke="#fff" stroke-width=".9"/>').join('');
}
