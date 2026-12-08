import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {exportJWK,generateKeyPair,SignJWT} from 'jose';
import worker from '../worker/next.js';

function database(){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  const wrap=(sql,values=[])=>({bind(...next){return wrap(sql,next)},first:async()=>sqlite.prepare(sql).get(...values)||null,all:async()=>({results:sqlite.prepare(sql).all(...values)}),run:async()=>({meta:{changes:sqlite.prepare(sql).run(...values).changes}})});
  return {prepare:sql=>wrap(sql),batch:async statements=>{sqlite.exec('BEGIN');try{const rows=[];for(const s of statements)rows.push(await s.run());sqlite.exec('COMMIT');return rows}catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
test('별도 D1에서 접수·어드민 처리·게시가 연결되고 인증 없이는 관리 불가',async()=>{
 const db=database(),origin='https://next.example.test';
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const jwk=await exportJWK(publicKey);jwk.kid='stage-key';jwk.alg='RS256';
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async()=>new Response(JSON.stringify({keys:[jwk]}),{headers:{'content-type':'application/json'}});
 const env={DB:db,ACCESS_TEAM_DOMAIN:'unit.cloudflareaccess.com',ACCESS_AUD:'stage-aud',ASSETS:{fetch:()=>new Response('SPA')}};
 const token=await new SignJWT({email:'staff@example.test'}).setProtectedHeader({alg:'RS256',kid:'stage-key'}).setIssuer('https://unit.cloudflareaccess.com').setAudience('stage-aud').setIssuedAt().setExpirationTime('5m').sign(privateKey);
 const req=(path,method='GET',payload,auth=false)=>new Request(origin+path,{method,headers:{...(payload?{'content-type':'application/json',origin}:{}),...(auth?{'cf-access-jwt-assertion':token}:{})},body:payload?JSON.stringify(payload):undefined});
 try{
  assert.equal((await worker.fetch(req('/api/admin/overview'),env)).status,403);
  const created=await worker.fetch(req('/api/applications','POST',{type:'상담',name:'테스트',phone:'010-1234-5678',grade:'3학년',consent:true,website:''}),env);
  assert.equal(created.status,201);
  const id=(await created.json()).id;
  assert.equal((await worker.fetch(req('/api/applications','POST',{type:'상담',name:'테스트',phone:'010-1234-5678',grade:'3학년',consent:true}),env)).status,409);
  const overview=await (await worker.fetch(req('/api/admin/overview','GET',null,true),env)).json();
  assert.equal(overview.applications[0].id,id);
  assert.equal(overview.alerts[0].status,'대기');
  const update=await worker.fetch(req('/api/admin/applications/'+id,'PUT',{status:'확인중',assignee:'원장',version:0},true),env);
  assert.equal(update.status,200);
  assert.equal((await worker.fetch(req('/api/admin/applications/'+id,'PUT',{status:'완료',version:0},true),env)).status,409);
  const lookup=await (await worker.fetch(req('/api/lookup','POST',{id,phone:'01012345678'}),env)).json();
  assert.equal(lookup.application.status,'확인중');
  const draft={id:'home',kind:'home',title:'바뀐 제목',draft:'새 문구',action:'draft'};
  assert.equal((await worker.fetch(req('/api/admin/content','POST',draft,true),env)).status,200);
  let published=(await (await worker.fetch(req('/api/public'),env)).json()).content;
  assert.equal(published.some(x=>x.id==='home'),false);
  assert.equal((await worker.fetch(req('/api/admin/content','POST',{...draft,action:'publish'},true),env)).status,200);
  published=(await (await worker.fetch(req('/api/public'),env)).json()).content;
  assert.equal(published.find(x=>x.id==='home').published,'새 문구');
  assert.equal((await worker.fetch(req('/api/admin/content','POST',{...draft,title:'임시 제목',draft:'새 초안',action:'draft'},true),env)).status,200);
  published=(await (await worker.fetch(req('/api/public'),env)).json()).content;
  assert.equal(published.find(x=>x.id==='home').title,'바뀐 제목');
  assert.equal(published.find(x=>x.id==='home').published,'새 문구');
  const startsAt=new Date(Date.now()+86400000).toISOString().slice(0,19)+'+09:00';
  const slotResponse=await worker.fetch(req('/api/admin/slots','POST',{type:'레벨테스트',startsAt,capacity:1,visible:true},true),env);
  assert.equal(slotResponse.status,201);
  const slotId=(await slotResponse.json()).id;
  assert.equal((await (await worker.fetch(req('/api/public'),env)).json()).slots.length,1);
  assert.equal((await worker.fetch(req('/api/applications','POST',{type:'레벨테스트',name:'첫 신청',phone:'010-1234-0001',grade:'4학년',slotId,consent:true}),env)).status,201);
  assert.equal((await worker.fetch(req('/api/applications','POST',{type:'레벨테스트',name:'다음 신청',phone:'010-1234-0002',grade:'4학년',slotId,consent:true}),env)).status,409);
  assert.equal((await worker.fetch(req('/api/admin/slots/'+slotId,'PUT',{startsAt,capacity:1,visible:false},true),env)).status,200);
  assert.equal((await (await worker.fetch(req('/api/public'),env)).json()).slots.length,0);
 }finally{globalThis.fetch=oldFetch}
});
