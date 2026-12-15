import {readFile,writeFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {randomUUID,randomBytes,pbkdf2Sync} from 'node:crypto';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const expected={client:'pangramon-client-next-stage',admin:'pangramon-admin-next-stage'};
const stageAdminUrl='https://pangramon-admin-next-stage.syk96548658.workers.dev/admin';
const required=['CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID','ADMIN_LOGIN_EMAIL'];
const missing=required.filter(key=>!process.env[key]);
if(!process.env.ADMIN_PASSWORD&&!process.env.ADMIN_PASSWORD_HASH)missing.push('ADMIN_PASSWORD');
if(missing.length){console.error('배포 설정 누락: '+missing.join(', '));process.exit(1)}
if(process.env.CLOUDFLARE_ACCOUNT_ID!=='647c16c8abe3e426cd9b58dd89d965e6'){console.error('Cloudflare 계정이 확인된 테스트 대상과 다릅니다.');process.exit(1)}
if(process.env.ADMIN_PASSWORD&&process.env.ADMIN_PASSWORD.length<16){console.error('관리자 비밀번호는 16자 이상이어야 합니다.');process.exit(1)}
if(!process.env.ADMIN_PASSWORD&&(!process.env.ADMIN_SESSION_SECRET||process.env.ADMIN_SESSION_SECRET.length<32||!/^\d{6,7}:[a-f0-9]{32,}:[a-f0-9]{64}$/i.test(process.env.ADMIN_PASSWORD_HASH))){console.error('관리자 비밀 설정 형식이 맞지 않습니다.');process.exit(1)}
const mailKeys=['STAGE_EMAIL_FROM','STAGE_EMAIL_TO','STAGE_EMAIL_BCC'];
const configured=mailKeys.filter(key=>!!process.env[key]);
if(configured.length!==0&&configured.length!==mailKeys.length){console.error('개발 알림은 발신 주소와 수신 주소 두 개를 모두 설정해야 합니다.');process.exit(1)}
const mailEnabled=configured.length===mailKeys.length;
const gmailKeys=['STAGE_GMAIL_CLIENT_ID','STAGE_GMAIL_CLIENT_SECRET','STAGE_GMAIL_REFRESH_TOKEN'];
const gmailConfigured=gmailKeys.filter(key=>!!process.env[key]);
if(gmailConfigured.length!==0&&gmailConfigured.length!==gmailKeys.length){console.error('Gmail API 설정은 Client ID, Client Secret, Refresh Token을 함께 등록해야 합니다.');process.exit(1)}
const gmailEnabled=gmailConfigured.length===gmailKeys.length;
if(gmailEnabled&&!mailEnabled){console.error('Gmail API 발송에도 발신·수신 주소 두 개가 필요합니다.');process.exit(1)}
if(mailEnabled){
  const valid=value=>/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(value);
  if(!mailKeys.every(key=>valid(process.env[key]))||process.env.STAGE_EMAIL_TO.toLowerCase()===process.env.STAGE_EMAIL_BCC.toLowerCase()){console.error('개발 알림 주소의 형식과 중복 여부를 확인해 주세요.');process.exit(1)}
  if(!gmailEnabled&&process.env.STAGE_EMAIL_FROM.toLowerCase().endsWith('@gmail.com')){console.error('Gmail 발신 주소는 Cloudflare Email Sending에서 사용할 수 없습니다. Gmail API OAuth 설정을 완료해 주세요.');process.exit(1)}
}
const suffix=randomUUID(),files=[];
const run=(command,args,extraEnv={})=>{
  const child=spawnSync(command,args,{cwd:root,stdio:'inherit',env:{...process.env,...extraEnv}});
  if(child.status!==0)throw Error(`${command} 실행 실패 (${child.status??'signal'})`);
};
async function ensureStageKv(){
  const endpoint=`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces`;
  const headers={authorization:`Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,'content-type':'application/json'};
  const list=async()=>{
    const response=await fetch(endpoint+'?page=1&per_page=1000',{headers});
    const data=await response.json();
    if(!response.ok||!data.success||!Array.isArray(data.result))throw Error('Cloudflare KV 목록을 확인하지 못했습니다. 토큰의 KV 권한을 확인해 주세요.');
    if(data.result_info?.total_count>1000)throw Error('KV 목록이 너무 커서 대상 저장소를 안전하게 확인할 수 없습니다.');
    return data.result.find(item=>item.title==='pangramon-next-stage-media');
  };
  let namespace=await list();
  if(!namespace){
    const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({title:'pangramon-next-stage-media'})});
    const data=await response.json();
    if(!response.ok||!data.success){namespace=await list();if(!namespace)throw Error('새 테스트 KV 저장소를 만들지 못했습니다. 계정 활성화와 KV 쓰기 권한을 확인해 주세요.')}
    else namespace=data.result;
  }
  if(namespace?.title!=='pangramon-next-stage-media'||!/^[a-f0-9]{32}$/i.test(namespace.id))throw Error('KV 저장소 응답이 예상한 테스트 대상과 다릅니다.');
  console.log('테스트 전용 KV 저장소 확인:',namespace.title,namespace.id);
  return namespace.id;
}
try{
  const branch=spawnSync('git',['branch','--show-current'],{cwd:root,encoding:'utf8'});
  const stageBranch=branch.status===0&&branch.stdout.trim()==='next/admin-d1-isolated';
  const stageAction=process.env.GITHUB_REF==='refs/heads/next/admin-d1-isolated'&&process.env.GITHUB_REPOSITORY==='soysoyso/e-academy';
  if(!stageBranch&&!stageAction)throw Error('격리된 개발 브랜치에서만 배포할 수 있습니다.');
  run('npm',['ci']);run('npm',['test']);run('npm',['run','build'],{VITE_INTAKE_ENABLED:'true',VITE_STAGE_DEMO:'true'});
  const stageKvId=await ensureStageKv();
  const configs={};
  for(const [surface,file] of Object.entries({client:'wrangler.jsonc',admin:'wrangler.admin.jsonc'})){
    const config=JSON.parse(await readFile(resolve(root,file),'utf8'));
    if(config.name!==expected[surface]||config.vars?.SURFACE!==surface||config.d1_databases?.[0]?.database_name!=='pangramon-next-stage'||config.d1_databases[0].database_id!=='0e16dd90-9cec-4b4c-a2a4-dcb07cc44004')throw Error('배포 대상이 예상한 테스트 환경과 다릅니다.');
    config.kv_namespaces=[{binding:'MEDIA',id:stageKvId}];
    config.vars.EMAIL_ADMIN_URL=stageAdminUrl;
    if(mailEnabled&&!gmailEnabled)config.send_email=[{name:'EMAIL',allowed_destination_addresses:[process.env.STAGE_EMAIL_TO,process.env.STAGE_EMAIL_BCC]}];
    const generated=resolve(root,`.stage-deploy-${surface}-${suffix}.jsonc`);
    await writeFile(generated,JSON.stringify(config,null,2),{mode:0o600});files.push(generated);configs[surface]=generated;
  }
  const secrets=resolve(root,`.stage-deploy-secrets-${suffix}.json`);
  const salt=randomBytes(16),iterations=100000;
  const passwordHash=process.env.ADMIN_PASSWORD?`${iterations}:${salt.toString('hex')}:${pbkdf2Sync(process.env.ADMIN_PASSWORD,salt,iterations,32,'sha256').toString('hex')}`:process.env.ADMIN_PASSWORD_HASH;
  const sessionSecret=process.env.ADMIN_PASSWORD?randomBytes(32).toString('base64url'):process.env.ADMIN_SESSION_SECRET;
  const emailSecrets=mailEnabled?{EMAIL_FROM:process.env.STAGE_EMAIL_FROM,EMAIL_TO:process.env.STAGE_EMAIL_TO,EMAIL_BCC:process.env.STAGE_EMAIL_BCC}:{};
  const gmailSecrets=gmailEnabled?{GMAIL_CLIENT_ID:process.env.STAGE_GMAIL_CLIENT_ID,GMAIL_CLIENT_SECRET:process.env.STAGE_GMAIL_CLIENT_SECRET,GMAIL_REFRESH_TOKEN:process.env.STAGE_GMAIL_REFRESH_TOKEN}:{};
  const deliverySecrets={...emailSecrets,...gmailSecrets};
  await writeFile(secrets,JSON.stringify({ADMIN_LOGIN_EMAIL:process.env.ADMIN_LOGIN_EMAIL,ADMIN_PASSWORD_HASH:passwordHash,ADMIN_SESSION_SECRET:sessionSecret,...deliverySecrets}),{mode:0o600});files.push(secrets);
  let clientSecrets;
  if(mailEnabled){clientSecrets=resolve(root,`.stage-client-email-${suffix}.json`);await writeFile(clientSecrets,JSON.stringify(deliverySecrets),{mode:0o600});files.push(clientSecrets)}
  run('npx',['wrangler','d1','execute','pangramon-next-stage','--remote','--file=./schema.sql','--yes','--config',configs.admin]);
  run('npx',['wrangler','deploy','--config',configs.admin,'--secrets-file',secrets]);
  run('npx',['wrangler','deploy','--config',configs.client,...(clientSecrets?['--secrets-file',clientSecrets]:[])]);
  console.log('테스트 Worker 두 개의 배포 명령이 끝났습니다. 출력된 주소와 실제 로그인·게시 반영을 확인하세요.');
}catch(error){console.error('테스트 배포 중단:',error.message);process.exitCode=1}
finally{await Promise.all(files.map(file=>rm(file,{force:true})))}
