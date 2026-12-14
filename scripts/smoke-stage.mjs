import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

const client = 'https://pangramon-client-next-stage.syk96548658.workers.dev';
const admin = 'https://pangramon-admin-next-stage.syk96548658.workers.dev';
const email = process.env.ADMIN_LOGIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
assert.ok(email && password, '관리자 로그인 설정이 필요합니다.');

async function request(base, path, method = 'GET', payload, cookie) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(payload ? { 'content-type': 'application/json', origin: base } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const data = await response.json().catch(() => null);
  return { response, data };
}

const publicPage = await fetch(client, { redirect: 'manual' });
const adminPage = await fetch(admin + '/admin', { redirect: 'manual' });
console.log('첫 화면 응답:', { client: publicPage.status, clientLocation: publicPage.headers.get('location'), admin: adminPage.status, adminLocation: adminPage.headers.get('location') });
assert.equal(publicPage.status, 200, '클라이언트 페이지');
assert.equal(adminPage.status, 200, '어드민 페이지');

const published = await request(client, '/api/public');
assert.equal(published.response.status, 200, '클라이언트 공개 API');
assert.ok(Array.isArray(published.data?.slots) && Array.isArray(published.data?.content));
assert.equal((await request(client, '/api/admin/overview')).response.status, 404, '클라이언트 관리 API 차단');
assert.equal((await request(admin, '/api/admin/overview')).response.status, 401, '어드민 비인증 차단');
assert.equal((await request(admin, '/api/public')).response.status, 404, '어드민 공개 API 차단');

const phone = `0100000${String(randomInt(10000)).padStart(4, '0')}`;
const input = { type: '상담', name: '테스트배포검증', phone, grade: '3학년', note: '격리 환경 자동 검증', consent: true };
const rejected = await request(client, '/api/applications', 'POST', { ...input, phone: '01012345678' });
assert.equal(rejected.response.status, 400, '실제 번호 신청 차단');
const accepted = await request(client, '/api/applications', 'POST', input);
assert.equal(accepted.response.status, 201, `테스트 신청 접수: ${accepted.response.status} ${JSON.stringify(accepted.data)}`);
const id = accepted.data?.id;
assert.match(id, /^PA-/);

const signedIn = await request(admin, '/api/admin/login', 'POST', { email, password });
assert.equal(signedIn.response.status, 200, `어드민 로그인: ${signedIn.response.status} ${JSON.stringify(signedIn.data)}`);
let cookie = signedIn.response.headers.get('set-cookie')?.split(';')[0];
assert.ok(cookie?.startsWith('pangramon_admin='), '로그인 쿠키');
async function withAdminSession(action){
  for(let attempt=0;attempt<6;attempt++){
    const result=await action(cookie);
    if((result.response||result).status!==401)return result;
    await new Promise(resolve=>setTimeout(resolve,1000));
    const login=await request(admin,'/api/admin/login','POST',{email,password});
    if(login.response.status===200)cookie=login.response.headers.get('set-cookie')?.split(';')[0];
  }
  throw Error('배포 직후 어드민 인증이 안정되지 않았습니다.');
}
const expectEmail=!!(process.env.STAGE_EMAIL_FROM&&process.env.STAGE_EMAIL_TO&&process.env.STAGE_EMAIL_BCC);
let notice;
for(let attempt=0;attempt<(expectEmail?12:1);attempt++){
  const overview=await withAdminSession(session=>request(admin,'/api/admin/overview','GET',undefined,session));
  assert.equal(overview.response.status,200,'알림 내역 조회');
  assert.equal(overview.data?.capabilities?.email,expectEmail,'메일 바인딩 준비 상태');
  notice=overview.data?.alerts?.find(job=>job.application_id===id);
  if(!expectEmail||notice?.status==='성공'||notice?.status==='실패')break;
  await new Promise(resolve=>setTimeout(resolve,1000));
}
assert.ok(notice,'테스트 신청의 알림 작업');
assert.equal(notice.status,expectEmail?'성공':'대기','개발 알림 발송 상태');
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==', 'base64');
const uploaded = await withAdminSession(session=>fetch(admin + '/api/admin/assets', {
  method: 'PUT',
  headers: { origin: admin, cookie:session, 'content-type': 'image/png' },
  body: pixel,
}));
assert.equal(uploaded.status, 201, `어드민 이미지 업로드: ${uploaded.status}`);
assert.match((await uploaded.json()).url, /^\/media\/[\w-]+\.png$/);
const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');
const gifUpload = await withAdminSession(session=>fetch(admin + '/api/admin/assets', {
  method: 'PUT', headers: { origin: admin, cookie:session, 'content-type': 'image/gif' }, body: gif,
}));
assert.equal(gifUpload.status, 201, '어드민 GIF 업로드');
const gifPath = (await gifUpload.json()).url;
assert.match(gifPath, /^\/media\/[\w-]+\.gif$/);
let gifDelivery;
for (let attempt = 0; attempt < 30; attempt++) {
  gifDelivery = await fetch(client + gifPath);
  if (gifDelivery.status === 200 && gifDelivery.headers.get('content-type') === 'image/gif') break;
  await new Promise(resolve => setTimeout(resolve, 3000));
}
const gifError = gifDelivery.status === 200 ? '' : (await gifDelivery.text()).slice(0, 160);
assert.equal(gifDelivery.status, 200, `고객 화면 GIF 제공: ${gifDelivery.status} ${gifError}`);
assert.equal(gifDelivery.headers.get('content-type'), 'image/gif', '고객 화면 GIF 형식');
const listed = await withAdminSession(session=>request(admin, `/api/admin/applications?q=${encodeURIComponent(id)}`, 'GET', undefined, session));
assert.equal(listed.response.status, 200, '관리자 신청 목록');
assert.equal(listed.data?.applications?.[0]?.id, id, '클라이언트 신청이 관리자에게 표시');
const changed = await withAdminSession(session=>request(admin, `/api/admin/applications/${id}`, 'PUT', { status: '확인중', assignee: '테스트 관리자', version: 0 }, session));
assert.equal(changed.response.status, 200, '관리자 접수 상태 변경');
const lookup = await request(client, '/api/lookup', 'POST', { id, phone });
assert.equal(lookup.response.status, 200, '클라이언트 접수 조회');
assert.equal(lookup.data?.application?.status, '확인중', '상태 변경 반영');

console.log('격리 배포 검증 통과:', { client, admin, applicationId: id, publicContent: published.data.content.length });
