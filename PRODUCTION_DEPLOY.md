# 운영 배포 (godlovesu.me)

## 변경된 구조
`main` → Production Pages CI/CD → 기존 Cloudflare Pages `pangramon-academy`
→ `https://godlovesu.me`. 도메인, DNS, Worker, Google Sheet는 Pages 배포 시 변경하지 않는다.

## 최초 1회 설정 (소유자가 일반 브라우저에서 수행)
1. Cloudflare의 API Tokens에서 Custom Token 생성. Account → Cloudflare Pages → Edit, 대상 계정만 포함. 계정 전체 관리자 권한이나 Global API Key를 쓰지 않는다.
2. GitHub 저장소 Settings → Secrets and variables → Actions → Secrets → New repository secret:
   - 이름: `PROD_PAGES_CLOUDFLARE_API_TOKEN`
   - 값: 위 토큰 (채팅, 소스, 커밋, 빌드 변수에 입력하지 말 것).
3. 같은 화면 Variables → New repository variable:
   - 이름: `PROD_PAGES_DEPLOY_ENABLED`
   - 값: `true`
4. Actions → Production Pages CI/CD → Run workflow → main.
   결과가 성공인지 확인. 토큰이나 대상이 잘못되면 배포 전에 중단한다.

## 운영 방식
- 운영 사이트 파일 변경을 main에 커밋하면 빌드 및 배포. 배포 대상은 기존 Pages 프로젝트로 고정.
- 공개 접수 API URL, 운영 접수 활성화, GA4 측정 ID는 워크플로의 기존 운영 빌드 설정을 유지한다.
- 배포 완료 후 release.json의 커밋 ID 및 신규 도메인 상담 API의 CORS preflight를 확인한다. 실제 접수 데이터는 생성하지 않는다.
- 배포 일시 중지: `PROD_PAGES_DEPLOY_ENABLED`를 `false`로 변경 (빌드는 실행되나 배포는 건너뜀).
- 실패 시 Actions에서 실패한 단계 확인. 배포 후 검증 실패는 운영에 이미 변경이 적용됐을 가능성이 있으므로 확인 후 Cloudflare Pages의 이전 성공 배포로 롤백할 수 있다.
- API Worker는 별도 배포 대상. `worker/src/index.js`에 신규 도메인 CORS 수정본이 동기화됐지만 이 Pages 자동화로 Worker를 재배포하지 않는다. 추후 별도 최소권한 토큰 및 실제 Worker 설정/바인딩 검증 후 독립 CI/CD 구성.
- 어드민/D1 개발 브랜치(`next/admin-d1-isolated`)는 기존 개발 배포 설정을 유지한다.
