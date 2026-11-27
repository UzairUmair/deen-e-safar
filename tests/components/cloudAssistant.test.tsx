import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import CloudAssistant from "../../app/screens/CloudAssistant";
vi.mock("../../app/context/AuthContext",()=>({useAuth:()=>({user:{uid:'test',emailVerified:true}}),authError:(e:Error)=>e.message}));
const request = vi.hoisted(() => vi.fn());
const chat = vi.hoisted(() => vi.fn());
vi.mock("../../app/services/account/backendClient", async original => ({ ...await original<object>(), backendRequest: request }));
const messageId = "0123456789abcdef01234567", conversationId = "0123456789abcdef01234568";
const citation = { kind: "quran", reference: "Quran 2:153", href: "https://quranenc.com/en/home/api", external: true, excerpt: "Controlled source fixture", edition: "Controlled edition", attribution: "Controlled attribution" };
beforeEach(() => {
 sessionStorage.clear();request.mockReset();chat.mockReset();
 request.mockImplementation(async (path,options)=>path.includes('conversations?')?{data:[],meta:{nextCursor:null}}:chat(path,options));
});
const send = async () => { await waitFor(()=>expect(screen.queryByText('Loading your chats…')).toBeNull()); fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "Explain patience" } }); fireEvent.submit(screen.getByLabelText("Your question").closest("form")!); };
it("saves signed-in chats by default, labels generated text and displays server-owned citation metadata", async () => {
  chat.mockResolvedValue({ data: { mode: "generated", text: "Controlled answer", citations: [citation] } });
  render(<CloudAssistant onSourceSearch={() => {}} />); await send();
  await screen.findByText("AI-generated explanation");
  expect(request).toHaveBeenCalledWith("/api/ai/chat/stream", expect.objectContaining({ body: expect.objectContaining({ historyEnabled: true }) }));
  expect(screen.getByText("Quran 2:153").closest("a")).toHaveAttribute("href", citation.href);
  expect(screen.getByText(/Controlled edition/)).toHaveTextContent("Controlled attribution");
  expect(screen.queryByText("Report answer")).toBeNull();
});
it("automatically saves, continues the saved conversation and reports its own message", async () => {
  request.mockImplementation(async path => path === "/api/ai/chat/stream" ? { data: { mode: "generated", text: "Controlled answer", citations: [citation], messageId: request.mock.calls.filter(([p]) => p === "/api/ai/chat/stream").length === 1 ? messageId : "0123456789abcdef01234569", conversationId } } : path.includes("conversations?") ? { data: [{ id: conversationId, title: "Patience" }], meta: { nextCursor: null } } : { data: { id: "report" } });
  render(<CloudAssistant onSourceSearch={() => {}} />); fireEvent.click(screen.getByRole("button",{name:"Chat history"})); await send();
  await screen.findByText("Controlled answer"); await waitFor(() => expect(screen.getByRole("button", { name: "Send" })).toBeDisabled());
  expect(request).toHaveBeenCalledWith("/api/ai/chat/stream", expect.objectContaining({ body: expect.objectContaining({ historyEnabled: true }) }));
  fireEvent.click(screen.getByText("More options")); fireEvent.click(screen.getByText("Report answer")); fireEvent.change(screen.getByLabelText("Reason for reporting"), { target: { value: "Please review this explanation." } }); fireEvent.submit(screen.getByLabelText("Reason for reporting").closest("form")!);
  await screen.findByText("Report submitted.");
  expect(request).toHaveBeenCalledWith("/api/content-reports", expect.objectContaining({ body: { targetType: "ai-message", targetId: messageId, reason: "Please review this explanation." } }));
  await act(async () => send()); await waitFor(() => expect(request.mock.calls.filter(([path]) => path === "/api/ai/chat/stream")).toHaveLength(2));
  expect(request.mock.calls.filter(([path]) => path === "/api/ai/chat/stream").at(-1)?.[1].body.conversationId).toBe(conversationId);
});
it("shows an explicit evidence limit and handles provider failure without inventing text", async () => {
  chat.mockResolvedValueOnce({ data: { mode: "limited", text: "Not enough verified evidence.", citations: [] } }).mockRejectedValueOnce(new Error("Generated answers are temporarily unavailable."));
  render(<CloudAssistant onSourceSearch={() => {}} />); await send(); await screen.findByText("Insufficient reviewed evidence");
  expect(screen.queryByText("AI-generated explanation")).toBeNull();
  await send(); expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
});

it("sends the selected mode, shows stream status and cancels without retaining partial text", async () => {
 let signal:AbortSignal|undefined;
 chat.mockImplementation(async (_path,options)=>{
  signal=options.signal;
  options.onEvent({event:'retrieving_sources',data:{}});
  return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Stopped','AbortError')),{once:true}));
 });
 render(<CloudAssistant onSourceSearch={() => {}} />);
 fireEvent.change(screen.getByLabelText('Answer style'),{target:{value:'detailed'}});await send();
 await screen.findByText('Finding relevant Islamic sources…');
 expect(request.mock.calls.find(([path])=>path==='/api/ai/chat/stream')![1].body.answerMode).toBe('detailed');expect(request.mock.calls.find(([path])=>path==='/api/ai/chat/stream')![1].body.requestId).toMatch(/^[a-f0-9-]{36}$/);
 fireEvent.click(screen.getByRole('button',{name:'Stop'}));
 await screen.findByText('Stopped.');expect(signal?.aborted).toBe(true);expect(screen.queryByText('AI-generated explanation')).toBeNull();
});

it("labels a model-backed ordinary reply as conversation without an evidence warning", async()=>{
 chat.mockResolvedValue({data:{mode:'conversation',generated:true,text:'I only know what you shared in this chat.',citations:[]}});
 render(<CloudAssistant onSourceSearch={()=>{}}/>);
 await waitFor(()=>expect(screen.queryByText('Loading your chats…')).toBeNull());
 fireEvent.change(screen.getByLabelText('Your question'),{target:{value:'tum hai mere bare mai kia pata hai'}});
 fireEvent.submit(screen.getByLabelText('Your question').closest('form')!);
 await screen.findByText('AI conversation');expect(screen.queryByText('Insufficient reviewed evidence')).toBeNull();expect(screen.queryByText('Translation & references')).toBeNull();
});

it("shows the evidence status for a general educational explanation without fake source cards",async()=>{
 chat.mockResolvedValue({data:{mode:'education',generated:true,verification:'not-source-verified',text:'Controlled general explanation fixture.',citations:[]}});
 render(<CloudAssistant onSourceSearch={()=>{}}/>);await send();
 await screen.findByText('AI explanation');await screen.findByText('Not checked against reviewed sources.');
 expect(screen.queryByText('Insufficient reviewed evidence')).toBeNull();expect(screen.queryByText('Translation & references')).toBeNull();
});

it('loads history automatically and opens a selected chat without a load button',async()=>{
 request.mockImplementation(async path=>path.includes('conversations?')?{data:[{id:conversationId,title:'Saved Badr chat'}],meta:{nextCursor:null}}:{data:{conversation:{id:conversationId,title:'Saved Badr chat'},messages:[{id:messageId,role:'assistant',mode:'education',content:'Saved explanation',citations:[]}]},meta:{nextCursor:null}});
 render(<CloudAssistant onSourceSearch={()=>{}}/>);
 await waitFor(()=>expect(screen.queryByText('Loading your chats…')).toBeNull());
 expect(request).toHaveBeenCalledWith('/api/ai/conversations?limit=20');
 expect(screen.queryByText('Load saved conversations')).toBeNull();expect(screen.queryByText('Save chat to my account')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Chat history'}));
 fireEvent.click(screen.getByRole('button',{name:'Saved Badr chat'}));
 await screen.findByText('Saved explanation');
 expect(sessionStorage.getItem('deen-ai-active:test')).toBe(conversationId);
});

it('restores the active account chat after a reload and New Chat clears only its selection',async()=>{
 sessionStorage.setItem('deen-ai-active:test',conversationId);
 request.mockImplementation(async path=>path.includes('conversations?')?{data:[{id:conversationId,title:'Previous chat'}],meta:{nextCursor:null}}:{data:{conversation:{id:conversationId,title:'Previous chat'},messages:[{id:messageId,role:'assistant',mode:'education',content:'Restored account answer',citations:[]}]},meta:{nextCursor:null}});
 render(<CloudAssistant onSourceSearch={()=>{}}/>);
 await screen.findByText('Restored account answer');
 fireEvent.click(screen.getByRole('button',{name:'New Chat'}));
 expect(screen.queryByText('Restored account answer')).toBeNull();expect(sessionStorage.getItem('deen-ai-active:test')).toBeNull();
 expect(request.mock.calls.some(([,options])=>options?.method==='DELETE')).toBe(false);
});

it('keeps a successful saved answer when the history refresh fails',async()=>{
 let lists=0;
 request.mockImplementation(async path=>{if(path.includes('conversations?')){if(++lists>1)throw new Error('Refresh failed');return {data:[]};}return {data:{mode:'education',text:'The saved answer remains visible.',citations:[],conversationId,messageId}};});
 render(<CloudAssistant onSourceSearch={()=>{}}/>);await send();
 await screen.findByText('The saved answer remains visible.');await screen.findByText('Your chat was saved. Chat history could not refresh.');
 expect(screen.queryByRole('alert')).toBeNull();
});
