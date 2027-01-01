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

  // Horizontal sprite sheets; each frame is square and its size equals the sheet height.
  const frogAnimations = {
    idle:{src:"assets/frog/frog-idle.png",frames:4,fps:6,loop:true},
    run:{src:"assets/frog/frog-run.png",frames:8,fps:17,loop:true},
    jump:{src:"assets/frog/frog-jump.png",frames:5,fps:12,loop:false},
    fall:{src:"assets/frog/frog-fall.png",frames:3,fps:8.5,loop:true},
    land:{src:"assets/frog/frog-land.png",frames:3,fps:14,loop:false},
    bounce:{src:"assets/frog/frog-bounce.png",frames:3,fps:17,loop:false},
    death:{src:"assets/frog/frog-death.png",frames:6,fps:11,loop:false}
  };
  for (const a of Object.values(frogAnimations)) { a.image=new Image(); a.image.src=a.src; }

  // One permanent brick texture for the whole climb.
  const wallImage = new Image();
  wallImage.src = "assets/brick-wall.jpeg";
  const platformImage = new Image();
  platformImage.src = "assets/platform.png";

  const keys = { left:false, right:false };
  const bestKey = "fftblock-best";
  let best = Number(localStorage.getItem(bestKey) || 0);
  bestLabel.textContent = best;

  let player, platforms, cameraY, highestY, score, running, lastTime, elapsed, jumpQueued;
  const gravity = 1450;
  const jumpPower = 948.7;
  const moveSpeed = 500;
  const platformW = 225;
  const widePlatformW = 435;
  const platformH = 17;
  const sideWidth = 86;
  function makePlatform(x,y) {
    const w = Math.random() < 0.24 ? widePlatformW : platformW;
    return {x:clamp(x,sideWidth,W-sideWidth-w),y,w,h:platformH};
  }

  function reset() {
    const startPlatformY = H-29; // frog stands 56px above the platform reference
    const startPlatform = {x:0,y:startPlatformY,w:W,h:27,start:true};
    player = { x:W/2-51, y:startPlatformY-56-144, w:102, h:144, vx:0, vy:0, facing:1, grounded:true, squash:0, anim:"idle", animTime:0, animLock:0 };
    platforms = [startPlatform];
    let y = startPlatformY-280;
    let lastX = startPlatform.x;
    while (y > -H*2) {
      const next = makePlatform(lastX + random(-230,230), y);
      platforms.push(next);
      lastX=next.x;
      y-=280;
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

  function setAnimation(name, lock=0) {
    if(player.anim!==name) { player.anim=name; player.animTime=0; }
    player.animLock=Math.max(player.animLock||0,lock);
  }

  function update(dt) {
    const oldBottom=player.y+player.h;
    const wasGrounded=player.grounded;
    const direction=(keys.right?1:0)-(keys.left?1:0);
    if(direction) { player.vx=direction*moveSpeed; player.facing=direction; }
    else player.vx*=Math.pow(.001,dt);
    player.x=clamp(player.x+player.vx*dt,sideWidth,W-sideWidth-player.w);
    if(player.x<-player.w) player.x=W;
    if(player.x>W) player.x=-player.w;

    player.vy+=gravity*dt;
    player.y+=player.vy*dt;
    player.grounded=false;

    if(player.vy>0) {
      for(const p of platforms) {
        // The visible top edge is at p.y; p.h is only the platform collider thickness.
        const surfaceY=p.y-56;
        const newBottom=player.y+player.h;
        if(oldBottom<=surfaceY+8 && newBottom>=surfaceY && player.x+player.w>p.x+7 && player.x<p.x+p.w-7) {
          player.y=surfaceY-player.h; player.vy=0; player.grounded=true;
          if(!wasGrounded) {
            player.squash=.16;
            setAnimation("land",.20);
          }
          break;
        }
      }
    }
    if(jumpQueued && player.grounded) {
      player.vy=-jumpPower; player.grounded=false; player.squash=.08;
      setAnimation("jump",.42);
    }
    jumpQueued=false;
    player.squash=Math.max(0,player.squash-dt);
    player.animTime+=dt;
    player.animLock=Math.max(0,(player.animLock||0)-dt);
    if(player.animLock<=0) {
      if(!player.grounded) setAnimation(player.vy < -90 ? "jump" : "fall");
      else setAnimation(Math.abs(player.vx)>35 ? "run" : "idle");
    }
    const targetCamera=player.y-H*0.43;
    if(targetCamera<cameraY) cameraY+=(targetCamera-cameraY)*Math.min(1,dt*7);

    const worldHeight=Math.max(0,H-125-player.y);
    highestY=Math.max(highestY,worldHeight);
    score=Math.floor(highestY/2);

    let topMost=Math.min(...platforms.map(p=>p.y));
    while(topMost>cameraY-160) {
      const last=platforms.reduce((a,b)=>a.y<b.y?a:b);
      topMost-=280;
      platforms.push(makePlatform(last.x+random(-230,230),topMost));
    }
    platforms=platforms.filter(p=>p.y-cameraY<H+100);
    updateHud();
    if(player.y-cameraY>H+70) endGame();
  }

  function drawBackground() {
    // Same wall texture at every height, with no cycling or horizontal drift.
    if(wallImage.complete && wallImage.naturalWidth) {
      const scale=H/wallImage.naturalHeight;
      const tileW=wallImage.naturalWidth*scale;
      for(let x=0;x<W;x+=tileW) ctx.drawImage(wallImage,x,0,tileW,H);
      ctx.fillStyle="rgba(13,16,24,.22)"; ctx.fillRect(0,0,W,H);
    } else {
      ctx.fillStyle="#59372f"; ctx.fillRect(0,0,W,H);
      ctx.strokeStyle="#8b5747"; ctx.lineWidth=4;
      for(let y=0;y<H;y+=38) for(let x=-30;x<W+30;x+=74) {
        const ox=(Math.floor(y/38)%2)*37;
        ctx.strokeRect(x+ox,y,70,34);
      }
    }
    drawBuildingSides();
  }

  function drawBuildingSides() {
    // Fixed facade details live in narrow margins outside the climbing lane.
    ctx.fillStyle="#24262a";
    ctx.fillRect(0,0,sideWidth,H);
    ctx.fillRect(W-sideWidth,0,sideWidth,H);
    for(let side=0;side<2;side++) {
      const sx=side===0?0:W-sideWidth;
      ctx.fillStyle="#34383a";
      ctx.fillRect(sx+7,0,5,H);
      ctx.fillStyle="#111619";
      ctx.fillRect(sx+sideWidth-15,0,4,H);
      for(let n=-1;n<5;n++) {
        const y=((n*360+cameraY)%H+H)%H-35;
        const wx=sx+22;
        // Tenement window.
        ctx.fillStyle="#11191e"; ctx.fillRect(wx,y,42,58);
        ctx.fillStyle="#59666a"; ctx.fillRect(wx-4,y-4,50,5); ctx.fillRect(wx-4,y+58,50,5);
        ctx.fillStyle="#283d48"; ctx.fillRect(wx+4,y+5,34,45);
        ctx.fillStyle="rgba(226,190,112,.22)"; ctx.fillRect(wx+7,y+8,28,3);
        ctx.fillStyle="#687276"; ctx.fillRect(wx+17,y,3,58);
        // Air conditioner below the window.
        const ay=y+68;
        ctx.fillStyle="#596267"; ctx.fillRect(wx+4,ay,38,19);
        ctx.fillStyle="#20272b"; ctx.fillRect(wx+8,ay+4,30,11);
        ctx.fillStyle="#879094"; ctx.fillRect(wx+1,ay+19,44,4);
      }
      // Fire-escape rails and ladder, kept out of the playable center.
      ctx.strokeStyle="#727b7d"; ctx.lineWidth=4;
      const railX=sx+12;
      const outerX=sx+sideWidth-7;
      ctx.beginPath(); ctx.moveTo(railX,0); ctx.lineTo(railX,H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(outerX,0); ctx.lineTo(outerX,H); ctx.stroke();
      ctx.lineWidth=3;
      for(let y=0;y<H;y+=48) {
        ctx.beginPath(); ctx.moveTo(railX,y); ctx.lineTo(outerX,y+22); ctx.stroke();
      }
      ctx.fillStyle="rgba(185,237,90,.16)";
      ctx.fillRect(sx+sideWidth-3,0,3,H);
    }
  }

  function drawPlatform(p) {
    const y=p.y-cameraY;
    if(y<-130||y>H+30) return;
    // Preserve the imported 4:3 fire-escape artwork instead of squeezing it into a thin strip.
    if(platformImage.complete && platformImage.naturalWidth && platformImage.naturalHeight) {
      const drawH=platformW*platformImage.naturalHeight/platformImage.naturalWidth;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(platformImage,p.x,y+p.h-drawH,p.w,drawH);
    } else {
      ctx.fillStyle="#252a2d"; ctx.fillRect(p.x,y,p.w,p.h);
      ctx.fillStyle="#a7b0b3"; ctx.fillRect(p.x,y,p.w,4);
      ctx.fillStyle="#4a555a"; ctx.fillRect(p.x+2,y+5,p.w-4,3);
      ctx.fillStyle="#252d32";
      for(let x=p.x+5;x<p.x+p.w-4;x+=10) ctx.fillRect(x,y+8,3,6);
      ctx.fillStyle="#a7b0b3"; ctx.fillRect(p.x,y+p.h-2,p.w,2);
      ctx.fillStyle="#d0d5d4"; ctx.fillRect(p.x+7,y+1,4,2); ctx.fillRect(p.x+p.w-11,y+1,4,2);
    }
  }

  function drawFrogFallback(dx,dy,dw,dh) {
    // Always show a temporary pixel-art frog while the large PNG sheets load,
    // or if a sheet fails to load. This prevents an invisible player at startup.
    ctx.save();
    if(player.facing<0) { ctx.translate(dx+dw,0); ctx.scale(-1,1); dx=0; }
    const px=dw/16, py=dh/16;
    const r=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(dx+x*px,dy+y*py,w*px,h*py);};
    r(4,1,3,2,"#a8ef45"); r(9,1,3,2,"#a8ef45");
    r(3,3,10,5,"#78c934"); r(2,5,12,4,"#78c934");
    r(4,3,3,2,"#f4f1d8"); r(9,3,3,2,"#f4f1d8");
    r(4,4,3,1,"#171923"); r(9,4,3,1,"#171923");
    r(5,7,6,1,"#26352a");
    r(3,8,10,5,"#8d5bc7"); r(2,9,3,4,"#78c934"); r(11,9,3,4,"#78c934");
    r(4,12,8,3,"#315b9b"); r(3,14,5,1,"#e8e8df"); r(9,14,5,1,"#e8e8df");
    ctx.restore();
  }

  function drawFrog() {
    // Guaranteed visible player while the imported sprite sheets are being checked.
    // Keep the imported animation renderer available, but never let a bad crop
    // or a transparent frame make the player disappear.
    const animation=frogAnimations[player.anim]||frogAnimations.idle;
    const image=animation.image;
    const dw=216, dh=216;
    const dx=player.x+player.w/2-dw/2;
    const dy=player.y-cameraY+player.h-dh;

    if(image.complete && image.naturalWidth && image.naturalHeight &&
       image.naturalWidth>=image.naturalHeight) {
      const cell=image.naturalHeight;
      const count=Math.min(animation.frames,Math.max(1,Math.floor(image.naturalWidth/cell)));
      const n=Math.floor(player.animTime*animation.fps);
      const frame=animation.loop?n%count:Math.min(count-1,n);
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      if(player.facing<0) {
        ctx.translate(dx+dw,0);
        ctx.scale(-1,1);
        ctx.drawImage(image,frame*cell,0,cell,cell,0,dy,dw,dh);
      } else {
        ctx.drawImage(image,frame*cell,0,cell,cell,dx,dy,dw,dh);
      }
      ctx.restore();
    } else {
      // Use the emergency pixel frog only while the real sheet is unavailable.
      drawFrogFallback(dx,dy,dw,dh);
    }
  }

  function draw() {
    drawBackground();
    for(const p of platforms) drawPlatform(p);
    drawFrog();
    ctx.fillStyle="rgba(12,13,18,.72)"; ctx.fillRect(24,24,184,58);
    ctx.fillStyle="#b9ed5a"; ctx.font="bold 26px Arial"; ctx.fillText("↑ CLIMB UP",44,62);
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