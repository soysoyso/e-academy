# PANGRAMON 차기 버전 — 독립 개발 브랜치

이 브랜치는 현재 사용 중인 `pangramon-academy.pages.dev`와 운영 Google Sheet, Apps Script, 접수 Worker를 변경하지 않습니다. 클라이언트 B안의 화면과 문의 채널을 기반으로, 새 Cloudflare Worker와 **새 D1**에서 신청·일정·콘텐츠·어드민을 연결합니다. 기존 운영 데이터를 새 DB로 자동 복사하거나 공유하지 않습니다.

## 구성

| 새 주소(배포 후) | 역할 |
| --- | --- |
| `pangramon-client-next-stage.<계정>.workers.dev/` | 기존 클라이언트 B안 기반 다음 버전 |
| `pangramon-admin-next-stage.<계정>.workers.dev/admin` | 관리자 화면, 테스트용 비밀번호 로그인 |
| `/api/applications` | 새 D1에 신청 저장 |
| `/api/public` | 공개 회차와 게시 콘텐츠 |
| `/api/admin/*` | 새 D1의 신청 처리·일정·게시·이력 |

두 Worker는 같은 **새 테스트 D1**을 사용하지만 호스트가 다릅니다. 클라이언트 Worker는 `/admin`과 관리 API를 404로 막고, 어드민 Worker는 공개 신청 API를 404로 막습니다. 브라우저 요청은 각각 자기 호스트의 API를 사용합니다. 현재 운영 주소 `https://pangramon-academy.pages.dev/`와 운영 Worker 이름은 어느 설정에도 사용하지 않습니다. 위 새 주소는 **예상 형식**이며 아직 실제 URL이 아닙니다.

어드민에는 대시보드, 신청 조회/담당자/상태 처리, 변경·취소 요청 승인/반려, 테스트·설명회 회차, 홈·소개·과정·FAQ·오시는 길·소식 게시, 대표 사진 및 교육 과정 안내 배너 이미지 업로드, 알림 작업 조회·실패 재시도, 운영 규칙과 변경 이력이 있습니다. 이메일 설정이 없다면 알림 작업은 `대기`로 남으며 발송 성공으로 간주하지 마세요.

테스트 어드민은 별도 Worker의 `AUTH_MODE=password`에서만 로그인합니다. `ADMIN_LOGIN_EMAIL`, `ADMIN_PASSWORD_HASH` (`반복횟수:소금 hex:PBKDF2-SHA256 hex`), `ADMIN_SESSION_SECRET`(32자 이상)을 새 어드민 Worker의 비밀 설정으로 등록해야 합니다. 비밀번호 원문을 저장소·공개 변수에 넣지 않습니다. 세션은 Secure/HttpOnly/SameSite 쿠키로 12시간 유지되며, 동일 IP 로그인 실패 5회 이후 15분 동안 차단합니다. 현재는 총괄 관리자 한 계정이며 실운영의 다중 역할은 별도 검증이 필요합니다. 기존 Access 인증 방식은 `AUTH_MODE`를 설정하지 않은 환경의 코드 경로로 유지합니다.

## 별도 테스트 환경 준비

1. **완료:** 기존 계정에 별도 D1 `pangramon-next-stage`를 생성하고 `schema.sql`의 테이블을 적용했습니다. 두 Wrangler 설정에는 이 DB의 ID만 연결돼 있습니다. 운영 DB·시트는 공유하지 않습니다.
2. **대기:** 테스트용 KV namespace를 새로 만들고 동일한 ID를 두 Worker의 `MEDIA` 바인딩에 추가합니다. 운영 Worker나 기존 저장소를 공유하지 않습니다. 카드 요구 여부는 계정 화면에서 확인해야 합니다.
3. **대기:** 새 D1에 `admin_login_attempts` 테이블을 추가합니다 (`schema.sql` 재적용 가능). 기존 데이터는 그대로 유지됩니다.
4. 새 어드민 Worker에 로그인 이메일, 비밀번호 해시, 세션 서명키를 **비밀 설정**으로 등록합니다. 관리자 로그인은 별도 Worker URL에서만 허용합니다.
5. `npm ci`, `npm test`, `npm run build` 후 `npx wrangler deploy -c wrangler.admin.jsonc`와 `npx wrangler deploy -c wrangler.jsonc`로 **새 Worker 두 개에만** 배포합니다. `VITE_INTAKE_ENABLED` 기본값은 비활성으로 두고 개인정보 정책 확정 전에는 실제 접수를 열지 않습니다.
6. 새 어드민 로그인과 콘텐츠·회차 기능을 확인하고, 운영 URL과 운영 시트에는 변화가 없는지 검증합니다.

R2와 Zero Trust는 사용하지 않습니다. 새 Workers KV 저장소를 만든 뒤 두 Worker에 동일한 namespace ID를 `MEDIA` 이름으로 바인딩하면 이미지 업로드가 활성화됩니다. 두 Wrangler 설정 각각에 `"kv_namespaces": [{"binding":"MEDIA","id":"<새 KV namespace ID>"}]`를 추가해야 합니다. 현재는 ID가 없어 바인딩이 빠져 있고 업로드가 비활성입니다. JPG·PNG·WebP, 최대 5MB 파일을 저장하며 게시마다 새 키를 써서 이전 이미지를 덮어쓰지 않습니다. 기존 이미지 정리 정책은 운영 전에 확정해야 합니다. 메일 알림은 발송 설정 전에는 대기합니다.

접수 알림을 실제로 보내려면 새 Cloudflare 계정의 Email Sending용 도메인과 발신 주소를 준비하고, 기존 운영 알림의 두 수신 주소를 검증합니다. 새 Worker에만 `send_email` 바인딩 이름 `EMAIL`, 발신 주소 `EMAIL_FROM`, 기존 주 수신처 `EMAIL_TO`, 추가 수신처 `EMAIL_BCC`를 설정하세요. 발송 설정이 없으면 알림은 대기로 유지됩니다. 발송 오류는 접수를 취소하지 않고 실패 상태로 남깁니다. 관리자가 원인을 확인한 뒤 **총 3회까지 수동 재시도**할 수 있습니다. 보호자 연락처와 문의 내용은 이메일 본문에 넣지 않습니다.

Cloudflare CLI 인증은 아직 연결되지 않았습니다. 실제 URL은 배포 후 확인합니다.

### 격리된 테스트 배포

`npm run deploy:stage`는 `next/admin-d1-isolated` 브랜치에서만 실행됩니다. 지정한 Cloudflare 계정·새 D1·두 Worker 이름을 검사하고, 테스트 KV ID를 두 Worker에만 임시 바인딩합니다. 테스트·빌드 후 새 D1 스키마를 적용하고 관리자 비밀 설정과 함께 어드민, 클라이언트 순서로 배포합니다. 임시 설정 파일은 종료 시 삭제합니다. 실행 환경에 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `STAGE_KV_NAMESPACE_ID`, `ADMIN_LOGIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`를 **비밀 환경 변수**로 제공해야 하며 저장소나 채팅에 값을 적지 마세요. 현재 이 실행 환경에는 Cloudflare 인증과 KV ID가 없으므로 배포를 실행할 수 없습니다.

GitHub Actions를 사용할 경우 저장소의 Actions secret `STAGE_CLOUDFLARE_API_TOKEN`, `STAGE_ADMIN_LOGIN_EMAIL`, `STAGE_ADMIN_PASSWORD_HASH`, `STAGE_ADMIN_SESSION_SECRET`와 Actions variable `STAGE_CLOUDFLARE_ACCOUNT_ID`, `STAGE_KV_NAMESPACE_ID`를 계정 소유자가 직접 등록합니다. `STAGE_DEPLOY_ENABLED` variable을 `true`로 설정한 뒤 이 브랜치에 새 커밋이 올라갈 때만 실행됩니다. 연결 전에는 작업이 건너뛰어집니다. Cloudflare 토큰은 이 계정에만 범위를 제한하고 새 Worker 생성·새 D1 스키마 적용에 필요한 권한만 부여하세요. 생성 후에는 더 좁은 권한으로 교체하는 것이 좋습니다. 비밀값은 채팅이나 PR에 남기지 마세요.

관리자 계정 값은 신뢰할 수 있는 **본인 터미널**에서 `npm run credentials:stage`로 만들 수 있습니다. 출력되는 이메일·비밀번호는 로그인용이며, 해시와 세션 키는 각각 GitHub Actions secret에 등록합니다. 비밀번호 원문은 Actions secret으로도 등록하지 않고 별도로 안전하게 보관합니다. 이 명령을 채팅이나 공개 CI 로그에서 실행하지 마세요.

### 사용자 검토 범위

| 검토자 | 새 URL에서 확인할 항목 | 현재 제한 |
| --- | --- | --- |
| 학부모·사용자 | 모바일·PC 화면, 학원 소개·과정·FAQ, 게시된 소식과 이미지, 문의 채널 | 개인정보 정책 확정 전 온라인 접수 버튼 비활성 |
| 학원 관리자 | 로그인, 대시보드, 콘텐츠 임시저장·게시·비공개, 이미지 교체, 회차 공개·비공개, 변경 이력 | 실제 접수·알림은 설정 전 실사용 검증 불가 |

검토 요청 시 운영 주소와 새 클라이언트·어드민 URL을 구분해 전달하고, 새 환경은 테스트 데이터로만 사용하도록 안내합니다. 관리자 계정은 배포와 로그인 검증 뒤 안전하게 전달합니다.

## 현재 적용한 정책과 후속 범위

- 신청 접수와 예약 확정은 별개입니다. 동일 연락처·유형·회차의 유효 중복을 막고, 상태는 `신규 → 확인중 → 일정확정 → 완료`로 진행합니다. 완료 전 취소가 가능하며, 변경·취소 요청이 대기 중이면 일반 상태 변경은 차단합니다.
- 신청 관리 목록은 서버에서 접수번호·이름·전화번호·담당자를 검색하고 유형·상태·배정 여부로 거른 뒤 50건씩 페이지 이동합니다. 대시보드의 최근 목록은 별도 제한된 요약입니다.
- 회차의 공개·미래 일시·잔여석을 접수 시 서버가 검사합니다. 신청자가 있으면 일시 변경을 막고 정원을 유효 신청 수보다 줄일 수 없습니다. 보호자의 변경·취소 요청은 어드민 승인 전까지 기존 예약을 유지합니다.
- 콘텐츠는 초안 저장과 게시를 분리합니다. 게시 기간 내 자료만 공개 API로 전달하고, 게시 중 초안을 수정해도 재게시 전까지 기존 공개 내용이 유지됩니다. 이미지와 사실 관계의 검수는 담당자가 수행합니다.
- 레벨테스트 **회차 신청**은 현재 구현 범위입니다. 결과·출석·진단 기록과 그 정보의 홈페이지 반영은 요구사항이 정해질 때까지 후속 범위로 둡니다. 임의의 필드·상태·공개 규칙을 추가하지 않습니다.

## 운영 전 결정

- 개인정보 수집 동의 문구, 보관기간, 파기 및 권한 정책
- 완료 후 재상담과 같은 보호자의 다른 자녀를 구분할 입력 정책
- 설명회 동반 인원과 정원 차감 단위, 유형별 완료 기준
- 공지 이미지 권리와 게시 검수 책임자

기존 GitHub 저장소의 `main`이나 운영 Cloudflare 배포를 이 브랜치에 자동 연결하지 마세요. 운영 전환은 새 버전 검증 후 별도로 결정합니다.
