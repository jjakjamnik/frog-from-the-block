(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const overlay = document.getElementById("overlay");
  const startButton = document.getElementById("start");
  const heightLabel = document.getElementById("height");
  const scoreLabel = document.getElementById("score");
  const bestLabel = document.getElementById("best");

  const wallImages = [
    "assets/backgrounds/brick_wall_01_clean.jpeg",
    "assets/backgrounds/brick_wall_02_graffiti.jpeg",
    "assets/backgrounds/brick_wall_03_damaged.jpeg"
  ].map(src => { const img = new Image(); img.src = src; return img; });

  const keys = { left:false, right:false };
  const bestKey = "fftblock-best";
  let best = Number(localStorage.getItem(bestKey) || 0);
  bestLabel.textContent = best;

  let player, platforms, cameraY, highestY, score, running, lastTime, elapsed, jumpQueued;
  const gravity = 1450;
  const jumpPower = 660;
  const moveSpeed = 285;
  const platformW = 116;
  const platformH = 17;

  function reset() {
    player = { x:W/2-17, y:H-125, w:34, h:48, vx:0, vy:0, facing:1, grounded:false, squash:0 };
    platforms = [{x:W/2-75,y:H-65,w:150,h:18,start:true}];
    let y = H-165;
    let lastX = W/2-75;
    while (y > -H*2) {
      const x = clamp(lastX + random(-145,145), 12, W-platformW-12);
      platforms.push({x,y,w:platformW,h:platformH});
      lastX=x;
      y-=random(88,116);
    }
    cameraY=0; highestY=0; score=0; elapsed=0; jumpQueued=false;
    updateHud();
  }

  function clamp(v,min,max) { return Math.max(min,Math.min(max,v)); }
  function random(min,max) { return min+Math.random()*(max-min); }
  function updateHud() {
    const metres=Math.floor(highestY/10);
    heightLabel.textContent=metres+" m";
    scoreLabel.textContent=score.toLocaleString("pl-PL");
    bestLabel.textContent=best.toLocaleString("pl-PL");
  }

  function begin() {
    reset(); running=true; overlay.classList.add("hidden"); lastTime=performance.now();
    requestAnimationFrame(loop);
  }
  function endGame() {
    running=false;
    if(score>best) { best=score; localStorage.setItem(bestKey,String(best)); }
    updateHud();
    overlay.querySelector("h1").innerHTML="NIE SPADNIJ!<br>GAME OVER";
    overlay.querySelector(".panel p:not(.eyebrow)").textContent="Wysokość: "+Math.floor(highestY/10)+" m · Wynik: "+score;
    startButton.textContent="JESZCZE RAZ";
    overlay.classList.remove("hidden");
  }

  function loop(now) {
    if(!running) return;
    const dt=Math.min((now-lastTime)/1000,0.032); lastTime=now; elapsed+=dt;
    update(dt); draw();
    requestAnimationFrame(loop);
  }

  function update(dt) {
    const oldBottom=player.y+player.h;
    const direction=(keys.right?1:0)-(keys.left?1:0);
    if(direction) { player.vx=direction*moveSpeed; player.facing=direction; }
    else player.vx*=Math.pow(.001,dt);
    player.x+=player.vx*dt;
    if(player.x<-player.w) player.x=W;
    if(player.x>W) player.x=-player.w;

    player.vy+=gravity*dt;
    player.y+=player.vy*dt;
    player.grounded=false;

    if(player.vy>0) {
      for(const p of platforms) {
        const newBottom=player.y+player.h;
        if(oldBottom<=p.y+8 && newBottom>=p.y && player.x+player.w>p.x+7 && player.x<p.x+p.w-7) {
          player.y=p.y-player.h; player.vy=0; player.grounded=true; player.squash=.16;
          break;
        }
      }
    }
    if(jumpQueued && player.grounded) { player.vy=-jumpPower; player.grounded=false; player.squash=.08; }\n    jumpQueued=false;\n    player.squash=Math.max(0,player.squash-dt);
    const targetCamera=player.y-H*0.43;
    if(targetCamera<cameraY) cameraY+=(targetCamera-cameraY)*Math.min(1,dt*7);

    const worldHeight=Math.max(0,H-125-player.y);
    highestY=Math.max(highestY,worldHeight);
    score=Math.floor(highestY/2);

    let topMost=Math.min(...platforms.map(p=>p.y));
    while(topMost>cameraY-160) {
      const last=platforms.reduce((a,b)=>a.y<b.y?a:b);
      const x=clamp(last.x+random(-165,165),8,W-platformW-8);
      topMost-=random(88,116);
      platforms.push({x,y:topMost,w:platformW,h:platformH});
    }
    platforms=platforms.filter(p=>p.y-cameraY<H+100);
    updateHud();
    if(player.y-cameraY>H+70) endGame();
  }

  function drawBackground() {
    const imageIndex=Math.floor(Math.max(0,-cameraY)/720)%wallImages.length;
    const img=wallImages[imageIndex];
    if(img.complete && img.naturalWidth) {
      const scale=H/img.naturalHeight;
      const tileW=img.naturalWidth*scale;
      const offset=((cameraY*.18)%tileW);
      for(let x=offset-tileW;x<W+tileW;x+=tileW) ctx.drawImage(img,x,0,tileW,H);
      ctx.fillStyle="rgba(13,16,24,.24)"; ctx.fillRect(0,0,W,H);
    } else {
      ctx.fillStyle="#59372f"; ctx.fillRect(0,0,W,H);
      ctx.strokeStyle="#8b5747"; ctx.lineWidth=4;
      for(let y=0;y<H;y+=38) for(let x=-30;x<W+30;x+=74) {
        const ox=(Math.floor(y/38)%2)*37;
        ctx.strokeRect(x+ox,y,70,34);
      }
    }
    // Side fire-escape rails frame the climbing space.
    ctx.fillStyle="rgba(20,22,27,.7)"; ctx.fillRect(0,0,9,H); ctx.fillRect(W-9,0,9,H);
    ctx.fillStyle="rgba(185,237,90,.12)"; ctx.fillRect(9,0,2,H); ctx.fillRect(W-11,0,2,H);
  }

  function drawPlatform(p) {
    const y=p.y-cameraY;
    if(y<-40||y>H+30) return;
    if(p.start) {
      ctx.fillStyle="#3b4146"; ctx.fillRect(p.x,y,p.w,p.h);
      ctx.fillStyle="#b9ed5a"; ctx.fillRect(p.x,y,p.w,5);
      ctx.fillStyle="#17191d"; ctx.fillRect(p.x,y+6,p.w,p.h-6);
      for(let x=p.x+8;x<p.x+p.w-4;x+=15) { ctx.fillStyle="#69747a"; ctx.fillRect(x,y+7,9,7); }
      return;
    }
    // Temporary code-drawn grate until the source platform is cut out cleanly.
    ctx.fillStyle="#252a2d"; ctx.fillRect(p.x,y,p.w,p.h);
    ctx.fillStyle="#9a7960"; ctx.fillRect(p.x,y,p.w,4);
    ctx.fillStyle="#687176"; ctx.fillRect(p.x+2,y+5,p.w-4,2);
    ctx.fillStyle="#3f484b";
    for(let x=p.x+5;x<p.x+p.w-4;x+=10) ctx.fillRect(x,y+7,3,7);
    ctx.fillStyle="#9b8067"; ctx.fillRect(p.x,y+ p.h-3,p.w,3);
    ctx.fillStyle="#b7a18a"; ctx.fillRect(p.x+8,y+1,4,2); ctx.fillRect(p.x+p.w-12,y+1,4,2);
  }

  function drawFrog() {
    const x=player.x, y=player.y-cameraY;
    const cx=x+player.w/2;
    ctx.save();
    ctx.translate(cx,y+player.h/2);
    ctx.scale(player.facing,1);
    const squash=player.squash?1-player.squash*1.5:1;
    ctx.scale(1/squash,squash);
    // Sneakers
    ctx.fillStyle="#eee9dc"; ctx.fillRect(-16,15,14,8); ctx.fillRect(3,15,15,8);
    ctx.fillStyle="#c94c3e"; ctx.fillRect(-16,20,14,3); ctx.fillRect(3,20,15,3);
    // Baggy jeans
    ctx.fillStyle="#263c67"; ctx.fillRect(-13,2,12,17); ctx.fillRect(2,2,12,17);
    ctx.fillStyle="#45628b"; ctx.fillRect(-11,5,3,10); ctx.fillRect(5,5,3,10);
    // Hoodie torso and arms
    ctx.fillStyle="#b9ed5a"; ctx.fillRect(-15,-17,30,23);
    ctx.fillStyle="#7ea83c"; ctx.fillRect(-15,-5,30,4);
    ctx.fillStyle="#d1f58a"; ctx.fillRect(-10,-13,20,10);
    ctx.fillStyle="#a4d64d"; ctx.fillRect(-20,-14,7,17); ctx.fillRect(13,-14,7,17);
    // Frog head, eyes and shades
    ctx.fillStyle="#70b83d"; ctx.fillRect(-17,-34,34,22);
    ctx.fillRect(-14,-39,10,9); ctx.fillRect(4,-39,10,9);
    ctx.fillStyle="#b9ed5a"; ctx.fillRect(-11,-37,5,5); ctx.fillRect(7,-37,5,5);
    ctx.fillStyle="#17191d"; ctx.fillRect(-13,-31,12,7); ctx.fillRect(1,-31,12,7); ctx.fillRect(-2,-29,4,3);
    ctx.fillStyle="#24451f"; ctx.fillRect(-4,-18,8,2);
    // Hoodie drawstrings
    ctx.fillStyle="#f1e7d2"; ctx.fillRect(-5,-10,2,8); ctx.fillRect(3,-10,2,8);
    ctx.restore();
  }

  function draw() {
    drawBackground();
    for(const p of platforms) drawPlatform(p);
    drawFrog();
    ctx.fillStyle="rgba(12,13,18,.72)"; ctx.fillRect(12,12,92,29);
    ctx.fillStyle="#b9ed5a"; ctx.font="bold 13px Arial"; ctx.fillText("↑ CLIMB UP",22,31);
  }

  function setKey(code,down) {
    if(["ArrowLeft","KeyA"].includes(code)) keys.left=down;
    if(["ArrowRight","KeyD"].includes(code)) keys.right=down;
    if(["Space","ArrowUp","KeyW"].includes(code) && down) { if(!running) begin(); else jumpQueued=true; }
  }
  window.addEventListener("keydown",e=>{
    if(["ArrowLeft","ArrowRight","ArrowUp","Space"].includes(e.code)) e.preventDefault();
    setKey(e.code,true);
  });
  window.addEventListener("keyup",e=>setKey(e.code,false));
  function bindHold(id,key) {
    const button=document.getElementById(id);
    button.addEventListener("pointerdown",e=>{e.preventDefault();keys[key]=true;button.setPointerCapture(e.pointerId);});
    ["pointerup","pointercancel","lostpointercapture"].forEach(type=>button.addEventListener(type,()=>keys[key]=false));
  }
  bindHold("left","left"); bindHold("right","right");
  const jumpButton=document.getElementById("jump");
  jumpButton.addEventListener("pointerdown",e=>{e.preventDefault(); if(!running) begin(); else jumpQueued=true;});
  startButton.addEventListener("click",begin);
  reset(); draw();
})();