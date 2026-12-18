# 구현·검증 현황

최신 항목부터 기록합니다. 아래 과거 항목의 테스트 수·출력 형식·차단 상태는 해당 시점의 기록이며 최신 결정을 대체하지 않습니다. 현재 사용법은 [루트 README](../README.md)와 [채팅 뷰어 안내](../apps/web/chatgpt/README.md)를 참조합니다. 독립 웹앱의 시연 절차는 [시연 안내](DEMO_THIS_WEEK.md)에 있습니다. 원래 Phase 00와 전체 AI MVP는 BLOCKED입니다.

## ChatGPT 플러그인 현황

### 2026-12-18 IDEASTAGE 1.17.0 공개 심사 준비

**심사 미접수.** 다음 작업은 [개인 개발자 승인 상태와 제출 명의 확인](../apps/web/chatgpt/README.md#3-공개-디렉터리-심사)부터 시작한다.

| 구분 | 마지막 확인 결과 | 남은 작업 |
| --- | --- | --- |
| 개인 개발자 인증 | Persona 절차 완료. OpenAI Platform의 BYX 조직은 `Identity in review` 표시 | 승인 상태와 실제 개인 게시자 이름 확인 |
| 공개 디렉터리 | 로컬 ZIP 초안 생성. 포털에서 초안 생성과 업로드 차단 | 실제 명의로 재생성, ChatGPT 실사용 검증, 업로드, 도메인 확인, 자동 검사와 심사 제출 |
| THE SYSTEM LAB | 회사 계정에 `Workspace plugin upload permission required` 표시 | 권한 있는 계정으로 사내 패키지 업로드 및 멤버 접근 확인 |

[호스트 변경 469ee6e](https://github.com/keruk01-cmd/corearc_web/commit/469ee6e)를 배포했다. 파일을 보관할 수 있는 `review_file`은 쓰기, 서버 보관본을 만들지 않는 `review_3dm_bytes`는 읽기로 구분했다. 도구 설명에 암호화 사본이 채팅 삭제 후에도 자동 만료되지 않는다는 점을 명시했다. 위젯 도메인은 `https://corearc.kr`이다. 기존 PWA, 뷰어 빌드와 설치 ZIP은 유지했다.

- `build.mjs` 후 `check.mjs`와 운영 `verify-live.mjs`가 통과했다. 진단 보관본 조회, 모의 호스트의 뷰어와 스케치, 원본과 일치하는 내보내기, 기존 진입점을 확인했다.
- [시연 영상](https://corearc.kr/ideastage/ideastage-review.mp4)은 `record-review.mjs`로 운영 MCP의 바이트 도구와 실제 뷰어를 모의 호스트에서 녹화했다. [검사용 3DM](https://corearc.kr/ideastage/pavilion.3dm)은 합성 예제다. 운영 영상과 예제 모두 로컬 파일과 일치했다. Rhino 8 보관 버전 80과 유효한 NURBS 35개를 재확인했다. [한영 개인정보 처리 안내](https://corearc.kr/ideastage/privacy) 본문은 운영에서 확인했고 이메일 주소는 CDN이 치환한다.
- `review-package.py --developer CoreARC`로 별도 디렉터리 ZIP 초안을 생성하고 구성 파일 4개와 정상 5건, 부정 3건의 형식을 검사했다. 게시자 표기는 인증 완료 후 실제 명의와 대조해야 한다. 8개 프롬프트를 실제 ChatGPT에서 모두 실행한 결과는 없다. 실제 iPad 확인도 별도다.
- 공개 디렉터리용 `directory-skill.md`는 파일 전송·보관을 원하지 않는 요청과 설명만 원하는 요청을 구분한다. 워크스페이스용 ZIP은 유지했다. `node apps/web/chatgpt/check-directory.mjs`로 공개 주소 6개, 운영 뷰어와 검사용 3DM을 확인했다. 모의 채팅 호스트와 모의 파일 참조로 열기·회전, 동일 원본 재조회와 투영 전환, 재질 변경·복원, 스케치와 취소, 파일 저장·재검증 5건이 통과했다. ChatGPT의 실제 도구 선택은 검증하지 않았다.

### 2026-12-16 IDEASTAGE 1.17.0 채팅 뷰어 갱신과 모델 완성 후 표시

1.16.0 게시 당시 클라우드 편집기에 스킬이 없었다. 1.17.0에서 사진·스케치 모델링 후 같은 답변에 뷰어를 열고 이전 모델은 원본으로 다시 열도록 스킬을 등록했다.

| 확인 범위 | 결과 |
| --- | --- |
| 운영 서버 | [호스트 배포 4e03d17](https://github.com/keruk01-cmd/corearc_web/commit/4e03d17)에서 MCP와 뷰어 버전 `1.17.0`, 빌드 `529566a53a58` 확인 |
| ChatGPT 플러그인 | 도구 갱신 및 게시 완료 알림 확인. 상세 화면과 편집기를 다시 열어 앱 1개와 스킬 1개 확인 |
| ChatGPT 웹의 기존 대화 | 두 대화에서 모델과 `v1.17.0`, 캡처 버튼 확인. 카메라 메뉴 열기·자동 숨김과 지우개 크기 슬라이더 확인 |
| 자동 검사 | `IDEASTAGE_LARGE=1`로 `check.mjs` 전체 통과. `verify-live.mjs`로 운영 산출물 일치, 이전 URI 재조회, 원본 보존 및 모의 T04·T11 복구 확인 |
| 추가 확인 필요 | 새 사진 요청에서 첫 답변에 뷰어가 열리는지, 실제 iPad 앱에서 이전 대화 갱신·PNG 붙여넣기·3DM 수신이 되는지 확인 필요 |

갱신 기능이 있는 구버전 모의 카드는 열릴 때 운영 최신본을 실행하고 먼저 도착한 도구 결과를 수신했다. 오프라인과 무결성 오류에서는 내장본을 사용했다. 호스트가 1.16.0 이하의 HTML을 계속 재사용하거나 이전 답변에 카드가 없으면 같은 원본으로 새 카드를 요청해야 할 수 있다. [복구 절차](../apps/web/chatgpt/README.md#뷰어가-보이지-않을-때)를 참고한다.

### 2026-12-16 IDEASTAGE 1.16.0 클립보드 뷰 캡처

[운영 배포 e532018](https://github.com/keruk01-cmd/corearc_web/commit/e532018) 후 ChatGPT 플러그인 편집기에서 1.16.0 게시 완료를 확인했다. `IDEASTAGE_LARGE=1`로 실행한 `check.mjs`와 운영 `verify-live.mjs`가 통과했다. 같은 구도에서 스케치 전후와 재질 선택 강조 전후의 캡처 PNG가 일치했고, 카메라 투영을 바꾸면 캡처도 바뀌었다. 클립보드 권한 거부와 전체 화면 복귀는 모의 환경에서 확인했다. 운영 `check-share-ui.mjs --live`에서 검사용 3DM의 링크 다운로드 결과가 원본과 일치했고 해제 후 접근이 차단됐다.

오른쪽 공유 아래 **캡처**로 현재 카메라와 재질을 적용한 3D 렌더링을 PNG로 복사한다. 스케치와 메뉴는 합성하지 않고 재질 선택 강조만 렌더링 중에 잠시 숨긴다. 스케치 도구의 **복사**는 기존처럼 선을 합성한다. 복사 성공 시 전체 화면에서 채팅으로 돌아가도록 요청한다. 운영 iPad의 복사 권한과 붙여넣기 및 ChatGPT 이미지 편집 도구는 확인하지 못했다.

### 2026-12-16 IDEASTAGE 1.15.0 파일 공유 링크, 메뉴 전환 및 지우개 크기

[운영 배포 beb84a2](https://github.com/keruk01-cmd/corearc_web/commit/beb84a2) 후 `verify-live.mjs`, `check-share.mjs`, `check-share-ui.mjs --live`를 통과했다. 운영 공유 함수와 검사용 Rhino 8 3DM을 이용해 수신자용 빈 브라우저에서 파일이 원본과 동일한지, 발급자만 해제할 수 있는지, 해제된 링크가 차단되는지 확인했다. 실기기 공유 제한은 모의 환경에서 재현했다. 7일 만료 시각을 확인했으며 실제로 7일간 기다리지는 않았다. 공유 사본은 128 MiB 이하이고 다운로드 이름은 `IDEASTAGE.3dm`이다. 링크 해제 권한은 해당 사본을 열고 있는 뷰어 메모리에만 남는다. 보관 원본은 영향을 받지 않는다.

카메라, 스케치, 펜·지우개 설정과 재질 메뉴에 열기 220ms와 닫기 160ms 전환을 적용했다. 메뉴 자동 숨김은 2초다. 기기의 동작 줄이기를 존중한다. 지우개는 4~96px 사이에서 조절하며 펜 굵기와 독립적이다.

### 2026-12-16 IDEASTAGE 1.14.0 업데이트와 독립적인 원본 보관

[운영 배포 f6ac3e9](https://github.com/keruk01-cmd/corearc_web/commit/f6ac3e9) 후 `node apps/web/chatgpt/verify-live.mjs` 전체를 통과했다. 새 서버에서 호스트 배포 전에 저장된 진단 객체를 바이트 그대로 읽었다. 뷰어, 서버, ZIP 두 종류가 1.14.0과 일치했다. 1.13.0 리소스 주소가 같은 위젯을 반환했다. 운영 위젯을 모의 호스트에서 실행해 T04·T11 복원과 스케치 복사를 확인했다.

`IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs` 전체를 통과했다. 모의 저장소에서 3DM 저장 후 1년 경과, 임시 키 미사용, 다른 키 거부, 암호문 훼손 감지, 구카드의 주소 만료 후 원래 도구 입력만으로 복원하는 경우를 검사했다. 별도 모의 함수 검사에서 동일 참조의 중복 쓰기 방지와 잘못된 참조 거부를 확인했다.

운영 Supabase 프로젝트에 `ideastage-archive`를 배포했다. 고정된 비모델 진단 데이터를 암호화해 저장하고 두 차례 읽어 확인했다. 읽기 전용 쿼리로 버킷의 `public=false`와 객체 두 개를 확인했다. 원본을 보관할 때 URL, 원본 평문, 채팅, 스케치를 저장소에 넣지 않는다. 스케치와 재질 편집 상태는 원본 서버 보관 대상이 아니다. T04와 T11에 일반 재시도 버튼을 표시하지 않는다.

실제 오류 카드의 이전 대화·비공개 키·원본은 확보하지 못했다. 과거 전체 카드를 소급 보관한 것은 아니다. URL이 이미 만료되고 다른 복구본이 없는 원본은 복원할 수 없다. 실기기와 실제 ChatGPT 서명 주소는 미검증이다.

### 2026-12-16 IDEASTAGE 1.13.0 스케치 복사와 T04 복구

[운영 배포 65eed34](https://github.com/keruk01-cmd/corearc_web/commit/65eed34) 후 `verify-live.mjs`를 통과했다. 운영 위젯을 모의 환경에서 실행해 PNG 복사 및 채팅 복귀 요청, T04 뒤 URL 갱신, T11에서 뒤늦은 원본을 확인했다.

스케치 화면에서 **복사**를 누르면 모델과 선을 합친 PNG 한 장을 클립보드에 쓴다. 성공하면 전체 화면에서 채팅으로 복귀하도록 요청한다. 기기가 쓰기를 거절하면 길게 눌러 복사할 수 있는 이미지를 표시한다. 클립, 첨부 썸네일과 ×, 카메라 복귀 시 자동 업로드를 제거했다. 연구용 선 제출은 동의한 사용자가 Study settings에서 직접 선택할 때만 실행한다.

T04가 재발했다. 호스트에 남아 있는 만료 주소가 같은 파일의 새 도구 입력을 가리던 경우를 수정했다. 주소 갱신 기능이 이미 있어도 T04 직후 사용 가능한 주소를 다시 확인한다. 최초 서버 요청이 T04로 실패하면 같은 원본의 새 참조로 한 번만 재시도하도록 도구 응답에 명시한다. 비공개 중계 정보가 없는 카드도 호스트의 비공개 위젯 상태와 동일 기기의 암호화 저장소를 사용할 수 있으면 검증한 원본을 보관하고 복원한다.

`IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs` 전체를 통과했다. 모의 호스트에서 만료 주소와 새 도구 입력이 함께 있는 경우, 중계 정보 없이 열었던 파일의 암호화 복구와 원본 바이트 일치, PNG 픽셀과 화면 복귀 요청, 복사 거부, 자동 업로드 및 메시지 미발송, 연구 참여와 철회, 64 MiB 초과 원본 처리를 확인했다. 별도 검사에서 같은 파일의 다른 카드와 같은 카드의 다른 파일은 복구 키가 일치하지 않았다.

실제 오류 카드의 원인과 복구 여부, iPad ChatGPT의 복사 권한·전체 화면 복귀·붙여넣기, 개인 플러그인 등록 상태는 미확인이다. 새 주소도 원본도 기기 저장본도 남아 있지 않은 과거 카드는 이 업데이트만으로 복구할 수 없다.

### 2026-12-16 IDEASTAGE 1.12.0 스케치 자동 연결

[운영 배포 cff7c16](https://github.com/keruk01-cmd/corearc_web/commit/cff7c16) 후 `node apps/web/chatgpt/verify-live.mjs` 전체를 통과했다. 운영 MCP, 뷰어, 설치 ZIP 두 종류가 1.12.0과 일치했다. 1.11.2 리소스 주소도 같은 뷰어를 반환했다. 운영 위젯을 모의 호스트에 넣어 카메라 복귀 시 이미지 연결과 해제, 메시지 미발송을 확인했다.

스케치에서 선을 편집한 다음 카메라 아이콘을 누르면 모델과 선을 합친 PNG를 ChatGPT의 다음 메시지에 참고 이미지로 연결한다. 변경 없이 다시 열거나 그리기를 잠시 멈추면 업로드하지 않는다. 메시지는 사용자가 보낸다. 뷰어의 × 버튼으로 연결을 해제할 수 있다. 연구 참여에 동의했더라도 자동 연결 시 연구용 선 이미지를 제출하지 않는다.

`IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs`를 실행해 전체 검사를 통과했다. 모의 호스트에서 수정 시 이미지 한 장 교체, 느린 업로드 중 연속 수정, 실행 취소로 선을 모두 지운 뒤 연결 해제, 수동 해제 후 재연결 방지, 이미지 ID와 모델 컨텍스트 경로, 메시지 미발송 및 연구 제출 분리를 확인했다.

[ChatGPT 위젯 API](https://developers.openai.com/plugins/build/chatgpt-ui)의 `imageIds`와 `ui/update-model-context`를 사용한다. 첨부 미리보기는 뷰어 안에 있다. ChatGPT 기본 입력창에 파일 카드를 직접 넣는 공개 API는 확인되지 않았다. 실제 iPad에서 다음 메시지에 이미지가 전달되는지와 ChatGPT 개인 플러그인의 등록 상태는 확인하지 못했다.

### 2026-12-16 IDEASTAGE 1.11.2 기존 카드의 T04·T11 복원

[운영 배포 177d1dd](https://github.com/keruk01-cmd/corearc_web/commit/177d1dd) 후 `node apps/web/chatgpt/verify-live.mjs` 전체를 통과했다. 운영 서버·위젯·ZIP 2종 1.11.2와 1.11.1 위젯 주소 호환을 확인했다. 운영 위젯의 모의 호스트에서 T11 발생 후 같은 카드에 뒤늦게 전달된 원본을 추가 메시지 없이 열었다.

사용자가 보고한 T04는 원본 접근 실패, T11은 중계 키 만료 또는 조회 실패다. 두 오류는 Rhino 형상 검사 전에 발생한다. [ChatGPT 도구 결과](https://developers.openai.com/plugins/reference)의 `toolResponseMetadata` 안에 있는 `mcp_tool_result`와 `call_tool_result`도 확인한다. 같은 파일 ID의 비공개 중계 정보가 모델 표시 후 도착해도 검증을 마친 원본을 기기에 암호화해 보관한다. 원본 본문과 중계 정보가 함께 온 경우에도 기기 저장을 시도한다. 파일명이나 주소로 다른 카드의 저장본을 찾지 않는다.

T04·T11 발생 후 호스트의 주소 갱신 기능이 늦게 준비되면 같은 카드에서 다시 시도한다. 사용자가 직접 누르는 ‘다시 연결’과 ‘ChatGPT에 요청 보내기’를 구분했다. 원본이 없을 때 재생성하거나 다른 모델로 대신하지 않도록 안내한다.

빌드 `c6428da279c1`에서 ZIP 두 종류를 확인하고 `IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs`를 통과했다. Chrome 모의 호스트에서 T04와 T11을 재현하고 각각 주소 갱신과 결과 내부의 원본으로 재연결했다. 모델보다 늦게 온 중계 정보를 받아 암호화 저장한 뒤 다시 연 카드에서 추가 다운로드 없이 원본 바이트 일치를 확인했다. 다른 파일 ID 제외, 대화 자동 전송 없음, 기존 스케치와 3DM 공유도 검사했다.

보고된 iPad의 실제 카드와 기기 보관 상태는 확인하지 못했다. 원본과 연결 권한, 복원 가능한 기기 저장본이 모두 없는 경우에는 과거 파일을 복구할 수 없다. 서버에 새로운 원본 보관소를 추가하지 않았다.

### 2026-12-16 IDEASTAGE 1.11.1 펜촉 더블탭 전환 제거

[운영 배포 95c5c69](https://github.com/keruk01-cmd/corearc_web/commit/95c5c69) 후 `node apps/web/chatgpt/verify-live.mjs` 전체를 통과했다. 1.11.0 위젯 주소로도 수정본을 반환한다. 운영 위젯을 사용한 모의 호스트에서 연속 탭 후 도구 유지와 개별 실행 취소, 2초 자동 숨김, 카메라 전환, 스케치 첨부와 3DM 파일 공유를 확인했다.

펜촉으로 화면을 두 번 탭할 때 도구를 바꾸고 직전 두 획을 지우던 처리를 삭제했다. 스케치 도구는 펜과 지우개 버튼으로 전환한다. 도구 표시와 2초 자동 숨김, 카메라와 3DM 공유 동작은 유지했다.

빌드 `166f593f5101`에서 ZIP 두 종류의 검증과 `IDEASTAGE_LARGE=1`을 설정한 `node apps/web/chatgpt/check.mjs` 전체를 통과했다. Chrome 모의 펜으로 같은 자리에 두 번 찍고 지우개로 두 번 지운 뒤 네 번의 실행 취소에 따른 픽셀 변화와 선택 도구 유지를 확인했다. 픽셀 검사는 캔버스 복사본에서 수행해 뒤이어 실행하는 초안 복원 비교에 영향을 주지 않도록 했다. 실제 iPad와 Apple Pencil로는 확인하지 않았다.

### 2026-12-16 IDEASTAGE 1.11.0 파일 공유, 카메라, 스케치 도구

[운영 배포 0bc44cc](https://github.com/keruk01-cmd/corearc_web/commit/0bc44cc) 후 배포 전파 중에 이전 버전과 뷰어 바이트 불일치를 각각 확인했다. 새 뷰어가 반영된 뒤 `node apps/web/chatgpt/verify-live.mjs` 전체를 다시 실행해 통과했다. 운영 MCP·위젯·ZIP 2종 1.11.0, 1.10.0 위젯 URI 호환, 운영 위젯을 넣은 Chrome 모의 호스트에서 카메라 세 종류, 두 메뉴 자동 닫기, 도구 표시와 파일 한 개의 SHA-256 일치, 독립 뷰어의 35개 NURBS 원본 보존과 초안 복원을 확인했다. 기존 웹앱과 서비스 워커는 변경하지 않았다. 롤백은 호스트의 해당 배포 커밋만 되돌린다.

뷰어 `dc14ec559083`은 내보내기에서 외부 브라우저 열기와 공유용 연결 발급을 제거했다. 원본 복원용 중계와 암호화된 기기 저장은 유지한다. 기기 공유 메뉴에는 `.3dm` 파일 한 개만 요청한다. 직접 공유가 차단되면 저장을 선택할 수 있다. 호스트가 파일 저장 기능을 알린 경우 사용자가 저장 버튼을 눌렀을 때만 [MCP Apps 파일 저장](https://apps.extensions.modelcontextprotocol.io/api/interfaces/app.McpUiDownloadFileRequest.html)으로 파일 본문을 전달한다. 기기 다운로드와 선택형 ZIP 공유도 지원 환경에서 제공한다. 수신처에서 파일을 받았다고 표시하지 않는다.

카메라와 스케치 버튼 오른쪽의 메뉴는 조작을 마친 뒤 2초가 지나면 접힌다. 투시, 수직을 보정한 2점투시, 평행투영 아이소를 지원한다. 모델을 표시할 때와 부재를 고를 때 같은 카메라를 사용하고, 스케치 초안은 시점과 투영 방식을 함께 기억한다. 스케치 버튼에는 현재 도구의 아이콘과 이름을 유지한다. 펜촉으로 캔버스의 같은 위치를 두 번 탭하면 점을 남기지 않고 펜과 지우개가 전환된다.

빌드와 ZIP 2종 검증 후 `IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs` 전체를 통과했다. Z축 수직선, 선택 광선, 초안 재로딩, 메뉴 위치와 자동 숨김, Chrome 모의 펜 더블탭과 실행 취소 이력을 확인했다. 모의 iPad에서 공유 요청이 주소나 문구 없이 3DM 파일 한 개만 포함하고 원본과 일치했다. 공유 거절, 저장 거절 후 수동 다운로드, ZIP 내부 파일 일치, 68,179,503바이트 원본 왕복도 통과했다.

사용자 제공 화면은 대화 제목이 표시된 iPad 공유 메뉴다. 실제 3DM 첨부, ChatGPT 앱의 [Web Share 권한](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API)과 파일 저장 지원, 수신 앱 전달, 개인 플러그인 등록 버전은 미확인이다. [Apple Pencil 몸체 더블탭](https://developer.apple.com/documentation/uikit/uipencilinteraction)은 네이티브 UIKit에서 처리한다. ChatGPT 위젯에서 해당 신호를 받는 공식 인터페이스를 확인하지 못해 몸체 더블탭은 구현하지 않았다.

### 2026-12-16 공유창을 다시 열 때 이전 요청 무시 · 로컬 검증

운영 1.10.0과 같은 빌드 `d45d8de481c7`에서 브라우저 공유 링크 응답을 보류하고 공유창을 닫았다가 다시 열었다. Chrome 모의 호스트에서 이전 응답을 돌려주자 외부 브라우저 열기 호출이 발생하고 새 창의 안내 문구가 바뀌는 현상을 재현했다.

로컬 빌드 `ccb70a8eaae9`는 공유창을 열 때마다 요청을 구분한다. 닫힌 창의 브라우저 링크와 ZIP 준비 결과를 무시하며, 이전 파일 공유가 끝나도 새 창을 닫지 않는다. 호스트의 브라우저 열기 응답도 요청별로 처리한다. 이미 운영체제나 외부 앱에 전달한 요청은 취소할 수 없다.

`node apps/web/chatgpt/build.mjs` 실행 후 `IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs` 전체를 통과했다. 이전 링크가 열리지 않고 안내가 유지되는지, 이전 ZIP 작업이 새 버튼을 바꾸지 않는지 확인했다. 새 ZIP을 풀어 9,619,723바이트 시험용 3DM 한 개만 들어 있고 원본과 바이트가 일치하는지 확인했다. 68,179,503바이트 원본 왕복, 스케치 첨부·해제, 재질 편집, 초안 보호도 통과했다.

수정 전 운영본은 `node apps/web/chatgpt/verify-live.mjs`를 통과했다. 수정본은 운영에 배포하지 않았다. 실제 iPad ChatGPT와 외부 앱 수신, 개인 플러그인 등록 버전은 미확인이다.

### 2026-12-16 IDEASTAGE 1.10.0 중계 기간과 기기 복원, 연구 동의, iPad 공유

[운영 호스트 aceb4f8](https://github.com/keruk01-cmd/corearc_web/commit/aceb4f8) · 뷰어 `d45d8de481c7`. 새 원본 중계 키의 최대 수명을 5분에서 14일로 늘렸다. 이전 키, ChatGPT 다운로드 주소, Vercel 지역 캐시의 유지 기간은 별개다. 카드에 원본 바이트가 없는 중계 파일은 최초 열기와 검증 성공 후 기기에 암호화해 보관한다. 동일 카드의 비공개 중계 정보와 IndexedDB가 남아 있으면 별도 만료일 없이 복원한다. 브라우저 저장 공간이나 원본 접근권이 없어질 경우 영구 복원을 보장하지 않는다.

ACCEPT는 선택과 30일 만료일을 기존 저장소에 기록하고 안내를 닫은 뒤 서버 확인을 기다린다. 등록 대기 중에는 연구 자료를 제출하지 않는다. 이전 설치의 참여 키와 동의 만료일을 변경하지 않는다. 운영 연구 함수의 CORS 응답과 일회성 시험 키의 등록·철회 HTTP 204를 확인했다. 그림, 원본, 사용자 정보는 시험에 사용하지 않았다.

iPad는 공유 아이콘을 누를 때 파일 공유를 먼저 요청한다. 제한된 경우 브라우저 전환·ZIP 공유 등 지원되는 옵션과 명시적 다운로드를 표시한다. 브라우저는 원본 주소가 아직 유효한 경우에만 별도 5분 키로 원본을 불러와 SHA-256을 비교하고 재질을 반영한다. 사용자가 대상을 선택하기 전에 전송 성공으로 표시하지 않는다.

`IDEASTAGE_LARGE=1`로 로컬 Chrome 모의 호스트 검사를 통과했다. 8일과 15일 시점의 중계 키, 두 번째 열기에서 재다운로드 없음, 5분 브라우저 키 재발급 거부와 만료, 브라우저로 전달된 3DM의 SHA-256 일치, 동의 등록 오류 후 재실행·기존 키와 만료일 유지·철회, 64 MiB 초과 원본 왕복을 확인했다. 실제 iPad ChatGPT의 공유 권한과 카카오톡·메일·드라이브 수신, 저장소 장기 유지, 개인 플러그인 등록 버전은 확인하지 못했다.

`verify-live.mjs` 전체 검사를 통과했다. 운영 위젯·서버·ZIP 1.10.0과 로고, 이전 위젯 주소 호환, 잘못된 중계 요청 거부, 모의 호스트의 스케치 첨부·해제, 35개 NURBS 원본 보존과 독립 뷰어 초안 복원을 확인했다. 운영 ChatGPT의 실제 파일 참조를 이용한 장기간 중계와 브라우저 전환은 별도 검증이 필요하다.

### 2026-12-16 IDEASTAGE 1.9.1 아이콘과 확대 화면

[운영 호스트 6da150a](https://github.com/keruk01-cmd/corearc_web/commit/6da150a) · 뷰어 `c676ab9ac1f9`. 오른쪽 위 확대 아이콘은 카드에서만 표시한다. 전체화면을 닫을 때는 ChatGPT의 시스템 ×를 사용한다. 3DM 공유는 별도 원형 버튼으로 분리했다. 회전·스케치·재질·전체 보기·첨부는 카메라·펜촉·팔레트·큐브·클립 아이콘으로 표시하고 접근성 이름과 툴팁을 유지한다. 첨부 해제와 연구 안내 닫기는 각 영역의 ×로 처리한다.

로컬 Chrome 모의 호스트에서 `IDEASTAGE_LARGE=1`로 `check.mjs`를 통과했다. 44 × 44 CSS 픽셀 버튼과 두 원형 버튼 간격, 1194 × 834 전체화면에서 상단 공간 확보, 확대 후 뷰어의 별도 축소 조작 제거, 호스트의 카드 복귀 통지 후 재확대, 스케치·첨부·공유 및 64 MiB 초과 파일을 확인했다. 실제 iPad ChatGPT 시스템 ×의 위치 및 동작과 개인 플러그인 등록 버전은 실기기에서 확인하지 못했다.

`verify-live.mjs`에서 운영 MCP·위젯·ZIP 버전 일치, 1.9.0 리소스 주소로 새 위젯 반환, 운영 위젯을 사용한 모의 전체화면에서 확대 버튼 숨김과 단일 공유 버튼 표시, 회전·재질·첨부·원본 보존 및 초안 복원을 확인했다. 이미 로드된 대화 카드를 강제로 새로고침하지 않는다.

### 2026-12-16 IDEASTAGE 1.9.0 흑백 UI와 스케치·공유

[운영 호스트 2d0edef](https://github.com/keruk01-cmd/corearc_web/commit/2d0edef) · 뷰어 `477c80bdbc2d`. 밝은 배경과 재질·펜 색상은 유지하고 오류, 로딩, 조작 버튼과 선택 강조를 무채색으로 통일했다. 영어 연구 안내는 ×로 닫으면 같은 저장소에서 다시 자동 표시하지 않는다. 스케치에서 연구 참여 버튼과 메모 입력을 제거했다. 동의한 참여자는 스케치 밖의 Study settings에서 참여를 철회할 수 있다.

왼쪽 아래 펜 설정은 그리기 시작하면 접힌다. 첨부는 다음 채팅에 사용할 이미지 ID를 등록하며 최초 업로드가 거절되면 이미지가 포함된 모델 컨텍스트를 요청한다. 메시지를 자동 발송하지 않는다. 3DM 버튼은 편집하지 않은 Rhino 8 원본 또는 재질 변경을 반영한 검증된 사본을 공유한다. 파일 공유가 막히면 다운로드를 요청한다.

로컬 Chrome 모의 호스트에서 `IDEASTAGE_LARGE=1`로 `check.mjs`를 실행했다. 안내 닫기·재진입, 동의와 철회, 펜 도구 크기·접기, 이미지 첨부·해제와 업로드 거절 시 대체 경로, 원본·수정본 공유와 취소, 터치·펜·마우스 조작, 임시 중계, 68,179,503바이트 시험 파일 열기와 원본 일치 검사가 통과했다. 실제 iPad ChatGPT의 원본 참조와 첨부 카드, 다음 메시지의 이미지 수신, iPad 공유 메뉴와 외부 앱 전달, 개인 플러그인 등록 버전은 확인하지 못했다.

`verify-live.mjs`에서 복원된 스케치의 재질 버튼을 누르기 전에 회전으로 돌아가도록 검사 순서를 수정하고 전체 재실행을 통과했다. 운영 MCP·위젯·ZIP 1.9.0, 이전 위젯 주소 호환, 로고 바이트 일치, 운영 리소스를 사용한 모의 호스트의 스케치 첨부·해제, 35개 NURBS 원본 보존 및 독립 뷰어의 초안 복원을 확인했다.

### 2026-12-16 IDEASTAGE 1.8.1 원본 중계와 연결 오류

[운영 호스트 456610d](https://github.com/keruk01-cmd/corearc_web/commit/456610d) · 뷰어 `824d25c7af4e`. `verify-live.mjs`로 운영 서버 1.8.1과 배포 파일, 이전 위젯 주소 호환, 잘못된 임시 요청 거부 및 응답 캐시 금지, Chrome 모의 호스트 원본 열기·스케치·다운로드를 검증했다. 실제 ChatGPT 파일 참조를 이용한 운영 대용량 중계, 사용자의 iPad 원본 열기와 개인 플러그인 등록 버전은 미확인이다.

사용자가 보낸 iPad 화면에서 기존 카드의 T02와 다시 요청한 카드의 S02를 확인했다. 1.8.0의 T02는 주소 갱신 시도 후 사용 가능한 주소가 없는 경우다. S02는 IDEASTAGE 서버에서 gzip 데이터도 2,000,000바이트를 넘겨 응답 본문에 포함할 수 없고 위젯이 직접 다운로드 경로도 찾지 못한 경우다. 둘 다 Rhino 해석 전 단계다. ChatGPT 앱의 파일 크기 제한이나 모델 손상으로 판단할 근거는 없다.

1.8.1은 압축 후에도 본문에 넣기 어려운 원본을 별도 스트림으로 읽는다. 암호화된 임시 정보의 유효기간은 5분이고 원본 주소의 만료가 더 빠르면 사용할 수 없다. 예전 카드에는 새 중계 정보가 없다. 지원 환경에서는 재연결 실패 후 사용자가 직접 버튼을 눌러 같은 대화에 새 참조를 요청할 수 있다. 로딩 화면에는 단계별 처리량과 진행률, 오류 화면에는 코드와 대응 방법을 분리해 표시한다.

로컬에서 `IDEASTAGE_LARGE=1`로 Chrome 모의 호스트 검사를 실행했다. 갱신 거부로 T02를 재현하고 명시적 요청 한 번만 전송됨을 확인했다. 압축 후에도 기준을 넘긴 합성 3DM 9,619,723바이트를 주소 갱신 API 없이 서버와 뷰어 사이에서 스트리밍해 화면 표시 및 원본 바이트 일치를 확인했다. 변조된 중계 요청 거부와 68,179,503바이트 압축 경로, 터치·스케치·재질·저장 검사도 통과했다.

### 2026-12-16 IDEASTAGE 1.8.0 운영 배포

[호스트 커밋 d8bdac3](https://github.com/keruk01-cmd/corearc_web/commit/d8bdac3)으로 MCP와 뷰어 `c104929b0d58`, 플러그인 ZIP 2종을 배포했다. `node apps/web/chatgpt/verify-live.mjs`에서 운영 파일의 바이트 일치, MCP 1.8.0 응답, 1.7.0 위젯 주소 호환, Chrome 모의 호스트에서 터치 회전과 스케치 첨부, 원본 파일 보존을 확인했다. 기존 웹앱과 서비스 워커는 변경하지 않았다.

MCP의 `serverInfo.icons`가 가리키는 PNG는 HTTP 200으로 응답하며 운영 ZIP의 `logo`, `composerIcon`과 SHA-256이 일치했다. 사용자 제공 ChatGPT 상세 화면에는 1.7.0과 기본 아이콘이 보였다. 브라우저 연결 실패로 개인 플러그인 등록 정보 수정과 1.8.0 게시는 완료하지 못했다. 실제 iPad 대화 내 검증도 남아 있다.

### 2026-12-16 IDEASTAGE 1.8.0 로컬 검증

빌드 `c104929b0d58`에서 채팅 카드의 기기 파일 선택을 제거했다. 이전 1.7.1의 기기에서 열기 안내는 폐기했다. 늦게 도착한 파일 정보로 자동 복구하고 실패하면 코드와 대응 방법을 표시한다. [오류 코드와 사용법](../apps/web/chatgpt/README.md)을 참조한다.

- 원본의 고정 크기 제한을 제거했다. 압축 중계와 직접 다운로드를 구분한다. 직접 다운로드 중에는 데이터가 들어올 때마다 대기 시간을 갱신한다. 전체 크기와 작업량을 알 때만 단계별 진행률을 표시한다.
- `IDEASTAGE_LARGE=1`로 `node apps/web/chatgpt/check.mjs`를 실행했다. Chrome 모의 호스트에서 68,179,503바이트 Rhino 8 파일의 압축 중계, 복원, 원본 SHA-256 검사, 화면 표시와 다운로드 바이트 일치를 확인했다. 문서 문자열로 용량을 늘린 합성 모델이며 고밀도 형상 성능과 구분한다.
- 파일 ID 단독 수신, 지연 도착, 알려진 길이와 미상 길이의 스트리밍, 전송 검증 실패, 압축 중계 한도, 읽기 실패, 독립 메시, WebGL 초기화 실패를 검사했다. 터치, 재질, 스케치 첨부·해제와 미저장 작업 보호 검사도 통과했다.
- 운영 배포와 개인 플러그인 게시는 미실시다. 실제 iPad의 문제 원본 수신, 메모리 여유, 대화 내 스케치 수신과 ChatGPT 답변 문구는 미확인이다.

### 2026-12-16 IDEASTAGE 1.7.1 로컬 수정

기존 iPad 화면의 원본 수신 오류는 뷰어가 사용 가능한 다운로드 주소를 확보하지 못했을 때 나타났다. 서버가 원본을 중계하지 못했는지, 호스트가 위젯에 데이터를 제공하지 못했는지는 확인되지 않았다. 실제 대화의 3DM을 확보하지 못해 형상은 검증하지 않았다.

정상 도구 응답의 전송 문구와 도구 완료 표시를 제거했다. 서버 지침과 플러그인 지침에도 전송·열람 안내를 생략하도록 명시했다. 서버가 일시적 오류를 한 번 재시도하고, 뷰어가 뒤늦게 도착하는 파일 주소를 확인한다. 자동 연결 실패 시 기기의 3DM을 같은 카드에서 열 수 있다. Chrome 모의 호스트에서 파일 ID만 받은 경우와 기기 파일 열기, 재시도 중 도착한 주소로 복구, 두 도구의 빈 응답 본문 배열을 확인했다. 실제 iPad에서의 동작과 ChatGPT 답변 문구는 미검증이다.

### 2026-12-16 IDEASTAGE 1.7.0 운영 재검증

| 항목 | 확인 결과 |
| --- | --- |
| 운영 배포 | [호스트 커밋 69180cd](https://github.com/keruk01-cmd/corearc_web/commit/69180cd) · 뷰어 `2e18489da9b4` |
| 버전 | 운영 MCP, 위젯 초기화 응답에 사용되는 앱 정보와 로컬 플러그인 설정 모두 `1.7.0` |
| 운영 파일 | 뷰어 HTML, 릴리스 JSON, 웹 매니페스트, ZIP 2종이 로컬 배포본과 일치. 현재 주소와 이전 주소(`cfeb4f84356b`)로 같은 위젯 반환 |
| 미확인 | ChatGPT 개인 플러그인 게시 버전, 실제 iPad에서의 도구 호출·캐시·참여 상태 유지·다음 메시지의 스케치 수신·파일 저장 |

`node apps/web/chatgpt/check.mjs`와 `node apps/web/chatgpt/verify-live.mjs`를 통과했다. 운영 위젯을 Chrome 모의 호스트에서 실행해 첫 연구 안내, 확대, 터치 회전과 메시지 전송 전 스케치 첨부를 확인했다. 독립 뷰어에서 스케치 복원과 실행 취소를 확인하고, 합성 예제의 원본 다운로드 바이트와 Rhino 8 곡면 35개의 유효성을 검사했다. 재질 편집 후 형상 보존은 로컬에서 검사했다.

### 2026-12-15 첫 모델 연구 안내

운영 위젯을 Chrome 모의 호스트에서 열어 첫 모델에 선택 안내가 표시됨을 확인했다. 로컬 재실행 검사에서 닫기 후 미표시, 동의 전 전송 없음, 수동 참여와 철회를 확인했다. 기기 저장소가 분리되거나 초기화되면 다시 표시될 수 있다. 실제 iPad 대화 간 유지 여부는 미검증이다.

### 2026-12-15 원본 전달과 연구 참여

- 원본 3DM 전달 실패 시 링크 재요청과 오류 구분을 추가했다. 별도 CAD, GLB, USDZ 제공을 생략하도록 도구 설명을 수정하고 뷰어 조명과 그림자를 조정했다.
- 운영 MCP의 이전·현재 위젯 주소를 검증했다. Chrome 모의 호스트에서 테스트용 NURBS 원본 바이트 일치, 재질 포함 Rhino 8 재저장, 터치 회전과 첨부를 확인했다. 공유 대화의 파일을 확보하지 못해 해당 실패 원인은 미확인이다.
- 연구 참여는 기본 꺼짐이다. 동의 후 30일 동안 첨부한 선 이미지와 뷰어 수정 메모만 사례로 전달한다. 채팅 원문과 모델은 제외한다. 운영 API에서 합성 데이터로 동의 전 거부, 등록, 삭제, 철회 후 거부를 확인했다. 로컬 관리자 조회 검사를 통과했다. 실제 iPad의 동의 유지와 전송, 30일 경과 후 자동 삭제 실행은 미검증이다.


| 항목 | 2026-12-15 1.6.0 확인 결과 |
| --- | --- |
| 운영 MCP | 1.6.0 · `review_file`, `review_3dm_bytes` |
| 운영 뷰어 | `cfeb4f84356b` · [호스트 커밋 af4b49b](https://github.com/keruk01-cmd/corearc_web/commit/af4b49b) |
| 확인한 범위 | 운영 응답과 Chrome 모의 호스트에서 자동 표시, 회전, 재질, 스케치 첨부·해제, Rhino 8 저장 |
| 미확인 범위 | 실제 iPad ChatGPT의 도구 호출, 위젯 캐시, 다음 대화의 스케치 수신, 파일 저장 |

[사용법과 장애 구분](../apps/web/chatgpt/README.md) · [ChatGPT 작업 지침](../apps/web/chatgpt/project-instructions.md)

## 2026-12-15 IDEASTAGE 1.6 원본 NURBS 3DM 전용

ChatGPT 경로에서는 NURBS 곡면 또는 각 면을 NURBS로 평가할 수 있는 Brep으로 구성된 원본만 허용한다. 1.5의 OBJ 대체 표시와 메시 3DM 생성은 제거했다. 파일 ID가 없는 작은 원본은 전체 바이너리와 SHA-256을 사용한다. 원본을 받을 수 없으면 표시를 중단한다. 편집 없이 내보내는 Rhino 8 파일은 원본과 동일하고 재질을 변경하면 원본의 사본을 수정한 뒤 형상과 재질 연결을 재검증한다.

로컬 Chrome에서 OBJ·STL, 메시 단독 및 숨긴 메시 혼합 3DM, 이전 미리보기 입력을 차단했다. 재질 편집 전후 NURBS 표본 좌표도 비교했다. 운영 MCP와 Chrome 모의 호스트에서 새 도구 목록, 해시 불일치 거부, 원본 표시 및 35개 NURBS 곡면이 든 파일의 바이트 일치를 검증했다. 개인 플러그인 게시 버전과 iPad 실기기에서의 자동 전달은 미확인이다.

## 2026-12-15 IDEASTAGE 1.5 곡면 및 재질 표시

원본 3DM 곡면을 구간별로 평가하고 평면 트림과 오목한 OBJ 면의 경계를 반영한다. 재질 패널에서 선택 강조, 색상, 투명도, 광택 및 표시용 요철을 조절한다. 색상 누락 안내를 없애고 3DM 생성, 다운로드 요청, 공유 취소 및 실패 상태를 구분했다. 실제 NURBS 원본이 없는 OBJ와 STL은 메시로 유지한다.

반지름 1,000mm인 구의 표시 삼각형 대각선 중점에서 측정한 최대 반지름 오차는 0.258mm였다. 다른 곡면의 오차 보증값은 아니다. 로컬 Chrome에서 선택 강조 이동, Rhino 8 재읽기 후 PBR 불투명도·거칠기, 모의 공유 취소를 검사했다. 운영 응답으로 현재 및 직전 위젯 주소의 빌드 일치, 재질 조절 UI, 다운로드 요청 안내, 35개 NURBS 곡면 원본의 바이트 일치를 확인했다. 실제 iPad와 사용자 모델, 외부 이미지 텍스처는 미검증이다.

## 2026-12-15 IDEASTAGE 1.5 인라인 표시 수정

호스트 커밋 f895c84, 뷰어 4f61f1e0a201. 기존 1.5의 두 도구와 입력 스키마를 유지한다. 모델 생성과 수정이 끝난 뒤 같은 응답에서 호출할 도구를 MCP 초기화 설명과 도구 설명에 명시했다. ChatGPT가 도구를 호출하지 않으면 서버에서 채팅에 카드를 삽입할 수 없다.

기존 빌드의 Chrome 모의 호스트에서 OBJ와 MTL이 있어도 structuredContent가 없으면 뷰어의 회전 버튼이 숨겨진 채 대기하는 경우를 재현했다. 수정 후 결과 표시 필드가 없는 경우, 메타데이터만 전달되는 경우, 뒤늦은 입력을 포함한 회귀 검사를 통과했다. 공개 공유 페이지에 대화 본문이 없어 신고된 실제 대화의 호출 여부와 원인은 미확인이다.

운영 MCP에서 이전 및 현재 리소스 URI가 모두 4f61f1e0a201을 반환함을 확인했다. 운영 응답 기반의 모의 호스트에서 도구 입력만 전달하거나 결과 메타데이터만 전달해도 뷰어와 재질이 표시되었다. 실제 iPad ChatGPT 및 기존 대화 캐시 상태는 미확인이다.

## 2026-12-15 IDEASTAGE 1.5 회전, 재질 전달, 스케치 첨부

호스트 커밋 ddb5cfd, 뷰어 15fbdc0e60c6. 카메라가 사용하는 document 포인터 이벤트를 캔버스에서 차단하지 않는다. 터치와 펜, Rhino 마우스 조작을 구분한다. 두 도구에 선택 입력 mtl을 추가하고 같은 완성 모델을 뷰어 자체로 미리 보도록 안내한다. 별도로 생성된 이미지와 모델의 동일성은 보장할 수 없다. 텍스처 파일과 누락된 원본 재질은 복원하지 않는다.

PNG 저장과 즉시 메시지 전송을 제거했다. 스케치 첨부는 uploadFile과 setWidgetState의 imageIds를 우선 사용하며 미지원 환경은 ui/update-model-context를 사용한다. 뷰어의 미리보기에서 해제한다. ChatGPT 입력창 자체에 파일 카드가 표시되는 방식은 미확인이다. 로컬 Chrome 모의 호스트에서 두 첨부 방식 및 해제, 메시지 미전송, MTL 부재 색상, 터치·펜·오른쪽 마우스 연속 회전과 3DM 검사를 통과했다. 실제 ChatGPT의 다음 메시지 이미지 수신과 iPad 실기기는 미검증이다.

운영 HTTPS 응답에서 MCP 1.5.0, 뷰어 15fbdc0e60c6과 배포 파일 일치를 확인했다. 실제 운영 응답을 쓰는 Chrome 모의 호스트에서 MTL 색상, 확대 후 터치 회전, 스케치 첨부·해제와 메시지 미전송, 3DM 파일 재검증을 통과했다.

## 2026-12-15 IDEASTAGE 1.4 부재 재질 및 3DM 사본

호스트 커밋 98187ce, 뷰어 305a07e3ad8b. 파일 API 지연 및 도구 결과 이후 도착하는 OBJ 입력을 처리한다. OBJ의 o/g, usemtl, 내장 색상과 3DM 객체·레이어 재질을 읽고 부재 선택 및 재질·색상 편집을 지원한다. 원본과 Rhino 8 사본을 분리한다. 단위 없는 OBJ·STL은 mm Z-up으로 해석한다. 외부 MTL 및 이미지 텍스처, 이미 유실된 재질과 단일 연결 메시의 의미상 부재 경계는 복구하지 않는다.

Chrome 모의 호스트에서 결과가 먼저 도착하는 OBJ, 두 재질의 개별 편집, 무명 분리 메시, 3DM 사본의 형상·재질·크기와 원본 다운로드 일치, 확대·스케치 회귀 검사를 통과했다. 공유 대화는 본문을 읽을 수 없어 실제 신발 파일의 전달 경로는 미확인이다. 실제 ChatGPT와 iPad 파일 저장은 미검증이다.

운영 HTTPS 검사에서 305a07e3ad8b와 MCP 1.4.0, 두 도구 및 배포 파일 일치를 확인했다. 운영 응답을 사용한 Chrome 모의 호스트의 인라인 3DM 메시 다운로드·확대·터치 회전·스케치 및 독립 뷰어의 35개 곡면 원본 다운로드를 확인했다.

## 2026-12-15 IDEASTAGE 1.3 채팅 내 자동 표시

운영 호스트 40ccee3, 뷰어 11badab5d30a. review_file 파일 참조를 필수화하고, 원본 참조를 전달할 수 없는 작업에 review_preview로 완성된 형상의 OBJ 표시 사본을 받는다. 위젯에서 파일 선택 화면을 없앴다. 작은 파일은 서버 메모리에서 위젯에 중계한다. 원본이나 서명 주소를 서버에 저장하지 않는다.

로컬에서 파일 API 유무에 따른 3DM 자동 표시와 원본 바이트 보존을 검사했다. 운영 리소스와 실제 MCP 응답을 HTTPS 모의 호스트에서 실행해 파일 선택 없이 표시한 후 확대·터치 회전·스케치를 확인했다. 독립 페이지에서 35개 객체의 3DM 원본 다운로드 일치도 확인했다. 컴퓨터 사용 도구의 Node 실행 오류로 개인 계정의 도구 갱신과 실제 ChatGPT 대화는 확인하지 못했다. iPad 실기기 미검증.

## 2026-12-15 IDEASTAGE 1.2.0 원본 검토 전용 전환

운영 호스트 fe506f2, [뷰어](https://corearc.kr/ideastage/view) 8e11da532cb7. 개인 ChatGPT 플러그인 1.2.0 게시, 도구 새로 고침 후 읽기 전용 review_file 한 개가 표시됨을 확인했다. show_model 및 부재 입력 규격은 MCP에서 제거했고 과거 v1 링크만 호환한다. ChatGPT는 모델링을 독립적으로 수행한다.

로컬 Chrome에서 파일 전달 대역, 원본 3DM NURBS 및 Brep, OBJ, STL 다운로드 바이트 일치와 스케치, 레거시 링크 회귀 검사를 통과했다. 운영 뷰어에서 35개 객체의 3DM 예제를 직접 열고 스케치 임시 복원, 재질 미리보기 후 내려받은 파일이 원본과 동일함을 확인했다. 원본 파일은 브라우저 메모리에서만 읽는다. 표시 메시가 없는 트림 면은 경계선으로 표시할 수 있다. 실제 ChatGPT 생성 파일의 자동 전달, iPad 손동작 및 Apple Pencil, 수정 대화 전체는 미검증이다.

## 2026-12-15 IDEASTAGE 플러그인 설치본과 운영 뷰어

[설치 페이지](https://corearc.kr/ideastage/view) · 운영 호스트 커밋 2a42255 · 뷰어 7d442c9485bb. 기본판과 링크 전용 ZIP, 뷰어, 매니페스트, 버전 파일이 운영 원본과 바이트 단위로 일치했다. 원격 MCP 초기화, 도구 조회, UI 리소스 조회와 예제 호출이 HTTP 200을 반환했다. Chrome 터치 에뮬레이션으로 운영 링크 열기, 표시, 새로고침 복원 및 기존 진입점을 확인했다. 로컬 모의 배포에서 스케치 보호 및 자동 업데이트를 확인했다. ZIP 가져오기와 실제 ChatGPT 대화, iPad 실기기, Apple Pencil, 다음 운영 버전 전환은 미검증이다. ZIP 자체는 자동 동기화되지 않는다.

## 2026-12-15 ChatGPT 앱과 링크 뷰어 시제품

[독립 실행 경로](../apps/web/chatgpt/README.md)에서 부재 목록 검증, 링크 복원, 로컬 Chrome 회전·스케치·시점 복원·새로고침·취소·PNG 저장, 모의 호스트 이미지 전달을 검사했다. 건축 예제는 테스트 데이터다. 운영 배포, 실제 ChatGPT 앱 등록·생성·수정 대화, PiP, iPad와 Apple Pencil은 미검증이다. 기존 서비스 및 Phase 00와 전체 AI MVP 판정은 그대로 유지한다.

## 2026-12-11 ChatGPT 프로젝트와 Rhino 마킹

계란판 원본과 수정본은 각각 46면과 78면의 유효한 닫힌 Brep 한 개였다. 두 버전을 활용한 로컬 와이어프레임 시제품에서 PC Chrome 회전, 같은 시점 비교, 마킹·취소, PNG 저장을 확인했다. ChatGPT 내부 연결과 iPad 실기기 검증은 남아 있다. [작업 흐름과 검증 범위](CHATGPT_RHINO_WORKFLOW.md)

## 2026-12-11 건축 스케치 의도 해석

후지모토와 쿠마의 소장 스케치 원도만 입력해 현 개발판의 실생성 메시를 정면·사시도에서 검토했다. 건축가가 설명한 아이디어와 준공작에서 그것이 드러나는 방식, 모델에서 보존되거나 빠진 관계를 [두 사례의 정성 검토](research/architectural-references/sketch-to-idea.md)에 기록했다. 쿠마 사례는 low에서 형상 검증에 실패하고 medium 재시도에서 메시를 얻었다.

요청한 건축가·사무소 14곳의 갤러리 35개에서 도판 909점을 색인하고, MoMA 공개 소장품 123건을 연결했다. 설계 도판과 준공 자료를 대조한 프로젝트 30건을 개발판의 명시적 작품 비교에 연결했다. 일반 스케치는 그린 사람이 표시한 개구부·연속성·높이 차와 요청한 상세 수준을 우선한다. [사례, 출처 및 평가 범위](research/architectural-references/practice-intent.md)

Node 테스트 74건, TypeScript 검사, 서버 번들 빌드 통과. 형상 평가기 다섯 조건을 고정 메시로 검사했다. 기본 환경 키는 HTTP 401이었고, IDEASTAGE 전용 키는 운영 키와 지문 일치 및 API 인증을 확인했다. 이 키로 합성 도면 5개 조건에 대해 변경 전후 각 1회 실추론을 실행해 총 10개 메시를 얻었다. 모든 표본점 통과는 이전 커밋 4/5, 현재 개발판 5/5다. 실제 사용자 자유 스케치와 iPad 실기기 검사는 미실시이며 이번 변경은 로컬 개발판에 적용했다.

## 2026-12-10 스터디 뷰어와 건축 재질

Enter 제출, Shift+Enter 줄바꿈, ISO 우클릭 회전, 우측 상단 카메라·시야각·태양 고도/방향·외곽선, 흑백 UI와 모델 경계 밖의 1.75m 인체를 적용했다. 전체/선택 객체의 재질 및 색상은 기기에 버전별로 보관하고 Rhino 8 메시 재질로 내보낸다. PWA 셸 캐시 경로도 수정했다. Node 49건, Chrome 탐색·입력·재질 4건, 업데이트 4건 통과. Rhino 아카이브는 라이브러리로 재검증, 실제 iPad 및 Rhino 앱 수동 검사는 미실시.

## 2026-12-10 회사 도메인 접근

IDEASTAGE의 운영 Edge Function과 요청 예약 함수에 @thesystemlab.com 제한을 적용했다. 개별 계정 등록은 필요 없다. 인증 응답 대역으로 회사 도메인 대소문자·외부 계정·유사 도메인·하위 도메인·다른 제공자·미확인 이메일 6건 검증. 직원 실계정 로그인은 별도다.

## 2026-12-10 운영 Google 로그인 및 Supabase 배포

운영 주소 HTTP 200, Chrome 로그인 화면과 Google 계정 선택 화면 이동 확인. 회사 키는 Supabase 서버 비밀값에 등록. 미인증 상태 조회·AI 요청 HTTP 401, 운영 채팅 테이블 RLS 활성 및 일반 사용자 조회 불가 확인. 실제 사용자 OAuth 복귀 후 요청 저장·모델 생성, iPad와 Rhino 실기기는 미검증. [ADR 012](ADR/012-google-auth-chat-records.md).

## 2026-12-10 로컬 채팅 메뉴

왼쪽 메뉴에 새 채팅과 최근 채팅을 추가했다. 저장된 버전을 부모 관계로 묶고, 모델 적용 전 입력 초안도 다시 열 수 있다. 로컬 PWA 빌드와 Chrome의 `e2e/chat-sidebar.spec.ts` 통과. 인증과 모델 응답은 테스트 대역을 사용했다. 실제 iPad 배포·확인은 별도다.

## 2026-12-10 회사 모드 연결 장애 중 초안 편집

로컬 개발 서버(`npm run dev:api`)를 서버 관리형 API 경로에 연결했다. Vite를 통한 상태 조회, TypeScript 빌드, Node 테스트 46건 및 Chrome 시나리오 3건 통과(초안 편집, 더블클릭 탐색, 선택 중 전체 매스 감소 및 원본 보존). 모델 편집은 fixture로 검증했다. 현재 환경 키의 OpenAI 모델 목록 조회는 HTTP 401로 실제 추론 대기 중이다.

회사 모드로 진입한 뒤 상태 조회가 실패해도 작업 화면에서 초안을 계속 편집할 수 있다. 로컬 Chrome에서 키 미설정 상태로 진입하고 상태 조회를 HTTP 503으로 전환한 뒤 편집을 확인했다. `e2e/company-workspace.spec.ts` 1건, Node 테스트 46건, TypeScript 검사 통과. 실제 AI 호출·iPad 실기기·운영 배포는 미검증이다.

## 2026-12-08 회사 API 기반 iPad 시연

후속 결정: [ADR 011](ADR/011-company-managed-ai.md). 사용자는 로그인하지 않고 개발자가 회사 자격증명을 서버에 연결한다. 명시적 AI_CONNECTION_MODE=company 경로와 로그인 없는 작업 화면 추가. Node 46개 및 로컬 빌드 20261208032425087-de6723 통과. 현재 회사 경로는 서버 지정 모델 1개, 기존 API 20회 상한 유지. 브라우저/iPad 검증 및 배포 미실시. 환경 OPENAI_API_KEY로 모델 목록 조회 결과 HTTP 401 / invalid_api_key; 유효한 회사 자격증명 연결 및 실제 추론 BLOCKED. 키 값은 출력하지 않음. 사용자가 관심 신청서 제출 완료를 보고했으며 아래 미제출 기록은 이전 시점임.

### 이전 개인 로그인 신청 준비 당시 기록

[신청 초안 및 절차](OPENAI_HOSTED_APPLICATION.md). iPad 웹앱·개인 계정/플랜·원격 업데이트 요건 유지. 현재 로그인된 Personal Organization에서 OAuth apps 주소는 `Page not found`로 표시됨. 공식 관심 신청서의 로그인 및 ChatGPT 플랜 사용 항목과 필수 입력을 확인하고 제품 소개문 준비. 신청자 업무 이메일·영문 이름·회사명 답변 대기. 브라우저 이동은 사용자 입력 감지로 중단됨. 아직 신청서 제출·클라이언트 등록/승인/게시·배포 없음. 실제 iPad 로그인과 개인 플랜 추론 및 Phase 00/full AI MVP는 BLOCKED 유지.

## 2026-12-08 Astra 기본·하단 모델 선택·그림자·형태 스타일

[ADR 009](ADR/009-model-picker-shadows-presets.md). 계정에서 사용 가능한 최신 Astra 기본값, Astra/Sol/Terra/Luna 계열 우선 정렬, 하단 모델 선택, 실패 시 선택/초안 유지. 개인 ChatGPT 호출의 앱 자체 20회 상한 제거; 별도 API 키 경로 상한과 중복/동시 요청 방지는 유지. 그림자 켜기/끄기와 모델 크기에 맞춘 지면·광원, 형태 프리셋 5종 및 초안/버전 보존 구현.

- 로컬 TypeScript/Vite/PWA 빌드 `20261208020614167-be4902` 통과. Node 43개 통과(개인 토큰 25회 fixture 요청, 중복/동시 차단, 기존 API 키 20회 상한, 스타일 allowlist, 그림자 원본 보존 포함).
- Chrome 관련 9개 시나리오 통과. 화면 검토에서 그림자 map 갱신 문제를 확인해 on-demand render마다 갱신하도록 수정하고 광원 방향 조정. 수정 후 그림자 켜기/끄기·저장 데이터 보존·WebGL 오류 검사를 재통과. 모바일 하단 컨트롤과 그림자 화면 직접 확인.
- 인증/AI는 test double. 실제 Astra 추론·스타일별 품질·iPad/Rhino 수동 검증 미실시. 2D 이미지 생성 프리셋은 구현한 것이 아님.
- 개발자 추적은 수집/저장 방식 답변 대기. 중앙 자동 전송이나 일반 로그의 프롬프트 수집은 추가하지 않음. 기존 사용자 로컬 이력 보존 유지.
- 기존 로그인 서버 재시작·Sites 배포 없음. 서버 변경 적용에는 로컬 앱 재시작/재로그인 필요. Phase 00/full AI MVP BLOCKED 유지.

## 2026-12-08 미구현 재점검 및 버전 분기 탐색

최신 ADR 003–008 기준으로 코드와 대조한 후속 작업:

| 우선순위 | 남은 범위 | 현재 상태 |
|---|---|---|
| 1 | 버전 이전/다음·분기 선택 및 시간순 이력 | 이번 변경으로 구현, 검증 결과 아래 기록 |
| 2 | 프로젝트 단위 목록·검색·이름 변경·복제·휴지통 | 현재는 저장 버전 목록만 제공. 프로젝트 메타데이터와 불변 버전을 분리할 필요 |
| 2 | 과거 입력·첨부·스케치·시점의 일관된 복원 | 저장된 intent와 편집 중 초안의 복원 경로가 다름. 전체 복원 시나리오 추가 필요 |
| 2 | 로컬 작업 백업/복구 | IndexedDB만 사용. 백업 파일 계약과 복구 검증 미구현 |
| 3 | 서버 저장·계정별 격리·기기 간 동기화·지속 작업 큐 | 로컬 데모 범위 밖, 미구현. 기존 호출 횟수 제한과 구분 |
| 검증 | 실제 AI 연속 수정·복잡한 형상·스케치/사진/영상 해석 품질 | 일부 요청 완료 기록만 있음. 대표 시나리오 검증 필요 |
| 검증 | iPad 설치·OAuth·Pencil·음성·공유, Rhino 8 수동 열기 | 실기기 검증 미실시. iPad 단독 OAuth 미검증 |
| 별도 | 네이티브 LiDAR·기존 CAD Phase 00 | Mac/Xcode·실기기 및 실제 Compute 환경 검증 필요 |

수치 조작 UI, 외부 GLB/스캔 가져오기 UI, NURBS/Brep 자동 변환은 최신 제품 범위의 미구현 목록에 넣지 않는다. 아래 과거 '남은 작업'은 당시 기록으로만 해석한다.

이번 변경: 생성 시각(동률은 ID) 순으로 V001… 번호를 부여하고 라이브러리도 같은 순서로 표시한다. 이력 패널에서 부모와 직접 자식으로 이동하며 자식이 여러 개면 분기를 선택한다. 없는 과거 부모는 안내만 표시한다. 저장 스키마나 기존 버전은 변경하지 않는다. 번호는 기기 내 전체 목록의 표시 순번이며 영구 식별자는 기존 UUID다.

검증: TypeScript/Vite/PWA 로컬 빌드 `20261208011748953-ad1bb2`, Node 39개 및 Chrome 이력 E2E 2개 통과(11.1초). 두 분기 생성·재접속·양쪽 이동·원본 데이터 보존, UUID 순서와 다른 생성 시각 정렬, 없는 과거 부모를 검사했다. AI 응답은 fake_fixture다. 실제 AI·Rhino·iPad 수동 검증 미실시. Phase 00/full AI MVP BLOCKED 유지. Sites 배포 없음.

재현: `apps/web`에서 `npm run build:local`, `npm test`. Windows 예약 포트 범위 때문에 기본 4173 대신 `npm run preview -- --port 4317` 실행 후 PowerShell에서 `$env:PLAYWRIGHT_BASE_URL='http://127.0.0.1:4317'`, `npx playwright test e2e/history.spec.ts`. 기본 테스트 주소는 기존 4173을 유지한다.

## 2026-12-08 표면 음영·Rhino 마우스·큰 스케치 카드

[ADR 008](ADR/008-view-surface-mouse-sketch.md). 윤곽선 중첩 제거, crease normals, 동적 깊이 범위·coplanar offset. Rhino 우/중간 버튼 조작. 큰 썸네일+우측 상단 X, 중복 문구 제거. Node 39개 및 관련 브라우저 9개 시나리오 통과, 표면/썸네일 이미지 검토. 로컬 빌드 20261207152226048-8a9265. 원본 사용자 줄무늬 재현은 미확인; Rhino/iPad 수동 검증 미실시. 서버 재시작 없음. Phase 00/full AI MVP BLOCKED.

## 2026-12-08 더블클릭·자연어 수정·스케치 썸네일

[ADR 007](ADR/007-contextual-revision-focus.md): 개체 더블클릭 Zoom Selected/회전 중심, 빈 곳 더블클릭 이동, 선택 힌트와 전체 수정 범위 분리, 추가·삭제 수정, 스케치 썸네일, 음성 카드 제거. 로컬 빌드 20261207150657222-f99c94, Node 36개 및 관련 브라우저 11개 통과. 30→10 테스트는 fixture이며 실제 AI 재추론은 미실시. iPad 실기기/Rhino 수동 검증 미실시, Phase 00/full AI MVP BLOCKED. 로컬 서버 갱신, Sites 배포 없음.

## 2026-12-07 후속 검증 — 로그인·하단 입력·Rhino 8

[ADR 006](ADR/006-login-composer-rhino-export.md) 우선 적용. 최초 로그인, 하단 텍스트/음성/촬영/첨부/스케치, 로그인 완료 탭 자동 닫기, 설정 내부 업데이트 안내, 생성 진행/시간 표시 구현.
2점투시는 자유 높이 카메라/타겟과 렌즈 시프트 보정; 피킹 일치 검증. 내보내기는 Rhino 8 .3dm 메시, mm Z-up, 파일 공유/다운로드 대체 경로.

- 로컬 TypeScript/Vite/PWA 빌드 통과 (20261207145430821-b45801).
- Node 32개 통과. Rhino 실제 라이브러리로 버전 80 재읽기, 객체/정점/면/단위 검증. 2점투시 수직선·타겟 투영·피킹 수학 검증.
- 브라우저 15개 중 13개 최초 통과. 면 정렬 polar 제한과 스케치 중 업데이트 확인 버튼 회귀를 수정한 뒤 관련 앱/업데이트 8개 모두 재통과. Rhino 다운로드/공유 2개 포함, 공유 대상은 API test double이며 외부 전송 없음.
- 로컬 인증 브라우저 5개 통과: 성공 콜백 자동 닫기, 로그인 이동, 조직 정책 도움말, 세션 만료와 초안 보존, 서버 실패 시 차단. 실제 로그인 완료 자체는 테스트 계정이 아닌 UI fixture로 검증.
- 실제 로컬 공급자 메타데이터에서 Terra/Astra 요청 완료 확인. 이전 요청에는 단계별 시간 정보가 없어 속도 원인 단정 불가. 이번 변경 후 타이밍 기록 추가; 실제 복잡한 AI 형상 품질 검증은 미실시.
- 실제 Rhino 8 앱 수동 열기, 카카오톡/Gmail/Drive 기기 공유, 실제 음성 인식/마이크/iPad/LiDAR 미검증.
- 로컬 8789 서버만 갱신. 기존 Sites 배포와 공개 저장소 발행 없음. 서버 재시작으로 재로그인 필요.
- 원래 Phase 00 및 전체 AI MVP gate는 BLOCKED 유지.

## 이전 구현 기록

## 최신 UI — 하나의 요청과 메뉴

[ADR 005](ADR/005-unified-model-workspace.md). 생성/수정 입력 통합, 수치 UI 제거,
통합 메뉴, ISO/투시/2점투시·면 정렬, 라이브 뷰 위 스케치, 그리드 페이드 구현.
GLB 가져오기 및 샘플 선택 UI 제거, 내보내기 위 화살표 적용. 빈 작업에서 시작한다.
로컬 빌드·Node 28개·브라우저 11개·로컬 로그인 2개 통과. 실제 AI 계정 추론은 미검증.
기존 0.3.0 Sites는 갱신하지 않았고 현재 PC 로컬 시연판에 반영했다.

## 2026-12-07 추가 — 로컬 ChatGPT 로그인 시연판

[ADR 004](ADR/004-local-chatgpt-demo.md) · [이번 주 시연 절차](DEMO_THIS_WEEK.md).
PC loopback 서버와 ChatGPT OAuth, 사용자 모델 목록, SSE 추론 경로를 구현했다.
로그인 출처 오류 수정: HTML의 `no-referrer`가 폼 POST의 Origin을 null로 만드는 문제를
브라우저 버튼 클릭으로 재현했다. 정적 페이지 정책을 `same-origin`으로 변경했고
외부 출처 차단·콜백의 no-referrer는 유지했다. 실제 로그인 버튼의 OpenAI 인증 주소 이동
회귀 테스트를 추가했다. 실제 계정 인증·추론 성공을 의미하지 않는다.
Node 테스트 28개·로컬 브라우저 테스트 1개·빌드 통과. 실제 사용자 로그인과 생성은 대기 중이다.
기존 비공개 사이트에는 새 로그인을 배포하지 않았다. 오픈소스 공개 후보를 별도로 준비하며
기존 Git 이력·개인 키·Sites 설정은 공개하지 않는다. 전체 AI MVP/Phase 00은 BLOCKED 유지.


최종 정리: 2026-12-07. 사용자 변경에 따라 결과물은 **3D 메시와 GLB**다.
CAD는 신규 PWA 경로의 전제 조건이 아니다. 원래 CAD Phase 00 Gate와 전체 AI MVP는 계속 BLOCKED.

## 0.3.0 메시·AI 경로

배포 완료: [앱 열기](https://ideation-studio-pilot-k01.the-system-l-2135.chatgpt.site),
빌드 `20261207132619002-a3bfe1`, 비공개 사용자 1명 유지.
[배포 기록](TEST_REPORTS/mesh-030/deployment.json) · [검증 요약](TEST_REPORTS/mesh-030/summary.json) ·
[GLB 규격](TEST_REPORTS/mesh-030/glb-validation.json).
앱/서버 코드는 배포했으나 호스팅 API 키가 없어 AI 버튼의 실제 생성은 아직 사용할 수 없다.

- 별도 Web Worker의 메시 생성: 기본 입체 4종, 닫힌 윤곽 돌출, 대응 단면 연결, 회전체.
- 스케치·자연어·이미지·영상 첨부, 카메라 사진/영상 촬영, 영상 프레임 추출.
- 서버 Responses API → JSON 계획 검증 → 브라우저 메시 생성/검증 → 원본 비교/적용.
- 객체 ID·비선택 대상·이전 버전 보존, 원본 미디어/스케치/시점/이력의 IndexedDB 저장.
- GLB 내보내기와 제한된 GLB/스캔 가져오기. 새 UI에서 3DM 내보내기 제거.
- Sites Worker와 D1 호출 제한 구현. 초기 전체 20회, 동시 1회, 자동 재시도 없음.
- Swift/ARKit LiDAR 촬영·메시 미리보기·GLB Files 내보내기 소스와 XcodeGen 정의 추가.

### 실제 검증

| 검사 | 결과 |
|---|---|
| Node 단위/API/GLB 규격 테스트 | 22 passed |
| Chrome E2E | 15 passed, 약 1.1분 |
| 7종 형상 GLB 독립 검사 | 오류 0, 경고 0 |
| TypeScript·Vite·Worker build | 통과 |
| 실제 OpenAI 키 인증·모델 목록 | HTTP 200, gpt-6.1-terra 접근 확인 |
| 실제 생성 요청 | 2회 시도, credit_balance_exhausted / insufficient_quota로 실패 |
| 실제 AI 생성·수정 품질 | BLOCKED: API 크레딧 충전 필요 |
| 호스팅 OPENAI_API_KEY | 미등록: Sites가 지정한 OpenAI Developers 키 절차 대기 |
| iPad Safari/Pencil·네이티브 빌드/서명/LiDAR | NOT_VERIFIED: Mac/Xcode·실기기 검증 필요 |

E2E의 AI 응답은 명시적 fake_fixture이며 실제 AI 성공 증거가 아니다. 실제 메시 생성과
GLB 저장, 선택 수정, 실패 보존, 영상 추출, 카메라 권한 거부, 오프라인 수치 생성,
업데이트 보류/복원을 검사했다. 영상 참고 해석은 정밀 스캔 복원이 아니다.
테스트 영상은 회색 블록을 렌더한 자체 제작 VP9 파일이다.
현재 스캔 가져오기는 텍스처·외부 자산·압축·애니메이션 없는 삼각형 GLB에 한정한다.
보이는 범위/인덱스/법선 검사는 전체 표면의 기하학적 정확도 또는 닫힌 솔리드 보장이 아니다.

설계: [ADR 003](ADR/003-mesh-first-ai.md). 촬영 앱: [capture README](../apps/capture/README.md).

## 이전 0.2.0 기록

아래는 CAD 중심 초기 POC 및 이전 배포의 보존 기록이다. 신규 경로는 위 0.3.0 설명을 따른다.

## 현재 배포

- [앱 열기](https://ideation-studio-pilot-k01.the-system-l-2135.chatgpt.site)
- 앱 0.2.0 / 빌드 `20261207100453256-fed6ff` / Sites 배포 succeeded.
- 본인 계정만 허용. 대표님 계정은 이메일·초대 확인 대기. 외부 HTTPS 접속 가능.
- 최신 배포 식별자와 소스 SHA: [deployment.json](TEST_REPORTS/pwa-preview/deployment.json).
  이 SHA는 Sites 전용 저장소의 커밋이며 개발용 GitHub 저장소 커밋과 별개다.

## 구현 범위

| 영역 | 현재 동작 | 제한 |
|---|---|---|
| 화면 | 전체 화면 3D, 작은 반투명 플로팅 버튼·패널 | 실제 iPad/Pencil 미검증 |
| 최초 생성 | 너비·깊이·높이·매스 수·층별 회전으로 실제 box Brep 생성 | 자유 스케치·자연어 해석 미연결 |
| 수정 | 선택 객체/전체 높이·수평 회전·X/Y/Z 이동·배율 수정 | 수치 연산만 적용, Boolean/Loft 미지원 |
| 마크업 | 고정 시점 스케치와 글을 수정 의도로 연결 | AI 자동 형상 해석은 BLOCKED |
| 변경안 | 원본 비교·취소·적용, 부모/대상 ID·카메라·스케치 보존 | 적용 전 후보는 미발행 상태 |
| 저장·이력 | 새 버전으로 IndexedDB 저장, 재접속 복원, 부모 복귀 | 기기 로컬, 계정 간 동기화 없음 |
| 측정 | 표면 두 점 사이 3D 직선 거리(mm), 16px 내 꼭짓점 스냅 | 곡선 길이·치수 객체 아님 |
| 내보내기 | 현재 버전 3DM·GLB, 모델 화면 PNG | 파일 재가져오기 미지원 |
| 설치 | standalone manifest, apple-touch-icon, 첫 iPad 방문 안내 | Safari 공유 메뉴 단계 필요 |
| 업데이트 | 실행/복귀 시 확인, 자산 검증, 안전한 자동 적용·보류·재시도 | 최소 버전 강제 차단 미구현 |

초기 샘플 검토용 헤더·사이드바·메모 영역·설명문은 제거했다. 마크업은 독립 메모 저장이
아니라 모델을 발전시키는 수정 입력으로 다룬다. 스케치/텍스트와 수치 연산을 함께
보존하지만, 현재 수치 연산을 AI 해석 결과라고 표시하지 않는다.

## CAD 경로

### 브라우저

rhino3dm 8.17.0 WASM을 자체 호스팅하고 매 작업을 별도 Web Worker에서 실행한다.
45초 시간 제한과 입력 범위 검사가 있다. 새 3DM을 저장한 뒤 다시 읽어 유효한
솔리드인지 확인하고 그 CAD 정점에서 GLB를 파생한다. CAD는 mm/Z-up, GLB는 m/Y-up.

볼록 메시 생성은 compiler가 만든 직육면체와 검증된 볼록 평면 샘플 4개에만 사용한다.
임의 곡면·오목 CAD에 convex hull을 대신 적용하지 않는다. 실패 시 기존 모델 유지.
지원 범위의 생성·수정·내보내기는 외부 AI/Compute 서버를 호출하지 않는다.

### Python Phase 00

- Pydantic IR·validator, 기초 box/볼록 planar extrusion, 회전·이동·스케일.
- 실제 CAD에서 GLB 파생, 단위·축·ID·경계 검증, 검증 후 불변 버전 디렉터리 발행.
- OpenAI Responses 어댑터, 복수 PNG/JPEG 입력 보존, 명시적 Fake 어댑터 분리.
- Rhino.Compute Boolean/Loft/tessellation 어댑터. 실제 서버·라이선스·키는 미구성.
- CLI hard timeout, 오류/확인 질문/미지원 응답, 실패 시 이전 파일 해시 유지.

## 검증 기록

| 검증 | 결과 | 증거 |
|---|---|---|
| 최신 PWA E2E | 10 passed, 49.3s | 이전 작업의 실행 출력; 아래 추가 테스트와 별도 실행 |
| 선택 대상 격리 수정 E2E | 1 passed, 5.8s | [targeted-revision-test.json](TEST_REPORTS/pwa-preview/targeted-revision-test.json) |
| 업데이트 정책 | 6 passed | `apps/web/tests/update.test.mjs` 실행 |
| 브라우저 CAD 독립 검사 | 통과 | [browser-cad.json](TEST_REPORTS/pwa-preview/browser-cad.json) |
| 배포 자산 HTTP/무결성 | 28개, 실패 0 | [hosted-assets-020.json](TEST_REPORTS/pwa-preview/hosted-assets-020.json) |
| Python | 42 passed, 6 skipped | [pytest.xml](TEST_REPORTS/pytest.xml) |
| 기존 fixture GLB 규격 | 4개, 오류 0·경고 0 | [glb-validator.json](TEST_REPORTS/glb-validator.json) |
| 로컬 fixture | F01/F02/F04/F08 성공 | [phase00-fixtures.json](TEST_REPORTS/phase00-fixtures.json) |
| Rhino 수동 편집 | NOT_VERIFIED | [체크리스트](TEST_REPORTS/RHINO_MANUAL.md) |

브라우저 검사 범위: 전체 화면·플로팅 패널, 새 CAD 생성, 스케치 첨부 수정,
원본 비교/적용/이력 복원, 실패·취소 원본 보존, 측정, 좁은 화면·설치 안내,
오프라인 생성, 자동 업데이트와 초안 보존, 손상 업데이트 거부, 다중 창·마크업 보류.
독립 Python 검사로 4m→6m 높이 변경과 선택 매스만 X 1000mm 이동, 비선택 객체 보존,
유효 솔리드·mm 단위·안정적 ID·CAD/GLB 정점 일치를 확인했다.

`pwa-preview/results.json`은 초기 샘플 프리뷰 테스트의 보존 기록이며 최신 UI 결과가
아니다. 최신 스크린샷은 [전체 화면](TEST_REPORTS/pwa-preview/studio-ipad.png),
[수정 패널](TEST_REPORTS/pwa-preview/floating-revision.png),
[측정](TEST_REPORTS/pwa-preview/measurement.png),
[모바일](TEST_REPORTS/pwa-preview/studio-mobile.png)에 있다.
모두 Windows Chrome 검증이며 실제 iPad Safari 검증을 대체하지 않는다.

## 남은 작업

1. 승인된 API 프로젝트·서버 측 키·모델을 연결해 최초 스케치/자연어 생성과 수정 검증.
   API 프로젝트 보유 여부 확인을 요청했으며 비밀값은 채팅/클라이언트에 넣지 않는다.
2. 승인된 Rhino.Compute 환경에서 Boolean/Loft·실제 메시·실패 사례를 검증하여 Gate 해소.
   곡면·오목 형상, 전체 표면 동등성, Rhino 수동 편집을 별도로 확인한다.
3. 대표님 계정 접근 허용 및 실제 iPad 설치·인증 지속·Pencil·내보내기·업데이트 검증.
4. 두 계정의 프로젝트/파일 동기화, 서버 저장·작업 큐·비용 한도·백업.
5. 음성·영상 입력, 임의 CAD 가져오기, 고급 수정과 공유 기능.

Python 파일 버전과 브라우저 로컬 버전은 각각의 저장 경로다. OS 수준 불변성,
SaaS 격리·동시 편집·기기 간 백업을 보장하지 않는다. CLI 강제 중단 후 남는
`.pending-*` 정리도 후속 작업이다.

재현 명령은 [루트 README](../README.md), 앱 운영은 [PWA 안내](PWA_PREVIEW.md),
설계 결정은 [ADR 001](ADR/001-phase00-geometry.md)·[ADR 002](ADR/002-ipad-delivery.md),
비용 전제는 [비용 검토](COSTS.md)를 참고한다. 원본 [개발 명세](DEVELOPMENT_SPEC.md)는
목표 요구사항이며 그 안의 모든 기능이 현재 구현됐다는 뜻은 아니다.

## 2026-12-10 hosted visual references and controls

Hosted build 20261210065050657-15d354 and the Supabase ideastage function were deployed. The company catalog offers four verified model IDs. New media retains compressed reference frames in device-local version history. Revision requests follow their parent chain and send up to 12 frames. Multi-view markups retain strokes and camera settings. The visual modeling guide is sent with image requests and the compiler supports raised panel-line geometry. Finish controls include opacity, roughness and IOR.

Validation included TypeScript and Vite builds, 49 unit tests, four Chromium fixture workflows on the built client including video revision after reload, and the public version endpoint. The Vite development server encountered a Rhino public-module import issue during the export workflow. The same workflow passed on the built client. Physical iPad interaction, signed-in production inference and geometric accuracy against the user's product video were not measured.

## 2026-12-10 Sketch viewpoint, outlines and chat projects

Published build 20261210071416741-54d5dd and updated the Supabase ideastage function. The client associates newly submitted sketch images with camera parameters, aspect and stroke colors. Display-only edges use shared topology and facing tests. Account-scoped browser storage holds project membership, order and display titles. Desktop composer accepts dropped media.

Verified the public build ID. Company API smoke test with GPT-6.2 Astra generated and compiled 48 Villa Savoye mesh parts including pilotis, entrance, window bands, terrace and ramp. Accuracy against surveyed drawings and physical iPad behavior remain unmeasured.

## 2026-12-10 ideastage materials and automatic version publishing

The client automatically publishes validated revisions, keeps old versions, and supports uniform scale as a new version. The camera, lighting and material dialogs are separate. Models under 1.75 m tall hide the scale figure. New optical controls separate refraction clarity from reflection roughness. AI finish records and actual reasoning effort travel through the model API. Visual inputs use up to 1600 px and up to twelve video frames.

Verified 51 unit tests and ten Chromium workflows across the client, mesh and view-panel suites. A real Astra image request at default high effort returned separate glass and metal settings, including a glass plate with IOR 1.52 and opacity 0.12. Production release build 20261210073457925-c9f7f1. Physical iPad palm rejection, visual accuracy against surveyed geometry and optical accuracy against measured materials remain unverified.

## 2026-12-10 CAD views, project gestures and material mapping

Published build 20261210074345232-7cc189 with a six-face view cube, orthographic edge and corner snaps, split camera controls, spectrum picker and procedural 128px material maps shared across objects. Color reference requests now include nine measured dominant regional colors per image. Chat deletion removes the item from the local list while retaining saved model versions. Removing a project ungroups its chats.

Verified 51 unit tests and seven Chromium workflows including project drops, simulated touch swipe, material controls and the camera coordinates after a cube edge click. Physical iPad gestures, real-world color accuracy and Rhino texture-map transfer were not tested. Material maps are viewer-only.

## 2026-12-10 request diagnostics and generation estimates

Hosted build 20261210075034468-62cd27 distinguishes provider timeout, output exhaustion, incomplete response, refusal, rate limiting, permission and invalid plan failures. API wait budget increased from 120 to 140 seconds, browser deadline from 130 to 155 seconds. Historical generic failures cannot be attributed from their UI message alone. The initial UI displays heuristic ranges, transitioning after three local successful timings for the same model, reasoning effort and reference-count bucket. No prompts or images are retained for estimates. Changed fold and settings icons. Validated 52 unit tests and four Chromium workflows. The previously reported individual request was not reproduced.

## 2026-12-10 Cancellable ten-minute generation

Hosted build 20261210075816263-d39981 submits company requests in OpenAI background mode and polls using short authenticated Edge calls. A signed job ticket binds revision scope, response ID and account. Stop and the ten-minute open-session deadline request provider cancellation. The client checks cancellation before publishing a new version. Background responses require temporary provider storage; the client requests deletion after receiving the result or cancelling. The job ticket is not persisted across a page close or reload; automatic resume and unattended server-side cleanup after disconnect are not implemented.

Validation: 54 unit tests including elapsed-time simulation at 599 and 601 seconds and cross-account rejection. Chromium stop test confirmed preserved input and no new model version. A real company Astra request entered queued state, returned cancelled on POST cancel and accepted DELETE. No real ten-minute model or physical iPad run was performed.

## 2026-12-10 Local turntable outer-envelope reconstruction

Build 20261210082039858-82b4ea adds a device-local turntable path for a fixed camera, plain background and one steady revolution. It extracts 32 low-resolution outlines, registers the lower support, estimates camera elevation by silhouette overlap, carves an occupancy field and extracts a welded mesh. Unsupported masks fail explicitly. Height is normalized to one metre unless entered. It does not measure hidden surfaces, concavities, optical materials or absolute scale. Camera motion and non-uniform rotation violate the approximation. The diagnostic overlap uses calibration views and is not a metrology accuracy score.

The supplied 1080-square 40.34-second video produced a 7,796-triangle mesh and approx. 0.71 calibration silhouette IoU. A normal Chrome upload generated and saved a version with zero AI requests; forcing SwiftShader prevented this MP4 from decoding on the test machine. A separate manually fitted twelve-part Rhino comparison model and source-derived artifacts stayed in the ignored local workspace; they were not deployed. Cross-subject generalization and physical accuracy remain unverified.

AI requests receive estimated outline proportions, deduplicated reference frames and architecture / industrial / natural guidance. Confirmed 55 unit tests across runs and eleven browser workflows including orbit and zoom after a top-view snap. Install icons use content-hashed paths. Refresh of a previously installed iPad home-screen icon was not physically verified.
2026-12-10 · Hosted PWA 20261210082837627-16ca61 and model endpoint deployed. Reference video selected 19 RGB images locally. 55 unit tests and 5 Chromium view-panel scenarios passed. Physical iPad Pencil, keyboard and two-touch interaction and paid live inference remain unverified.
2026-12-10 · Release 20261210084251261-8e4d4a. Removed app output cap, added one bounded recovery attempt, sketch thumbnails, completion feedback and unlocked generation-time navigation. 55 unit and 6 Chromium fixture tests passed. Physical iPad and live provider limit recovery unverified.
2026-12-10 · Hosted PWA 20261210084739688-f96cb5. Install title idea stage; project folders, nested chat rows and persistent pin ordering. Three Chromium sidebar tests passed. iPad home-screen installation not physically verified.
2026-12-10 · Release 20261210085455644-1a9fd6. Per-chat in-session jobs, independent stop and unread state, light/dark display, camera icons and BYX GRID Bold outlined wordmark. 55 unit and 4 Chromium sidebar tests passed, including two simultaneous fixture requests. Paid concurrency and physical iPad installation unverified.
2026-12-10 · Release 20261210090029466-5a0cf0. Downloaded browser fixture opened by installed Rhino 8 RhinoDoc.OpenHeadless: Millimeters, 1 valid mesh, 12 faces. Two Rhino round-trip tests and two export browser tests passed, along with seven viewport/history tests. OS share mocked; intermittent iPad tap symptoms not physically reproduced.
2026-12-10 · Latest delivery decision supersedes mesh-only Rhino export. Default .3dm uses editable Breps from authored recipes and ruled patches for lofts; objects without recipes retain their meshes. Native Rhino 8 opened the browser download as one valid closed 6-face Brep in mm with a valid NURBS face conversion. Rotated cylinder edge verified circular. 56 unit tests and 2 export browser tests passed; external app targets not exercised on iPad.
2026-12-10 · Release 20261210091858422-8a7b81. Preserve model settings and geometry, reuse uploaded frame palettes, skip history reads for versions with no reference frames, avoid duplicate validation and transfer GLB buffer. 20-sphere benchmark median 21.1 to 13.7 ms, identical GLB and bounds SHA256; supplied video retained 19 frames, 7820 triangles and silhouette agreement 0.703042. 56 unit and 7 browser tests passed. Paid end-to-end latency not measured.
2026-12-10 · Production model endpoint supports exact component instances. Repeated geometry in revision context is represented by an explicit template reference. Media guidance preserves exceptions. All 57 tests passed; 12 repeated lofts with distinct placements and finish overrides produced identical GLB bytes with a plan below 40 percent of the full JSON byte length. Live provider latency unmeasured.
2026-12-10 · Release 20261210092837303-4b6beb and production Edge Function remove app generation deadlines. Scoped owner-bound job handles no longer expire on newly issued jobs; manual cancellation retained, transient polling failures retry. 57 tests passed including simulated 601 seconds and more than 24 hours. Live multi-hour inference not tested.
2026-12-10 · Release 20261210094315462-c23755. No lifetime app request cap or global pending lock. Production SQL transaction admitted two overlapping reservations beyond 20 and rejected the repeated ID, then rolled back. Per-stage observer timings and total duration, developer-only 30-day median/P90 view ideastage_stage_latency, account-scoped explicitly approved exact-input model replay. No raw references in memory tables. 57 unit and 4 Chromium chat tests passed. Paid concurrent inference and cross-device authenticated memory replay not exercised.
2026-12-10 · Camera panel release 20261210095046106-b4c1e9: five sketch-derived icons with persistent Korean labels. Seven Playwright tests passed. At 768px browser width all five labels fit and button heights measured 56px.
2026-12-10 · Release 20261210100306414-2b3ea0. Deterministic storey/bay facade with actual openings, frames and per-storey void/solid exceptions. Same geometry source for web meshes and named editable Rhino parts. Manual image overlay and explicit approved correction reuse. 59 unit tests (ten synthetic layouts, 3rd-floor edit and 480-part Rhino roundtrip) and 9 Chromium regression tests passed. Paid GPT-6.2 Astra high, single trial per input: text facade 8 s and synthetic front elevation 20 s, both 57 framed openings. Measured API request through mesh generation. No photographic ten-building benchmark, Meshy head-to-head or separate early mass preview validated.

2026-12-10 · PWA build 20261210102029973-0ff3ee and Supabase function. Added parametric stair flights, structural grids (columns, orthogonal beams and walls, slabs), stepped masses and rounded industrial sections. A glue-gun parameter recipe constructs separate housing, grip, nozzle, feed collar, trigger and optional vents and stand. Hosted named-building reconstruction has image/text web search for exterior, plan and section evidence, source links per generated version and source checks in synchronous and background jobs. 62 Node tests and 9 Chromium viewport/export cases passed. Rhino archive member counts were checked with rhino3dm. Paid GPT-6.2 Astra medium trials using synthetic text requests: a 16 cm glue gun produced 14 parts in 7 s; Villa Savoye produced a sourced synchronous plan in 83 s, one background plan failed geometry validation after 149 s, and another produced 39 objects and 24 source links in 103 s. Provider timings are individual trials. Photo/plan/section alignment accuracy, physical measurements, cross-building generalization and physical iPad interaction are unverified.
2026-12-10 · PWA 20261210102950703-375d73. Video attachment labels omit sampled frame counts. Reference comparison uses previous/next scene controls. Two Chromium tests passed covering upload, submission, reload, reuse in a revision, and the count-free comparison UI.
2026-12-10 · Hosted PWA 20261210124138960-6cad89. Account-scoped sync uploads existing local versions, drafts, sketches, reference media, project structure and finishes. It restores records on another device and retries pending work. 62 unit tests and TypeScript passed. Independent Chrome profiles with fixture transport verified migration of a v1 draft and image, rendering the model and its reference on the second profile, bidirectional folder edits and account separation. Production SQL rollback checks verified atomic multipart publication, stale-write handling and account boundaries. Physical iPad and an employee Google-account round trip remain unverified.
2026-12-10 · Build 20261210130557818-65e8df. Named glue guns with visual references use independent observed axes and cross sections, indexed silhouette edges and a new visual cache key. A paid low-effort Astra trial on the supplied reference MP4 produced 13 parts including a round foot, upright grip, cylindrical housing and smoked tip. Submillimetre collars initially failed validation and now pass. Qualitative comparison only. Removed the manual camera overlay. Workspace sync transfers folder structure before models, isolates item failures, offers manual retry and uses a cancellable timeout compatible with older browsers. Production contains uploaded workspace records. Tested Chrome to Windows WebKit with iPad emulation and fixture transport, including a failing model record. 64 Node tests and two Chromium media tests passed. Native ARKit source adds optional metric crop, vertex welding, face cleanup, crease-aware bounded smoothing and GLB normals. Xcode signing, physical iPad capture and physical cross-device sync remain unverified.

2026-12-10 · Hosted release 20261210131849493-707196. Verified the public version, HTML entry point and JavaScript asset on corearc.kr/ideastage. Material edits require a selected object. Undo and redo retain per-object changes on the editing device and group continuous slider changes. The renderer applies stored finishes before the first frame and blends translucent surfaces with the scene. A two-part Chromium fixture verified blue foreground, red background at full transparency, undo, redo and reload using rendered pixel samples. The right-side toolbar indicates its open panel. Sidebar names support press-and-hold reordering, swipe-to-delete and an in-app rename dialog. The export menu retains Rhino file sharing and download. Browser checks passed for rendering, sidebar navigation and both export paths. Chrome and iPad-emulated WebKit restored a saved session without mounting a login card and exchanged project edits using fixture transport. Physical iPad gestures are unverified.

2026-12-10 · Release 20261210134009970-6aa92a. Deployed the hosted PWA and Supabase modeling function. Revision context follows only the selected parent chain. It pairs earlier sketch images with their original instruction, camera, aspect and stroke colors. An unanswered clarification retains the request and compact attachments in a synced, account-scoped note. Its answer and earlier exchanges follow the resulting model version. The planner proceeds with reasonable assumptions when it can make a useful model and asks one focused question only when blocked. The request budget keeps the first and latest exchanges (up to twelve) and considers the latest eight reference-bearing versions. Browser speech endpointing, final-result handling and a short inactivity fallback insert the transcript once and leave it editable. Unit tests passed (64). Four Chromium regression scenarios passed using recognition and geometry test doubles, including reload and independent chats. One actual GPT-6.2 Astra low-effort trial used prior conversation instructions to change only the east wing to 6 m, with zero clarification questions. Real speech recognition on physical iPad hardware remains untested.

2026-12-10 · Release 20261210140120168-afc86c. The last user message carries the active edit separately from geometry and references. Completed history, unanswered exchanges and the origin of each reference image are distinguished. The planner identifies whether a turn continues a pending request; an unrelated edit no longer inherits an unanswered request's sketch instructions as its own. A live Astra low-effort test moved only the west wing by 2 m while a prior entrance question remained unanswered. Two browser scenarios covered both an independent edit and a genuine sketch follow-up after reload.
Production storage was checked by decompressing the requested account's saved versions in memory, verifying GLB headers and lengths and resolving same-owner parent and request IDs. The migration in supabase/model-records.sql records prospective response kinds and indexes request and parent metadata atomically when the final version part is published. Existing verified relationships were backfilled without rewriting geometry. An incomplete multipart upload and its final publication were exercised in a rolled-back production transaction. Historical completed responses without a corresponding version cannot be classified retrospectively. All 65 Node tests passed, as did the hosted Chrome/WebKit workspace fixture.

2026-12-10 · Hosted PWA 20261210142857367-729bfb and Supabase function. The account-scoped workspace manifest includes compact version and draft titles, timestamps and project layout. The first list response can populate the sidebar before background note and model payloads finish. Opening a chat requests its model and notes directly and shares in-flight reads with the background sync. Model revisions restore missing ancestors before assembling AI context. Older unindexed rows retain their download fallback. Existing archives for the affected account were indexed using their actual contents with stamp-checked updates. The database transaction test verified partial uploads stay invisible, metadata is committed on completion and a newer legacy write invalidates stale metadata. 65 Node tests passed; an empty iPad-emulated WebKit profile restored the list, opened a model while another note download was held, and synced folder edits with Chrome using fixture transport. Physical iPad launch timing remains unmeasured.

## 2026-12-11 · Sketch massing and project feedback (development build)

A single closed freehand floor plan can be extruded in the mesh worker with explicit assumed dimensions. Simple absolute height revisions of that mass preserve the editable extrusion and publish a new version locally. Ordinary AI requests retain the original sketch and can use its scale-free outline. Project settings store architect-approved feedback scoped to the project and account. The planner receives the current instruction separately.

Verified 68 Node tests, TypeScript and a Vite client build. Chrome covered draw, publish, reload, local height revision, subsequent AI revision using a test double, project feedback and isolation from an ungrouped chat. Two live Astra low-effort requests both preserved the synthetic L-plan and the project height. Measurements, scope and next evaluation gates are in [the sketch strategy](ARCHITECTURAL_SKETCH_STRATEGY.md). Physical iPad performance, production deployment of this change and quality across architect-authored sketches remain unverified.

## 2026-12-11 · Post-generation model review (development build)

Chat history accepts an optional note tied to the selected version. A revision sends that version’s note as scoped context alongside the latest instruction. The Markdown download follows parent links and groups requests, visual reference types, generated summaries, object additions/removals or bounding-box changes, and architect feedback by version. Project-wide criteria remain explicitly curated. Chrome verified save, reload, the next request payload, and the downloaded Markdown using a model test double. All three history workflows and 68 Node tests passed. Production rollout, live clarification frequency and physical iPad file handling were not tested.

## 2026-12-11 · Multi-stroke floor-plan outline (development build)

Separate pen strokes can form one closed footprint in any drawing order or direction. Each endpoint needs one match within 4% of the drawing span, and all strokes must belong to one loop. The model retains the original strokes. Nested or disjoint loops, branches and self-crossings stay available for ordinary sketch submission. The composer keeps the canvas in place after the first stroke.

All 70 Node tests, TypeScript and the Vite client build passed. Four Chrome scenarios passed, including drawing a three-stroke recessed plan, reloading, changing its height locally and supplying the original outline for a later revision using fixture transport. Courtyard and detached-building generation from multiple outlines, physical iPad input and production rollout remain pending.

## 2026-12-11 · Architectural sketch and built-work evidence (development build)

Indexed 4,379 public gallery records across 174 project pages in three foundations. Viewed and annotated 38 same-project sketch/photograph pairs, including one construction-stage comparison. The paired sample covers 15 Piano and 23 Aalto projects. The Le Corbusier holdings were indexed only. The [research report](research/architectural-references/README.md) lists all pairs, comparison limits and collection criteria. Only metadata and review notes enter the repository.

The architecture image guide now relates drawings by projection and scale, distinguishes sight and sunlight diagrams from members, and checks openings and phase. For an explicit comparison or reconstruction of a reviewed building, the server supplies bounded catalogue leads. Actual retrieved sources are still required. All 38 Korean catalogue labels resolved to the recorded sketch and comparison IDs. 72 Node tests, TypeScript, server bundling and the two offline silhouette scoring checks passed. The live baseline/candidate evaluation returned no models; the local provider credential check returned HTTP 401 invalid_api_key. Geometric quality gains, physical iPad behaviour and rollout remain unverified.
