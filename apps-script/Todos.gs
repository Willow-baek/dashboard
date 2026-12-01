function handleDashboardTodos_(body,props) {
  // Reading a complete sheet snapshot does not need the write lock. Frequent
  // family polling must not queue behind itself and starve actual saves.
  if (body.action === 'todos.list') {
    const privateId = props.getProperty('LEDGER_ID');
    if (!privateId) return {ok:false,code:'todo_setup',error:'가족 투두 저장소 연결을 확인해줘.'};
    const sheet = SpreadsheetApp.openById(privateId).getSheetByName('할일');
    return {ok:true,items:sheet ? sheet.getDataRange().getValues().slice(1).filter(row => row[0]).map(dashboardTodoUnpack_) : []};
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const privateId = props.getProperty('LEDGER_ID');
    if (!privateId) return {ok:false,code:'todo_setup',error:'가족 투두 저장소 연결을 확인해줘.'};
    const ss = SpreadsheetApp.openById(privateId);
    let sheet = ss.getSheetByName('할일');
    if (!sheet) {
      sheet = ss.insertSheet('할일');
      sheet.appendRow(['할일ID','할일','주시작일','예정일','완료','완료시각','작은단계','버전','수정시각','삭제','요청ID']);
      sheet.setFrozenRows(1);
      sheet.getRange('A:K').setNumberFormat('@');
    }
    const rows = sheet.getDataRange().getValues();
    const unpack = dashboardTodoUnpack_;
    const items = () => sheet.getDataRange().getValues().slice(1).filter(row => row[0]).map(unpack);
    if (body.action === 'todos.list') return {ok:true,items:items()};
    if (body.action !== 'todos.save') return {ok:false,error:'지원하지 않는 할 일 요청이야.'};
    const item = body.item || {};
    if (item.order != null && (!Number.isFinite(item.order) || Math.abs(item.order) > 1e12)) return {ok:false,error:'할 일 순서를 확인해줘.'};
    if (!/^[a-zA-Z0-9-]{16,100}$/.test(item.id || '') || !/^[a-zA-Z0-9-]{16,100}$/.test(body.requestId || '')) return {ok:false,error:'할 일 요청을 다시 확인해줘.'};
    const index = rows.findIndex((row,index) => index > 0 && row[0] === item.id);
    if (index > 0 && rows[index][10] === body.requestId) return {ok:true,items:items()};
    if (!Number.isInteger(body.expectedVersion) || body.expectedVersion !== (index > 0 ? Number(rows[index][7]) : 0)) return {ok:false,code:'conflict',error:'다른 기기에서 먼저 바뀌었어. 최신 내용을 확인하고 다시 저장해줘.',items:items()};
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !isNaN(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0,10) === value;
    const title = String(item.title || '').trim();
    if (!title || title.length > 200 || !validDate(item.week) || new Date(item.week + 'T00:00:00Z').getUTCDay() !== 1 || item.date && !validDate(item.date)) return {ok:false,error:'할 일 제목과 날짜를 확인해줘.'};
    if (item.date && (item.date < item.week || item.date > new Date(Date.parse(item.week + 'T00:00:00Z') + 6 * 86400000).toISOString().slice(0,10))) return {ok:false,error:'예정일과 주간 범위를 확인해줘.'};
    if (!Array.isArray(item.steps) || item.steps.length > 10 || item.steps.some(step => !step || typeof step.text !== 'string' || !step.text.trim() || step.text.length > 160 || typeof step.done !== 'boolean') || typeof item.done !== 'boolean' || typeof item.deleted !== 'boolean') return {ok:false,error:'작은 단계와 완료 상태를 확인해줘.'};
    if (index < 0 && rows.length >= 2001) return {ok:false,error:'할 일이 많아졌어. 보관할 기록을 먼저 정리해줘.'};
    const previous = index > 0 ? unpack(rows[index],index - 1) : null;
    const stamp = new Date().toISOString();
    const importedCompletion = !previous && typeof item.completedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(item.completedAt) && !isNaN(Date.parse(item.completedAt)) && Date.parse(item.completedAt) <= Date.parse(stamp) ? item.completedAt : stamp;
    const completedAt = item.done ? previous && previous.done ? previous.completedAt : importedCompletion : '';
    const safeTitle = /^[=+\-@]/.test(title) ? "'" + title : title;
    const values = [[item.id,safeTitle,item.week,item.date || '',String(item.done),completedAt,JSON.stringify(item.steps),body.expectedVersion + 1,stamp,String(item.deleted),body.requestId]];
    values[0].push(item.order == null ? previous ? previous.order : rows.length - 1 : item.order);
    sheet.getRange(1,12).setValue('순서');
    sheet.getRange(index > 0 ? index + 1 : rows.length + 1,1,1,12).setValues(values);
    SpreadsheetApp.flush();
    return {ok:true,items:items()};
  } finally { lock.releaseLock(); }
}
function dashboardTodoUnpack_(row,index) {
  return {id:String(row[0]),title:String(row[1]).replace(/^'(?=[=+\-@])/,'').trim(),week:String(row[2]),date:String(row[3] || ''),done:String(row[4]) === 'true',completedAt:String(row[5] || ''),steps:JSON.parse(row[6] || '[]'),version:Number(row[7]),updatedAt:String(row[8]),deleted:String(row[9]) === 'true',order:row[11] !== '' && row[11] != null && Number.isFinite(Number(row[11])) ? Number(row[11]) : index || 0};
}
