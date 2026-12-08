# PANGRAMON 차기 버전 — 독립 개발 브랜치

이 브랜치는 현재 사용 중인 `pangramon-academy.pages.dev`와 운영 Google Sheet, Apps Script, 접수 Worker를 변경하지 않습니다. 클라이언트 B안의 화면과 문의 채널을 기반으로, 새 Cloudflare Worker와 **새 D1**에서 신청·일정·콘텐츠·어드민을 연결합니다. 기존 운영 데이터를 새 DB로 자동 복사하거나 공유하지 않습니다.

## 구성

| 새 주소 | 역할 |
| --- | --- |
| `/` | 기존 클라이언트 B안 |
| `/admin` | 관리자 화면, Cloudflare Access 인증 필수 |
| `/api/applications` | 새 D1에 신청 저장 |
| `/api/public` | 공개 회차와 게시 콘텐츠 |
| `/api/admin/*` | 새 D1의 신청 처리·일정·게시·이력 |

어드민에는 대시보드, 신청 조회/담당자/상태 처리, 변경·취소 요청 승인/반려, 테스트·설명회 회차, 홈·소개·과정·FAQ·오시는 길·소식 게시, 대표 사진 업로드, 알림 작업 조회, 운영 규칙과 변경 이력이 있습니다. 역할별 세부 권한은 아직 구현되지 않았습니다. 이메일 설정이 없다면 알림 작업은 `대기`로 남으며 발송 성공으로 간주하지 마세요.

## 별도 테스트 환경 준비

1. Cloudflare에서 **새 Worker 프로젝트**, **새 D1 데이터베이스**와 **새 R2 버킷** `pangramon-next-stage-media`를 만듭니다. 운영 Pages 프로젝트와 운영 시트·스크립트 설정은 변경하지 않습니다.
2. `wrangler.jsonc`의 `database_id`에 **새 테스트 DB의 ID**를 입력합니다. 프로젝트 이름이 운영 Worker 이름과 다른지 확인합니다.
3. `npx wrangler d1 execute pangramon-next-stage --remote --file=schema.sql`로 새 DB에만 스키마를 적용합니다. 실행 전 선택된 계정·DB 이름·ID를 확인합니다.
4. Cloudflare Access에서 새 도메인의 `/admin*`, `/api/admin/*` 경로를 허용된 관리자에게만 열고, 같은 Access application의 팀 도메인과 AUD를 새 Worker의 `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` 설정에 입력합니다. Worker도 JWT 서명·발급자·대상을 확인하며 설정이 비어 있으면 관리자 접근을 거부합니다.
5. 새 Worker 빌드에 `VITE_INTAKE_ENABLED=true`, `VITE_OPERATOR_NAME`, `VITE_RETENTION_PERIOD`를 설정합니다. 운영자가 실제 개인정보 안내 문구와 보관·파기 절차를 확정하기 전에는 접수를 활성화하지 않습니다. `VITE_` 값에 비밀키를 넣지 않습니다.
6. `npm ci`, `npm test`, `npm run build` 후 **새 Worker에만** 배포합니다. 테스트 접수는 새 D1 행과 새 어드민 목록에만 나타나야 합니다.

접수 알림을 실제로 보내려면 새 Cloudflare 계정의 Email Sending용 도메인과 발신 주소를 준비하고, 기존 운영 알림의 두 수신 주소를 검증합니다. 새 Worker에만 `send_email` 바인딩 이름 `EMAIL`, 발신 주소 `EMAIL_FROM`, 기존 주 수신처 `EMAIL_TO`, 추가 수신처 `EMAIL_BCC`를 설정하세요. 발송 설정이 없으면 알림은 대기로 유지됩니다. 발송 오류는 접수를 취소하지 않고 실패 상태로 남깁니다. 보호자 연락처와 문의 내용은 이메일 본문에 넣지 않습니다.

`wrangler.jsonc`의 DB ID는 의도적으로 자리 표시자로 남겨 두었습니다. 계정에 새 DB가 생성되기 전에는 배포가 완료될 수 없습니다.

## 운영 전 결정

- 개인정보 수집 동의 문구, 보관기간, 파기 및 권한 정책
- 운영자 이메일 알림 서비스와 실패 재시도 정책
- 상담 중복 기준, 완료 후 재상담, 상담 담당자별 권한
- 설명회 동반 인원, 예약 확정과 변경·취소 승인 기준
- 공지 이미지 권리와 게시 검수 책임자

기존 GitHub 저장소의 `main`이나 운영 Cloudflare 배포를 이 브랜치에 자동 연결하지 마세요. 운영 전환은 새 버전 검증 후 별도로 결정합니다.
