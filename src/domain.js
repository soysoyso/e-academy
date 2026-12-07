export const transitionMap={
 신규:['확인중','취소'],
 확인중:['일정확정','취소'],
 일정확정:['완료','취소'],
 완료:[],
 취소:[]
};

export function canTransition(current,next,pending){
 return next==='요청 반려'?Boolean(pending):Boolean(transitionMap[current]?.includes(next));
}

export function remainingSeats(id,slots,requests){
 const slot=Object.values(slots).flat().find(x=>x.id===id);
 if(!slot)return 0;
 return slot.cap-requests.filter(r=>r.slot===id&&r.status!=='취소').length;
}

export function duplicateRequest(type,form,requests){
 const digits=form.phone.replace(/\D/g,'');
 return requests.find(r=>r.phone.replace(/\D/g,'')===digits&&r.type===type&&r.slot===form.slot&&r.status!=='취소');
}

const legacyDates={T1:'2026-12-05T10:00:00+09:00',T2:'2026-12-12T10:00:00+09:00',E1:'2026-12-06T11:00:00+09:00',E2:'2026-12-13T11:00:00+09:00'};
export function isFutureSlot(slot,now=new Date()){
 const date=slot?.startsAt||legacyDates[slot?.id];
 return Boolean(date&&Number.isFinite(new Date(date).getTime())&&new Date(date)>now);
}

export function applicationError(type,form,requests,slots){
 const digits=form.phone.replace(/\D/g,'');
 const candidate=type==='상담'?{...form,slot:''}:form;
 if(!form.name.trim()||!form.grade||!/^01[016789]\d{7,8}$/.test(digits))return '보호자 이름, 자녀 학년, 올바른 휴대전화 번호를 입력해 주세요.';
 if(!form.consent)return '필수 개인정보 동의가 필요합니다.';
 if(type!=='상담'&&!form.slot)return '회차를 선택해 주세요.';
 const available=type==='레벨테스트'?slots.test:type==='설명회'?slots.event:[];
 if(type!=='상담'&&!available.some(x=>x.id===form.slot))return '현재 신청 유형에 맞는 회차를 다시 선택해 주세요.';
 if(type!=='상담'&&!isFutureSlot(available.find(x=>x.id===form.slot)))return '지난 회차 또는 날짜 미정 회차는 신청할 수 없습니다. 다른 회차를 선택해 주세요.';
 const dup=duplicateRequest(type,candidate,requests);
 if(dup)return '이미 접수되었습니다. 접수번호 '+dup.id+'로 조회해 주세요.';
 if(candidate.slot&&remainingSeats(candidate.slot,slots,requests)<1)return '선택한 회차가 마감되었습니다. 다른 회차를 선택해 주세요.';
 return '';
}

export function visibleNews(news,now=new Date()){
 return news.filter(n=>n.published&&new Date(n.until+'T23:59:59')>=now);
}
