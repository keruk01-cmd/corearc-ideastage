export const inlineLimit=2000000
// Only these fixed messages may be shown. Never interpolate URLs, IDs or exception text.
const messages={
  T01:'ChatGPT에서 3DM 다운로드 주소를 받지 못했습니다.',
  T02:'ChatGPT에서 다운로드 주소를 갱신하지 못했습니다.',
  T03:'허용된 3DM 다운로드 주소가 아닙니다.',
  T04:'3DM 링크가 만료됐거나 파일에 접근할 수 없습니다.',
  T05:'3DM 다운로드가 차단됐거나 연결이 끊겼습니다.',
  T06:'원본 파일을 기다리다 시간이 초과됐습니다.',
  T07:'원본 데이터가 불완전하거나 검증값이 일치하지 않습니다.',
  T08:'ChatGPT에서 모델 정보가 도착하지 않았습니다.',
  T09:'이전 미리보기에는 원본 3DM이 없습니다.',
  T10:'ChatGPT에서 모델 본문을 받지 못했습니다.',
  T11:'임시 연결이 만료됐거나 이전 연결을 찾을 수 없습니다.',
  T12:'중계 서버에서 원본을 끝까지 받지 못했습니다.',
  T13:'ChatGPT의 다운로드 주소 응답이 지연되고 있습니다.',
  T14:'ChatGPT가 다운로드 주소를 비워 두었습니다.',
  S01:'기기에서 원본을 처리할 메모리를 확보하지 못했습니다.',
  S02:'압축한 원본도 중계 한도를 넘었고 직접 다운로드할 수 없습니다.',
  S03:'직접 전송 데이터가 한도를 넘었습니다. 원본 파일 참조가 필요합니다.',
  M01:'3DM 원본을 읽을 수 없습니다. 파일 형식이나 손상 여부를 확인해 주세요.',
  M02:'메시 객체가 포함된 3DM입니다. NURBS 곡면 또는 Brep만 지원합니다.',
  M03:'지원하지 않는 객체가 있습니다. NURBS 곡면 또는 Brep으로만 구성된 원본 3DM이 필요합니다.',
  M04:'유효하지 않은 곡면이나 Brep이 있습니다.',
  M05:'이 파일에 표시할 수 있는 형상이 없습니다.',
  V01:'Rhino 파일 읽기 모듈을 시작하지 못했습니다.',
  V02:'뷰어가 곡면이나 재질을 처리하지 못했습니다.',
  V03:'뷰어가 3D 화면을 시작하지 못했습니다. WebGL을 확인해 주세요.',
  V04:'3D 화면 연결이 끊겼습니다. 복구를 기다리고 있습니다.',
  V05:'이 환경에서는 압축한 원본을 복원할 수 없습니다.',
  V06:'뷰어가 원본 검증 기능을 시작하지 못했습니다.'
}
const categories={T:'파일 연결',S:'용량',M:'모델',V:'뷰어'}
export const known=code=>typeof code==='string'&&Object.hasOwn(messages,code)
export class ReviewError extends Error{
  constructor(code){
    if(!known(code))code='T07'
    super(`[${code}] ${categories[code[0]]} · ${messages[code]}`)
    this.code=code
  }
}
export function fail(code){throw new ReviewError(code)}
export async function digest(bytes){
  try{
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
    return Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')
  }catch{fail('V06')}
}
