# IDEATION STUDIO 웹 앱

React·TypeScript·Three.js·Vite 기반 전체 화면 3D 작업 공간입니다.
사용자 출력은 Rhino 8 .3dm 메시이며 GLB는 내부 표시·저장에 사용합니다.

## 실행과 검증

Node.js 24 및 설치된 Chrome(Playwright 테스트)이 필요합니다.

```powershell
npm ci
npm run build:local
npm run demo:chatgpt
```

시연 주소: http://127.0.0.1:8789. ChatGPT 로그인 후 작업합니다.
서버 재시작·토큰 만료 시 재로그인합니다. 프런트엔드만 빌드하면 인증 서버 재시작은 필요 없습니다.

```powershell
npm test
npm run test:local
```

일반 UI 테스트는 별도 터미널에서 `npm run preview`(4173)를 실행한 뒤
`npx playwright test`로 실행합니다. 테스트는 인증/AI/음성 doubles를 명시적으로 사용합니다.
실제 AI 호출이나 마이크 성공을 의미하지 않습니다. 시연 서버와 preview는 역할이 다릅니다.

## 데이터와 제한

- OAuth 토큰은 서버 메모리만 사용. .local의 등록 메타데이터·SQLite와 사용자 입력/키는 커밋하지 않습니다.
- IndexedDB에 모델·초안·미디어·버전을 저장. 실패 시 원본 유지, 후보 적용 후 새 버전 생성.
- AI의 구조화 JSON을 서버에서 검증하고 별도 Worker에서 메시 생성·검증. 코드 실행 없음.
- 객체 1–48개, 삼각형 250,000개, 내부 GLB 32MB 한도. 불가한 형상을 박스로 대체하지 않습니다.
- 추가·삭제 수정 지원. 선택 개체는 문맥 힌트이며 전체 개수/배치 요청을 제한하지 않습니다.
- 음성은 브라우저 인식 텍스트만 입력에 남김. 영상은 참고 프레임이며 photogrammetry가 아닙니다.
- Rhino 내보내기 Worker는 mm Z-up 변환 및 archiveVersion 80 재읽기 검증 후 제공.
- 공유는 Web Share API. 기기/브라우저 지원에 따라 설치 앱 목록 또는 다운로드 경로 사용.
- ChatGPT 모델은 입력창 하단에서 선택. 사용 가능한 최신 Astra가 기본이며 개인 ChatGPT 경로에는 앱 자체 20회 상한이 없습니다. 계정 자체의 사용 한도는 적용됩니다.
- 형태 스타일 프리셋 및 표시용 그림자 제공. 그림자는 설정에서 끌 수 있으며 Rhino 출력 형상은 바뀌지 않습니다.
- 개발자 중앙 추적은 미구현입니다. 수집 동의와 저장/전달 방식 확인 대기 중입니다.

## 호스팅과 과거 경로

`npm run build`는 PWA 외에 Worker 서버와 SQL 산출물도 준비합니다.
호스팅 바인딩은 ASSETS/DB, API 비밀은 OPENAI_API_KEY입니다. 최신 loopback OAuth를
기존 Sites에 그대로 배포해 원격 인증 서비스로 사용할 수 없습니다.
과거 API 키 경로(8788)는 시연의 ChatGPT OAuth 경로(8789)와 별개이며 공개 노출하지 않습니다.
기존 API 키의 크레딧 부족과 호스팅 비밀 등록 미완료는 과거 경로의 차단 사항입니다.

PWA 업데이트는 해시 검증 후 적용하며 미저장 작업·생성 후보·다른 창이 있으면 대기합니다.
안내는 설정 내부에 표시합니다. 부분 dist를 배포하지 않습니다.

[시연 안내](../../docs/DEMO_THIS_WEEK.md) · [구현 현황](../../docs/IMPLEMENTATION_STATUS.md)
Phase 00/전체 AI MVP는 BLOCKED. Rhino/iPad/공유 앱/LiDAR 실기기 수동 검증은 미실시입니다.
