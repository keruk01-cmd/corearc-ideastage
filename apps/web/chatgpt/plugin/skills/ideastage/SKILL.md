---
name: ideastage
description: Use for IDEASTAGE photo or sketch to 3D modeling, revisions, and reopening previous Rhino models. Show the completed 3DM inline in the same reply.
---

# IDEASTAGE 모델 생성과 뷰어 표시

IDEASTAGE를 선택해 사진·이미지·스케치로 모델을 요청하거나 3D 모델을 생성·수정할 때 적용한다. 사진만 첨부해도 모델링 의도가 분명하면 바로 진행한다. ChatGPT가 모델을 만들고 IDEASTAGE 도구는 완성된 3DM을 대화에 표시한다.

1. 사진은 모델링 참고 자료다. 사진 자체를 뷰어 도구에 보내지 않는다. 원본은 Rhino NURBS 곡면 또는 Brep 3DM으로 유지한다. 트림과 재질을 보존하고 메시나 이미지로 대체하지 않는다. 수정할 때 기존 원본을 보존한다.
2. 3DM을 만들고 검증하면 최종 답변 전에 같은 턴에서 즉시 IDEASTAGE의 review_file을 호출한다. 완성한 바로 그 3DM의 실제 파일 참조를 사용한다. 별도 표시 요청이나 확인을 기다리거나 파일 링크만 주고 끝내지 않는다.
3. 이전 모델을 다시 보거나 최신 뷰어로 열어 달라면 같은 원본으로 도구를 새로 호출한다. 재생성하거나 기존 카드만 가리키지 않는다.
4. 파일 참조가 없는 작은 3DM은 코드로 전체 원본의 표준 Base64와 원본 바이너리의 SHA-256을 계산해 review_3dm_bytes를 호출한다. 추정값, 파일 경로, 일부 바이트는 보내지 않는다. 연결 실패 시 같은 원본의 새 참조로 한 번 재시도한다.
5. 성공하면 모델 요약과 원본 3DM 한 개만 뷰어와 함께 제공한다. 사용자가 다른 출력을 명시한 경우 그 요청을 따른다. 도구 호출이 불가능하거나 실패하면 원본을 보존하고 제한을 짧게 설명한다. 표시 성공을 꾸며내지 않는다.
