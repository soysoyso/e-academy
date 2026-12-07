# 신청폼 → Google Sheets 연결

현재 공개 사이트는 Cloudflare Pages 직접 업로드 프로젝트 `pangramon-academy`입니다. 웹 화면은 배포됐지만 접수 API는 아직 배포되지 않았으므로 신청 버튼은 비활성화 상태입니다.

## 데이터 흐름

브라우저 신청폼 → Cloudflare Worker `/api/applications` → Google Apps Script 웹 앱 → 비공개 Google Sheet `신청 접수` 탭

구글시트 ID는 `1vXDTt3Ck3sB3mFJ0P4k_dpYyGrpfyRzIrGhsfahmOaU`입니다. 시트 링크나 Apps Script URL만으로 접수 기능을 활성화하지 않습니다.

## 필요한 계정 설정

1. 시트 소유 계정에서 **확장 프로그램 → Apps Script**를 열어 `google-apps-script/Code.gs`를 붙여 넣습니다.
2. Apps Script의 **프로젝트 설정 → 스크립트 속성**에 임의의 긴 비밀 문자열 `INTAKE_SECRET`을 등록합니다. 코드와 GitHub에는 비밀 문자열을 올리지 않습니다.
3. 웹 앱으로 배포합니다. 실행 사용자 `나`, 액세스 `모든 사용자`로 설정하고 `/exec` URL을 확인합니다. 스크립트는 자체 비밀 문자열을 확인하며 시트의 공유 범위는 담당자에게만 유지합니다.
4. Cloudflare Worker에 `worker/src/index.js`를 배포합니다. 환경 변수 `GOOGLE_SCRIPT_URL`에는 `/exec` URL을, **Secret** `INTAKE_SECRET`에는 2번의 동일한 값을 입력합니다.
5. 학원 운영자명, 문의 연락처, 개인정보 보유기간과 실제 레벨테스트·설명회 일정을 확정합니다. 현재 일정은 예시입니다.
6. 빌드 환경에 `VITE_INTAKE_API_URL`, `VITE_INTAKE_ENABLED=true`, `VITE_OPERATOR_NAME`, `VITE_CONTACT_PHONE`, `VITE_RETENTION_PERIOD`를 설정해 프런트엔드를 다시 빌드·배포합니다. `VITE_` 값은 브라우저에 공개되므로 비밀키를 넣으면 안 됩니다.
7. 테스트용 연락처로 신청하고 응답의 접수번호와 시트 한 줄을 대조합니다. 실패·중복 제출·휴대전화 숫자 형식·마케팅 동의 여부를 확인합니다. 실제 신청을 받기 전에 테스트 행은 정리합니다.

## 운영 정책

- 신청 성공 응답을 받은 경우에만 접수 완료 화면을 표시합니다.
- 구글시트 쓰기 실패 또는 응답 시간 초과 시 완료로 표시하지 않습니다. 시간 초과는 저장 여부가 불명확하므로 운영자에게 확인하도록 안내합니다.
- 레벨테스트·설명회 회차는 희망 일정입니다. 시트에 접수된 순간 예약 확정이나 잔여석 차감이 되지는 않습니다.
- 처리 상태는 담당자가 시트에서 관리합니다. 현재 공개 사이트에는 접수 상태 조회 기능을 제공하지 않습니다.
- 공개 접수 전 Cloudflare Turnstile 또는 동등한 스팸 방지와 접수 API 요청 제한을 적용하는 것이 좋습니다.
- 시트의 보호자 연락처 및 자녀 정보는 담당자만 보도록 공유 권한을 제한하고, 확정한 보유기간에 맞춰 삭제 절차를 운영해야 합니다.
