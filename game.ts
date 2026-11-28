'use strict';
type ShapeName = keyof typeof SHAPES;
type Matrix = number[][];
type Board = (ShapeName | null)[][];
interface Piece { type: ShapeName; m: Matrix; x: number; y: number }
type GameState = 'ready' | 'playing' | 'paused' | 'over';
type Action = 'left' | 'right' | 'down' | 'cw' | 'ccw' | 'drop' | 'hold' | 'pause';
declare const module: { exports: { Game: typeof Game; rotate: typeof rotate; SHAPES: typeof SHAPES } } | undefined;

const COLS=10, ROWS=20;
const SHAPES={I:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],O:[[1,1],[1,1]],T:[[0,1,0],[1,1,1],[0,0,0]],S:[[0,1,1],[1,1,0],[0,0,0]],Z:[[1,1,0],[0,1,1],[0,0,0]],J:[[1,0,0],[1,1,1],[0,0,0]],L:[[0,0,1],[1,1,1],[0,0,0]]};
const COLORS={I:'#69dfe5',O:'#f4d16f',T:'#bb9afa',S:'#91ddb1',Z:'#f28e99',J:'#7caaf2',L:'#f5ae78'};
const empty=(): Board=>Array.from({length:ROWS},()=>Array(COLS).fill(null));
const copy=(m: Matrix): Matrix=>m.map(row=>row.slice());
function rotate(m: Matrix,dir: number): Matrix{return m.map((row,y)=>row.map((_,x)=>dir===1?m[m.length-1-x][y]:m[x][m.length-1-y]));}
class Game{
 declare random: () => number;
 declare board: Board;
 declare bag: ShapeName[];
 declare queue: ShapeName[];
 declare score: number;
 declare lines: number;
 declare level: number;
 declare held: ShapeName | null;
 declare canHold: boolean;
 declare over: boolean;
 declare piece: Piece;
 constructor(random=Math.random){this.random=random;this.reset()}
 reset(){this.board=empty();this.bag=[];this.queue=[this.take(),this.take(),this.take()];this.score=0;this.lines=0;this.level=1;this.held=null;this.canHold=true;this.over=false;this.spawn()}
 take(){if(!this.bag.length){this.bag=Object.keys(SHAPES) as ShapeName[];for(let i=this.bag.length-1;i>0;i--){let j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]]}}return this.bag.pop()!}
 spawn(type?: ShapeName){type=type||this.queue.shift()!;if(this.queue.length<3)this.queue.push(this.take());this.piece={type,m:copy(SHAPES[type]),x:3,y:0};if(this.collides(this.piece))this.over=true}
 collides(p: Piece): boolean{return p.m.some((row,y)=>row.some((v,x)=>v&&(p.x+x<0||p.x+x>=COLS||p.y+y>=ROWS||(p.y+y>=0&&this.board[p.y+y][p.x+x]))))}
 move(dx: number,dy: number): boolean{let p={...this.piece,x:this.piece.x+dx,y:this.piece.y+dy};if(this.collides(p))return false;this.piece=p;return true}
 turn(dir: number): boolean{let m=rotate(this.piece.m,dir);for(const [dx,dy] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1]]){let p={...this.piece,m,x:this.piece.x+dx,y:this.piece.y+dy};if(!this.collides(p)){this.piece=p;return true}}return false}
 lock(){let p=this.piece;p.m.forEach((row,y)=>row.forEach((v,x)=>{if(v&&p.y+y>=0)this.board[p.y+y][p.x+x]=p.type}));let n=0;this.board=this.board.filter(row=>{if(row.every(Boolean)){n++;return false}return true});while(this.board.length<ROWS)this.board.unshift(Array(COLS).fill(null));this.score+=([0,100,300,500,800][n]||0)*this.level;this.lines+=n;this.level=1+Math.floor(this.lines/10);this.canHold=true;this.spawn()}
 step(){if(!this.move(0,1))this.lock()}
 drop(){let n=0;while(this.move(0,1))n++;this.score+=n*2;this.lock()}
 hold(){if(!this.canHold)return;let old=this.held;this.held=this.piece.type;this.spawn(old||undefined);this.canHold=false}
 ghost(){let p={...this.piece};while(!this.collides({...p,y:p.y+1}))p.y++;return p}
}
if(typeof module!=='undefined')module.exports={Game,rotate,SHAPES};
if(typeof document!=='undefined'){
 const $=(id: string): HTMLElement=>{
  const element=document.getElementById(id);
  if(!element)throw new Error('Missing game element: '+id);
  return element;
 };
 function canvasContext(id: string): CanvasRenderingContext2D {
  const canvas=$(id);
  if(!(canvas instanceof HTMLCanvasElement))throw new Error('Expected canvas: '+id);
  const context=canvas.getContext('2d');
  if(!context)throw new Error('Canvas 2D is unavailable: '+id);
  return context;
 }
 const ctx=canvasContext('board'),next=canvasContext('next'),hold=canvasContext('hold');
 let game=new Game(),state: GameState='ready',last=0,elapsed=0,best=0;try{best=Number(localStorage.stacklightBest)||0}catch(e){};
 function tile(c: CanvasRenderingContext2D,x: number,y: number,size: number,color: string,ghost=false){c.fillStyle=ghost?'#ffffff12':color;c.strokeStyle=ghost?color:'#ffffff50';c.lineWidth=ghost?1:1.5;c.beginPath();c.roundRect(x*size+2,y*size+2,size-4,size-4,3);c.fill();c.stroke();if(!ghost){c.fillStyle='#ffffff33';c.fillRect(x*size+5,y*size+5,size-10,2)}}
 function piece(c: CanvasRenderingContext2D,p: Piece,size: number,ghost=false){p.m.forEach((row,y)=>row.forEach((v,x)=>{if(v&&p.y+y>=0)tile(c,p.x+x,p.y+y,size,COLORS[p.type],ghost)}))}
 function preview(c: CanvasRenderingContext2D,type: ShapeName | null){c.clearRect(0,0,100,100);if(!type)return;let m=SHAPES[type],coords: [number, number][]=[];m.forEach((r,y)=>r.forEach((v,x)=>{if(v)coords.push([x,y])}));let minX=Math.min(...coords.map(p=>p[0])),maxX=Math.max(...coords.map(p=>p[0])),minY=Math.min(...coords.map(p=>p[1])),maxY=Math.max(...coords.map(p=>p[1]));c.save();c.translate((100-(maxX-minX+1)*20)/2-minX*20,(100-(maxY-minY+1)*20)/2-minY*20);piece(c,{type,m,x:0,y:0},20);c.restore()}
 function render(){ctx.clearRect(0,0,300,600);ctx.strokeStyle='#ffffff0b';ctx.lineWidth=1;for(let x=0;x<=10;x++){ctx.beginPath();ctx.moveTo(x*30,0);ctx.lineTo(x*30,600);ctx.stroke()}for(let y=0;y<=20;y++){ctx.beginPath();ctx.moveTo(0,y*30);ctx.lineTo(300,y*30);ctx.stroke()}game.board.forEach((row,y)=>row.forEach((v,x)=>{if(v)tile(ctx,x,y,30,COLORS[v])}));if(!game.over){piece(ctx,game.ghost(),30,true);piece(ctx,game.piece,30)}preview(next,game.queue[0]);preview(hold,game.held);$('score').textContent=game.score.toLocaleString();$('lines').textContent=String(game.lines);$('level').textContent=String(game.level);$('best').textContent=best.toLocaleString()}
 function overlay(title: string,text: string,button: string){$('overlay').classList.remove('hidden');$('overlay').querySelector('h2')!.innerHTML=title;$('overlay').querySelector('p')!.textContent=text;$('start').innerHTML=button+' <span>â†—</span>'}
 function end(){state='over';if(game.score>best){best=game.score;try{localStorage.stacklightBest=best}catch(e){}}overlay('Nice stacking.','You scored '+game.score.toLocaleString()+' points. Ready for another round?','PLAY AGAIN')}
 function pause(){if(state==='playing'){state='paused';overlay('Take a breath.','Your game is paused.','RESUME')}else if(state==='paused'){state='playing';$('overlay').classList.add('hidden');last=0}}
 function action(a: Action){if(a==='pause'){pause();return}if(state!=='playing')return;switch(a){case'left':game.move(-1,0);break;case'right':game.move(1,0);break;case'down':if(game.move(0,1))game.score++;else game.lock();break;case'cw':game.turn(1);break;case'ccw':game.turn(-1);break;case'drop':game.drop();break;case'hold':game.hold()}if(game.over)end();render()}
 $('start').addEventListener('click',()=>{if(state!=='paused')game.reset();state='playing';elapsed=0;last=0;$('overlay').classList.add('hidden');render()});$('pause').addEventListener('click',pause);
 const keys: Partial<Record<string,Action>>={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'cw',x:'cw',X:'cw',z:'ccw',Z:'ccw',' ':'drop',c:'hold',C:'hold',p:'pause',P:'pause'};document.addEventListener('keydown',e=>{let a=keys[e.key];if(!a)return;e.preventDefault();if(e.repeat&&['drop','hold','pause','cw','ccw'].includes(a))return;action(a)});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pause()});
 function isAction(value: string | undefined): value is Action {
  return value!==undefined && ['left','right','down','cw','ccw','drop','hold','pause'].includes(value);
 }
 document.querySelectorAll<HTMLElement>('[data-action]').forEach(b=>{
  const control=b.dataset.action;
  if(!isAction(control))return;
  let timer: number | undefined,repeat: number | undefined;
  b.addEventListener('pointerdown',e=>{
   e.preventDefault();b.setPointerCapture(e.pointerId);action(control);
   if(['left','right','down'].includes(control))timer=window.setTimeout(()=>{repeat=window.setInterval(()=>action(control),80)},250);
  });
  function stop(){window.clearTimeout(timer);window.clearInterval(repeat)}
  b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);
  b.addEventListener('click',e=>{if(e.detail===0)action(control)});
 });
 function loop(t: number){if(state==='playing'){if(last)elapsed+=Math.min(t-last,100);if(elapsed>=Math.max(80,800*Math.pow(.82,game.level-1))){game.step();elapsed=0;if(game.over)end();render()}}last=t;requestAnimationFrame(loop)}render();requestAnimationFrame(loop)
}
