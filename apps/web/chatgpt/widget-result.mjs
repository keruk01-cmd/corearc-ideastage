// A restored card may carry the original MCP result inside ChatGPT's
// toolResponseMetadata. Keep the bytes, digest and encoding from one result.
export function widgetResult(host,expectedId){
  const output=host?.toolOutput,metadata=host?.toolResponseMetadata
  const direct=output?.structuredContent??output
  const fileId=expectedId||host?.toolInput?.file?.file_id||direct?.fileId
  const matches=data=>!fileId||!data?.fileId||data.fileId===fileId
  let data=matches(direct)?direct:undefined,meta
  for(const envelope of [metadata?.mcp_tool_result,metadata?.call_tool_result,metadata,output]){
    if(!envelope)continue
    const result=envelope.result??envelope
    const details=result.structuredContent
    if(!matches(details)||!matches(result)||data?.fileId&&details?.fileId&&data.fileId!==details.fileId)continue
    const candidate=result._meta??result
    if(!candidate.fileBytes&&!candidate.relayTicket)continue
    if(!meta||!meta.fileBytes&&candidate.fileBytes){
      data=details??data
      meta=candidate
    }
  }
  return {data,meta}
}
