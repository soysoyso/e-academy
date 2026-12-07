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

## 공개 전 확인

현재 상담/레벨테스트/설명회 화면은 **디자인 시안**입니다. 구글시트가 생성됐지만 Apps Script와 Worker의 실제 배포, 개인정보 안내 및 운영 정보가 완성되지 않아 접수 버튼은 비활성화 상태입니다. 해당 값을 설정하고 테스트 접수가 시트에 기록되는 것을 확인한 뒤 활성화하세요. 테스트용 일정, 연락 정보 및 학원 운영 문구도 실제 정보로 교체해야 합니다.

디자인 B안의 외형과 공개 교육과정은 유지했습니다. 이 패키지는 배포 소스이며 현재 운영 사이트의 설정, 도메인 또는 기존 저장소와 자동 동기화되지는 않습니다.
