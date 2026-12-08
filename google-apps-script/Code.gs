const SHEET_ID = '1vXDTt3Ck3sB3mFJ0P4k_dpYyGrpfyRzIrGhsfahmOaU';
const TAB_NAME = '신청 접수';
const SHEET_GID = 1257338424;
const NOTIFY_EMAIL = 'syk96548658@gmail.com';
const NOTIFY_BCC = 'pangramonms@naver.com';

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
    let id, now, row;
    try {
      const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB_NAME);
      if (!sheet) return output_({ ok: false, error: 'sheet_missing' });
      id = 'PA-' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
      sheet.appendRow([
        id, now, data.type, safeCell_(name), "'" + phone, safeCell_(grade),
        safeCell_(data.type === '상담' ? '' : slot), safeCell_(note),
        '동의', data.marketing === true ? '동의' : '미동의', '접수', '', '', '발송 대기'
      ]);
      row = sheet.getLastRow();
    } finally { lock.releaseLock(); }

    const detailUrl = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID +
      '/edit#gid=' + SHEET_GID + '&range=A' + row + ':N' + row;
    const subject = '[Godlovesu] 새 ' + data.type + ' 신청 · ' + id;
    const plainBody = '새 신청이 접수되었습니다.\n\n' +
      '접수번호: ' + id + '\n' +
      '신청 유형: ' + data.type + '\n' +
      '접수 일시: ' + now + '\n\n' +
      '자세히 보기 (담당자 계정으로 로그인):\n' + detailUrl +
      '\n\n처리 상태는 신청 접수 시트에서 변경해 주세요.';
    const htmlBody = '<div style="font-family:Arial,sans-serif;max-width:560px;color:#222">' +
      '<h2 style="margin:0 0 16px">새 신청이 접수되었습니다</h2>' +
      '<p><strong>접수번호</strong> ' + id + '<br><strong>신청 유형</strong> ' + data.type +
      '<br><strong>접수 일시</strong> ' + now + '</p>' +
      '<p><a href="' + detailUrl + '" style="display:inline-block;padding:12px 18px;background:#243d35;color:#fff;text-decoration:none;border-radius:6px">구글시트에서 자세히 보기</a></p>' +
      '<p style="font-size:12px;color:#666">담당자 계정으로 로그인해야 신청 정보를 볼 수 있습니다. 처리 상태는 시트에서 변경해 주세요.</p></div>';
    let notification = '발송';
    try {
      if (MailApp.getRemainingDailyQuota() < 2) {
        notification = '한도 초과';
      } else {
        MailApp.sendEmail({ to: NOTIFY_EMAIL, bcc: NOTIFY_BCC, subject, body: plainBody, htmlBody });
      }
    } catch (mailError) {
      console.error('Notification email failed', mailError);
      notification = '발송 실패';
    }
    try {
      SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB_NAME)
        .getRange(row, 14).setValue(notification);
    } catch (statusError) { console.error('Notification status write failed', statusError); }
    return output_({ ok: true, id, notification });
  } catch (error) {
    console.error(error);
    return output_({ ok: false, error: 'internal' });
  }
}

function checkNotificationPermission() {
  console.log('Remaining email recipients: ' + MailApp.getRemainingDailyQuota());
}
