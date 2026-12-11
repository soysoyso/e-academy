import React from 'react';
import {isFutureSlot,transitionMap} from './domain';
import {BannerCarousel} from './BannerCarousel';

const money=[['수강료','개설 정보 준비 중'],['교재·테스트 비용','포함 여부 준비 중'],['환불 기준','등록 전 확인할 수 있도록 제공 예정']];
const faqs=[
 ['레벨테스트가 꼭 필요한가요?','아이의 영어 경험과 희망 과정에 따라 상담 후 안내합니다.'],
 ['신청하면 예약이 확정되나요?','신청 접수와 일정 확정은 다릅니다. 담당자가 확인한 뒤 조회 화면에 상태가 바뀝니다.'],
 ['예약을 변경하거나 취소할 수 있나요?','일정 변경이나 취소는 담당자에게 문의해 주세요.'],
 ['마감된 회차는 대기할 수 있나요?','현재 시안에는 대기 신청이 없습니다. 다른 회차를 고르거나 상담을 신청해 주세요.']
];
const cta=(label,id,go,outline=false)=><button className={'button'+(outline?' outline':'')} onClick={()=>go(id)}>{label}</button>;
const heading=(k,t,sub)=><div className="page-heading"><span className="eyebrow">{k}</span><h1>{t}</h1><p>{sub}</p></div>;
const rows=(items)=><div className="v2-rows">{items.map(([title,copy])=><div className="v2-row" key={title}><h2>{title}</h2><p>{copy}</p></div>)}</div>;
const costs=<div className="v2-facts compact">{money.map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>;

export function BookingGuide({type}){
 const test=type==='레벨테스트';
 return <div className="v2-guide"><strong>방문 전에 확인해 주세요</strong><p>모집 대상과 장소는 담당자 확인 후 안내</p><div><span>진행 시간은 담당자 확인 후 안내</span><span>{test?'필기도구와 현재 공부하는 교재':'보호자 참석, 궁금한 점 메모'}</span></div><small>신청 후 담당자가 일정을 확정합니다. 마감 회차 대기는 운영하지 않으며, 변경·취소는 담당자에게 문의해 주세요.</small></div>
}

export function V2Page({route,go,course,news,published={}}){
 if(route==='U02')return <section className="page">{heading('PANGRAMON 소개','학년보다 현재 실력을 살핍니다','파닉스에서 읽기·말하기·쓰기까지 이어지는 과정을 소개합니다.')}
   <div className="v2-editorial"><p className="v2-lead">{published.intro?.published||'같은 학년이어도 영어를 접한 시간과 현재 할 수 있는 표현은 다릅니다. 학년은 탐색 기준으로 보고, 시작 단계는 상담과 진단 뒤 안내합니다.'}</p>{rows([['시작은 소리에서','Kinder와 Seed에서 영어 소리와 파닉스 규칙을 익힙니다.'],['읽은 것을 말로','Sprout에서는 리딩과 스피킹을 함께 연습합니다.'],['문장과 글로','Branch 이후 문법·독해·쓰기의 연결을 넓힙니다.']])}</div>
   <aside className="v2-aside"><b>교사진·시설</b><p>교사진과 시설 정보는 확인 후 안내하겠습니다.</p></aside>{cta('교육 과정 보기','U03',go)}</section>;
 if(route==='U05')return <section className="page">{heading('교육 과정',course.title,course.copy)}
   <div className="v2-facts"><div><small>대상</small><b>{course.audience}</b></div><div><small>영어 수준</small><b>상담·진단 후 확인</b></div><div><small>과정 구성</small><b>{course.stages}</b></div><div><small>수업 시간</small><b>반 배정 시 안내</b></div></div>
   <p className="v2-disclaimer">학년은 과정을 둘러보는 기준입니다. 실제 반은 현재 수준을 살핀 뒤 정합니다.</p><h2 className="v2-section-title">수업에서는 이런 활동을 해요</h2>{rows(course.points.map((p,i)=>[p,course.activities[i]]))}
   <div className="v2-callout">{published['course-banner-photo']?.published&&<BannerCarousel variant="course" value={published['course-banner-photo'].published} title={published['course-banner-photo'].title}/>}<h2>등록 전에 확인할 내용</h2>{costs}<p>{published['course-banner']?.published||'시간표, 수강료와 환불 기준은 운영 정보가 정해지면 게시합니다.'}</p><div className="actions">{cta('레벨테스트 예약','U12',go)}{cta('상담 신청','U11',go,true)}{cta('입학 절차','U07',go,true)}</div></div></section>;
 if(route==='U06')return <section className="page">{heading('수업 이야기','읽은 것을 자기 말로','수업에서 아이가 해보는 활동을 소개합니다.')}
   <div className="v2-editorial">{rows([['듣고 말하기','새 표현을 들은 뒤, 익숙한 상황에서 직접 말해 봅니다.'],['읽고 묻기','그림책이나 짧은 글을 읽고 “왜 그랬을까?”를 함께 이야기합니다.'],['쓰고 돌아보기','자기 문장으로 적어 보고, 다음 시간에 더 연습할 표현을 찾습니다.']])}</div>
   <aside className="v2-aside"><b>학생 작품과 후기</b><p>현재 게시된 실제 사례는 없습니다. 향후 보호자 게시 동의와 내용 확인을 거쳐 공개합니다.</p></aside>{cta('교육 과정 보기','U03',go)}</section>;
 if(route==='U07'||route==='U08')return <section className="page">{heading('입학 안내',route==='U07'?'입학 안내':'신청 방법 안내','상담부터 반 배정까지, 필요한 순서대로 진행합니다.')}
   <div className="v2-timeline">{[['과정 살펴보기','학년과 관심 있는 활동으로 과정을 둘러봅니다.'],['상담 또는 레벨테스트','아이의 영어 경험과 현재 수준을 확인합니다.'],['반과 시간 안내','수업 횟수와 시간을 확인합니다.'],['등록 결정','비용과 환불 기준을 확인한 뒤 결정합니다.']].map(([t,d],i)=><div key={t}><span>{i+1}</span><h2>{t}</h2><p>{d}</p></div>)}</div>
   <div className="v2-callout"><h2>수업료와 시간표</h2><p>수강료와 시간표는 운영 정보가 확정되면 적용일과 포함 항목을 함께 안내합니다.</p>{costs}</div>
   <h2 className="v2-section-title">어떤 신청을 할까요?</h2><div className="v2-choices">{[['상담 신청','아이의 학습 상황을 이야기하고 싶을 때','U11'],['레벨테스트 예약','현재 수준을 확인하고 싶을 때','U12'],['설명회 신청','수업 방식과 입학 절차를 듣고 싶을 때','U13']].map(([t,d,id])=><button className="v2-choice" key={id} onClick={()=>go(id)}><b>{t}</b><span>{d}</span></button>)}</div></section>;
 if(route==='U09')return <section className="page">{heading('PANGRAMON 소식','학원 소식','설명회와 입학 안내를 확인하세요.')}
   <div className="v2-news">{news.filter(n=>n.published).map(n=><article key={n.id}><small>{n.kind==='모집'?n.until+'까지 신청': '상시 안내'}</small><h2>{n.title}</h2><p>{n.copy}</p>{cta(n.kind==='모집'?'설명회 회차 보기':'입학 안내',n.kind==='모집'?'U13':'U07',go,true)}</article>)}{!news.some(n=>n.published)&&<div className="v2-aside">현재 게시된 소식이 없습니다. 입학 안내를 확인하거나 상담을 신청해 주세요.</div>}</div></section>;
 if(route==='U10')return <section className="page">{heading('이용 안내','자주 묻는 질문','신청 전에 궁금한 점을 확인해 보세요.')}
   <div className="faq">{(published.faq?.published?published.faq.published.split('\n').map(line=>line.split('|').map(s=>s.trim())).filter(pair=>pair.length===2&&pair[0]&&pair[1]):faqs).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div><aside className="v2-aside"><b>오시는 길</b><p>{published.contact?.published||'캠퍼스 주소와 상담 가능 시간은 실제 운영 정보가 정해지면 안내합니다.'}</p></aside>{cta('상담 신청','U11',go)}</section>;
 return null;
}

export function V2Result({request,onRequest,go}){
 return <section className="page narrow">{heading('APPLICATION STATUS','접수 조회 결과','관리자 처리 상태가 이 화면에 반영됩니다.')}<div className="receipt"><small>{request?.id||'조회 정보 없음'}</small><h2>{request?.type||'다시 조회해 주세요'}</h2><strong>{request?.status||''}</strong><p>{request?.pending?request.pending+' 요청 접수 · 담당자 확인 전까지 기존 일정이 유지됩니다.':'담당자의 확인 후 다음 단계가 반영됩니다.'}</p>{request?.slot&&<p>현재 회차: {request.slotLabel||request.slot}</p>}</div>{request?.slot&&!['완료','취소'].includes(request.status)&&!request.pending&&<div className="v2-callout"><h2>일정 변경·취소 요청</h2><p>요청만 접수되며 관리자가 처리하기 전에는 예약 상태와 회차가 바뀌지 않습니다.</p><div className="actions"><button className="button outline" onClick={()=>onRequest(request.id,'변경')}>변경 요청</button><button className="button outline" onClick={()=>onRequest(request.id,'취소')}>취소 요청</button></div></div>}{cta('다시 조회','U15',go,true)}</section>;
}

export function V2AdminDetail({request,slot,slots,remaining,memo,setMemo,notice,status,addContact,reassign}){
 const [channel,setChannel]=React.useState('전화'),[outcome,setOutcome]=React.useState('연락 완료'),[target,setTarget]=React.useState('');
 if(!request)return <p className="empty">신청을 찾지 못했습니다.</p>;
 const choices=request.type==='레벨테스트'?slots.test:slots.event;
 const nextAllowed=transitionMap[request.status]||[];
 return <><div className="page-heading"><span className="eyebrow">APPLICATION DETAIL</span><h1>신청 상세 · 상태 처리</h1><p>{request.id}</p></div><div className="columns"><div className="panel"><div className="split"><h2>{request.name} · {request.type}</h2><span className="status">{request.status}</span></div><dl className="detail-list">{[['접수번호',request.id],['학년',request.grade],['연락처',request.phone],['현재 회차',slot(request.slot)?.label||'상담 일정 협의'],['접수 일시',request.created],['문의',request.note||'없음']].map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>{request.pending&&<div className="v2-alert"><b>{request.pending} 요청 대기</b><p>요청 처리 전 기존 회차와 상태가 유지됩니다.</p>{request.pending==='변경'&&<><label>대체 회차<select value={target} onChange={e=>setTarget(e.target.value)}><option value="">회차 선택</option>{choices?.filter(x=>x.id!==request.slot&&isFutureSlot(x)&&remaining(x.id)>0).map(x=><option value={x.id} key={x.id}>{x.label} · 잔여 {remaining(x.id)}석</option>)}</select></label><button className="button small" onClick={()=>reassign(request.id,target)}>회차 변경 확정</button></>}{request.pending==='취소'&&<button className="button small" onClick={()=>status(request.id,'취소')}>취소 확정</button>}<button className="button outline small" onClick={()=>status(request.id,'요청 반려')}>요청 반려</button></div>}<label>처리 메모<textarea value={memo} onChange={e=>setMemo(e.target.value)} placeholder="변경 사유 또는 후속 조치"/></label><div className="actions wrap">{['확인중','일정확정','완료','취소'].map(x=><button key={x} disabled={!nextAllowed.includes(x)} className="button outline small" onClick={()=>status(request.id,x)}>{x}</button>)}</div>{notice&&<p className="info" role="status">{notice}</p>}</div><div className="panel"><h2>연락·처리 이력</h2><p className="fine">실제 연락은 하지 않습니다. 이력만 데모에 기록합니다.</p><div className="v2-contact"><select aria-label="연락 채널" value={channel} onChange={e=>setChannel(e.target.value)}><option>전화</option><option>문자</option><option>기타</option></select><select aria-label="연락 결과" value={outcome} onChange={e=>setOutcome(e.target.value)}><option>연락 완료</option><option>부재</option><option>재연락 필요</option></select><button className="button small" onClick={()=>addContact(request.id,channel,outcome)}>연락 이력 추가</button></div>{request.history?.length?request.history.map((h,i)=><div className="history" key={i}><strong>{h.action}</strong><small>{h.by} · {h.at}</small></div>):<p>처리 이력이 없습니다.</p>}</div></div></>;
}

export function V2ContentAdmin({news,setNews,notice,setNotice}){
 return <><div className="page-heading"><span className="eyebrow">CONTENT</span><h1>콘텐츠 관리</h1><p>모집 소식은 게시 상태와 기간을 관리합니다. 나머지 신뢰 자료는 사실 확인 후 공개합니다.</p></div><div className="admin-panel"><h2>소식·모집 게시</h2>{news.map(n=><div className="schedule" key={n.id}><div><strong>{n.title}</strong><p>{n.kind} · 종료 {n.until} · {n.published?'게시중':'초안/비공개'}</p></div><button onClick={()=>{setNews(p=>p.map(x=>x.id===n.id?{...x,published:!x.published}:x));setNotice(n.title+' 게시 상태를 변경했습니다.')}}>{n.published?'비공개':'게시'}</button></div>)}<div className="schedule"><div><strong>교사·시설·학습 기록</strong><p>사진 권한·보호자 동의·성과 근거 확인 전 게시 보류</p></div><span className="status">검수 필요</span></div>{notice&&<p className="info">{notice}</p>}</div></>;
}
