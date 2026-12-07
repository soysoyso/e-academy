const SHEET_ID = '1vXDTt3Ck3sB3mFJ0P4k_dpYyGrpfyRzIrGhsfahmOaU';
const TAB_NAME = '신청 접수';

function output_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeCell_(value) {
  const text = String(value == null ? '' : value).trim();
  return /^[=+@\-\t\r\n]/.test(text) ? "'" + text : text;
}

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const secret = PropertiesService.getScriptProperties().getProperty('INTAKE_SECRET');
    if (!secret || data.secret !== secret) return output_({ ok: false, error: 'unauthorized' });

    const types = ['상담', '레벨테스트', '설명회'];
    const name = String(data.name || '').trim();
    const phone = String(data.phone || '').replace(/\D/g, '');
    const grade = String(data.grade || '').trim();
    const slot = String(data.slot || '').trim();
    const note = String(data.note || '').trim();
    if (types.indexOf(data.type) === -1 || name.length < 2 || name.length > 40 ||
        !/^01[016789]\d{7,8}$/.test(phone) || !grade || grade.length > 30 ||
        slot.length > 100 || note.length > 500 || data.consent !== true ||
        (data.type !== '상담' && !slot)) {
      return output_({ ok: false, error: 'invalid' });
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return output_({ ok: false, error: 'busy' });
    try {
      const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB_NAME);
      if (!sheet) return output_({ ok: false, error: 'sheet_missing' });
      const id = 'PA-' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
      sheet.appendRow([
        id, now, data.type, safeCell_(name), "'" + phone, safeCell_(grade),
        safeCell_(data.type === '상담' ? '' : slot), safeCell_(note),
        '동의', data.marketing === true ? '동의' : '미동의', '신규', '', ''
      ]);
      return output_({ ok: true, id });
    } finally { lock.releaseLock(); }
  } catch (error) {
    console.error(error);
    return output_({ ok: false, error: 'internal' });
  }
}
