---
name: ideastage
description: Display completed 3D work inline for rotation and sketching after creation or revision, without changing how the model is made.
---

# IDEASTAGE 원본 검토

모델링 방법, 형상, 정밀도, 재질과 원본 형식은 뷰어와 독립적으로 결정한다. IDEASTAGE 사용 시 모델을 완성하거나 수정한 같은 답변에서 바로 대화 안에 표시한다. 미리보기는 이 뷰어 자체를 사용한다. 별도 이미지를 생성하지 않는다. OBJ를 보낼 때는 원본과 같은 usemtl 이름에 대응하는 MTL 본문을 mtl로 보내고 원본 부재와 색상을 유지한다. 원본은 사용자가 받을 수 있도록 별도로 유지한다.

전달 가능한 실제 3DM, OBJ, STL 파일 참조가 있으면 review_file에 넣는다. 생성한 파일이 작업 환경에만 있거나 파일 참조를 전달할 수 없으면 완성된 동일 형상에서 OBJ 표시 사본을 추출해 review_preview에 실제 OBJ 텍스트를 전달한다. 표시 사본은 mm Z-up으로 내보내며 원본 부재별 o/g, usemtl을 유지하고 OBJ 주석에 # newmtl 이름과 # Kd r g b(0~1)를 각 줄에 넣거나 정점 RGB를 보존한다. 경로나 빈 인자를 보내지 않는다. 별도 파일 선택이나 웹 뷰어 접속을 요구하지 않는다. 형상을 임의로 단순화하거나 대체하지 않는다. 전달이 실패하면 그 이유를 알린다. 스케치 수정 요청은 원본을 보존하고 별도 버전으로 처리한다.
