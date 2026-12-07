# ADR 004 — 오픈소스·로컬 ChatGPT 시연 경로

2026-12-07. 사용자 요청: 오픈소스 앱 방향으로 진행하고 이번 주 대표님 시연 준비.

공식 OSS OAuth는 PC의 loopback callback과 사용자별 동적 client 등록을 사용한다.
소스 공개만으로 원격 호스팅 PWA의 상용 파트너 등록을 대체할 수 없다.
이번 구현은 `http://127.0.0.1:8789`에서 실행하는 PC용 로컬 앱이다.
기존 비공개 Sites 배포는 그대로이며, iPad 단독 OAuth가 구현됐다는 뜻이 아니다.

## 구현

- `npm run build:local` → `npm run demo:chatgpt` (Node 24).
- OAuth state·nonce·PKCE, 발급 client ID·JWT 서명/issuer/audience/만료 검증.
- `chatgpt.tokens.use.direct`와 `resource.invoke` 동의 확인 후 계정 모델 목록 조회.
- 모델 목록 선택, 사용자 OAuth access token으로 공개 Responses API 호출.
- `store:false`, `stream:true`; 지원하지 않는 `max_output_tokens` 제외.
- `response.completed`가 없거나 중단·거부된 응답은 모델로 적용하지 않는다.
- 인증/로그아웃/모델 변경/생성에 쿠키·정확한 Host·동일 Origin 검사.
- 토큰은 서버 메모리에만 보관. refresh token을 저장·사용하지 않는다.
  재시작 또는 만료 시 재로그인. 안정적 host ID·검증한 subject·client ID만
  `.local/chatgpt-demo/registration.json`에 저장하며 공개 파일에서 제외한다.
- 초기 최대 20회(실패 포함), 동시 1회, 자동 재시도 없음. 이 로컬 카운터는
  이전 API 키 경로의 2회와 별개다. 사용자 ChatGPT 한도도 별도로 적용된다.

## 시연 완료 조건과 현재 제한

실제 사용자 로그인 → 자연어 생성 → 이미지/스케치 참고 → 선택 객체 수정 →
GLB 내보내기/다시 가져오기까지 성공해야 실제 AI 시연 검증 완료다.
모의 OAuth·SSE 테스트는 실제 OpenAI 지원 자격이나 품질을 증명하지 않는다.
실제 로그인·추론은 사용자 로그인 대기. 공개 저장소는 아직 발행하지 않았다.
공개 후보는 사내 Git 이력·키·개인 등록정보·Sites 설정·내부 문서를 제외해 별도 준비한다.
라이선스 초안은 MIT. 공개 대상과 라이선스 확인 후 별도 저장소로 발행한다.

LiDAR 네이티브 빌드/서명, iPad Safari/Pencil, Rhino 수동 검증은 미수행.
원래 Phase 00 및 전체 AI MVP gate는 BLOCKED를 유지한다.

공식 자료(2026-12-07 확인):
- https://developers.openai.com/siwc/token-sharing-open-source
- https://developers.openai.com/siwc/token-sharing-open-source/sign-in
- https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations
- https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference
