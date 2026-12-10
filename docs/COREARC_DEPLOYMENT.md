# corearc.kr/ideastage 운영 배포

## 운영 상태 · 2026-12-10

[운영 웹앱](https://corearc.kr/ideastage/)은 회사 Google 계정으로 로그인하고 Supabase를 통해 모델 생성과 작업 동기화를 처리한다. 채팅 복구 릴리스의 웹 빌드는 `20261210142857367-729bfb`다. 운영 URL에서 버전 정보, HTML과 JavaScript 자산을 확인했고 Supabase의 `ideastage` 함수도 배포했다.

복원 점검 시에는 저장된 채팅이 있는 계정으로 새 브라우저 프로필을 열고, 전체 동기화가 끝나기 전에 최근 채팅 목록과 선택한 모델이 열리는지 확인한다. 운영 DB의 모델 버전 저장 검증과 브라우저 복원 테스트의 범위는 [구현 현황](IMPLEMENTATION_STATUS.md), 저장 항목과 접근 권한은 [ADR 012](ADR/012-google-auth-chat-records.md)를 참고한다.

## 배포 전 조사 · 2026-12-08

2026-12-08 기준. iPad에서 사용자 로그인 없이 사용하고 개발자가 원격 업데이트한다. 회사 API 키 발급은 사용자가 진행한다. [ADR 011](ADR/011-company-managed-ai.md).

### 당시 확인한 대상

- 요청 URL: `https://corearc.kr/ideastage` — HTTP 404 (`x-vercel-error: NOT_FOUND`).
- 기존 홈페이지: Vercel 정적 HTML/CSS/JS, Cloudflare 앞단.
- 배포 저장소: `keruk01-cmd/corearc_web`, 로컬 폴더 `../seumauto_web`.
- 대상 `vercel.json`은 cleanUrls=true. 기존 페이지·도메인·브랜드·인증 유지.
- 로컬 대상 저장소에 관련 없는 미커밋 변경이 다수 존재. 배포 시 최신 원격 main 기반 독립 작업본을 사용하며 해당 작업을 포함하지 않는다.
- GitHub 최신 Production deployment: `7935921380`, SHA `ac57f5b09b9b00fd4a6c828b834880c54143f14f` (조회 당시).

### 당시 배포 계획

1. 웹 자산, API, WASM, manifest와 service worker를 /ideastage/ 아래로 격리한다.
2. 두 명의 시연 사용자만 접근할 수 있도록 호스팅을 구성한다. 서버에 AI_CONNECTION_MODE=company, OPENAI_API_KEY, OPENAI_MODEL 및 DB를 설정한다.
3. iPad에서 로그인 없이 열기, 실제 생성과 수정, Rhino 내보내기 및 업데이트를 검증한다.

홈페이지는 HTTP 200, /ideastage 및 /ideastage/는 404로 확인했다. 앱 소스 저장소 푸시와 운영 배포는 별개다.
