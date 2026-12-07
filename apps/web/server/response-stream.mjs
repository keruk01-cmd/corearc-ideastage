// The ChatGPT plan route requires SSE and a terminal response.completed event.
export async function completedResponse(response,onProgress=()=>{}) {
  const reader = response.body?.getReader();
  if (!reader) throw Error('provider');
  const decoder = new TextDecoder();
  let buffer = '', bytes = 0, characters=0,lastProgress=0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 4 * 1024 * 1024) throw Error('provider');
      buffer += decoder.decode(value, {stream: true});
      let boundary;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
        if (!data || data === '[DONE]') continue;
        const event = JSON.parse(data);
        if (['error', 'response.failed', 'response.incomplete'].includes(event.type)) throw Error('provider');
        if(event.type==='response.output_text.delta'&&typeof event.delta==='string'){characters+=event.delta.length;if(Date.now()-lastProgress>400){lastProgress=Date.now();onProgress({phase:'receiving',characters});}}
        if (event.type === 'response.completed'){if(event.response?.status!=='completed')throw Error('provider');onProgress({phase:'validating',characters});return event.response;}
      }
    }
    throw Error('provider');
  } finally { await reader.cancel().catch(() => {}); }
}
