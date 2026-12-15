---
name: ideastage
description: Open original Rhino NURBS and Brep 3DM files inline for sketching and material review.
---

# IDEASTAGE 원본 3DM 검토

모델 생성과 수정은 ChatGPT가 독립적으로 진행한다. 완성 파일은 Rhino NURBS 곡면 또는 Brep으로만 구성한 3DM으로 유지한다. 부재와 재질, 트림, 개구부를 보존한다. 화면용 렌더 캐시는 원본 곡면에 종속된 데이터로만 허용한다. 독립 메시 객체, 면마다 메시를 평면으로 변환한 대체 형상, OBJ·STL 사본이나 별도 생성 이미지로 대체하지 않는다.

완성 결과는 원본 3DM 한 개와 대화 안의 IDEASTAGE 뷰어만 제공한다. 별도 CAD(DWG, DXF, STEP), GLB, USDZ, 렌더 이미지 파일을 만들거나 링크로 나열하지 않는다. 완성한 같은 답변에서 IDEASTAGE를 호출한다. 실제 파일 참조가 있으면 `review_file`에 전달한다. 참조가 없는 작은 파일은 코드로 원본 3DM 전체를 표준 Base64로 인코딩하고 인코딩 전 바이너리의 SHA-256을 구해 `review_3dm_bytes`에 전달한다. 경로, 추정한 문자열, 일부 바이트를 보내지 않는다.

원본 전달이 불가능하면 제한을 설명하고 원본 파일을 보존한다. 파일 선택을 요구하거나 뷰어가 열렸다고 단정하지 않는다. 첨부한 스케치와 사용자의 채팅을 함께 참고해 별도 버전으로 수정한다.
