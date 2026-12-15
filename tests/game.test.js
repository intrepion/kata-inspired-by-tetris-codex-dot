const assert=require('node:assert/strict');const {Game,rotate}=require('../game.js');
let g=new Game(()=>0);assert.equal(new Set([g.piece.type,...g.queue,...g.bag]).size,7);let m=[[1,2],[3,4]];assert.deepEqual(rotate(rotate(m,1),-1),m);while(g.move(-1,0)){}assert.equal(g.move(-1,0),false);let original=g.piece.type;g.hold();assert.equal(g.held,original);let held=g.held;g.hold();assert.equal(g.held,held);g.board=Array.from({length:20},()=>Array(10).fill(null));g.board[19]=Array(10).fill('I');g.piece={type:'O',m:[[1,1],[1,1]],x:4,y:16};g.lock();assert.equal(g.lines,1);assert.equal(g.score,100);g.reset();g.drop();assert(g.score>0);assert(g.board.some(r=>r.some(Boolean)));console.log('game mechanics passed');

const {test}=require('node:test');
test('hold swaps an existing piece without consuming the queue',()=>{
  const game=new Game(()=>0);
  const first=game.piece.type;
  game.hold();game.drop();
  const returned=game.piece.type;
  const queued=[...game.queue];
  game.hold();
  assert.equal(game.piece.type,first);
  assert.equal(game.held,returned);
  assert.deepEqual(game.queue,queued);
});

test('gravity locks a grounded piece; a fully blocked turn leaves it unchanged',()=>{
  const game=new Game(()=>0);
  const ghost=game.ghost();
  game.piece=ghost;
  game.step();
  assert.ok(game.board.some(row=>row.includes(ghost.type)));
  game.piece={type:'I',m:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],x:3,y:8};
  game.board=game.board.map(row=>row.map(()=> 'O'));
  const piece=game.piece;
  assert.equal(game.turn(1),false);
  assert.equal(game.piece,piece);
});
