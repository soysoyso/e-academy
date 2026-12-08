import {createRemoteJWKSet,jwtVerify} from 'jose';

const types=new Set(['상담','레벨테스트','설명회']);
const transitions={신규:['확인중','취소'],확인중:['일정확정','취소'],일정확정:['완료','취소'],완료:[],취소:[]};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const bad=(error,status=400)=>json({error},status);
const digits=s=>String(s||'').replace(/\D/g,'');
const body=async request=>{if(Number(request.headers.get('content-length')||0)>8192)return null;const raw=await request.text();if(raw.length>8192)return null;try{return JSON.parse(raw)}catch{return null}};
const day=()=>new Date().toISOString();
const actorFrom=async(request,env)=>{
  if(!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD)return null;
  const token=request.headers.get('cf-access-jwt-assertion');if(!token)return null;
  try{
    const issuer=`https://${env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//,'').replace(/\/$/,'')}`;
    const jwks=createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    const {payload}=await jwtVerify(token,jwks,{issuer,audience:env.ACCESS_AUD});
    return typeof payload.email==='string'?payload.email:null;
  }catch{return null}
};
const sameOrigin=request=>{const origin=request.headers.get('origin');return origin===new URL(request.url).origin};
async function audit(db,actor,action,target,before,after){await db.prepare('INSERT INTO audit_log(actor,action,target,before_json,after_json) VALUES(?,?,?,?,?)').bind(actor,action,target,JSON.stringify(before),JSON.stringify(after)).run()}

export default {async fetch(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(path.startsWith('/api/')&&!env.DB)return bad('새 버전의 DB가 연결되지 않았습니다.',503);
  const admin=path==='/admin'||path.startsWith('/admin/')||path.startsWith('/api/admin/');
  let actor=null;
  if(admin){actor=await actorFrom(request,env);if(!actor)return bad('관리자 접근 권한이 없습니다.',403)}
  if(path==='/admin'||path==='/admin/')return env.ASSETS.fetch(new Request(new URL('/index.html',url),request));
  if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(!['GET','POST','PUT'].includes(request.method))return bad('지원하지 않는 요청입니다.',405);
  if(request.method!=='GET'&&!sameOrigin(request))return bad('허용되지 않은 요청입니다.',403);
  try{
    const db=env.DB;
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
      if(!types.has(type)||name.length<2||name.length>40||!/^01[016789]\d{7,8}$/.test(phone)||!grade||grade.length>30||note.length>500||input.consent!==true||(type!=='상담'&&!slotId))return bad('필수 입력과 동의 내용을 확인해 주세요.');
      const id='PA-'+new Date().toISOString().slice(2,10).replace(/-/g,'')+'-'+crypto.randomUUID().slice(0,8).toUpperCase();
      const insert=db.prepare(`INSERT INTO applications(id,type,name,phone,grade,slot_id,note,marketing)
        SELECT ?,?,?,?,?,?,?,? WHERE
        NOT EXISTS(SELECT 1 FROM applications WHERE phone=? AND type=? AND COALESCE(slot_id,'')=? AND status!='취소')
        AND (?='상담' OR EXISTS(SELECT 1 FROM slots s WHERE s.id=? AND s.type=? AND s.visible=1 AND datetime(s.starts_at)>datetime('now') AND s.capacity>(SELECT count(*) FROM applications a WHERE a.slot_id=s.id AND a.status!='취소')))`)
        .bind(id,type,name,phone,grade,type==='상담'?null:slotId,note,input.marketing===true?1:0,phone,type,type==='상담'?'':slotId,type,slotId,type);
      const results=await db.batch([insert,db.prepare('INSERT INTO notification_jobs(application_id) SELECT id FROM applications WHERE id=?').bind(id)]);
      if(results[0].meta.changes!==1)return bad('이미 접수됐거나 선택한 회차가 마감되었습니다. 학원에 문의해 주세요.',409);
      return json({ok:true,id},201);
    }
    if(path==='/api/lookup'&&request.method==='POST'){
      const input=await body(request);if(!input)return bad('입력 형식을 확인해 주세요.');
      const row=await db.prepare('SELECT a.id,a.type,a.status,a.slot_id,s.starts_at FROM applications a LEFT JOIN slots s ON s.id=a.slot_id WHERE a.id=? AND a.phone=?').bind(String(input.id||'').trim().toUpperCase(),digits(input.phone)).first();
      if(!row)return bad('일치하는 접수를 찾지 못했습니다.',404);
      return json({application:row});
    }
    if(!admin)return bad('경로를 찾을 수 없습니다.',404);
    if(path==='/api/admin/overview'&&request.method==='GET'){
      const [apps,slots,content,alerts,auditRows]=await Promise.all([
        db.prepare('SELECT id,type,name,phone,grade,slot_id,note,marketing,status,assignee,version,created_at FROM applications ORDER BY created_at DESC LIMIT 300').all(),
        db.prepare("SELECT s.*,(SELECT count(*) FROM applications a WHERE a.slot_id=s.id AND a.status!='취소') AS booked FROM slots s ORDER BY starts_at DESC LIMIT 200").all(),
        db.prepare('SELECT * FROM content ORDER BY updated_at DESC LIMIT 200').all(),
        db.prepare('SELECT id,application_id,status,attempts,error,created_at FROM notification_jobs ORDER BY id DESC LIMIT 200').all(),
        db.prepare('SELECT id,actor,action,target,created_at FROM audit_log ORDER BY id DESC LIMIT 100').all()
      ]);
      return json({applications:apps.results,slots:slots.results,content:content.results,alerts:alerts.results,audit:auditRows.results});
    }
    if(path.startsWith('/api/admin/applications/')&&request.method==='PUT'){
      const id=decodeURIComponent(path.split('/').at(-1)),input=await body(request);
      if(!input)return bad('입력 형식을 확인해 주세요.');
      const prev=await db.prepare('SELECT * FROM applications WHERE id=?').bind(id).first();if(!prev)return bad('신청을 찾을 수 없습니다.',404);
      const next=input.status||prev.status,assignee=String(input.assignee??prev.assignee).slice(0,80);
      if(next!==prev.status&&!transitions[prev.status]?.includes(next))return bad('허용되지 않는 상태 변경입니다.',409);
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
      if(!/^(home|intro|course-[a-z-]+|faq|contact|notice-[a-z0-9-]+)$/.test(id)||!['home','intro','course','faq','contact','notice'].includes(kind)||!title||title.length>100||draft.length>5000)return bad('콘텐츠 정보를 확인해 주세요.');
      if((id.startsWith('notice-')&&kind!=='notice')||(id.startsWith('course-')&&kind!=='course'))return bad('콘텐츠 유형을 확인해 주세요.');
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
