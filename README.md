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

현재 `soysoyso/e-academy`는 공개 저장소입니다. 이 소스와 이미지가 공개되는 범위를 확인하고, 필요하면 GitHub 저장소 설정에서 비공개로 전환하세요. `node_modules`와 `dist`는 올리지 않습니다. 이미지 `public/hero-reading.png`는 꼭 포함하세요.

## Cloudflare Pages 연결

Workers & Pages → Create → Pages → Git repository 연결 → 저장소 선택.

- Production branch: `main`
- Framework preset: `Vite` (또는 None으로 수동 설정)
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: 저장소 루트

GitHub `main`에 변경을 올릴 때마다 자동 배포됩니다.

## 공개 전 확인

현재 상담/레벨테스트/설명회 화면은 **디자인 시안**입니다. 구글시트 연결과 개인정보 처리 문구가 완성되지 않아 제출해도 저장되지 않으며, 화면에 준비 중이라고 표시됩니다. 실제 접수 전에 Pages Functions → 비공개 Google Sheets API를 연결하고 저장 성공을 확인한 뒤 완료 화면을 열어야 합니다. 테스트용 일정, 연락 정보 및 학원 운영 문구도 실제 정보로 교체하세요.

디자인 B안의 외형과 공개 교육과정은 유지했습니다. 이 패키지는 배포 소스이며 현재 운영 사이트의 설정, 도메인 또는 기존 저장소와 자동 동기화되지는 않습니다.
