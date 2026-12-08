# 2026-12-08 — iPad 웹앱·개인 ChatGPT·원격 업데이트 고정

사용자 재확인: 대표님은 iPad에서 사용하고 개발자는 원격으로 업데이트한다. `https://corearc.kr/ideastage`에서 사용자 본인 ChatGPT 계정으로 로그인하고 개인 플랜을 사용해야 한다.

이것은 새 선택지가 아니라 기존 제품 목표의 재확인이다. PC 앱 다운로드 페이지와 개발자 API 과금 전환을 대안으로 제시한 것은 잘못된 방향이었다. 두 경로로 임의 전환하지 않는다. PC loopback 구현은 개발용 시연에 한정한다.

## 인증 조사 결과와 구현 구분

2026-12-08 공식 문서 확인:

- 웹사이트 ChatGPT 로그인 자체는 HTTPS callback을 사용하는 OAuth/OIDC 경로가 있다. 현재 문서는 선정된 파트너 대상 제한적 제공 및 OAuth client 등록을 요구한다: https://developers.openai.com/siwc/website
- 웹사이트 신원 인증은 개인 ChatGPT 플랜 추론 권한과 별개다. 원격 호스팅 앱의 개인 플랜 사용은 공식 관심 등록 경로가 안내되어 있다: https://developers.openai.com/siwc/token-sharing-open-source 및 https://openai.com/form/sign-in-with-chatgpt-interest/
- 현재 저장소의 OSS 동적 등록 구현은 HTTP 127.0.0.1 callback을 사용한다. 이를 HTTPS 주소로 바꾸는 것만으로 등록/권한 문제를 해결할 수 없다.
- Self-hosted VM 문서도 로컬 OAuth 완료 후 보호된 세션 이전을 설명한다. iPad Safari에서 곧바로 로그인하는 제품 흐름이 검증됐다는 뜻이 아니다: https://developers.openai.com/siwc/token-sharing-open-source/self-hosted-vms

따라서 목표는 유지하고, 원격 호스팅 앱의 등록·개인 플랜 사용 자격을 확인해야 한다. 현재 웹 OAuth 등록/승인과 iPad 개인 플랜 추론은 미확인이다. 일반 웹 로그인 승인만으로 개인 플랜 사용이 승인됐다고 주장하지 않는다.

## 배포 작업 기준

- 기존 corearc.kr 호스트와 공개 범위를 유지하고 `/ideastage/` 경로·API·PWA scope를 격리한다.
- 사용자별 인증/토큰/저장 데이터를 분리하고 로컬 단일 계정 서버를 인터넷에 그대로 노출하지 않는다.
- 서버 배포와 PWA 업데이트로 원격 갱신한다. 작성 중 입력과 미적용 모델은 업데이트 전에 보존한다.
- 웹 UI 배포, 실제 로그인, 개인 플랜 추론, iPad 실기기 검증은 각각 결과를 기록한다. 승인 대기 화면을 완성된 앱으로 보고하지 않는다.
