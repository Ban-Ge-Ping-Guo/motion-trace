'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../trace');
const {locate}=require('../tracker');

test('12% overshoot on a 50 px target still reaches 56 px at 180 ms',()=>{
  const {points}=T.progress(T.example('fast'));
  const m=T.metrics(points);
  assert.equal(m.cross,140);
  assert.equal(m.peakAt,180);
  assert.ok(Math.abs(m.overshoot-.12)<1e-6);
  const {keys,error}=T.simplify(points,.006);
  assert.ok(error<=.006+1e-10);
  const data=T.animation(keys,50);
  assert.ok(data.keyframes.some(k=>k.transform==='translateX(56px)'&&k.offset===180/540));
  assert.match(data.css,/540ms linear both/);
});
test('preserve extrema, plateau and reverse-axis movement',()=>{
  const samples=T.fromCsv('time_ms,position\n10,50\n15,0\n20,-50\n30,-50\n50,0');
  const {points}=T.progress(samples);
  const {keys}=T.simplify(points,.15);
  assert.deepEqual(keys.map(k=>k.y),[0,2,2,1]);
  assert.equal(T.metrics(points).settled,null);
  assert.match(T.animation(keys,-50,'Y').css,/translateY\(-100px\)/);
});
test('invalid timestamps and stationary clips are rejected',()=>{
  for (const s of ['0,1','0,1\n0,3\n4,5','0,1\n1,\n2,4','0,1\n1,2\n3,1'])assert.throws(()=>T.fromCsv(s));
  assert.throws(()=>T.animation([],0));
});
test('jitter cannot certify a full 60 ms tail',()=>{
  const m=t=>T.metrics(T.progress(T.example(t)).points);
  assert.ok(m('slow').settled>0);
  assert.equal(m('jitter').settled,null);
});
test('track the selected connected component, not a same-color distractor',()=>{
  function image(offset) {
    const w=100,h=60,data=new Uint8ClampedArray(w*h*4);
    for(const [a,b] of [[offset,10],[55,42]]) {
      for(let y=b;y<b+5;y++)for(let x=a;x<a+9;x++)data[(y*w+x)*4]=222;
    }
    return {data,width:w,height:h};
  }
  const first=locate(image(4),[220,0,0],{x:5,y:12},5);
  assert.equal(first.x,8);assert.equal(first.area,45);
  assert.equal(locate(image(17),[220,0,0],first,5).x,21);
  assert.throws(()=>locate(image(80),[220,0,0],first,5));
  assert.throws(()=>locate(image(17),[0,0,0],{x:0,y:0},5));
});

test('minimum interval survives subtraction of decimal timestamps',()=>{
  assert.equal(T.fromCsv('600,0\n600.0001,1\n640,2').length,3);
  for(const t of ['600','600.00009','599.99'])
    assert.throws(()=>T.fromCsv('600,0\n'+t+',1\n640,2'));
});
