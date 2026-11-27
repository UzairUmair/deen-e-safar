import {describe,it,expect} from 'vitest';
import {readAIStream} from '../../app/services/ai/readStream';
const response=(chunks:string[])=>new Response(new ReadableStream({start(controller){for(const text of chunks)controller.enqueue(new TextEncoder().encode(text));controller.close();}}),{headers:{'content-type':'text/event-stream'}});
describe('authenticated answer stream parser',()=>{
 it('handles split events and delivers only complete validated responses',async()=>{
  const events:string[]=[];
  const result=await readAIStream<{text:string}>(response(['event: retrieving_sources\ndata: {}\n\n','event: del','ta\ndata: {"text":"Evidence"}\n\n','event: done\ndata: {"data":{"text":"Evidence"}}\n\n']),event=>events.push(event.event));
  expect(result.data.text).toBe('Evidence');expect(events).toEqual(['retrieving_sources','delta','done']);
 });
 it('fails closed on interrupted, malformed and error streams',async()=>{
  for(const stream of ['event: delta\ndata: {"text":"incomplete"}\n\n','event: delta\ndata: invalid\n\n','event: error\ndata: {"message":"Temporary allowance reached"}\n\n'])await expect(readAIStream(response([stream]),()=>{})).rejects.toBeInstanceOf(Error);
 });
 it('preserves Unicode across byte boundaries',async()=>{
  const bytes=new TextEncoder().encode('event: done\ndata: {"data":{"text":"صبر"}}\n\n');
  const r=new Response(new ReadableStream({start(controller){for(const byte of bytes)controller.enqueue(Uint8Array.of(byte));controller.close();}}));
  expect((await readAIStream<{text:string}>(r,()=>{})).data.text).toBe('صبر');
 });
 it('does not treat an empty completion as success',async()=>{await expect(readAIStream(response(['event: done\ndata: {}\n\n']),()=>{})).rejects.toBeInstanceOf(Error);});
});
