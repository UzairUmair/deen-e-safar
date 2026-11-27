export type AIStreamEvent = {event:string;data:Record<string,unknown>};
export async function readAIStream<T>(response:Response,onEvent:(event:AIStreamEvent)=>void):Promise<{data:T}> {
  if(!response.body)throw new Error('The answer stream is unavailable.');
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let pending='',result:{data:T}|null=null;
  try{
    while(true){
      const chunk=await reader.read();
      pending+=decoder.decode(chunk.value,{stream:!chunk.done}).replace(/\r\n/g,'\n');
      if(pending.length>1000000)throw new Error('The answer stream exceeded its size limit.');
      let boundary;
      while((boundary=pending.indexOf('\n\n'))>=0){
        const block=pending.slice(0,boundary);pending=pending.slice(boundary+2);
        const lines=block.split('\n'),event=lines.find(line=>line.startsWith('event:'))?.slice(6).trim();
        if(!event)continue;
        const raw=lines.filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trim()).join('\n');
        const data=JSON.parse(raw) as Record<string,unknown>;
        if(!data||typeof data!=='object')throw new Error('Invalid answer stream.');
        if(event==='error')throw Object.assign(new Error(typeof data.message==='string'?data.message:'The answer could not be completed.'),{code:data.code});
        if(event==='done'){
          if(!('data' in data))throw new Error('Invalid completion event.');
          result={data:data.data as T};
        }else if(result)throw new Error('Unexpected event after completion.');
        onEvent({event,data});
      }
      if(chunk.done)break;
    }
    if(!result)throw new Error('The answer stream was interrupted. Please retry.');
    return result;
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
