(function () {
  'use strict';
  function position(from,to,t,jump) {
    var p = Math.max(0,Math.min(1,t));
    return {x:from.x+(to.x-from.x)*p,y:from.y+(to.y-from.y)*p-(jump ? Math.sin(Math.PI*p)*Math.min(85,30+Math.abs(to.y-from.y)*.35) : 0)};
  }
  if (typeof module === 'object' && module.exports) { module.exports={position:position}; return; }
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
      '</g></g></svg>';
  }
  var cats=[false,true].map(function (calico,index) {
    var el=document.createElement('div');el.className='todo-kitten '+(calico?'is-calico':'is-black');el.innerHTML=drawing(calico);layer.appendChild(el);
    return {el:el,from:{x:20+index*90,y:90},to:{x:20+index*90,y:90},point:{x:20+index*90,y:90},start:0,duration:0,wait:index*1200,face:1};
  });
  function platforms() {
    var area=panel.getBoundingClientRect(), controls=panel.querySelector('.todo-controls').getBoundingClientRect();
    var top=controls.bottom-area.top+8,bottom=area.height-12;
    var today=document.getElementById('todo-today').getBoundingClientRect();
    var points=[{left:Math.max(8,today.left-area.left+8),right:Math.min(area.width-80,today.right-area.left-78),y:Math.max(top,bottom-76)}];
    panel.querySelectorAll('#todo-today .todo-row,#todo-today .todo-schedule-row,#todo-today .todo-day-heading').forEach(function (row) {
      var r=row.getBoundingClientRect(), y=r.top-area.top-62;
      if(y>=top && y<bottom-64)points.push({left:r.left-area.left,right:Math.max(r.left-area.left,r.right-area.left-76),y:y});
    });
    return {points:points,top:top,bottom:Math.max(top,bottom-76),width:area.width};
  }
  var last=0,elapsed=0,initialized=false;
  function frame(time) {
    requestAnimationFrame(frame);
    var dt=Math.min(50,time-(last||time));last=time;
    if(!panel.hidden&&!initialized){
      var initial=platforms(),shelf=initial.points[0];
      cats.forEach(function(cat,index){cat.point={x:shelf.left+index*Math.min(90,Math.max(0,shelf.right-shelf.left)),y:shelf.y};cat.from=cat.point;cat.to=cat.point;});
      initialized=true;
    }
    var paused=panel.hidden||document.hidden||reduced.matches||document.getElementById('todo-editor').open||!document.getElementById('detail-overlay').hidden||window.DashboardPaymentPet&&window.DashboardPaymentPet.paused()||panel.querySelector('.todo-dragging');
    layer.classList.toggle('is-resting',!!paused);
    if(paused)return;
    elapsed+=dt;
    var world=platforms();
    layer.style.clipPath='inset('+world.top+'px 0 0 0)';
    cats.forEach(function(cat,index){
      if(elapsed>=cat.start+cat.duration+cat.wait){
        var shelf=world.points[Math.floor(Math.random()*world.points.length)];
        cat.from={x:Math.max(8,Math.min(world.width-80,cat.point.x)),y:Math.max(world.top,Math.min(world.bottom,cat.point.y))};
        cat.to={x:shelf.left+Math.random()*Math.max(0,shelf.right-shelf.left),y:shelf.y};
        cat.jump=Math.abs(cat.to.y-cat.from.y)>15;
        cat.duration=cat.jump?850:Math.max(1300,Math.abs(cat.to.x-cat.from.x)/35*1000);
        cat.start=elapsed;cat.wait=1800+Math.random()*2500;
        cat.face=cat.to.x>=cat.from.x?1:-1;
      }
      var progress=cat.duration?(elapsed-cat.start)/cat.duration:1,moving=progress<1;
      cat.point=position(cat.from,cat.to,progress,cat.jump);
      cat.el.style.transform='translate('+cat.point.x+'px,'+cat.point.y+'px)';
      cat.el.style.setProperty('--kitten-face',cat.face);
      cat.el.classList.toggle('is-walking',moving&&!cat.jump);cat.el.classList.toggle('is-jumping',moving&&cat.jump);
    });
  }
  requestAnimationFrame(frame);
}());
