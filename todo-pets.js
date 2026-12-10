(function () {
  'use strict';
  function position(from,to,t,jump) {
    var p = Math.max(0,Math.min(1,t));
    return {x:from.x+(to.x-from.x)*p,y:from.y+(to.y-from.y)*p-(jump ? Math.sin(Math.PI*p)*Math.min(85,30+Math.abs(to.y-from.y)*.35) : 0)};
  }
  function apart(a,b) { return Math.hypot(a.x-b.x,a.y-b.y) >= 85; }
  if (typeof module === 'object' && module.exports) { module.exports={position:position,apart:apart}; return; }
  var panel=document.getElementById('todo-panel'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  var layer=document.createElement('div');layer.className='todo-pet-world';layer.setAttribute('aria-hidden','true');panel.appendChild(layer);
  function drawing(calico) {
    var fur=calico?'#fff5df':'#30303d', outline=calico?'#785544':'#171823';
    return '<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">'+
      '<ellipse cx="49" cy="91" rx="29" ry="4" fill="#000" opacity=".12"/>'+
      '<g class="kitten-tail"><path d="M73 76C98 80 96 55 86 59" stroke="'+outline+'" stroke-width="13" stroke-linecap="round"/><path d="M73 76C98 80 96 55 86 59" stroke="'+fur+'" stroke-width="8" stroke-linecap="round"/></g>'+
      '<g class="kitten-body"><ellipse cx="49" cy="71" rx="24" ry="20" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5"/>'+
      (calico?'<ellipse cx="64" cy="69" rx="10" ry="13" fill="#db995a"/>':'<ellipse cx="48" cy="75" rx="11" ry="12" fill="#494857"/>')+
      '<g class="kitten-leg leg-a"><ellipse cx="34" cy="86" rx="9" ry="7" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5"/><ellipse cx="35" cy="88" rx="4" ry="2" fill="#e8a3ae"/></g>'+
      '<g class="kitten-leg leg-b"><ellipse cx="63" cy="86" rx="9" ry="7" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5"/><ellipse cx="62" cy="88" rx="4" ry="2" fill="#e8a3ae"/></g>'+
      '<g class="kitten-head"><path d="M20 38L18 9Q19 5 24 9L38 20Q49 16 60 20L75 8Q80 5 79 12L78 39Z" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5" stroke-linejoin="round"/>'+
      '<path d="M24 16L26 31L34 24Z M72 16L70 31L63 24Z" fill="#d88d9e"/>'+
      '<ellipse cx="49" cy="41" rx="32" ry="25" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5"/>'+
      (calico?'<path d="M20 33Q25 15 42 19L39 42L20 45Z" fill="#d49a60"/><path d="M59 20Q76 21 80 37L65 43Z" fill="#4b4547"/>':'<path d="M42 19L48 24L55 19" stroke="#51505f" stroke-width="3" stroke-linecap="round"/>')+
      '<g class="kitten-eyes"><ellipse cx="36" cy="40" rx="7" ry="9" fill="'+(calico?'#7ba78a':'#e0cf83')+'"/><ellipse cx="62" cy="40" rx="7" ry="9" fill="'+(calico?'#7ba78a':'#e0cf83')+'"/><ellipse cx="37" cy="41" rx="3.5" ry="7" fill="#20202b"/><ellipse cx="61" cy="41" rx="3.5" ry="7" fill="#20202b"/><circle cx="34" cy="36" r="2.5" fill="white"/><circle cx="59" cy="36" r="2.5" fill="white"/></g>'+
      '<ellipse cx="26" cy="49" rx="6" ry="3" fill="#df9bac" opacity=".65"/><ellipse cx="72" cy="49" rx="6" ry="3" fill="#df9bac" opacity=".65"/>'+
      '<path d="M45 47Q49 44 53 47L49 51Z" fill="#efa9b9"/><path d="M49 51Q45 56 42 52M49 51Q53 56 56 52" stroke="'+(calico?outline:'#eeccd0')+'" stroke-width="1.6" stroke-linecap="round"/>'+
      '<path d="M24 46L12 43M24 51L11 52M75 46L87 43M75 51L88 52" stroke="'+(calico?outline:'#b9b2c6')+'" stroke-width="1.3" stroke-linecap="round"/>'+
      '</g></g><g class="kitten-profile"><ellipse cx="43" cy="70" rx="25" ry="17" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5"/>'+
      (calico?'<ellipse cx="32" cy="67" rx="12" ry="13" fill="#d49a60"/>':'')+
      '<g class="kitten-leg leg-a"><path d="M29 75L26 87L38 87" stroke="'+outline+'" stroke-width="9" stroke-linecap="round"/></g><g class="kitten-leg leg-b"><path d="M59 74L63 87L74 87" stroke="'+outline+'" stroke-width="9" stroke-linecap="round"/></g>'+
      '<path d="M47 39L47 15L61 26L70 15L74 39" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5" stroke-linejoin="round"/><path d="M51 22L52 34L59 29" fill="#d88d9e"/>'+
      '<path d="M46 37Q55 26 69 33Q80 38 79 47L88 50Q87 61 70 63Q49 64 44 51Z" fill="'+fur+'" stroke="'+outline+'" stroke-width="2.5"/>'+
      '<ellipse cx="69" cy="43" rx="6" ry="8" fill="'+(calico?'#7ba78a':'#e0cf83')+'"/><ellipse cx="71" cy="43" rx="2.5" ry="6" fill="#20202b"/><circle cx="68" cy="40" r="2" fill="white"/><path d="M83 48L89 50L84 53Z" fill="#efa9b9"/><path d="M76 55L91 56" stroke="#b9b2c6" stroke-width="1.4"/></g></svg>';
  }
  var cats=[false,true].map(function (calico,index) {
    var el=document.createElement('div');el.className='todo-kitten '+(calico?'is-calico':'is-black');el.innerHTML=drawing(calico);layer.appendChild(el);
    return {el:el,from:{x:20+index*90,y:90},to:{x:20+index*90,y:90},point:{x:20+index*90,y:90},start:0,duration:0,wait:22000+index*12000,face:1};
  });
  function platforms() {
    var area=panel.getBoundingClientRect(), controls=panel.querySelector('.todo-controls').getBoundingClientRect();
    var top=controls.bottom-area.top+8,bottom=area.height-12;
    var today=document.getElementById('todo-today').getBoundingClientRect();
    var left=today.left-area.left+8, right=today.right-area.left-8;
    var heading=document.querySelector('#todo-today .todo-day-heading');
    if(heading)top=Math.max(top,heading.getBoundingClientRect().bottom-area.top+4);
    bottom=Math.min(bottom,today.bottom-area.top-6);
    var obstacles=[];
    document.querySelectorAll('#todo-today .todo-title-button,#todo-today .todo-step span,#todo-today .todo-done-badge,#todo-today .todo-local-badge,#todo-today .todo-schedule-row span,#todo-today .todo-empty,#todo-today .todo-move-menu button').forEach(function(el){
      var range=document.createRange();range.selectNodeContents(el);
      Array.from(range.getClientRects()).forEach(function(r){obstacles.push({left:r.left-area.left-5,right:r.right-area.left+5,top:r.top-area.top-5,bottom:r.bottom-area.top+5});});
    });
    document.querySelectorAll('#todo-today input,#todo-today .todo-more').forEach(function(el){var r=el.getBoundingClientRect();obstacles.push({left:r.left-area.left-4,right:r.right-area.left+4,top:r.top-area.top-4,bottom:r.bottom-area.top+4});});
    function safe(p,w,h){w=w||51;h=h||51;return p.x>=left && p.x+w<=right && p.y>=top && p.y+h<=bottom && !obstacles.some(function(r){return p.x<r.right && p.x+w>r.left && p.y<r.bottom && p.y+h>r.top;});}
    var points=[];
    panel.querySelectorAll('#todo-today .todo-row:not(.is-done)').forEach(function(row){
      var r=row.getBoundingClientRect(),y=Math.max(top,r.bottom-area.top-49);
      for(var x=r.left-area.left;x+51<=Math.min(right,r.right-area.left);x+=10){if(safe({x:x,y:y}))points.push({id:row.dataset.todoId+':'+Math.round(x),left:x,right:x,y:y});}
    });
    if(!points.length){
      for(var y=bottom-51;y>=top;y-=16){for(var x=left;x+51<=right;x+=16){if(safe({x:x,y:y}))points.push({id:'idle',left:x,right:x,y:y});}if(points.length)break;}
    }
    if(!points.length)points.push({id:'hidden',left:left,right:left,y:top});
    return {points:points,left:left,right:right,top:top,bottom:Math.max(top,bottom-51),width:area.width,safe:safe};
  }
  var cheers=[
    ['벌걱지그','벌써 걱정하지 마. 지금 그 일이 일어났니?'],
    ['고시그별','고민하지 마! 시간 아깝다. 그거 생각보다 별거 아니야.'],
    ['생하일시','생각하지 말기, 일단 시작하기.']
  ];
  var bubble=document.createElement('button');bubble.type='button';bubble.className='kitten-cheer';bubble.hidden=true;layer.removeAttribute('aria-hidden');layer.appendChild(bubble);
  var savedPositions=[];
  try { savedPositions=JSON.parse(localStorage.getItem('dashboard-kitten-positions-v1'))||[]; } catch(error) {}
  var draggedCat=null;
  function rememberPositions(){
    var area=panel.getBoundingClientRect();
    savedPositions=cats.map(function(cat){return {x:cat.point.x/area.width,y:cat.point.y/area.height};});
    try { localStorage.setItem('dashboard-kitten-positions-v1',JSON.stringify(savedPositions)); } catch(error) {}
  }
  function nearestSpot(cat,desired){
    var world=platforms(),best=null,distance=Infinity;
    function consider(point){
      if(!world.safe(point) || !cats.every(function(other){return other===cat || other.el.hidden || apart(point,other.point);}))return;
      var d=Math.hypot(point.x-desired.x,point.y-desired.y);
      if(d<distance){best=point;distance=d;}
    }
    consider(desired);
    if(best)return best;
    for(var y=world.top;y<=world.bottom;y+=8)for(var x=world.left;x<=world.right-51;x+=8)consider({x:x,y:y});
    return best;
  }
  cats.forEach(function(cat,index){
    var drag=null;
    cat.el.title='잡아서 위치 옮기기';cat.el.tabIndex=0;cat.el.setAttribute('role','button');
    cat.el.setAttribute('aria-label',(index?'점박이':'검은 고양이')+' 위치 옮기기 · 방향키로도 이동');
    cat.el.querySelector('svg').setAttribute('aria-hidden','true');
    function place(point){cat.point=point;cat.el.style.transform='translate('+point.x+'px,'+point.y+'px)';}
    cat.el.addEventListener('pointerdown',function(event){
      if(event.button!==0 || draggedCat)return;
      event.preventDefault();cat.el.focus({preventScroll:true});bubble.hidden=true;expanded=false;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,origin:{x:cat.point.x,y:cat.point.y},desired:cat.point};
      draggedCat=cat;cat.el.classList.add('is-dragged');cat.el.setPointerCapture(event.pointerId);
    });
    cat.el.addEventListener('pointermove',function(event){
      if(!drag || drag.id!==event.pointerId)return;
      event.preventDefault();drag.desired={x:drag.origin.x+event.clientX-drag.x,y:drag.origin.y+event.clientY-drag.y};
      var point=nearestSpot(cat,drag.desired);if(point)place(point);
    });
    function finish(event,cancel){
      if(!drag || drag.id!==event.pointerId)return;
      var current=drag;drag=null;draggedCat=null;cat.el.classList.remove('is-dragged');
      var point=cancel?current.origin:nearestSpot(cat,current.desired)||current.origin;
      place(point);if(cat.el.hasPointerCapture(current.id))cat.el.releasePointerCapture(current.id);
      if(!cancel)rememberPositions();
    }
    cat.el.addEventListener('pointerup',function(event){finish(event,false);});
    cat.el.addEventListener('pointercancel',function(event){finish(event,true);});
    cat.el.addEventListener('lostpointercapture',function(event){finish(event,true);});
    cat.el.addEventListener('keydown',function(event){
      if(event.key==='Escape' && drag){finish({pointerId:drag.id},true);return;}
      var deltas={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]},d=deltas[event.key];
      if(!d)return;event.preventDefault();var point=nearestSpot(cat,{x:cat.point.x+d[0],y:cat.point.y+d[1]});
      if(point){place(point);rememberPositions();}
    });
  });
  var initialized=false, activeTime=0,lastTick=Date.now(),nextCheer=60000,hideAt=0,lastCheer=-1,bubblePoint=null,expanded=false;
  bubble.addEventListener('click',function(){
    if(expanded){bubble.hidden=true;expanded=false;return;}
    var detail=bubble.querySelector('span');detail.hidden=false;expanded=true;
    bubble.setAttribute('aria-expanded','true');bubble.setAttribute('aria-label',cheers[lastCheer][0]+' · '+cheers[lastCheer][1]+' · 누르면 닫기');hideAt=Infinity;
    if(!platforms().safe(bubblePoint,bubble.offsetWidth,bubble.offsetHeight)){bubble.hidden=true;expanded=false;}
  });
  function cheer(world){
    var visible=cats.filter(function(cat){return !cat.el.hidden && world.safe(cat.point);});
    if(!visible.length)return;
    var cat=visible[Math.floor(Math.random()*visible.length)];
    var choices=cheers.map(function(_,index){return index;}).filter(function(index){return index!==lastCheer;});
    lastCheer=choices[Math.floor(Math.random()*choices.length)];
    bubble.replaceChildren();var title=document.createElement('strong'),detail=document.createElement('span');
    expanded=false;bubble.setAttribute('aria-expanded','false');bubble.setAttribute('aria-label',cheers[lastCheer][0]+' · 누르면 뜻 보기');title.textContent=cheers[lastCheer][0];detail.textContent=cheers[lastCheer][1];bubble.append(title,detail);bubble.hidden=false;
    var width=bubble.offsetWidth,height=bubble.offsetHeight;
    var candidates=[{x:cat.point.x-width/2+25,y:cat.point.y-height-8},{x:cat.point.x+59,y:cat.point.y},{x:cat.point.x-width-8,y:cat.point.y},{x:cat.point.x-width/2+25,y:cat.point.y+59}];
    bubblePoint=candidates.find(function(point){return world.safe(point,width,height) && cats.every(function(other){return other.el.hidden || point.x+width<=other.point.x || point.x>=other.point.x+51 || point.y+height<=other.point.y || point.y>=other.point.y+51;});});
    if(!bubblePoint){bubble.hidden=true;return;}
    detail.hidden=true;
    bubble.style.left=bubblePoint.x+'px';bubble.style.top=bubblePoint.y+'px';hideAt=activeTime+8000;
  }
  function update() {
    var now=Date.now(),delta=Math.min(500,now-lastTick);lastTick=now;
    if(panel.hidden){initialized=false;bubble.hidden=true;expanded=false;return;}
    var world=platforms();
    layer.style.clipPath='inset('+world.top+'px '+Math.max(0,world.width-world.right)+'px 0 '+world.left+'px)';
    if(!initialized){
      cats.forEach(function(cat,index){
        var options=world.points.filter(function(p){return world.safe({x:p.left,y:p.y}) && cats.slice(0,index).every(function(other){return other.el.hidden || apart({x:p.left,y:p.y},other.point);});});
        cat.el.hidden=!options.length;var area=panel.getBoundingClientRect(),saved=savedPositions[index];
        var restored=saved&&{x:saved.x*area.width,y:saved.y*area.height};
        if(restored && world.safe(restored) && cats.slice(0,index).every(function(other){return other.el.hidden||apart(restored,other.point);})){cat.el.hidden=false;cat.point=restored;cat.el.style.transform='translate('+restored.x+'px,'+restored.y+'px)';return;}
        if(options.length){var shelf=options[Math.floor(options.length/2)];cat.point={x:shelf.left,y:shelf.y};cat.el.style.transform='translate('+cat.point.x+'px,'+cat.point.y+'px)';}
      });
      initialized=true;
    }
    var paused=draggedCat||document.hidden||reduced.matches||document.getElementById('todo-editor').open||!document.getElementById('detail-overlay').hidden||window.DashboardPaymentPet&&window.DashboardPaymentPet.paused();
    layer.classList.toggle('is-resting',!!paused);
    if(paused){bubble.hidden=true;expanded=false;return;}
    activeTime+=delta;
    if(!bubble.hidden && (activeTime>=hideAt || !world.safe(bubblePoint,bubble.offsetWidth,bubble.offsetHeight))){bubble.hidden=true;expanded=false;}
    if(activeTime>=nextCheer && !expanded){cheer(world);nextCheer=activeTime+90000+Math.random()*90000;}
    cats.forEach(function(cat){cat.el.style.visibility=world.safe(cat.point)?'visible':'hidden';});
  }
  setInterval(update,300);
  update();
}());
