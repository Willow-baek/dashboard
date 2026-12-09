(function (root,factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./schedule.js'));
  else root.DashboardTodoModel = factory(root.Schedule);
}(typeof self !== 'undefined' ? self : this,function (S) {
  'use strict';
  function clean(item) {
    var title = S.text(item.title);
    if (!title || title.length > 200) throw new Error('할 일은 1~200자로 적어줘.');
    var date = item.date ? S.date(item.date) : '';
    if (item.date && !date) throw new Error('날짜를 확인해줘.');
    var week = S.weekStart(date || S.date(item.week) || S.seoulKey(new Date()));
    var steps = (item.steps || []).map(function (step) { return {text:S.text(step.text),done:step.done === true}; }).filter(function (step) { return step.text; });
    if (steps.length > 10 || steps.some(function (step) { return step.text.length > 160; })) throw new Error('작은 단계는 160자 이내로 최대 10개까지 적어줘.');
    return Object.assign({},item,{title:title,date:date,week:week,steps:steps,done:item.done === true,deleted:item.deleted === true});
  }
  function move(item,choice,today,week,date) {
    var result = Object.assign({},item);
    if (choice === 'tomorrow') result.date = S.addDays(today,1);
    if (choice === 'week') { result.date = ''; result.week = week; }
    if (choice === 'next') { result.date = S.addDays(week,7); result.week = result.date; }
    if (choice === 'date') result.date = date;
    return clean(result);
  }
  function visible(items,week) { return items.filter(function (item) { return !item.deleted && item.week === week; }); }
  function displayDate(item,today) { return item.date || (item.week === S.weekStart(today) ? today : item.week); }
  function ordered(items) {
    return items.map(function (item,index) { var rank = Number.isFinite(item.order) ? item.order : index; return {item:Object.assign({},item,{order:rank}),rank:rank,index:index}; }).sort(function (a,b) { return a.rank - b.rank || a.index - b.index; }).map(function (entry) { return entry.item; });
  }
  function reorder(items,id,direction) {
    var sorted = ordered(items), index = sorted.findIndex(function (item) { return item.id === id; });
    var target = index + direction;
    if (index < 0 || target < 0 || target >= sorted.length) return null;
    var before = target < index ? target - 1 : target, after = before + 1;
    function rank(position) { return Number.isFinite(sorted[position].order) ? sorted[position].order : position; }
    var value = before < 0 ? rank(after) - 1 : after >= sorted.length ? rank(before) + 1 : (rank(before) + rank(after)) / 2;
    return Object.assign({},sorted[index],{order:value});
  }
  function hasPendingOnDate(items,date,today) { return items.some(function (item) { return !item.deleted && !item.done && displayDate(item,today) === date; }); }
  function upsert(items,item) {
    var found = false;
    var result = items.map(function (entry) { if (entry.id !== item.id) return entry; found = true; return item; });
    if (!found) result.push(item);
    return result;
  }
  function summary(items,today,week) {
    var active = items.filter(function (item) { return !item.deleted; });
    return {today:active.filter(function (item) { return item.done && item.completedAt && S.seoulKey(new Date(item.completedAt)) === today; }).length,
      week:visible(active,week).filter(function (item) { return item.done; }).length};
  }
  return {clean:clean,move:move,visible:visible,summary:summary,upsert:upsert,displayDate:displayDate,ordered:ordered,reorder:reorder,hasPendingOnDate:hasPendingOnDate};
}));
