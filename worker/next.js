import {createRemoteJWKSet,jwtVerify} from 'jose';

const types=new Set(['상담','레벨테스트','설명회']);
const transitions={신규:['확인중','취소'],확인중:['일정확정','취소'],일정확정:['완료','취소'],완료:[],취소:[]};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const bad=(error,status=400)=>json({error},status);
const digits=s=>String(s||'').replace(/\D/g,'');
const body=async request=>{if(Number(request.headers.get('content-length')||0)>8192)return null;const raw=await request.text();if(raw.length>8192)return null;try{return JSON.parse(raw)}catch{return null}};
const day=()=>new Date().toISOString();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const unhex=value=>new Uint8Array(value.match(/../g)?.map(x=>parseInt(x,16))||[]);
const signingKey=secret=>crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const signature=async(secret,value)=>hex(new Uint8Array(await crypto.subtle.sign('HMAC',await signingKey(secret),new TextEncoder().encode(value))));
const equal=(a,b)=>{if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0};
const imagePath=/^\/media\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/;
const validImageDraft=value=>{
  if(!value)return true;
  if(imagePath.test(value))return true; // Existing single-image posts remain valid.
  try{const images=JSON.parse(value);return Array.isArray(images)&&images.length>=1&&images.length<=5&&images.every(x=>typeof x==='string'&&imagePath.test(x))}catch{return false}
};
const passwordReady=env=>env.AUTH_MODE==='password'&&!!env.ADMIN_LOGIN_EMAIL&&!!env.ADMIN_PASSWORD_HASH&&!!env.ADMIN_SESSION_SECRET&&env.ADMIN_SESSION_SECRET.length>=32;
const passwordMatches=async(password,stored)=>{
  const [iterations,salt,expected]=String(stored||'').split(':');
  if(!/^\d+$/.test(iterations)||Number(iterations)!==100000||!/^[a-f0-9]{32,}$/.test(salt)||!/^[a-f0-9]{64}$/.test(expected))return false;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const result=hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:unhex(salt),iterations:Number(iterations),hash:'SHA-256'},key,256)));
  return equal(result,expected);
};
const hashPassword=async password=>{
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const hash=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},key,256));
  return `100000:${hex(salt)}:${hex(hash)}`;
};
const sessionFrom=async(request,env)=>{
  if(!passwordReady(env))return null;
  const cookie=request.headers.get('cookie')?.match(/(?:^|;\s*)pangramon_admin=([^;]+)/)?.[1];
  if(!cookie)return null;
  const [version,expires,id,nonce,mac]=cookie.split('.');
  if(version!=='v2'||!/^\d{13}$/.test(expires)||Number(expires)<Date.now()||!(id==='root'||/^[a-f0-9-]{36}$/.test(id))||!/^[a-f0-9]{32}$/.test(nonce)||!/^[a-f0-9]{64}$/.test(mac))return null;
  const expected=await signature(env.ADMIN_SESSION_SECRET,`${version}.${expires}.${id}.${nonce}`);
  if(!equal(expected,mac))return null;
  if(id==='root')return {email:env.ADMIN_LOGIN_EMAIL.toLowerCase(),role:'owner'};
  const user=await env.DB.prepare('SELECT email,role FROM admin_users WHERE id=?').bind(id).first();
  return user?{email:user.email,role:user.role}:null;
};
const actorFrom=async(request,env)=>{
  if(env.AUTH_MODE==='password')return sessionFrom(request,env);
  if(!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD)return null;
  const token=request.headers.get('cf-access-jwt-assertion');if(!token)return null;
  try{
    const issuer=`https://${env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//,'').replace(/\/$/,'')}`;
    const jwks=createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    const {payload}=await jwtVerify(token,jwks,{issuer,audience:env.ACCESS_AUD});
    const email=typeof payload.email==='string'?payload.email.toLowerCase():null;
    const role=email&&roleFor(email,env);
    return role?{email,role}:null;
  }catch{return null}
};
const roleFor=(email,env)=>{
  try{
    const roles=JSON.parse(env.ADMIN_ROLES||'{}');
    const role=roles[email.toLowerCase()];
    return ['owner','intake','editor'].includes(role)?role:null;
  }catch{return null}
};
const sameOrigin=request=>{const origin=request.headers.get('origin');return origin===new URL(request.url).origin};
const gmailReady=env=>!!(env.GMAIL_CLIENT_ID&&env.GMAIL_CLIENT_SECRET&&env.GMAIL_REFRESH_TOKEN);
const emailReady=env=>!!(env.EMAIL_FROM&&env.EMAIL_TO&&env.EMAIL_BCC&&env.EMAIL_ADMIN_URL&&(env.EMAIL||gmailReady(env)));
const intakeMail=(env,id,type)=>({
  to:env.EMAIL_TO,bcc:env.EMAIL_BCC,from:env.EMAIL_FROM,
  subject:`[PANGRAMON 개발] ${type} 신청 접수`,
  text:`개발 환경에 새 ${type} 신청이 접수되었습니다.\n\n접수번호: ${id}\n신청 유형: ${type}\n\n관리자 화면: ${env.EMAIL_ADMIN_URL}\n로그인 후 신청 관리에서 접수번호로 검색해 주세요.\n\n이 메일은 개발 환경의 가상 신청 알림입니다. 실제 보호자 정보는 관리자 화면에서만 확인해 주세요.`
});
const base64=value=>btoa(String.fromCharCode(...new TextEncoder().encode(value)));
async function deliverMail(env,message){
  if(!gmailReady(env))return env.EMAIL.send(message);
  const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GMAIL_CLIENT_ID,client_secret:env.GMAIL_CLIENT_SECRET,refresh_token:env.GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'})});
  if(!tokenResponse.ok)throw Object.assign(Error('Gmail 인증 실패'),{code:'GMAIL_AUTH_'+tokenResponse.status});
  const {access_token:accessToken}=await tokenResponse.json();
  if(typeof accessToken!=='string'||!accessToken)throw Object.assign(Error('Gmail 인증 응답 오류'),{code:'GMAIL_AUTH_RESPONSE'});
  const subject='=?UTF-8?B?'+base64(message.subject)+'?=';
  const encodedBody=base64(message.text).match(/.{1,76}/g).join('\r\n');
  const mime=`From: ${message.from}\r\nTo: ${message.to}\r\nBcc: ${message.bcc}\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${encodedBody}`;
  const raw=base64(mime).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const response=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{authorization:`Bearer ${accessToken}`,'content-type':'application/json'},body:JSON.stringify({raw})});
  if(!response.ok)throw Object.assign(Error('Gmail 발송 실패'),{code:'GMAIL_SEND_'+response.status});
  return response.json();
}
async function audit(db,actor,action,target,before,after){await db.prepare('INSERT INTO audit_log(actor,action,target,before_json,after_json) VALUES(?,?,?,?,?)').bind(actor,action,target,JSON.stringify(before),JSON.stringify(after)).run()}
async function sendIntakeNotice(env,id,type){
  if(!emailReady(env))return;
  const db=env.DB;
  const claimed=await db.prepare("UPDATE notification_jobs SET status='발송중',attempts=attempts+1 WHERE application_id=? AND status='대기'").bind(id).run();
  if(claimed.meta.changes!==1)return;
  try{
    await deliverMail(env,intakeMail(env,id,type));
    await db.prepare("UPDATE notification_jobs SET status='성공' WHERE application_id=? AND status='발송중'").bind(id).run();
  }catch(error){
    await db.prepare("UPDATE notification_jobs SET status='실패',error=? WHERE application_id=? AND status='발송중'").bind(String(error?.code||'SEND_FAILED').slice(0,80),id).run();
  }
}

export default {async fetch(request,env,ctx){
  const url=new URL(request.url),path=url.pathname;
  const surface=env.SURFACE||'combined';
  if(surface==='client'&&(path==='/admin'||path.startsWith('/admin/')||path.startsWith('/api/admin/')))return bad('경로를 찾을 수 없습니다.',404);
  if(surface==='admin'&&path==='/')return Response.redirect(new URL('/admin',url),302);
  if(surface==='admin'&&path.startsWith('/api/')&&!path.startsWith('/api/admin/'))return bad('경로를 찾을 수 없습니다.',404);
  if(path.startsWith('/api/')&&!env.DB)return bad('새 버전의 DB가 연결되지 않았습니다.',503);
  const admin=path==='/admin'||path.startsWith('/admin/')||path.startsWith('/api/admin/');
  let actor=null,role=null;
  if(admin){const identity=await actorFrom(request,env);actor=identity?.email||null;role=identity?.role||null;if(!role&&path!=='/admin'&&path!=='/admin/'&&path!=='/api/admin/login'&&path!=='/api/admin/session')return bad('관리자 접근 권한이 없습니다.',401)}
  if(path==='/admin'||path==='/admin/')return env.ASSETS.fetch(new Request(new URL('/index.html',url),request));
  if(path.startsWith('/media/')&&request.method==='GET'){
    if(!env.MEDIA)return bad('이미지 저장소가 준비되지 않았습니다.',503);
    const key=path.slice('/media/'.length);
    if(!/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(key))return bad('이미지를 찾을 수 없습니다.',404);
    const file=await env.MEDIA.getWithMetadata(key,'arrayBuffer');if(!file.value)return bad('이미지를 찾을 수 없습니다.',404);
    const contentType=file.metadata?.contentType;
    if(!['image/jpeg','image/png','image/webp','image/gif'].includes(contentType))return bad('이미지 형식을 확인할 수 없습니다.',500);
    return new Response(file.value,{headers:{'content-type':contentType,'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff'}});
  }
  if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(!['GET','POST','PUT','DELETE'].includes(request.method))return bad('지원하지 않는 요청입니다.',405);
  if(request.method!=='GET'&&!sameOrigin(request))return bad('허용되지 않은 요청입니다.',403);
  if(surface==='client'&&env.INTAKE_ENABLED!=='true'&&['/api/applications','/api/lookup','/api/change-requests'].includes(path))return bad('테스트 환경의 온라인 접수가 비활성입니다.',503);
  try{
    const db=env.DB;
    if(path==='/api/admin/session'&&request.method==='GET')return json({authenticated:!!role,email:actor,role});
    if(path==='/api/admin/login'&&request.method==='POST'){
      if(!passwordReady(env))return bad('관리자 로그인이 준비되지 않았습니다.',503);
      const input=await body(request);
      if(!input||typeof input.email!=='string'||typeof input.password!=='string'||input.password.length>1024)return bad('로그인 정보를 확인해 주세요.');
      const identifier=await signature(env.ADMIN_SESSION_SECRET,request.headers.get('cf-connecting-ip')||'unknown');
      const attempts=await db.prepare("SELECT count,window_start FROM admin_login_attempts WHERE identifier=?").bind(identifier).first();
      const now=Date.now(),fresh=!attempts||now-Number(attempts.window_start)>900000;
      if(!fresh&&attempts.count>=5)return bad('로그인 시도가 많습니다. 15분 뒤 다시 시도해 주세요.',429);
      const email=input.email.trim().toLowerCase();
      let user=null;
      if(equal(email,env.ADMIN_LOGIN_EMAIL.toLowerCase())){
        if(await passwordMatches(input.password,env.ADMIN_PASSWORD_HASH))user={id:'root',email,role:'owner'};
      }else{
        const row=await db.prepare('SELECT id,email,role,password_hash FROM admin_users WHERE email=?').bind(email).first();
        if(row&&await passwordMatches(input.password,row.password_hash))user=row;
      }
      if(!user){
        await db.prepare('INSERT INTO admin_login_attempts(identifier,count,window_start) VALUES(?,1,?) ON CONFLICT(identifier) DO UPDATE SET count=CASE WHEN ?-window_start>900000 THEN 1 ELSE count+1 END,window_start=CASE WHEN ?-window_start>900000 THEN ? ELSE window_start END').bind(identifier,now,now,now,now).run();
        return bad('이메일 또는 비밀번호를 확인해 주세요.',401);
      }
      await db.prepare('DELETE FROM admin_login_attempts WHERE identifier=?').bind(identifier).run();
      const expires=String(now+12*60*60*1000),nonce=hex(crypto.getRandomValues(new Uint8Array(16)));
      const value=`v2.${expires}.${user.id}.${nonce}`;
      const session=`${value}.${await signature(env.ADMIN_SESSION_SECRET,value)}`;
      const response=json({authenticated:true,email:user.email,role:user.role});
      response.headers.set('set-cookie',`pangramon_admin=${session}; Max-Age=43200; Path=/; HttpOnly; Secure; SameSite=Strict`);
      return response;
    }
    if(path==='/api/admin/logout'&&request.method==='POST'){
      const response=json({ok:true});response.headers.set('set-cookie','pangramon_admin=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict');return response;
    }
    if(admin&&path.startsWith('/api/admin/')&&!['/api/admin/overview','/api/admin/login','/api/admin/session','/api/admin/logout'].includes(path)){
      if(path==='/api/admin/accounts'||path.startsWith('/api/admin/accounts/')){
        if(role!=='owner')return bad('최고관리자만 계정을 관리할 수 있습니다.',403);
        if(env.AUTH_MODE!=='password')return bad('계정 관리는 비밀번호 로그인 환경에서만 가능합니다.',403);
      }else{
      const contentTask=path==='/api/admin/content'||path==='/api/admin/assets';
      if(role!=='owner'&&(contentTask?role!=='editor':role!=='intake'))return bad('해당 업무 권한이 없습니다.',403);
      }
    }
    if(path==='/api/admin/accounts'&&request.method==='GET'){
      const rows=await db.prepare('SELECT id,email,role,created_by,created_at FROM admin_users ORDER BY created_at DESC,email').all();
      return json({accounts:[{id:'root',email:env.ADMIN_LOGIN_EMAIL.toLowerCase(),role:'owner',protected:true,created_at:null},...rows.results]});
    }
    if(path==='/api/admin/accounts'&&request.method==='POST'){
      if(env.AUTH_MODE!=='password')return bad('계정 생성은 비밀번호 로그인 환경에서만 가능합니다.',403);
      const input=await body(request);
      const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
      const password=input?.password,accountRole=input?.role;
      if(!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<16||password.length>128||!['owner','intake','editor'].includes(accountRole))return bad('이메일, 16~128자 비밀번호와 권한을 확인해 주세요.');
      if(email===env.ADMIN_LOGIN_EMAIL.toLowerCase())return bad('이미 등록된 이메일입니다.',409);
      const id=crypto.randomUUID(),hash=await hashPassword(password);
      const result=await db.prepare('INSERT OR IGNORE INTO admin_users(id,email,password_hash,role,created_by) VALUES(?,?,?,?,?)').bind(id,email,hash,accountRole,actor).run();
      if(result.meta.changes!==1)return bad('이미 등록된 이메일입니다.',409);
      await audit(db,actor,'관리자 계정 생성',email,null,{role:accountRole});
      return json({ok:true,id},201);
    }
    if(/^\/api\/admin\/accounts\/[a-f0-9-]{36}$/.test(path)&&request.method==='DELETE'){
      if(env.AUTH_MODE!=='password')return bad('계정 삭제는 비밀번호 로그인 환경에서만 가능합니다.',403);
      const id=path.split('/').at(-1);
      const row=await db.prepare('SELECT email,role FROM admin_users WHERE id=?').bind(id).first();
      if(!row)return bad('계정을 찾을 수 없습니다.',404);
      if(row.email===actor)return bad('로그인 중인 자신의 계정은 삭제할 수 없습니다.',409);
      const result=await db.prepare('DELETE FROM admin_users WHERE id=?').bind(id).run();
      if(result.meta.changes!==1)return bad('이미 삭제된 계정입니다.',409);
      await audit(db,actor,'관리자 계정 삭제',row.email,{role:row.role},null);
      return json({ok:true});
    }
    if(path==='/api/admin/assets'&&request.method==='PUT'){
      if(!env.MEDIA)return bad('이미지 저장소가 준비되지 않았습니다.',503);
      const type=request.headers.get('content-type');
      if(!['image/jpeg','image/png','image/webp','image/gif'].includes(type)||Number(request.headers.get('content-length')||0)>5_000_000)return bad('5MB 이하의 JPG·PNG·WebP·GIF 이미지를 사용해 주세요.');
      const bytes=new Uint8Array(await request.arrayBuffer());
      const valid=bytes.length<=5_000_000&&bytes.length>16&&(
        (type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||
        (type==='image/png'&&bytes.slice(0,4).join(',')==='137,80,78,71')||
        (type==='image/webp'&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')||
        (type==='image/gif'&&['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.slice(0,6)))));
      if(!valid)return bad('이미지 형식을 확인해 주세요.');
      const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[type],key=crypto.randomUUID()+'.'+ext;
      await env.MEDIA.put(key,bytes.buffer,{metadata:{contentType:type}});
      return json({url:'/media/'+key},201);
    }
    if(path==='/api/public'&&request.method==='GET'){
      const [slotRows,contentRows]=await Promise.all([
        db.prepare("SELECT s.id,s.type,s.starts_at,s.capacity,s.visible,(SELECT count(*) FROM applications a WHERE a.slot_id=s.id AND a.status!='취소') AS booked FROM slots s WHERE s.visible=1 AND datetime(s.starts_at)>datetime('now') ORDER BY s.starts_at").all(),
        db.prepare("SELECT id,kind,published_title AS title,published,ends_at FROM content WHERE status='게시중' AND (starts_at IS NULL OR datetime(starts_at)<=datetime('now')) AND (ends_at IS NULL OR datetime(ends_at)>=datetime('now')) ORDER BY published_at DESC").all()
      ]);
      return json({slots:slotRows.results.map(s=>({id:s.id,type:s.type,startsAt:s.starts_at,capacity:s.capacity,remaining:Math.max(0,s.capacity-s.booked)})),content:contentRows.results.map(x=>({...x,text:x.published}))});
    }
    if(path==='/api/applications'&&request.method==='POST'){
      const input=await body(request);if(!input)return bad('입력 형식을 확인해 주세요.');
      if(input.website)return bad('요청을 처리할 수 없습니다.');
      const type=input.type,name=String(input.name||'').trim(),phone=digits(input.phone),grade=String(input.grade||'').trim(),note=String(input.note||'').trim(),slotId=String(input.slotId||'');
      if(env.STAGE_TEST_ONLY==='true'&&(!name.startsWith('테스트')||!/^0100000\d{4}$/.test(phone)))return bad('검토용 환경입니다. 테스트로 시작하는 이름과 화면의 예시 번호를 사용해 주세요.');
      if(!types.has(type)||name.length<2||name.length>40||!/^01[016789]\d{7,8}$/.test(phone)||!grade||grade.length>30||note.length>500||input.consent!==true||(type!=='상담'&&!slotId))return bad('필수 입력과 동의 내용을 확인해 주세요.');
      const id='PA-'+new Date().toISOString().slice(2,10).replace(/-/g,'')+'-'+crypto.randomUUID().slice(0,8).toUpperCase();
      const insert=db.prepare(`INSERT INTO applications(id,type,name,phone,grade,slot_id,note,marketing)
        SELECT ?,?,?,?,?,?,?,? WHERE
        NOT EXISTS(SELECT 1 FROM applications WHERE phone=? AND type=? AND COALESCE(slot_id,'')=? AND status!='취소')
        AND (?='상담' OR EXISTS(SELECT 1 FROM slots s WHERE s.id=? AND s.type=? AND s.visible=1 AND datetime(s.starts_at)>datetime('now') AND s.capacity>(SELECT count(*) FROM applications a WHERE a.slot_id=s.id AND a.status!='취소')))`)
        .bind(id,type,name,phone,grade,type==='상담'?null:slotId,note,input.marketing===true?1:0,phone,type,type==='상담'?'':slotId,type,slotId,type);
      const results=await db.batch([insert,db.prepare('INSERT INTO notification_jobs(application_id) SELECT id FROM applications WHERE id=?').bind(id)]);
      if(results[0].meta.changes!==1)return bad('이미 접수됐거나 선택한 회차가 마감되었습니다. 학원에 문의해 주세요.',409);
      if(ctx?.waitUntil)ctx.waitUntil(sendIntakeNotice(env,id,type));
      return json({ok:true,id},201);
    }
    if(path==='/api/lookup'&&request.method==='POST'){
      const input=await body(request);if(!input)return bad('입력 형식을 확인해 주세요.');
      const row=await db.prepare('SELECT a.id,a.type,a.status,a.slot_id,s.starts_at,(SELECT kind FROM change_requests WHERE application_id=a.id AND status=\'대기\' ORDER BY created_at DESC LIMIT 1) AS pending FROM applications a LEFT JOIN slots s ON s.id=a.slot_id WHERE a.id=? AND a.phone=?').bind(String(input.id||'').trim().toUpperCase(),digits(input.phone)).first();
      if(!row)return bad('일치하는 접수를 찾지 못했습니다.',404);
      return json({application:row});
    }
    if(path==='/api/change-requests'&&request.method==='POST'){
      const input=await body(request);if(!input||!['변경','취소'].includes(input.kind))return bad('요청 내용을 확인해 주세요.');
      const id=String(input.id||'').trim().toUpperCase(),phone=digits(input.phone);
      const app=await db.prepare('SELECT id,type,status,slot_id FROM applications WHERE id=? AND phone=?').bind(id,phone).first();
      if(!app||!app.slot_id||['완료','취소'].includes(app.status))return bad('변경·취소 요청이 가능한 접수를 찾지 못했습니다.',404);
      const requestId=crypto.randomUUID();
      const saved=await db.prepare(`INSERT INTO change_requests(id,application_id,kind) SELECT ?,?,?
        WHERE NOT EXISTS(SELECT 1 FROM change_requests WHERE application_id=? AND status='대기')`)
        .bind(requestId,id,input.kind,id).run();
      if(saved.meta.changes!==1)return bad('이미 처리 대기 중인 요청이 있습니다.',409);
      return json({ok:true,requestId},201);
    }
    if(!admin)return bad('경로를 찾을 수 없습니다.',404);
    if(path==='/api/admin/overview'&&request.method==='GET'){
      const [apps,slots,content,alerts,auditRows,changes]=await Promise.all([
        role==='editor'?{results:[]}:db.prepare('SELECT id,type,name,phone,grade,slot_id,note,marketing,status,assignee,version,created_at FROM applications ORDER BY created_at DESC LIMIT 300').all(),
        role==='editor'?{results:[]}:db.prepare("SELECT s.*,(SELECT count(*) FROM applications a WHERE a.slot_id=s.id AND a.status!='취소') AS booked FROM slots s ORDER BY starts_at DESC LIMIT 200").all(),
        role==='intake'?{results:[]}:db.prepare('SELECT * FROM content ORDER BY updated_at DESC LIMIT 200').all(),
        role==='editor'?{results:[]}:db.prepare('SELECT id,application_id,status,attempts,error,created_at FROM notification_jobs ORDER BY id DESC LIMIT 200').all(),
        role==='owner'?db.prepare('SELECT id,actor,action,target,created_at FROM audit_log ORDER BY id DESC LIMIT 100').all():{results:[]},
        role==='editor'?{results:[]}:db.prepare("SELECT c.*,a.name,a.type,a.slot_id,a.status AS application_status FROM change_requests c JOIN applications a ON a.id=c.application_id WHERE c.status='대기' ORDER BY c.created_at DESC LIMIT 100").all()
      ]);
      return json({role,capabilities:{media:!!env.MEDIA,email:emailReady(env)},applications:apps.results,slots:slots.results,content:content.results,alerts:alerts.results,audit:auditRows.results,changes:changes.results});
    }
    if(path==='/api/admin/applications'&&request.method==='GET'){
      if(role==='editor')return bad('해당 업무 권한이 없습니다.',403);
      const query=url.searchParams.get('q')?.trim().slice(0,80)||'';
      const type=url.searchParams.get('type')||'전체',status=url.searchParams.get('status')||'전체',assignment=url.searchParams.get('assignment')||'전체';
      if(!['전체',...types].includes(type)||!['전체',...Object.keys(transitions)].includes(status)||!['전체','미배정','배정'].includes(assignment))return bad('검색 조건을 확인해 주세요.');
      const page=Math.max(1,Math.min(10000,Number.parseInt(url.searchParams.get('page')||'1',10)||1)),params=[],parts=[];
      if(type!=='전체'){parts.push('type=?');params.push(type)}
      if(status!=='전체'){parts.push('status=?');params.push(status)}
      if(assignment!=='전체')parts.push(assignment==='미배정'?"assignee=''":"assignee!=''");
      if(query){parts.push('(id LIKE ? OR name LIKE ? OR phone LIKE ? OR assignee LIKE ?)');params.push(...Array(4).fill('%'+query+'%'))}
      const where=parts.length?' WHERE '+parts.join(' AND '):'';
      const [count,rows]=await Promise.all([
        db.prepare('SELECT count(*) AS total FROM applications'+where).bind(...params).first(),
        db.prepare('SELECT id,type,name,phone,grade,slot_id,note,marketing,status,assignee,version,created_at FROM applications'+where+' ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET ?').bind(...params,(page-1)*50).all()
      ]);
      return json({applications:rows.results,total:count.total,page,pageSize:50});
    }
    if(/^\/api\/admin\/alerts\/\d+\/(send|retry)$/.test(path)&&request.method==='PUT'){
      if(!emailReady(env)||!ctx?.waitUntil)return bad('이메일 발송 설정을 확인해 주세요.',503);
      const action=path.split('/')[5];
      const jobId=Number(path.split('/')[4]);
      const job=await db.prepare('SELECT n.id,n.application_id,n.status,n.attempts,a.type FROM notification_jobs n JOIN applications a ON a.id=n.application_id WHERE n.id=?').bind(jobId).first();
      if(!job)return bad('알림 작업을 찾을 수 없습니다.',404);
      if(action==='send'&&(job.status!=='대기'||job.attempts!==0))return bad('처음 발송 대기 중인 알림만 보낼 수 있습니다.',409);
      if(action==='retry'&&(job.status!=='실패'||job.attempts>=3))return bad('실패한 알림만 총 3회까지 재시도할 수 있습니다.',409);
      const result=await db.prepare(`UPDATE notification_jobs SET status='발송중',attempts=attempts+1,error=NULL WHERE id=? AND status=? AND attempts=?`).bind(jobId,job.status,job.attempts).run();
      if(result.meta.changes!==1)return bad('다른 관리자가 먼저 처리했습니다.',409);
      await audit(db,actor,action==='send'?'대기 알림 발송':'알림 재시도',job.application_id,{status:job.status,attempts:job.attempts},{status:'발송중',attempts:job.attempts+1});
      ctx.waitUntil((async()=>{try{await deliverMail(env,intakeMail(env,job.application_id,job.type));await db.prepare("UPDATE notification_jobs SET status='성공' WHERE id=? AND status='발송중'").bind(jobId).run()}catch(error){await db.prepare("UPDATE notification_jobs SET status='실패',error=? WHERE id=? AND status='발송중'").bind(String(error?.code||'SEND_FAILED').slice(0,80),jobId).run()}})());
      return json({ok:true,status:'발송중'},202);
    }
    if(path.startsWith('/api/admin/applications/')&&request.method==='GET'){
      const id=decodeURIComponent(path.split('/').at(-1));
      const row=await db.prepare('SELECT id,type,name,phone,grade,slot_id,note,marketing,status,assignee,version,created_at FROM applications WHERE id=?').bind(id).first();
      return row?json({application:row}):bad('신청을 찾을 수 없습니다.',404);
    }
    if(path.startsWith('/api/admin/change-requests/')&&request.method==='PUT'){
      const id=decodeURIComponent(path.split('/').at(-1)),input=await body(request);
      if(!input||!['approve','reject'].includes(input.action))return bad('처리 내용을 확인해 주세요.');
      const pending=await db.prepare("SELECT c.*,a.type,a.slot_id,a.status AS application_status,a.version FROM change_requests c JOIN applications a ON a.id=c.application_id WHERE c.id=? AND c.status='대기'").bind(id).first();
      if(!pending)return bad('처리 대기 요청을 찾을 수 없습니다.',404);
      if(input.action==='approve'){
        if(pending.kind==='취소'){
          const result=await db.prepare("UPDATE applications SET status='취소',version=version+1,updated_at=datetime('now') WHERE id=? AND version=? AND status NOT IN ('완료','취소')").bind(pending.application_id,pending.version).run();
          if(result.meta.changes!==1)return bad('신청 상태가 변경됐습니다. 다시 확인해 주세요.',409);
        }else{
          const target=String(input.targetSlotId||'');
          const result=await db.prepare(`UPDATE applications SET slot_id=?,version=version+1,updated_at=datetime('now')
            WHERE id=? AND version=? AND slot_id!=? AND status NOT IN ('완료','취소')
            AND EXISTS(SELECT 1 FROM slots s WHERE s.id=? AND s.type=? AND s.visible=1 AND datetime(s.starts_at)>datetime('now')
            AND s.capacity>(SELECT count(*) FROM applications a WHERE a.slot_id=s.id AND a.status!='취소'))`)
            .bind(target,pending.application_id,pending.version,target,target,pending.type).run();
          if(result.meta.changes!==1)return bad('신청 유형에 맞는 잔여석 있는 다른 회차를 선택해 주세요.',409);
        }
      }
      await db.prepare("UPDATE change_requests SET status=?,target_slot_id=?,reason=?,actor=?,processed_at=datetime('now') WHERE id=? AND status='대기'")
        .bind(input.action==='approve'?'승인':'반려',input.action==='approve'&&pending.kind==='변경'?input.targetSlotId:null,String(input.reason||'').slice(0,500),actor,id).run();
      await audit(db,actor,'요청 '+(input.action==='approve'?'승인':'반려'),pending.application_id,{kind:pending.kind,status:pending.application_status},{targetSlotId:input.targetSlotId||null,reason:String(input.reason||'').slice(0,500)});
      return json({ok:true});
    }
    if(path.startsWith('/api/admin/applications/')&&request.method==='PUT'){
      const id=decodeURIComponent(path.split('/').at(-1)),input=await body(request);
      if(!input)return bad('입력 형식을 확인해 주세요.');
      const prev=await db.prepare('SELECT * FROM applications WHERE id=?').bind(id).first();if(!prev)return bad('신청을 찾을 수 없습니다.',404);
      const next=input.status||prev.status,assignee=String(input.assignee??prev.assignee).slice(0,80);
      if(next!==prev.status&&!transitions[prev.status]?.includes(next))return bad('허용되지 않는 상태 변경입니다.',409);
      if(next!==prev.status&&await db.prepare("SELECT 1 FROM change_requests WHERE application_id=? AND status='대기'").bind(id).first())return bad('변경·취소 요청을 먼저 처리해 주세요.',409);
      if(!Number.isInteger(input.version)||input.version!==prev.version)return bad('다른 관리자가 먼저 수정했습니다. 목록을 새로고침해 주세요.',409);
      const result=await db.prepare('UPDATE applications SET status=?,assignee=?,version=version+1,updated_at=datetime(\'now\') WHERE id=? AND version=?').bind(next,assignee,id,prev.version).run();
      if(result.meta.changes!==1)return bad('다른 관리자가 먼저 수정했습니다.',409);
      await audit(db,actor,'신청 처리',id,{status:prev.status,assignee:prev.assignee},{status:next,assignee,memo:String(input.memo||'').slice(0,500)});
      return json({ok:true});
    }
    if(path==='/api/admin/slots'&&request.method==='POST'){
      const input=await body(request);if(!input||!['레벨테스트','설명회'].includes(input.type)||!Number.isInteger(input.capacity)||input.capacity<1||input.capacity>100||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/.test(input.startsAt)||Date.parse(input.startsAt)<=Date.now())return bad('회차 정보를 확인해 주세요.');
      const id=crypto.randomUUID();await db.prepare('INSERT INTO slots(id,type,starts_at,capacity,visible) VALUES(?,?,?,?,?)').bind(id,input.type,input.startsAt,input.capacity,input.visible?1:0).run();
      await audit(db,actor,'회차 생성',id,null,input);return json({ok:true,id},201);
    }
    if(path.startsWith('/api/admin/slots/')&&request.method==='PUT'){
      const id=decodeURIComponent(path.split('/').at(-1)),input=await body(request);if(!input)return bad('입력 형식을 확인해 주세요.');
      const prev=await db.prepare('SELECT * FROM slots WHERE id=?').bind(id).first();if(!prev)return bad('회차를 찾을 수 없습니다.',404);
      const cap=Number(input.capacity),start=String(input.startsAt||'');
      if(!Number.isInteger(cap)||cap<1||cap>100||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/.test(start)||Date.parse(start)<=Date.now())return bad('회차 정보를 확인해 주세요.');
      const result=await db.prepare(`UPDATE slots SET starts_at=?,capacity=?,visible=? WHERE id=? AND capacity>=0
        AND (starts_at=? OR NOT EXISTS(SELECT 1 FROM applications WHERE slot_id=? AND status!='취소'))
        AND ? >= (SELECT count(*) FROM applications WHERE slot_id=? AND status!='취소')`)
        .bind(start,cap,input.visible?1:0,id,prev.starts_at,id,cap,id).run();
      if(result.meta.changes!==1)return bad('예약된 회차의 일시 변경 또는 정원 축소가 불가능합니다.',409);
      await audit(db,actor,'회차 수정',id,prev,{startsAt:start,capacity:cap,visible:!!input.visible});return json({ok:true});
    }
    if(path==='/api/admin/content'&&request.method==='POST'){
      const input=await body(request);if(!input)return bad('입력 형식을 확인해 주세요.');
      const id=String(input.id||'').trim(),kind=String(input.kind||''),title=String(input.title||'').trim(),draft=String(input.draft||'').trim();
      if(!/^(home|intro|hero-photo|course-banner|course-banner-photo|course-[a-z-]+|faq|contact|notice-[a-z0-9-]+)$/.test(id)||!['home','intro','image','course','faq','contact','notice','info'].includes(kind)||!title||title.length>100||draft.length>5000)return bad('콘텐츠 정보를 확인해 주세요.');
      if((id.startsWith('notice-')&&!['notice','info'].includes(kind))||(id.startsWith('course-')&&!['course-banner','course-banner-photo'].includes(id)&&kind!=='course'))return bad('콘텐츠 유형을 확인해 주세요.');
      if(id==='course-banner'&&kind!=='home')return bad('콘텐츠 유형을 확인해 주세요.');
      if(['hero-photo','course-banner-photo'].includes(id)&&(kind!=='image'||!validImageDraft(draft)))return bad('업로드된 이미지를 1~5장 선택해 주세요.');
      const action=input.action;
      if(!['draft','publish','hide'].includes(action))return bad('저장 방식을 확인해 주세요.');
      const starts=input.startsAt||null,ends=input.endsAt||null;
      if((starts&&Number.isNaN(Date.parse(starts)))||(ends&&Number.isNaN(Date.parse(ends)))||(starts&&ends&&starts>=ends))return bad('게시 기간을 확인해 주세요.');
      if(action==='publish'&&!draft)return bad('게시할 내용을 입력해 주세요.');
      const prev=await db.prepare('SELECT * FROM content WHERE id=?').bind(id).first();
      const status=action==='publish'?'게시중':action==='hide'?'비공개':prev?.status||'초안';
      const published=action==='publish'?draft:prev?.published||null;
      await db.prepare(`INSERT INTO content(id,kind,title,draft,published_title,published,status,starts_at,ends_at,published_at)
        VALUES(?,?,?,?,?,?,?,?,?,CASE WHEN ?='publish' THEN datetime('now') ELSE NULL END)
        ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,title=excluded.title,draft=excluded.draft,
        published_title=excluded.published_title,published=excluded.published,status=excluded.status,
        starts_at=excluded.starts_at,ends_at=excluded.ends_at,
        published_at=CASE WHEN ?='publish' THEN datetime('now') ELSE content.published_at END,updated_at=datetime('now')`)
        .bind(id,kind,title,draft,action==='publish'?title:prev?.published_title||null,published,status,action==='publish'?starts:prev?.starts_at||null,action==='publish'?ends:prev?.ends_at||null,action,action).run();
      await audit(db,actor,'콘텐츠 '+action,id,prev,{title,status,starts,ends});return json({ok:true});
    }
    return bad('경로를 찾을 수 없습니다.',404);
  }catch(error){console.error('Next API failed',error?.name);return bad('요청 처리 중 오류가 발생했습니다.',500)}
}};
