# PANGRAMON B — Cloudflare Pages용 소스

이 파일은 `lumi-english-academy-v2.yidooooo.chatgpt.site`의 2026-12-07 최신 공개 B안 화면을 기준으로 만든 별도 배포본입니다. 현재 공개 브랜드명은 PANGRAMON입니다. 비교용 A안 및 관리자 데모는 제거했습니다. 기존 ChatGPT Site는 변경하지 않았습니다.

## 로컬 실행

Node.js 설치 후:

```bash
npm ci
npm run dev
```

프로덕션 빌드 확인: `npm run build` (결과: `dist/`).

## GitHub에 올리기

비공개 저장소를 만든 뒤 이 ZIP의 **폴더 안 파일**을 저장소 루트에 올리세요. `node_modules`와 `dist`는 올리지 않습니다. 이미지 `public/hero-reading.png`는 꼭 포함하세요.

## Cloudflare Pages 연결

Workers & Pages → Create → Pages → Git repository 연결 → 저장소 선택.

- Production branch: `main`
- Framework preset: `Vite` (또는 None으로 수동 설정)
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: 저장소 루트

GitHub `main`에 변경을 올릴 때마다 자동 배포됩니다.

## 현재 배포 및 접수 연결

현재 B안은 `https://pangramon-academy.pages.dev/`에 직접 업로드 방식으로 배포했습니다. GitHub 커밋은 이 배포에 자동 반영되지 않습니다. 접수 기능의 코드와 계정별 연결 순서는 [INTEGRATION.md](INTEGRATION.md)에 정리했습니다.

### 현재 운영 사이트에 수동 배포

GitHub에서 최신 소스를 받은 뒤 `npm ci`를 실행합니다. Vite의 `VITE_` 설정은 **빌드 시점**에 적용되므로 현재 운영 접수 연결과 GA4 측정 ID를 모두 넣어 한 번 빌드합니다.

```bash
VITE_INTAKE_API_URL='https://godlovesu-intake.syk96548658.workers.dev/api/applications' \
VITE_INTAKE_ENABLED=true \
VITE_OPERATOR_NAME='Godlovesu' \
VITE_RETENTION_PERIOD='상담 종료 시' \
VITE_GA4_MEASUREMENT_ID='G-9M73Z9J4SY' \
npm run build
```

Cloudflare 대시보드 → **Workers & Pages** → 기존 **pangramon-academy** 프로젝트 → **Create a new deployment** → **Production**을 선택해 `dist` 폴더나 **`dist` 내용물이 ZIP 루트에 있는 파일**을 업로드합니다. 새 프로젝트를 만들지 않습니다. 배포 후 푸터, 온라인 상담 버튼, GA4 실시간 보고서를 확인합니다. Worker 코드 배포는 이 Pages 배포와 별개입니다.

GA4는 `VITE_GA4_MEASUREMENT_ID`가 유효할 때만 켜집니다. 첫 페이지 로드는 GA4 향상된 측정이 기록하고, 이후 해시 메뉴 이동만 직접 `page_view`로 전송합니다. 접수 API가 성공한 신청만 `generate_lead`로 전송합니다. 신청자의 이름, 연락처, 문의 내용, 접수번호는 GA4로 보내지 않습니다. 중복 페이지 조회를 막으려면 GA4 웹 데이터 스트림의 향상된 측정에서 **브라우저 기록 이벤트를 기반으로 한 페이지 변경**을 끕니다. `lead_type`별로 보고서를 보려면 GA4에서 이벤트 범위 맞춤 측정기준을 등록합니다.

## 공개 전 확인

현재 상담/레벨테스트/설명회 화면은 **디자인 시안**입니다. 구글시트가 생성됐지만 Apps Script와 Worker의 실제 배포, 개인정보 안내 및 운영 정보가 완성되지 않아 접수 버튼은 비활성화 상태입니다. 해당 값을 설정하고 테스트 접수가 시트에 기록되는 것을 확인한 뒤 활성화하세요. 테스트용 일정, 연락 정보 및 학원 운영 문구도 실제 정보로 교체해야 합니다.

디자인 B안의 외형과 공개 교육과정은 유지했습니다. 이 패키지는 배포 소스이며 현재 운영 사이트의 설정, 도메인 또는 기존 저장소와 자동 동기화되지는 않습니다.
