# Rhino 실제 편집 검증 — 미실행

Rhino가 설치된 경로는 발견했으나 사용 가능한 라이선스·사용자 세션을 확인하지 않았다.
자동 테스트의 IsValid/IsSolid와 실제 Rhino 편집 가능성은 구분한다.

- [ ] Rhino 버전, OS, 라이선스 상태, 검사자, 일시 기록
- [ ] F01 model.3dm 열기: units mm, 12000 × 12000 × 4000 mm
- [ ] What/Check로 Brep/solid 확인, 삼각면 MeshToNURB가 아님을 확인
- [ ] 객체 선택·이동·면 편집 후 별도 사본 저장/재열기
- [ ] F02 세 매스와 회전 pivot·층 높이, Name/Layer/object_id 확인
- [ ] F04 경사 지붕의 낮은 끝 4000 / 높은 끝 6000, extrusion 깊이 8000 확인
- [ ] F03 중정 및 F09 내부 보이드: Boolean 결과 유효성·부피·절단면 확인
- [ ] F05 순서 있는 3단면 Loft, open/closed 의미와 실제 결과 일치 확인
- [ ] F08 master와 export 비교: 배율 2, 이동량 world 1500 mm, 중복 scale 없음
- [ ] GLB와 Rhino 정면/평면/사시 비교, 기준점/경계/면 누락 확인
- [ ] 실패 입력 후 기존 성공 버전 원본과 해시가 동일함 확인

각 검사에 파일 해시·스크린샷·실제 편집 결과를 첨부한다. 체크 완료 전 Phase 00
전체 Gate는 통과로 표시하지 않는다.
