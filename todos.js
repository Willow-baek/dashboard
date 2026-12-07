(function () {
  'use strict';
  var S = window.Schedule, M = window.DashboardTodoModel, config = window.DashboardConfig;
  var panel = document.getElementById('todo-panel'), schedule = document.querySelector('.schedule-layout');
  var header = document.querySelector('.day-header'), editor = document.getElementById('todo-editor');
  var todayPanel = document.getElementById('todo-today');
  if (!todayPanel) { todayPanel = document.createElement('section'); todayPanel.id = 'todo-today'; todayPanel.className = 'todo-today'; panel.insertBefore(todayPanel,panel.firstChild); }
  if (!panel.querySelector('.todo-scroll-body')) { var scrollBody = document.createElement('div'); scrollBody.className = 'todo-scroll-body'; Array.prototype.slice.call(panel.children).forEach(function (child) { if (child !== todayPanel) scrollBody.appendChild(child); }); panel.appendChild(scrollBody); }
  var storageKey = 'home-dashboard-todos-v1', cacheKey = storageKey + '-shared';
  function read(key,fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (error) { return fallback; } }
  function store(key,value) { localStorage.setItem(key,JSON.stringify(value)); }
  function node(tag,className,text) { var element = document.createElement(tag); if (className) element.className = className; if (text != null) element.textContent = text; return element; }
  function uuid() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'todo-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); }
  function today() { return S.seoulKey(new Date()); }
  function key() { return read('home-dashboard-v2-payment-key',''); }
  var localItems = read(storageKey,[]), cached = read(cacheKey,{items:[],ready:false});
  var sharedItems = cached.items, sharedReady = false, knownShared = cached.ready;
  var week = S.weekStart(today()), busy = false, syncing = false, draft = null, undo = null;
  var message = '', connectionMessage = '', restoreFocus = null, revision = 0, dragging = false;
  function rememberFocus() {
    var active = document.activeElement, row = active && active.closest('.todo-row');
    if (row) restoreFocus = {id:row.dataset.todoId,index:Array.prototype.indexOf.call(row.querySelectorAll('input,button'),active)};
  }
  function all() { return sharedItems.concat(localItems.filter(function (item) { return !sharedItems.some(function (shared) { return shared.id === item.id; }); }).map(function (item) { return Object.assign({},item,{local:true}); })); }
  function persistShared(items) { sharedItems = items; knownShared = true; sharedReady = true; store(cacheKey,{items:items,ready:true}); }
  async function request(body) {
    if (!key() || !config.payments || !config.payments.endpoint) throw new Error('가족 결제기록 연결에서 연결 코드를 먼저 입력해줘.');
    var controller = window.AbortController ? new AbortController() : null;
    var timeout = setTimeout(function () { if (controller) controller.abort(); },45000);
    try {
      var response = await fetch(config.payments.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({},body,{key:key()})),signal:controller ? controller.signal : undefined});
      if (!response.ok) throw new Error('연결 응답을 확인하지 못했어.');
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  function status(text,error) { message = text; var feedback = document.getElementById('todo-feedback'); feedback.textContent = text; feedback.classList.toggle('sr-only',!error); }
  function setBusy(value) { busy = value; panel.classList.toggle('todo-busy',value); panel.querySelectorAll('button,input[type="checkbox"]').forEach(function (control) { control.disabled = value; }); document.getElementById('todo-save').disabled = value; }
  async function sync() {
    if (syncing || busy || dragging || document.hidden) return;
    if (!key()) { sharedReady = false; connectionMessage = '이 기기에만 저장 · 기존 가족 연결 코드로 공유할 수 있어'; render(); return; }
    syncing = true;
    var startedRevision = revision;
    var previousSnapshot = JSON.stringify(sharedItems), wasReady = sharedReady;
    try {
      var data = await request({action:'todos.list'});
      if (startedRevision !== revision || dragging) return;
      if (!data.ok || !Array.isArray(data.items)) {
        sharedReady = false;
        connectionMessage = knownShared ? '공유 연결 확인 필요 · 저장은 연결 복구 후 가능' : '이 기기에만 저장 · 가족 공유 서버 업데이트가 필요해';
      } else { persistShared(data.items); connectionMessage = '가족 공유 연결됨 · 변경 내용은 함께 반영돼'; }
    } catch (error) { sharedReady = false; connectionMessage = knownShared ? '마지막 공유 목록 · 연결을 확인한 뒤 저장해줘' : '이 기기에만 저장 · 공유 연결을 확인해줘'; }
    finally { syncing = false; }
    if (!sharedReady) status('공유 연결을 확인하지 못했어. 연결되면 다시 불러올게.',true);
    if (!wasReady || !sharedReady || previousSnapshot !== JSON.stringify(sharedItems)) render();
    if (sharedReady && localItems.length) await shareLocal();
  }
  async function save(item) {
    if (busy) return false;
    var cleaned;
    try { cleaned = M.clean(item); } catch (error) { status(error.message,true); document.getElementById('todo-editor-feedback').textContent = error.message; return false; }
    rememberFocus(); revision++; setBusy(true);
    try {
      if (cleaned.local || !knownShared && !sharedReady) {
        var previous = localItems.filter(function (entry) { return entry.id === cleaned.id; })[0];
        if ((previous ? previous.version : 0) !== (cleaned.version || 0)) throw new Error('다른 창에서 바뀌었어. 최신 내용을 다시 열어줘.');
        cleaned.version = (cleaned.version || 0) + 1;
        cleaned.local = true;
        cleaned.completedAt = cleaned.done ? previous && previous.done ? previous.completedAt : new Date().toISOString() : '';
        cleaned.updatedAt = new Date().toISOString();
        var next = M.upsert(localItems,cleaned);
        store(storageKey,next); localItems = next;
      } else {
        if (!key()) throw new Error('가족 연결 코드를 연결한 뒤 다시 저장해줘.');
        var data = await request({action:'todos.save',item:cleaned,expectedVersion:cleaned.version || 0,requestId:uuid()});
        if (!data.ok) {
          var confirmed = Array.isArray(data.items) && data.items.filter(function (entry) { return entry.id === cleaned.id; })[0];
          if (data.code === 'conflict' && !cleaned.version && confirmed && confirmed.title === cleaned.title && confirmed.week === cleaned.week && confirmed.date === cleaned.date && confirmed.done === cleaned.done && confirmed.deleted === cleaned.deleted && JSON.stringify(confirmed.steps) === JSON.stringify(cleaned.steps)) { persistShared(data.items); return true; }
          if (Array.isArray(data.items)) { persistShared(data.items); document.getElementById('todo-reload-draft').hidden = !draft; }
          throw new Error(data.error || '저장하지 못했어. 최신 목록을 확인해줘.');
        }
        persistShared(data.items);
      }
      return true;
    } catch (error) {
      var text = error.name === 'AbortError' ? '저장 응답을 확인하지 못했어. 새로 불러온 뒤 완료 여부를 확인해줘.' : error.message;
      status(text,true); document.getElementById('todo-editor-feedback').textContent = text; return false;
    } finally { setBusy(false); render(); if (localItems.length && key()) setTimeout(sync,0); }
  }
  function action(label,callback,className) { var button = node('button',className || 'todo-small-button',label); button.type = 'button'; button.addEventListener('click',callback); return button; }
  function noticeUndo(previous,text) { var current = all().filter(function (item) { return item.id === previous.id; })[0]; undo = {before:previous,afterVersion:current.version}; status(text + ' · 되돌릴 수 있어'); renderUndo(); }
  function renderUndo() {
    var bar = document.getElementById('todo-undo'); bar.replaceChildren(); bar.hidden = !undo;
    if (!undo) return;
    bar.appendChild(action('방금 변경 되돌리기',async function () {
      var current = all().filter(function (item) { return item.id === undo.before.id; })[0];
      if (!current) return;
      if (current.version !== undo.afterVersion) { undo = null; status('그 뒤에 수정된 내용이 있어. 최신 내용을 확인해줘.',true); renderUndo(); return; }
      if (await save(Object.assign({},undo.before,{version:undo.afterVersion,local:current.local}))) { undo = null; status('되돌렸어.'); renderUndo(); }
    }));
  }
  async function change(item,patch,text) {
    if (await save(Object.assign({},item,patch))) {
      noticeUndo(item,text);
    }
  }
  function dragHandle(handle,element,item) {
    var state = null, suppressClick = false;
    handle.style.touchAction = 'none';
    handle.title = '끌어서 순서 변경 · 짧게 누르면 메뉴';
    handle.addEventListener('click',function (event) {
      if (suppressClick) { event.preventDefault(); event.stopImmediatePropagation(); suppressClick = false; }
    },true);
    handle.addEventListener('keydown',function (event) {
      if (!event.altKey || !['ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      var siblings = M.ordered(all()).filter(function (entry) { return !entry.deleted && M.displayDate(entry,today()) === M.displayDate(item,today()); });
      var moved = M.reorder(siblings,item.id,event.key === 'ArrowUp' ? -1 : 1);
      if (moved) change(item,{order:moved.order},'순서를 바꿨어');
    });
    handle.addEventListener('pointerdown',function (event) {
      if (busy || dragging || event.button !== 0) return;
      suppressClick = false;
      state = {id:event.pointerId,x:event.clientX,y:event.clientY,active:false,target:null,after:false};
      handle.setPointerCapture(event.pointerId);
    });
    function clearTarget() {
      if (state && state.target) state.target.classList.remove('todo-drop-before','todo-drop-after');
    }
    function finish(event,cancelled) {
      if (!state || event.pointerId !== state.id) return;
      var current = state, target = current.target, after = current.after;
      clearTarget(); state = null; dragging = false;
      element.classList.remove('todo-dragging');
      element.style.transform = '';
      handle.removeAttribute('aria-pressed');
      document.removeEventListener('pointermove',move);
      document.removeEventListener('pointerup',up);
      document.removeEventListener('pointercancel',cancel);
      document.removeEventListener('keydown',escape);
      if (handle.hasPointerCapture(current.id)) handle.releasePointerCapture(current.id);
      if (!current.active) return;
      suppressClick = true;
      if (cancelled || !target) return;
      var siblings = M.ordered(all()).filter(function (entry) { return !entry.deleted && M.displayDate(entry,today()) === M.displayDate(item,today()); });
      var remaining = siblings.filter(function (entry) { return entry.id !== item.id; });
      var index = remaining.findIndex(function (entry) { return entry.id === target.dataset.todoId; }) + (after ? 1 : 0);
      var oldIndex = siblings.findIndex(function (entry) { return entry.id === item.id; });
      if (index === oldIndex) return;
      var moved = M.reorder(siblings,item.id,index - oldIndex);
      if (moved) change(item,{order:moved.order},'순서를 바꿨어');
    }
    function move(event) {
      if (!state || event.pointerId !== state.id) return;
      if (!state.active && Math.hypot(event.clientX-state.x,event.clientY-state.y) < 6) return;
      event.preventDefault(); state.active = true; dragging = true;
      element.classList.add('todo-dragging'); handle.setAttribute('aria-pressed','true');
      element.style.transform = 'translate(' + (event.clientX-state.x) + 'px,' + (event.clientY-state.y) + 'px)';
      var container = element.parentElement, bounds = container.getBoundingClientRect();
      var scroller = container.closest('.todo-scroll-body') || container;
      var scrollBounds = scroller.getBoundingClientRect();
      if (event.clientY < scrollBounds.top + 36) scroller.scrollTop -= 18;
      if (event.clientY > scrollBounds.bottom - 36) scroller.scrollTop += 18;
      clearTarget(); state.target = null;
      if (event.clientX < bounds.left-24 || event.clientX > bounds.right+24 || event.clientY < scrollBounds.top-24 || event.clientY > scrollBounds.bottom+24) return;
      var closest = null, distance = Infinity;
      container.querySelectorAll('.todo-row').forEach(function (candidate) {
        if (candidate === element) return;
        var rect = candidate.getBoundingClientRect();
        var dx = Math.max(rect.left-event.clientX,0,event.clientX-rect.right);
        var dy = Math.max(rect.top-event.clientY,0,event.clientY-rect.bottom);
        var score = dx*dx + dy*dy;
        if (score < distance) { distance = score; closest = candidate; }
      });
      if (!closest) return;
      var rect = closest.getBoundingClientRect(); state.target = closest;
      state.after = event.clientY > rect.top + rect.height/2;
      closest.classList.add(state.after ? 'todo-drop-after' : 'todo-drop-before');
    }
    function up(event) { finish(event,false); }
    function cancel(event) { finish(event,true); }
    function escape(event) { if (event.key === 'Escape' && state) { event.preventDefault(); finish({pointerId:state.id},true); } }
    handle.addEventListener('pointerdown',function () {
      if (!state) return;
      document.addEventListener('pointermove',move,{passive:false});
      document.addEventListener('pointerup',up);
      document.addEventListener('pointercancel',cancel);
      document.addEventListener('keydown',escape);
    });
    handle.addEventListener('lostpointercapture',function (event) { if (state) finish(event,true); });
  }
  function row(item) {
    var element = node('div','todo-row' + (item.done ? ' is-done' : ''));
    element.dataset.todoId = item.id;
    var check = node('input','todo-check'); check.type = 'checkbox'; check.checked = item.done; check.setAttribute('aria-label',item.title + (item.done ? ' 완료 취소' : ' 완료 표시'));
    check.addEventListener('change',function () { change(item,{done:check.checked},check.checked ? '완료로 표시했어' : '다시 이어 할 수 있어'); });
    element.appendChild(check);
    var body = node('div','todo-row-body');
    body.appendChild(action(item.title,function () { openEditor(item); },'todo-title-button'));
    if (item.done) body.appendChild(node('span','todo-done-badge','완료'));
    if (!item.date) body.appendChild(node('span','todo-local-badge','날짜 미정'));
    if (item.local && knownShared) body.appendChild(node('span','todo-local-badge','이 기기'));
    item.steps.forEach(function (step,index) {
      var label = node('label','todo-step'), smallCheck = node('input'); smallCheck.type = 'checkbox'; smallCheck.checked = step.done;
      smallCheck.addEventListener('change',function () { var steps = item.steps.map(function (entry,position) { return {text:entry.text,done:position === index ? smallCheck.checked : entry.done}; }); change(item,{steps:steps},'작은 단계를 바꿨어'); });
      label.appendChild(smallCheck); label.appendChild(node('span','',step.text)); body.appendChild(label);
    });
    element.appendChild(body);
    var menu = node('div','todo-move-menu'); menu.hidden = true;
    var more = action('···',function () { menu.hidden = !menu.hidden; more.setAttribute('aria-expanded',String(!menu.hidden)); },'todo-more');
    more.setAttribute('aria-label',item.title + ' 순서·날짜 변경·삭제'); more.setAttribute('aria-expanded','false'); element.appendChild(more);
    dragHandle(more,element,item);
    [['tomorrow','내일로'],['next','다음 주로']].forEach(function (option) { menu.appendChild(action(option[1],function () { change(item,M.move(item,option[0],today(),week),option[1] + ' 옮겼어'); })); });
    menu.appendChild(action('날짜 선택',function () { openEditor(item); document.getElementById('todo-edit-date').focus(); }));
    menu.appendChild(action('삭제',function () { change(item,{deleted:true},'목록에서 지웠어'); })); element.appendChild(menu);
    return element;
  }
  function render() {
    rememberFocus();
    var items = M.visible(M.ordered(all()),week);
    var scheduleEvents = window.DashboardScheduleEvents ? window.DashboardScheduleEvents(week < today() ? week : today(),S.addDays(week,6) > today() ? S.addDays(week,6) : today()) : [];
    document.getElementById('todo-week-label').textContent = S.dateLabel(week) + ' — ' + S.dateLabel(S.addDays(week,6));
    document.getElementById('todo-connection-status').textContent = connectionMessage || '이 기기에 저장 · 가족 공유 연결 확인 중';
    document.getElementById('todo-share-local').hidden = true;
    document.getElementById('todo-connect').hidden = !!key();
    document.querySelector('.todo-connection').hidden = !!key();
    var list = document.getElementById('todo-groups'), pastList = document.getElementById('todo-past-groups');
    list.replaceChildren(); pastList.replaceChildren(); todayPanel.replaceChildren();
    function groupFor(date,matching,isToday) {
      var group = node('section',isToday ? 'todo-today-content' : 'todo-day');
      var heading = node('h3','todo-day-heading');
      heading.appendChild(node('span','',isToday ? '오늘 할 일 · ' + S.dateLabel(date) : S.dateLabel(date)));
      heading.appendChild(node('span','todo-day-count',matching.length ? matching.filter(function (item) { return item.done; }).length + '개 완료 · ' + matching.length + '개' : ''));
      group.appendChild(heading);
      var content = node('div',isToday ? 'todo-today-items' : 'todo-day-items');
      var appointments = scheduleEvents.filter(function (event) { return event.date <= date && (event.endDate || event.date) >= date; });
      if (!matching.length && !appointments.length) content.appendChild(node('p','todo-empty','할 일 없음'));
      appointments.forEach(function (event) {
        var entry = node('div','todo-schedule-row');
        entry.appendChild(node('span','todo-schedule-label','일정표 · ' + (event.time ? S.clockLabel(event.time) : '시간 확인 필요')));
        entry.appendChild(node('span','todo-schedule-title',event.title));
        content.appendChild(entry);
      });
      matching.forEach(function (item) { content.appendChild(row(item)); }); group.appendChild(content); return group;
    }
    todayPanel.appendChild(groupFor(today(),M.ordered(all()).filter(function (item) { return !item.deleted && M.displayDate(item,today()) === today(); }),true));
    Array.from({length:7},function (_,index) { return S.addDays(week,index); }).filter(function (date) { return date !== today(); }).forEach(function (date) {
      (date < today() ? pastList : list).appendChild(groupFor(date,items.filter(function (item) { return M.displayDate(item,today()) === date; }),false));
    });
    if (!pastList.children.length) pastList.appendChild(node('p','todo-empty','지난 날짜 없음'));
    if (!list.children.length) list.appendChild(node('p','todo-empty','남은 날짜 없음'));
    var cats = node('div','todo-cats'); cats.setAttribute('aria-hidden','true');
    cats.appendChild(node('span','todo-black-cat','🐈‍⬛'));
    cats.appendChild(node('span','todo-spotted-cat'));
    todayPanel.appendChild(cats);
    renderUndo(); document.getElementById('todo-feedback').textContent = message;
    if (restoreFocus && !editor.open) {
      var focusedRow = Array.prototype.filter.call(panel.querySelectorAll('.todo-row'),function (element) { return element.dataset.todoId === restoreFocus.id; })[0];
      var control = focusedRow && focusedRow.querySelectorAll('input,button')[restoreFocus.index];
      restoreFocus = null; if (control) control.focus({preventScroll:true});
    }
  }
  function openEditor(item) {
    draft = item ? Object.assign({},item,{steps:item.steps.slice()}) : {id:uuid(),title:'',date:week === S.weekStart(today()) ? today() : week,week:week,steps:[],done:false,deleted:false,version:0,local:!sharedReady && !knownShared};
    document.getElementById('todo-editor-title').textContent = item ? '할 일 수정' : '할 일 추가';
    document.getElementById('todo-edit-title').value = draft.title;
    document.getElementById('todo-edit-date').value = draft.date;
    document.getElementById('todo-edit-steps').value = draft.steps.map(function (step) { return step.text; }).join('\n');
    document.getElementById('todo-editor-feedback').textContent = !sharedReady && !knownShared ? (key() ? '연결되면 자동으로 가족에게 공유돼.' : '가족 연결 코드를 먼저 연결하면 함께 볼 수 있어.') : '';
    document.getElementById('todo-reload-draft').hidden = true;
    if (!editor.open) editor.showModal(); document.getElementById('todo-edit-title').focus();
  }
  function toggle(force) {
    var open = force == null ? panel.hidden : force;
    document.getElementById('dashboard').classList.toggle('todo-open',open);
    panel.hidden = !open; schedule.hidden = open;
    document.getElementById('todo-toggle').setAttribute('aria-expanded',String(open));
    document.getElementById('todo-toggle').textContent = open ? '일정으로 돌아가기' : '이번 주 할 일';
    if (open) { render(); sync(); }
    if (window.DashboardHouseCat) window.DashboardHouseCat.refresh();
  }
  document.getElementById('todo-toggle').addEventListener('click',function () { toggle(); });
  header.addEventListener('dblclick',function (event) { if (event.target.closest('button')) return; event.preventDefault(); toggle(); });
  document.getElementById('todo-prev').addEventListener('click',function () { week = S.addDays(week,-7); render(); });
  document.getElementById('todo-next').addEventListener('click',function () { week = S.addDays(week,7); render(); });
  document.getElementById('todo-this-week').addEventListener('click',function () { week = S.weekStart(today()); render(); });
  document.getElementById('todo-add-detail').addEventListener('click',function () { openEditor(null); });
  document.getElementById('todo-editor-close').addEventListener('click',function () { if (!busy) editor.close(); });
  editor.addEventListener('cancel',function (event) { if (busy) event.preventDefault(); });
  document.getElementById('todo-edit-form').addEventListener('submit',async function (event) {
    event.preventDefault(); if (busy) return;
    var title = document.getElementById('todo-edit-title').value, date = document.getElementById('todo-edit-date').value;
    var steps = document.getElementById('todo-edit-steps').value.split('\n').filter(function (text) { return text.trim(); }).map(function (text,index) { var previous = draft.steps[index]; return {text:text.trim(),done:!!(previous && previous.text === text.trim() && previous.done)}; });
    if (await save(Object.assign({},draft,{title:title,date:date,week:date ? S.weekStart(date) : draft.week,steps:steps}))) { undo = null; week = date ? S.weekStart(date) : draft.week; editor.close(); render(); status('할 일을 저장했어.'); }
  });
  document.getElementById('todo-reload-draft').addEventListener('click',function () { var latest = all().filter(function (item) { return item.id === draft.id; })[0]; if (latest) openEditor(latest); });
  document.getElementById('todo-sync').addEventListener('click',sync);
  document.getElementById('todo-connect').addEventListener('click',function () { document.getElementById('payment-connect').click(); });
  async function shareLocal() {
    if (busy || !sharedReady) return; setBusy(true);
    try {
      for (var item of localItems.slice()) {
        var existing = sharedItems.filter(function (shared) { return shared.id === item.id; })[0];
        if (existing && (existing.title !== item.title || existing.week !== item.week || existing.date !== item.date || existing.done !== item.done || existing.deleted !== item.deleted || JSON.stringify(existing.steps) !== JSON.stringify(item.steps))) throw new Error('같은 할 일의 공유 내용이 달라. 이 기기의 원본은 보관했으니 내용을 확인해줘.');
        if (!existing) {
          var data = await request({action:'todos.save',item:M.clean(item),expectedVersion:0,requestId:uuid()});
          if (!data.ok) throw new Error(data.error || '공유 저장을 확인해줘.'); persistShared(data.items);
        }
        var next = localItems.filter(function (entry) { return entry.id !== item.id; }); store(storageKey,next); localItems = next;
      }
      status('가족 목록에 저장했어.');
    } catch (error) { status(error.message,true); } finally { setBusy(false); render(); }
  }
  document.getElementById('todo-share-local').addEventListener('click',shareLocal);
  window.addEventListener('storage',function (event) { if (event.key === storageKey) { localItems = read(storageKey,[]); render(); } if (event.key === 'home-dashboard-v2-payment-key') sync(); });
  document.addEventListener('visibilitychange',function () { if (!document.hidden) sync(); });
  window.addEventListener('online',sync);
  window.addEventListener('dashboard-schedules-updated',function () { if (!panel.hidden && !dragging && !busy) render(); });
  window.addEventListener('focus',sync);
  setInterval(function () {
    if (panel.hidden || document.hidden) return;
    var cats = todayPanel.querySelector('.todo-cats');
    if (!cats) return;
    var paused = editor.open || !document.getElementById('detail-overlay').hidden || window.DashboardPaymentPet && window.DashboardPaymentPet.paused();
    cats.classList.toggle('is-paused',!!paused);
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var rows = todayPanel.querySelectorAll('.todo-row,.todo-schedule-row');
    var area = todayPanel.getBoundingClientRect();
    var target = rows.length ? rows[Math.floor(Date.now()/6000)%rows.length].getBoundingClientRect().top-area.top : 52;
    cats.style.top = Math.max(40,Math.min(area.height-60,target)) + 'px';
  },1000);
  setInterval(sync,5000);
  sync();
  new MutationObserver(function () { if (document.getElementById('detail-overlay').hidden) sync(); }).observe(document.getElementById('detail-overlay'),{attributes:true,attributeFilter:['hidden']});
}());
