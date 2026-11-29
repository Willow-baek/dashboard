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
  var week = S.weekStart(today()), busy = false, syncing = false, draft = null, pendingAdd = null, undo = null;
  var encouragement = read(storageKey + '-encouragement',true);
  var message = '', connectionMessage = '', celebratedAt = null, restoreFocus = null;
  function rememberFocus() {
    var active = document.activeElement, row = active && active.closest('.todo-row');
    if (row) restoreFocus = {id:row.dataset.todoId,index:Array.prototype.indexOf.call(row.querySelectorAll('input,button'),active)};
  }
  function all() { return sharedItems.concat(localItems.filter(function (item) { return !sharedItems.some(function (shared) { return shared.id === item.id; }); }).map(function (item) { return Object.assign({},item,{local:true}); })); }
  function persistShared(items) { sharedItems = items; knownShared = true; sharedReady = true; store(cacheKey,{items:items,ready:true}); }
  async function request(body) {
    if (!key() || !config.payments || !config.payments.endpoint) throw new Error('가족 결제기록 연결에서 연결 코드를 먼저 입력해줘.');
    var controller = window.AbortController ? new AbortController() : null;
    var timeout = setTimeout(function () { if (controller) controller.abort(); },18000);
    try {
      var response = await fetch(config.payments.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({},body,{key:key()})),signal:controller ? controller.signal : undefined});
      if (!response.ok) throw new Error('연결 응답을 확인하지 못했어.');
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  function status(text) { message = text; document.getElementById('todo-feedback').textContent = text; }
  function setBusy(value) { busy = value; panel.classList.toggle('todo-busy',value); panel.querySelectorAll('button,input[type="checkbox"]').forEach(function (control) { control.disabled = value; }); document.getElementById('todo-save').disabled = value; }
  async function sync() {
    if (syncing || busy || panel.hidden || document.hidden) return;
    if (!key()) { sharedReady = false; connectionMessage = '이 기기에만 저장 · 기존 가족 연결 코드로 공유할 수 있어'; render(); return; }
    syncing = true;
    try {
      var data = await request({action:'todos.list'});
      if (!data.ok || !Array.isArray(data.items)) {
        sharedReady = false;
        connectionMessage = knownShared ? '공유 연결 확인 필요 · 저장은 연결 복구 후 가능' : '이 기기에만 저장 · 가족 공유 서버 업데이트가 필요해';
      } else { persistShared(data.items); connectionMessage = '가족 공유 연결됨 · 변경 내용은 함께 반영돼'; }
    } catch (error) { sharedReady = false; connectionMessage = knownShared ? '마지막 공유 목록 · 연결을 확인한 뒤 저장해줘' : '이 기기에만 저장 · 공유 연결을 확인해줘'; }
    syncing = false; render();
  }
  async function save(item) {
    if (busy) return false;
    var cleaned;
    try { cleaned = M.clean(item); } catch (error) { status(error.message); document.getElementById('todo-editor-feedback').textContent = error.message; return false; }
    rememberFocus(); setBusy(true);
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
        if (!sharedReady) throw new Error('가족 공유 연결을 확인한 뒤 다시 저장해줘.');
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
      status(text); document.getElementById('todo-editor-feedback').textContent = text; return false;
    } finally { setBusy(false); render(); }
  }
  function action(label,callback,className) { var button = node('button',className || 'todo-small-button',label); button.type = 'button'; button.addEventListener('click',callback); return button; }
  function noticeUndo(previous,text) { var current = all().filter(function (item) { return item.id === previous.id; })[0]; undo = {before:previous,afterVersion:current.version}; status(text + ' · 되돌릴 수 있어'); renderUndo(); }
  function renderUndo() {
    var bar = document.getElementById('todo-undo'); bar.replaceChildren(); bar.hidden = !undo;
    if (!undo) return;
    bar.appendChild(action('방금 변경 되돌리기',async function () {
      var current = all().filter(function (item) { return item.id === undo.before.id; })[0];
      if (!current) return;
      if (current.version !== undo.afterVersion) { undo = null; status('그 뒤에 수정된 내용이 있어. 최신 내용을 확인해줘.'); renderUndo(); return; }
      if (await save(Object.assign({},undo.before,{version:undo.afterVersion,local:current.local}))) { undo = null; status('되돌렸어.'); renderUndo(); }
    }));
  }
  async function change(item,patch,text) {
    if (await save(Object.assign({},item,patch))) {
      noticeUndo(item,text);
      if (!item.done && patch.done === true) {
        celebratedAt = item.id; status(encouragement ? '하나 해냈어! 오늘의 성취가 쌓였어.' : '완료로 표시했어.'); render();
        setTimeout(function () { celebratedAt = null; render(); },1000);
      }
    }
  }
  function row(item) {
    var element = node('div','todo-row' + (item.done ? ' is-done' : ''));
    element.dataset.todoId = item.id;
    var check = node('input','todo-check'); check.type = 'checkbox'; check.checked = item.done; check.setAttribute('aria-label',item.title + (item.done ? ' 완료 취소' : ' 완료 표시'));
    check.addEventListener('change',function () { change(item,{done:check.checked},check.checked ? '완료로 표시했어' : '다시 이어 할 수 있어'); });
    element.appendChild(check);
    var body = node('div','todo-row-body');
    body.appendChild(action(item.title,function () { openEditor(item); },'todo-title-button'));
    if (item.done) body.appendChild(node('span','todo-done-badge',encouragement ? '해냈어' : '완료'));
    if (item.local && knownShared) body.appendChild(node('span','todo-local-badge','이 기기'));
    if (celebratedAt === item.id && encouragement) { var cat = node('span','todo-cheer-cat'); cat.setAttribute('aria-hidden','true'); if (window.DashboardPaymentPet && window.DashboardPaymentPet.paused()) cat.classList.add('is-paused'); body.appendChild(cat); }
    item.steps.forEach(function (step,index) {
      var label = node('label','todo-step'), smallCheck = node('input'); smallCheck.type = 'checkbox'; smallCheck.checked = step.done;
      smallCheck.addEventListener('change',function () { var steps = item.steps.map(function (entry,position) { return {text:entry.text,done:position === index ? smallCheck.checked : entry.done}; }); change(item,{steps:steps},'작은 단계를 바꿨어'); });
      label.appendChild(smallCheck); label.appendChild(node('span','',step.text)); body.appendChild(label);
    });
    element.appendChild(body);
    var menu = node('div','todo-move-menu'); menu.hidden = true;
    var more = action('···',function () { menu.hidden = !menu.hidden; more.setAttribute('aria-expanded',String(!menu.hidden)); },'todo-more');
    more.setAttribute('aria-label',item.title + ' 날짜 옮기기·삭제'); more.setAttribute('aria-expanded','false'); element.appendChild(more);
    [['tomorrow','내일로'],['week','이번 주 안에'],['next','다음 주로']].forEach(function (option) { menu.appendChild(action(option[1],function () { change(item,M.move(item,option[0],today(),week),option[1] + ' 옮겼어'); })); });
    menu.appendChild(action('날짜 선택',function () { openEditor(item); document.getElementById('todo-edit-date').focus(); }));
    menu.appendChild(action('삭제',function () { change(item,{deleted:true},'목록에서 지웠어'); })); element.appendChild(menu);
    return element;
  }
  function render() {
    rememberFocus();
    var items = M.visible(all(),week), summary = M.summary(all(),today(),week);
    document.getElementById('todo-week-label').textContent = S.dateLabel(week) + ' — ' + S.dateLabel(S.addDays(week,6));
    document.getElementById('todo-achievement').textContent = summary.today ? '오늘 ' + summary.today + '개 ' + (encouragement ? '해냈어!' : '완료') : encouragement ? '작은 한 가지부터 시작해도 좋아.' : '오늘 완료한 일 0개';
    document.getElementById('todo-week-achievement').textContent = '이 주에 완료한 일 ' + summary.week + '개';
    document.getElementById('todo-connection-status').textContent = connectionMessage || '이 기기에 저장 · 가족 공유 연결 확인 중';
    document.getElementById('todo-share-local').hidden = !sharedReady || !localItems.length;
    document.getElementById('todo-encouragement').checked = encouragement;
    var list = document.getElementById('todo-groups'); list.replaceChildren(); todayPanel.replaceChildren();
    function groupFor(date,matching,isToday) {
      var group = node('section',isToday ? 'todo-today-content' : 'todo-day');
      var heading = node('h3','todo-day-heading');
      heading.appendChild(node('span','',isToday ? '오늘 할 일 · ' + S.dateLabel(date) : date ? S.dateLabel(date) : '이번 주 안에'));
      heading.appendChild(node('span','todo-day-count',matching.length ? matching.filter(function (item) { return item.done; }).length + '개 완료 · ' + matching.length + '개' : '비워둔 날'));
      group.appendChild(heading);
      var content = node('div',isToday ? 'todo-today-items' : 'todo-day-items');
      if (!matching.length) content.appendChild(node('p','todo-empty',date ? '정한 할 일이 없어.' : '요일을 정하지 않은 일을 적어둬.'));
      matching.forEach(function (item) { content.appendChild(row(item)); }); group.appendChild(content); return group;
    }
    todayPanel.appendChild(groupFor(today(),all().filter(function (item) { return !item.deleted && item.date === today(); }),true));
    [''].concat(Array.from({length:7},function (_,index) { return S.addDays(week,index); })).filter(function (date) { return date !== today(); }).forEach(function (date) {
      list.appendChild(groupFor(date,items.filter(function (item) { return (item.date || '') === date; }),false));
    });
    renderUndo(); document.getElementById('todo-feedback').textContent = message;
    if (restoreFocus && !editor.open) {
      var focusedRow = Array.prototype.filter.call(panel.querySelectorAll('.todo-row'),function (element) { return element.dataset.todoId === restoreFocus.id; })[0];
      var control = focusedRow && focusedRow.querySelectorAll('input,button')[restoreFocus.index];
      restoreFocus = null; if (control) control.focus({preventScroll:true});
    }
  }
  function openEditor(item) {
    draft = item ? Object.assign({},item,{steps:item.steps.slice()}) : {id:uuid(),title:'',date:'',week:week,steps:[],done:false,deleted:false,version:0,local:!sharedReady && !knownShared};
    document.getElementById('todo-editor-title').textContent = item ? '할 일 다듬기' : '작은 할 일 하나';
    document.getElementById('todo-edit-title').value = draft.title;
    document.getElementById('todo-edit-date').value = draft.date;
    document.getElementById('todo-edit-steps').value = draft.steps.map(function (step) { return step.text; }).join('\n');
    document.getElementById('todo-editor-feedback').textContent = '';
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
  document.getElementById('todo-back').addEventListener('click',function () { toggle(false); });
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
  document.getElementById('todo-quick-form').addEventListener('submit',async function (event) {
    event.preventDefault(); var input = document.getElementById('todo-quick-title'), title = input.value.trim();
    if (!title || busy) return;
    if (!pendingAdd || pendingAdd.title !== title || pendingAdd.week !== week) pendingAdd = {id:uuid(),title:title,date:'',week:week,steps:[],done:false,deleted:false,version:0,local:!sharedReady && !knownShared};
    if (await save(pendingAdd)) { input.value = ''; pendingAdd = null; undo = null; renderUndo(); status('이번 주 할 일에 적어뒀어.'); input.focus(); }
  });
  document.getElementById('todo-encouragement').addEventListener('change',function (event) { encouragement = event.target.checked; store(storageKey + '-encouragement',encouragement); render(); });
  document.getElementById('todo-sync').addEventListener('click',sync);
  document.getElementById('todo-connect').addEventListener('click',function () { document.getElementById('payment-connect').click(); });
  document.getElementById('todo-share-local').addEventListener('click',async function () {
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
      status('이 기기의 할 일도 가족 목록에 옮겼어.');
    } catch (error) { status(error.message); } finally { setBusy(false); render(); }
  });
  window.addEventListener('storage',function (event) { if (event.key === storageKey) { localItems = read(storageKey,[]); render(); } if (event.key === 'home-dashboard-v2-payment-key') sync(); });
  document.addEventListener('visibilitychange',function () { if (!document.hidden) sync(); });
  window.addEventListener('online',sync);
  setInterval(sync,30000);
  new MutationObserver(function () { if (document.getElementById('detail-overlay').hidden) sync(); }).observe(document.getElementById('detail-overlay'),{attributes:true,attributeFilter:['hidden']});
}());
