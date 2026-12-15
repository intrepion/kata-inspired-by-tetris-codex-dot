const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {join}=require('node:path');

test('Stacklight handles focus loss, touch repeats, game over and restart',()=>{
 const handlers=new Map(), timers=new Map();
 let nextTimer=0, frame, draws=0;
 const canvasContext=new Proxy({}, {get:(target,key)=>target[key]??(()=>{draws++})});
 class Canvas {getContext(){return canvasContext;}}
 const elt=(name,obj={})=>Object.assign(obj,{
  classList:{hidden:false,add(x){if(x==='hidden')this.hidden=true;},remove(x){if(x==='hidden')this.hidden=false;}},
  addEventListener(type,fn){handlers.set(name+':'+type,fn);},
  setPointerCapture(){},
 });
 const elems=Object.fromEntries(['start','pause','overlay','score','lines','level','best'].map(name=>[name,elt(name)]));
 for(const name of ['board','next','hold'])elems[name]=elt(name,new Canvas());
 const h2={},p={};elems.overlay.querySelector=tag=>tag==='h2'?h2:p;
 const controls=['left','right','down','drop','hold','pause','cw','ccw','unknown',undefined].map(name=>elt("touch-"+name,{dataset:{action:name}}));
 const document={hidden:false,getElementById:id=>elems[id],querySelectorAll:()=>controls,addEventListener:(type,fn)=>handlers.set(type,fn)};
 const window={setTimeout:f=>{timers.set(++nextTimer,f);return nextTimer;},setInterval:f=>{timers.set(++nextTimer,f);return nextTimer;},clearTimeout:id=>timers.delete(id),clearInterval:id=>timers.delete(id)};
 const deterministicMath=Object.create(Math);deterministicMath.random=()=>0;const localStorage={stacklightBest:32};const exported={};const code=fs.readFileSync(join(__dirname,'game.js'),'utf8');
 const launch=()=>vm.runInNewContext(code,{document,window,Math:deterministicMath,localStorage,module:exported,HTMLCanvasElement:Canvas,requestAnimationFrame:fn=>{frame=fn;}},{filename:join(__dirname,'game.js')});
 launch();
 assert.ok(draws>0);assert.equal(elems.best.textContent,'32');
 const fire=(k,props={})=>{let prevented=0;handlers.get(k)({preventDefault(){prevented++;},...props});return prevented;};
 const key=(key,repeat=false)=>fire('keydown',{key,repeat});
 assert.equal(key('a'),0);
 fire('pause:click');assert.equal(elems.overlay.classList.hidden,false);
 assert.equal(handlers.has('touch-unknown:pointerdown'),false);
 assert.equal(handlers.has('touch-undefined:pointerdown'),false);
 fire('start:click');assert.equal(elems.overlay.classList.hidden,true);
 assert.equal(key(' '),1);const afterDrop=Number(elems.score.textContent);assert.ok(afterDrop>0);
 key(' ',true);assert.equal(Number(elems.score.textContent),afterDrop);
 document.hidden=true;fire('visibilitychange');assert.equal(h2.innerHTML,'Take a breath.');
 key('ArrowDown');assert.equal(Number(elems.score.textContent),afterDrop);
 fire('start:click');assert.equal(elems.overlay.classList.hidden,true);
 for(const k of ['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','z','c'])assert.equal(key(k),1);
 fire('touch-hold:pointerdown',{pointerId:8});assert.equal(timers.size,0);
 fire('touch-left:pointerdown',{pointerId:1});
 assert.equal(timers.size,1);fire('touch-left:pointercancel');assert.equal(timers.size,0);
 fire('pause:click');assert.equal(elems.overlay.classList.hidden,false);
 fire('pause:click');assert.equal(elems.overlay.classList.hidden,true);
 fire('touch-down:pointerdown',{pointerId:2});
 const begin=timers.entries().next().value;
 timers.delete(begin[0]);begin[1]();
 assert.equal(timers.size,1);
 const beforeRepeat=Number(elems.score.textContent);
 timers.values().next().value();
 assert.equal(Number(elems.score.textContent),beforeRepeat+1);
 fire('touch-down:lostpointercapture');
 assert.equal(timers.size,0);
 document.hidden=false;
 fire('visibilitychange');
 assert.equal(elems.overlay.classList.hidden,true);
 const beforeSynthetic=Number(elems.score.textContent);
 fire('touch-drop:click',{detail:1});
 assert.equal(Number(elems.score.textContent),beforeSynthetic);
 fire('touch-pause:click',{detail:0});
 assert.equal(elems.overlay.classList.hidden,false);
 fire('touch-pause:click',{detail:0});
 assert.equal(elems.overlay.classList.hidden,true);
 const beforeAccessibleDrop=Number(elems.score.textContent);
 fire('touch-drop:click',{detail:0});
 assert.ok(Number(elems.score.textContent)>beforeAccessibleDrop);
 for(let i=0;i<45&&elems.overlay.classList.hidden;i++)key(' ');
 assert.equal(h2.innerHTML,'Nice stacking.');
 assert.match(p.textContent,/You scored/);
 assert.ok(localStorage.stacklightBest>32);
 fire('start:click');
 assert.equal(elems.score.textContent,'0');
 assert.equal(elems.overlay.classList.hidden,true);
 frame(100);
 const beforeGravity=draws;
 for(let at=200;at<=1000;at+=100)frame(at);
 assert.ok(draws>beforeGravity,'elapsed gravity redraws the falling piece');
 // Replay with a high prior record: gravity ends a packed board without
 // overwriting the record, and blocked soft-drop locks rather than scoring.
 localStorage.stacklightBest=999999;
 launch();fire('start:click');
 const proto=exported.exports.Game.prototype;
 const step=proto.step;
 proto.step=function(){
  this.board=Array.from({length:20},(_,y)=>Array(10).fill(y===0||y===18?'O':null));
  this.board[0][0]=null;this.board[18][0]=null;
  this.piece={type:'O',m:[[1,1],[1,1]],x:4,y:16};
  step.call(this);
 };
 frame(100);
 for(let at=200;at<=1000;at+=100)frame(at);
 assert.equal(h2.innerHTML,'Nice stacking.');
 assert.equal(localStorage.stacklightBest,999999);
 proto.step=step;
 fire('start:click');
 const move=proto.move;
 let softDrops=0;
 proto.move=function(dx,dy){const ok=move.call(this,dx,dy);if(dy===1&&!ok)softDrops++;return ok;};
 for(let i=0;i<30;i++)key('ArrowDown');
 proto.move=move;
 assert.ok(softDrops>0,'soft drop eventually locks the piece');

 const canvas=elems.board;
 delete elems.board;
 assert.throws(launch,/Missing game element: board/);
 elems.board={};
 assert.throws(launch,/Expected canvas: board/);
 elems.board=canvas;
 canvas.getContext=()=>null;
 assert.throws(launch,/Canvas 2D is unavailable: board/);
 delete canvas.getContext;
 delete localStorage.stacklightBest;
 launch();
 assert.equal(elems.best.textContent,'0');
 assert.equal(typeof frame,'function');
});
