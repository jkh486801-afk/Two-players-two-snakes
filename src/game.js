const canvas=document.getElementById("game");
const ctx=canvas.getContext("2d");
const roundEl=document.getElementById("round");
const stageEl=document.getElementById("stage");
const p1ScoreEl=document.getElementById("p1Score");
const p2ScoreEl=document.getElementById("p2Score");
const messageEl=document.getElementById("message");
const timerEl=document.getElementById("timer");
const startBtn=document.getElementById("startBtn");
const singleBtn=document.getElementById("singleBtn");
const multiBtn=document.getElementById("multiBtn");
const modeLabel=document.getElementById("modeLabel");
const overlay=document.getElementById("overlay");

const strawberryImg=new Image();
strawberryImg.src="assets/strawberry.png";
let strawberryReady=false;
strawberryImg.onload=function(){strawberryReady=true};

const snakeImg=new Image();
let snakeReady=false;
snakeImg.onload=function(){snakeReady=true};
snakeImg.onerror=function(){snakeImg.src="src/snake.png"};
snakeImg.src="src/snake 2.png";

const turnLeftImg=new Image();
let turnLeftReady=false;
turnLeftImg.onload=function(){turnLeftReady=true};
turnLeftImg.src="src/snake taking left turn.png";

const turnRightImg=new Image();
let turnRightReady=false;
turnRightImg.onload=function(){turnRightReady=true};
turnRightImg.src="src/snake taking right turn.png";

const headImg=new Image();
let headReady=false;
headImg.onload=function(){headReady=true};
headImg.src="src/snake head.png";

const bodyImg=new Image();
let bodyReady=false;
bodyImg.onload=function(){bodyReady=true};
bodyImg.src="src/snake body.png";

const mazeImg=new Image();
let mazeReady=false;
mazeImg.onload=function(){mazeReady=true};
mazeImg.src="src/Maze.png";

const powerImg=new Image();
let powerReady=false;
powerImg.onload=function(){powerReady=true};
powerImg.src="src/power pellets.png";

const bgImg=new Image();
let bgReady=false;
bgImg.onload=function(){bgReady=true};
bgImg.src="src/background.png";

let W=40;
let H=30;
let CELL=20;

canvas.width=W*CELL;
canvas.height=H*CELL;

let round=1;
let stage=1;
let p1Score=0;
let p2Score=0;
let running=false;
let ended=false;
let p1Wins=0;
let p2Wins=0;

let tickRate=140;
let lastTime=0;
let acc=0;
let stage3Deadline=null;

// NEW: longer visible time for the turning head sprite
const TURN_DURATION = 900; // milliseconds

const dirs={
  up:{x:0,y:-1},
  down:{x:0,y:1},
  left:{x:-1,y:0},
  right:{x:1,y:0}
};

function randInt(a,b){return Math.floor(Math.random()*(b-a+1))+a}
function eq(a,b){return a.x===b.x&&a.y===b.y}
function inBounds(p){return p.x>=0&&p.y>=0&&p.x<W&&p.y<H}
function contains(list,p){for(let i=0;i<list.length;i++){if(eq(list[i],p))return true}return false}

function freeCell(){
  let p;
  do{
    p={x:randInt(1,W-2),y:randInt(1,H-2)}
  }while(!(walkable&&walkable[p.y*W+p.x])||contains(pellets,p)||contains(strawberries,p));
  return p
}

function colorRect(x,y,c){
  ctx.fillStyle=c;
  ctx.fillRect(x*CELL,y*CELL,CELL,CELL)
}
function drawCircle(x,y,c){
  ctx.fillStyle=c;
  ctx.beginPath();
  ctx.arc(x*CELL+CELL/2,y*CELL+CELL/2,CELL*0.4,0,Math.PI*2);
  ctx.fill()
}
function drawItemImage(x,y,img){
  ctx.drawImage(img,x*CELL,y*CELL,CELL,CELL)
}
function drawPowerPellet(x,y,img){
  const sz=Math.min(img.width,img.height);
  const pad=Math.floor(sz*0.08);
  const sw=sz-2*pad;
  const scale=1.35;
  const ds=CELL*scale;
  const dx=x*CELL+(CELL-ds)/2;
  const dy=y*CELL+(CELL-ds)/2;
  ctx.drawImage(img,pad,pad,sw,sw,dx,dy,ds,ds)
}

function resizeCanvas(){
  let aw=window.innerWidth;
  let ah=window.innerHeight-64;
  let cell=Math.floor(Math.min(aw/W,ah/H));
  CELL=Math.max(8,cell);
  canvas.width=W*CELL;
  canvas.height=H*CELL
}

function drawSnakePart(x,y,head,img){
  const h=img.height;
  const sx=head?img.width-h:0;
  const pad=Math.floor(h*0.12);
  ctx.drawImage(
    img,
    sx+pad,pad,
    h-2*pad,h-2*pad,
    x*CELL,y*CELL,
    CELL,CELL
  )
}

function drawTurnHead(x,y,img,corner){
  const sz=Math.min(img.width,img.height);
  let sx=0,sy=0;
  if(corner==="bottomRight"){sx=img.width-sz;sy=img.height-sz}
  else if(corner==="bottomLeft"){sx=0;sy=img.height-sz}
  else if(corner==="topRight"){sx=img.width-sz;sy=0}
  else {sx=0;sy=0}
  const pad=Math.floor(sz*0.1);
  ctx.drawImage(
    img,
    sx+pad,sy+pad,
    sz-2*pad,sz-2*pad,
    x*CELL,y*CELL,
    CELL,CELL
  )
}

let walls=[];
let pellets=[];
let strawberries=[];
let walkable=null;
let corridorWidth=3;

function buildMaze(s){
  corridorWidth=s===3?2:3;
  let baseW=Math.floor(W/corridorWidth),baseH=Math.floor(H/corridorWidth);
  if(baseW%2===0)baseW--;
  if(baseH%2===0)baseH--;

  let baseWalk=new Array(baseW*baseH).fill(false);
  let visited=new Array(baseW*baseH).fill(false);
  function bIdx(x,y){return y*baseW+x}

  for(let y=0;y<baseH;y++){
    for(let x=0;x<baseW;x++){
      if(x%2===1&&y%2===1)baseWalk[bIdx(x,y)]=true
    }
  }

  function neighbors(x,y){
    let n=[];
    if(y-2>0)n.push({x,y:y-2});
    if(y+2<baseH-1)n.push({x,y:y+2});
    if(x-2>0)n.push({x:x-2,y});
    if(x+2<baseW-1)n.push({x:x+2,y});
    return n.sort(()=>Math.random()-0.5)
  }

  function carve(x,y){
    visited[bIdx(x,y)]=true;
    let ns=neighbors(x,y);
    for(let i=0;i<ns.length;i++){
      let nx=ns[i].x,ny=ns[i].y;
      if(!visited[bIdx(nx,ny)]){
        baseWalk[bIdx((x+nx)>>1,(y+ny)>>1)]=true;
        carve(nx,ny)
      }
    }
  }
  carve(1,1);

  if(s===2){
    for(let i=0;i<Math.floor((baseW*baseH)*0.03);i++){
      let x=randInt(1,baseW-2),y=randInt(1,baseH-2);
      baseWalk[bIdx(x,y)]=true
    }
  }
  if(s===3){
    for(let i=0;i<Math.floor((baseW*baseH)*0.05);i++){
      let x=randInt(1,baseW-2),y=randInt(1,baseH-2);
      baseWalk[bIdx(x,y)]=true
    }
  }

  walkable=new Array(W*H).fill(false);
  function markRect(cx,cy){
    for(let yy=cy*corridorWidth;yy<cy*corridorWidth+corridorWidth;yy++){
      for(let xx=cx*corridorWidth;xx<cx*corridorWidth+corridorWidth;xx++){
        if(xx>=0&&yy>=0&&xx<W&&yy<H)walkable[yy*W+xx]=true
      }
    }
  }

  for(let y=0;y<baseH;y++){
    for(let x=0;x<baseW;x++){
      if(baseWalk[bIdx(x,y)])markRect(x,y)
    }
  }

  for(let y=1;y<H-1;y++){
    for(let x=1;x<W-1;x++){
      if(x<=3||y<=3||x>=W-4||y>=H-4)walkable[y*W+x]=true
    }
  }

  const midY=Math.floor(H/2);
  const safeZoneRadius=1;
  const tunnelLen=s===3?10:(s===2?8:6);
  for(let y=midY-safeZoneRadius;y<=midY+safeZoneRadius;y++){
    for(let x=1;x<=2+tunnelLen;x++){
      if(x>=0&&y>=0&&x<W&&y<H)walkable[y*W+x]=true
    }
    for(let x=W-3-tunnelLen;x<W-1;x++){
      if(x>=0&&y>=0&&x<W&&y<H)walkable[y*W+x]=true
    }
  }

  walls=[];
  for(let y=0;y<H;y++){
    for(let x=0;x<W;x++){
      if(!walkable[y*W+x]||x===0||y===0||x===W-1||y===H-1){
        walls.push({x,y})
      }
    }
  }
}

function seedPellets(s){
  pellets=[];
  let count=s===3?3:0;
  for(let i=0;i<count;i++){
    let p=freeCell();
    pellets.push(p)
  }
  if(s===3&&pellets.length<2){
    while(pellets.length<2){
      let p=freeCell();
      pellets.push(p)
    }
  }
}

function seedStrawberries(s){
  strawberries=[];
  let count=s===1?Math.floor((W*H)*0.04):s===2?Math.floor((W*H)*0.05):0;
  for(let i=0;i<count;i++){
    let p=freeCell();
    strawberries.push(p)
  }
}

function Snake(spawn,color,startLen){
  this.body=[spawn];
  this.dir=dirs.right;
  this.nextDir=this.dir;
  this.grow=(startLen||3)-1;
  this.dead=false;
  this.power=false;
  this.powerUntil=0;
  this.color=color;
  this.vulnerable=false;
  this.berries=0;
  this.turn=null;
  this.turnUntil=0;
}

Snake.prototype.setDir=function(newDir){
  if((this.dir.x+newDir.x===0)&&(this.dir.y+newDir.y===0))return;
  this.nextDir=newDir
};

// UPDATED: better collision (no fake folding) + longer turn animation
Snake.prototype.step=function(time){
  if(this.dead)return;

  let prev=this.dir;
  this.dir=this.nextDir;

  // detect turning: dot===0 means 90° turn
  let dot=prev.x*this.dir.x+prev.y*this.dir.y;
  let cross=prev.x*this.dir.y-prev.y*this.dir.x;
  if(dot===0){
    this.turn=cross<0?"left":"right";
    this.turnUntil=time+TURN_DURATION;
  }else if(dot<0){
    // 180° reverse (shouldn't happen for players, but clear turn state)
    this.turn=null;
  }
  // else dot===1 -> straight, keep current turn until it times out

  let head={x:this.body[0].x+this.dir.x,y:this.body[0].y+this.dir.y};

  // walls
  if(!inBounds(head)||contains(walls,head)){
    this.dead=true;
    return;
  }

  // self-collision:
  // when not growing, the tail will move away this step,
  // so ignore the last segment in the collision check.
  let checkLen=this.body.length;
  if(this.grow<=0 && this.body.length>0){
    checkLen=this.body.length-1;
  }
  for(let i=0;i<checkLen;i++){
    if(eq(this.body[i],head)){
      this.dead=true;
      return;
    }
  }

  // move
  this.body.unshift(head);
  if(this.grow>0){
    this.grow--;
  }else{
    this.body.pop();
  }

  if(this.power&&time>this.powerUntil){
    this.power=false;
  }
  if(this.turn&&time>this.turnUntil){
    this.turn=null;
  }
};

Snake.prototype.draw=function(){
  let h=this.body[0];
  if(bodyReady&&headReady){
    if(this.tint){ctx.save();ctx.filter=this.tint}
    for(let i=1;i<this.body.length;i++){drawItemImage(this.body[i].x,this.body[i].y,bodyImg)}
    drawItemImage(h.x,h.y,headImg)
    if(this.tint){ctx.restore()}
  }else if(this.img&&snakeReady){
    if(this.tint){ctx.save();ctx.filter=this.tint}
    for(let i=1;i<this.body.length;i++){drawSnakePart(this.body[i].x,this.body[i].y,false,this.img)}
    if(this.turn==="left"&&turnLeftReady){drawTurnHead(h.x,h.y,turnLeftImg,"bottomRight")} else if(this.turn==="right"&&turnRightReady){drawTurnHead(h.x,h.y,turnRightImg,"bottomLeft")} else {drawSnakePart(h.x,h.y,true,this.img)}
    if(this.tint){ctx.restore()}
  }else{
    let c=this.power?"#ffd54f":this.vulnerable?"#4fc3f7":this.color;for(let i=0;i<this.body.length;i++){colorRect(this.body[i].x,this.body[i].y,c)}
  }
};

let p1,p2;
let mode="multi";

function resetSnakes(){
  let len=5;
  p1=new Snake({x:3,y:Math.floor(H/2)},"#f6d743",len);
  p1.img=snakeImg;
  p2=new Snake({x:W-4,y:Math.floor(H/2)},"#00c853",len);
  p2.img=snakeImg;
  p2.tint="hue-rotate(160deg) saturate(1.6) brightness(1.05)";
  p2.dir=dirs.left;
  p2.nextDir=p2.dir
}

function applyStage(s){
  stage=s;
  stageEl.textContent=String(stage);
  if(stage===2||stage===3){
    W=52;H=40
  }else{
    W=40;H=30
  }
  resizeCanvas();
  buildMaze(stage);
  seedPellets(stage);
  seedStrawberries(stage);
  tickRate=stage===1?220:stage===2?200:150
}

function startRound(){
  roundEl.textContent=String(round);
  p1Score=0;
  p2Score=0;
  updateScores();
  applyStage(round);
  resetSnakes();
  running=true;
  ended=false;
  messageEl.textContent=""
  stage3Deadline=round===3?performance.now()+30000:null
  timerEl.textContent=round===3?"30":""
}

function endRound(winner){
  if(ended)return;
  running=false;
  ended=true;
  stage3Deadline=null;
  timerEl.textContent="";
  if(winner==="Player 1")p1Wins++;
  else if(winner==="Player 2"||winner==="Computer")p2Wins++;
  round++;
  overlay.innerHTML=`<div class="modal"><div>${winner?winner+" wins the round":"Round ended"}</div><div>Wins • P1 ${p1Wins} • P2 ${p2Wins}</div><button id="nextBtn">${round<=3?"Next Round":"Show Winner"}</button></div>`;
  const btn=document.getElementById("nextBtn");
  btn.onclick=function(){
    overlay.innerHTML="";
    if(round<=3){startRound()}else{showWinner()}
  }
}

function showWinner(){
  let w=p1Wins===p2Wins?"Tie":p1Wins>p2Wins?"Player 1":"Player 2";
  overlay.innerHTML=`<div class="modal"><div>Winner: <span class="${w==="Player 1"?"p1":"p2"}">${w}</span></div><div>Round Wins • P1 ${p1Wins} • P2 ${p2Wins}</div><button id="restart">Restart</button></div>`;
  document.getElementById("restart").onclick=function(){
    overlay.innerHTML="";
    round=1;
    p1Wins=0;
    p2Wins=0;
    p1Score=0;
    p2Score=0;
    updateScores();
    startRound();
  }
}

function updateScores(){
  p1ScoreEl.textContent=String(p1Score);
  p2ScoreEl.textContent=String(p2Score)
}

function tryEatItems(){
  let h1=p1.body[0];
  let h2=p2.body[0];
  if(stage===3){
    for(let i=0;i<pellets.length;i++){
      if(eq(pellets[i],h1)){
        pellets.splice(i,1);
        p1.power=true;
        p1.powerUntil=performance.now()+15000;
        break
      }
    }
    for(let i=0;i<pellets.length;i++){
      if(eq(pellets[i],h2)){
        pellets.splice(i,1);
        p2.power=true;
        p2.powerUntil=performance.now()+15000;
        break
      }
    }
    if(pellets.length<2){
      let p=freeCell();
      pellets.push(p)
    }
  }else{
    for(let i=0;i<strawberries.length;i++){
      if(eq(strawberries[i],h1)){
        strawberries.splice(i,1);
        p1Score+=100;
        p1.berries++;
        if(p1.berries%10===0)p1.grow++;
        updateScores();
        break
      }
    }
    for(let i=0;i<strawberries.length;i++){
      if(eq(strawberries[i],h2)){
        strawberries.splice(i,1);
        p2Score+=100;
        p2.berries++;
        if(p2.berries%10===0)p2.grow++;
        updateScores();
        break
      }
    }
  }
}

function tryEatOpponent(){
  let h1=p1.body[0];
  let h2=p2.body[0];
  if(stage===3){
    let t1=p2.body[p2.body.length-1];
    let t2=p1.body[p1.body.length-1];
    if(p1.power&&eq(h1,t1)){endRound("Player 1");return}
    if(((mode==="multi"&&p2.power)||(mode==="single"&&p2.power))&&eq(h2,t2)){endRound(mode==="multi"?"Player 2":"Computer");return}
  }else{
    if(mode==="single"){
      for(let i=0;i<p1.body.length;i++){
        if(eq(h2,p1.body[i])){p1.dead=true;endRound("Computer");return}
      }
    }
  }
}

function detectDeaths(){
  if(stage===1){
    if(p1Score>=3000){endRound("Player 1");return}
    if(p2Score>=3000){endRound(mode==="multi"?"Player 2":"Computer");return}
  }
  if(stage===2){
    if(p1Score>=5000){endRound("Player 1");return}
    if(p2Score>=5000){endRound(mode==="multi"?"Player 2":"Computer");return}
  }
  if(p1.dead&&p2.dead){endRound("");return}
  if(p1.dead&&!p2.dead){
    if(mode==="multi"){p2Score+=200;updateScores()}
    endRound(mode==="multi"?"Player 2":"Computer");return
  }
  if(p2.dead&&!p1.dead){
    if(mode==="multi"){p1Score+=200;updateScores()}
    endRound("Player 1");return
  }
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(bgReady){ctx.drawImage(bgImg,0,0,canvas.width,canvas.height)}
  for(let i=0;i<walls.length;i++){
    if(mazeReady){drawItemImage(walls[i].x,walls[i].y,mazeImg)}
    else{colorRect(walls[i].x,walls[i].y,"#263238")}
  }
  for(let i=0;i<pellets.length;i++){
    if(powerReady){drawPowerPellet(pellets[i].x,pellets[i].y,powerImg)}
    else{drawCircle(pellets[i].x,pellets[i].y,"#b39ddb")}
  }
  for(let i=0;i<strawberries.length;i++){
    if(strawberryReady){drawItemImage(strawberries[i].x,strawberries[i].y,strawberryImg)}
    else{drawCircle(strawberries[i].x,strawberries[i].y,"#ef5350")}
  }
  if(p1)p1.draw();
  if(p2)p2.draw()
}

function tick(dt){
  if(!running)return;
  acc+=dt;
  if(acc<tickRate)return;
  acc=0;
  let t=performance.now();
  if(stage===3 && mode==="single" && stage3Deadline && t>=stage3Deadline){endRound("Player 1");return}
  if(stage===3 && stage3Deadline){
    let remain=Math.max(0,Math.ceil((stage3Deadline-t)/1000));
    timerEl.textContent=String(remain)
  }else{
    timerEl.textContent=""
  }
  if(mode==="single")botDecide();
  p1.step(t);
  p2.step(t);
  p1.vulnerable=p2.power;
  p2.vulnerable=p1.power;
  tryEatItems();
  tryEatOpponent();
  detectDeaths();
  draw()
}

function botDecide(){
  let target=p1.body[0];
  function validDir(s,d){let nd={x:s.body[0].x+d.x,y:s.body[0].y+d.y};if((s.dir.x+d.x===0&&s.dir.y+d.y===0))return false;return inBounds(nd)&&!contains(walls,nd)&&!contains(s.body.slice(0,Math.max(1,s.body.length-1)),nd)}
  function serialize(p){return p.y*W+p.x}
  let start=p2.body[0];
  let q=[start];
  let came=new Map();
  let seen=new Set([serialize(start)]);
  function neigh(p){let ns=[{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];let out=[];for(let i=0;i<ns.length;i++){let n=ns[i];if(!inBounds(n))continue; if(contains(walls,n))continue; if(contains(p2.body.slice(0,Math.max(1,p2.body.length-1)),n))continue; out.push(n)}return out}
  while(q.length){let cur=q.shift();if(eq(cur,target))break;let ns=neigh(cur);for(let i=0;i<ns.length;i++){let n=ns[i];let s=serialize(n);if(seen.has(s))continue;seen.add(s);came.set(s,cur);q.push(n)}}
  let path=[];let cur=target;while(came.has(serialize(cur))){path.unshift(cur);cur=came.get(serialize(cur))}
  let next=path.length?path[0]:null;
  let cand=[dirs.up,dirs.down,dirs.left,dirs.right];
  if(next){let dx=next.x-start.x;let dy=next.y-start.y;let d=null;if(dx===1)d=dirs.right;else if(dx===-1)d=dirs.left;else if(dy===1)d=dirs.down;else if(dy===-1)d=dirs.up; if(d&&validDir(p2,d)){p2.nextDir=d;return}}
  let opts=cand.filter(d=>validDir(p2,d));if(opts.length){p2.nextDir=opts.sort(()=>Math.random()-0.5)[0]}
}

window.addEventListener("keydown",e=>{
  if(!running)return;
  switch(e.key){
    case"ArrowUp":p1.setDir(dirs.up);break;
    case"ArrowDown":p1.setDir(dirs.down);break;
    case"ArrowLeft":p1.setDir(dirs.left);break;
    case"ArrowRight":p1.setDir(dirs.right);break;
    case"w":case"W":p2.setDir(dirs.up);break;
    case"s":case"S":p2.setDir(dirs.down);break;
    case"a":case"A":p2.setDir(dirs.left);break;
    case"d":case"D":p2.setDir(dirs.right);break
  }
});

startBtn.onclick=function(){overlay.innerHTML="";startRound()}
singleBtn.onclick=function(){mode="single";modeLabel.textContent="Singleplayer"}
multiBtn.onclick=function(){mode="multi";modeLabel.textContent="Multiplayer"}

function loop(ts){let dt=ts-lastTime;lastTime=ts;tick(dt);requestAnimationFrame(loop)}
messageEl.textContent="Choose Singleplayer or Multiplayer. Arrow Keys P1, WASD P2";
window.addEventListener("resize",function(){resizeCanvas();draw()});
resizeCanvas();
requestAnimationFrame(loop)
