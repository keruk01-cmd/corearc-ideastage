# iPad Pro 시연·개인 사용 비용 검토

## 로컬 ChatGPT 사용 한도 경로 — 2026-12-07

오픈소스/로컬 OAuth로 사용자가 동의한 ChatGPT 계정 한도를 사용하는 시연판을 추가했다.
해당 경로는 기존 API 키/잔액을 사용하지 않는다. 계정 자격·모델·사용 한도는 OpenAI가 결정한다.
2026-12-08: 개인 ChatGPT 경로의 앱 자체 20회 상한 제거([ADR 009](ADR/009-model-picker-shadows-presets.md)). 동시 1회, 자동 재시도 없음. SSE 경로에서는 지원하지 않는
출력 토큰 상한 필드를 제거했으므로 요청당 6,000토큰 제한을 보장하지 않는다.
실제 OAuth 로그인·생성은 미검증이며 추가 유료 크레딧 구매나 충전을 수행하지 않았다.
참고: https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations


## 0.3.0 실제 연결 기록 — 2026-12-07

새 결과물은 3D 메시/GLB다. 브라우저 메시 생성·파일 저장은 AI API를 호출하지 않는다.
AI 입력 해석용 모델은 `gpt-6.1-terra`, 요청당 출력 최대 6,000토큰, 초기 전체 호출 상한 20회,
동시 1회, 자동 재시도 없음으로 구현했다. 실패 요청도 호출 시도 상한에 포함한다.
실제 키의 모델 목록 인증은 성공했으나 생성 2회는 `credit_balance_exhausted`로 거절됐다.
완료된 생성 응답·청구 토큰은 확인하지 못했으며 사용 비용 0원을 보장하는 기록이 아니다.
API 충전 후 남은 최대 18회 내 검증을 재개한다. 일·월 금액 기반 운영 예산 차단은 미구현이다.
Sites Worker·D1의 계정별 포함량/추가 비용 및 촬영 앱의 Apple 배포 조건은 아직 확인하지 않았다.

아래는 이전 CAD 구성의 비용 검토 기록이다.

확인일: 2026-12-07. 현재 목적은 상용 판매가 아닌 대표님 시연과 소수 사용자 테스트.
금액은 공식 USD 기준이며 세금·환율·지역 가격은 결제 단계에서 달라질 수 있다.
이번 v0.2.0 프리뷰는 Sites로 비공개 HTTPS 배포했다. 별도 Apple 개발자 가입이나
유료 AI API 호출은 하지 않았다. Sites 호스팅의 계정별 포함량·추가 요금은 이번 작업에서
확인하지 않았으므로 장기 무료라고 보장하지 않는다. 실제 CAD/AI 서버는 아직 배포하지 않았다.

후속 구현: 기초 매스 생성·치수/회전/이동 수정은 브라우저의 rhino3dm WASM에서 처리한다.
이 경로와 현재 3DM/GLB 내보내기는 AI·Compute API를 호출하지 않는다. 아래 서버 예산은
향후 자유 스케치 AI 해석·고급 CAD·공유 저장을 연결할 때의 검토 항목이다.

## 권장 시작 방식

설치형 PWA + 기존 사내 PC의 Geometry Worker + 서버에서만 호출하는 OpenAI API.
PWA 자체 설치를 위해 Apple 개발자 유료 가입을 할 필요는 없다. iPad Safari의
홈 화면 추가를 사용한다. 무료로 앱을 배포할 수 있다는 것과 AI·서버 운영까지
무료라는 것은 구분해야 한다.

| 항목 | 초기 시연 기준 비용/조건 |
|---|---|
| iPad PWA 설치 | Apple 개발자 가입비 없음. App Store 배포 아님 |
| Swift 네이티브 앱 + TestFlight | Apple Developer Program 연 US$99(지역 가격 별도). 빌드 유효기간 90일, 새 빌드 필요 |
| 무료 Xcode Personal Team | 개발용 직접 설치 가능하지만 프로비저닝 만료 등 제한. 대표님 장기 사용 경로로 선택하지 않음 |
| 개발 도구·PWA 프레임워크 | 선택한 오픈소스 구성에 별도 건당 사용료 없음. 개발 인건비·유지보수 별도 |
| AI 계획 생성/수정 | OpenAI API 입력·출력 사용량 과금. 모델, 이미지 수/해상도, 응답 길이와 재시도에 따라 변동 |
| 회전·확대·스케일 미리보기 | iPad에서 처리. 이 동작에 AI 호출을 하지 않도록 설계 |
| 3DM·GLB 파일 생성/저장 | 현재 로컬 구현에 건당 수출 요금 없음. 이미 생성된 파일 재다운로드에 AI 재호출 불필요 |
| 고급 CAD 연산·메시 변환 | Rhino.Compute 실행 방식에 따라 라이선스/서버 시간 과금 가능 |
| 사내 PC 서버 | 기존 장비·적절한 기존 라이선스 활용 시 새 클라우드 임대료를 피할 수 있음. 전력·가동·관리·접근 구성 비용과 장애 대응 필요 |
| 클라우드 | 앱/API, DB, 파일 저장량, 전송량, 백업, CAD Worker를 각각 산정. 정적 화면 무료 호스팅만으로 전체 CAD 서비스를 운영할 수는 없음 |
| 도메인 | 보유 도메인/서비스 주소 활용 여부에 따라 신규 구매비 발생. 아직 구매하지 않음 |

## Apple 가입 판단

PWA: 지금은 가입 불필요. 네이티브 iPad 기능이 꼭 필요하다고 검증된 이후 재검토한다.
TestFlight는 상용 출시 전 테스트에도 사용할 수 있지만 유료 개발자 프로그램과
빌드 관리가 필요하다. 외부 테스터용 첫 빌드는 TestFlight App Review가 필요하다.
단순히 현재 비상용이라는 이유로 네이티브 배포 비용이 없어지는 것은 아니다.

근거: [Apple 홈 화면 웹 앱](https://support.apple.com/en-mz/guide/ipad/ipad8f1f7a29/ipados),
[프로그램 비용](https://developer.apple.com/help/account/membership/program-enrollment/),
[무료 개발 계정 제한](https://developer.apple.com/help/account/basics/about-your-developer-account),
[TestFlight](https://developer.apple.com/testflight/),
[90일 빌드 만료](https://developer.apple.com/help/app-store-connect/reference/app-uploads/app-build-statuses/).

## Rhino 비용

rhino3dm 로컬 파일 작성 경로에는 Compute 호출이 없다. 고급 연산은 별도 엔진이 필요하다.
McNeel 공식 안내상 일반 Windows PC에서 로컬 개발·테스트하는 Compute는 기존 Rhino
라이선스를 사용하고 별도 Compute 사용료가 없다. 설치되어 있다는 사실만으로 유효한
라이선스나 무인·공유 운영 권한이 확인되는 것은 아니다. 본 PC에는 Rhino 설치 경로가
있으나 라이선스·Compute 가동·접근 권한은 아직 확인하지 않았다.

Windows Server 기반 Compute는 코어 시간 과금 US$0.10/core-hour이며 실제 요청 수가
아닌 Rhino가 켜져 있는 시간 기준이다. 서버 임대료와 저장·전송료는 별도다.
예시 계산(견적 아님): 4코어 × 2시간 × $0.10 = $0.80.
4코어를 30일 24시간 켜 두면 4 × 720 × $0.10 = $288의 Rhino 요금이 된다.
대기시간 중 과금과 idle 종료 설정을 고려해야 한다.

근거: [로컬/서버 구분](https://developer.rhino3d.com/en/guides/compute/deploy-to-iis/),
[코어 시간 요금](https://developer.rhino3d.com/guides/compute/core-hour-billing/),
[Compute FAQ](https://developer.rhino3d.com/en/guides/compute/compute-faq/).

## AI·서버 예산 확정 방법

AI 모델이 아직 선정되지 않았고 실사용 요청도 측정하지 않았으므로 건당·월 비용을
확정하지 않는다. 토큰 사용량은 validation.json의 provenance.usage에 기록할 수 있다.
실제 API 시험 후 텍스트만/스케치 2장/스케치 8장/수정 요청별로 10회 정도 측정하고,
실패·재시도를 포함한 평균과 상한을 보고한다.

월 예상비용 = 생성·수정 횟수 × 실측 평균 AI 비용 + 전사 비용 + API/DB 호스팅 +
CAD Worker 가동시간/라이선스 + 저장·전송·백업 + 도메인.
월 호출 수, 파일 보존량, 외부 접속 필요 여부가 정해지면 업체별 견적을 산정한다.
파일을 내보낼 때 별도 과금을 도입할 계획은 없지만, 내보내기에 필요한 재계산과
클라우드 다운로드 전송료까지 항상 0원이라고 보장하지 않는다.

공식 [OpenAI API 요금표](https://platform.openai.com/pricing/) 기준으로 모델별 단가를
적용한다. Responses API 자체의 별도 이용료가 아니라 선택한 모델의 사용량 기준이다.
원본 개발 명세의 비용 계약대로 ChatGPT 구독과 이 앱의 OpenAI API 사용료는 별도로 취급한다.

운영 전 요구사항: 일/월 호출 한도, 요청당 입력·출력 한도, 동시 CAD 작업 1개,
명시적 재시도, 비용 상한 도달 안내, 불필요한 재생성 방지. 현재 CLI에는 입력/출력·시간
제한만 있으며 사용자별 월 예산 차단은 Phase 01 이후 구현 대상이다.
