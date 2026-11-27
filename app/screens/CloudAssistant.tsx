"use client";
import {useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {History,Plus,ArrowUp,Sparkles,MoonStar,BookOpen,Users,Landmark,Library,GraduationCap,Settings,MessageCircle} from 'lucide-react';
import {useAuth,authError} from '../context/AuthContext';
import {backendRequest} from '../services/account/backendClient';
import {link} from '../lib/router';
import {CitationCard} from './IslamicAI';
import type {Citation} from '../services/ai/aiService';

import './deen-studio.css';
import {AssistantText} from '../components/AssistantText';
import {MobileDrawer} from '../components/MobileDrawer';
type Conversation={id:string;title:string};
type Message={id:string;role:string;content:string;citations?:Citation[];generated?:boolean;mode?:string;lessonId?:string};
type Answer={mode:'generated'|'limited'|'greeting'|'navigation'|'reference'|'conversation'|'education';text:string;limitations?:string;citations:Citation[];conversationId?:string;messageId?:string;lessonId?:string};
const activeChatKey=(uid:string)=>'deen-ai-active:'+uid;
function rememberChat(uid:string|undefined,id:string){if(!uid)return;try{if(id)sessionStorage.setItem(activeChatKey(uid),id);else sessionStorage.removeItem(activeChatKey(uid));}catch{/* Storage can be unavailable; account history still works. */}}
const topics=[
 {title:'Explore Seerah',prompt:'Teach me about the life of Prophet Muhammad ﷺ step by step.',icon:BookOpen},
 {title:'Stories of Sahaba',prompt:'Tell me about the lives and contributions of the Sahaba.',icon:Users},
 {title:'Islamic History',prompt:'Explain the historical background and causes of Ghazwa-e-Badr.',icon:Landmark},
 {title:'Quran & Hadith',prompt:'What do the Quran and Hadith teach about patience?',icon:Library},
];
export default function CloudAssistant({onSourceSearch}:{onSourceSearch:()=>void}){
 const auth=useAuth(),{t,i18n}=useTranslation();
 const [draft,setDraft]=useState(''),[messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const history=Boolean(auth.user);
 const [historyLoading,setHistoryLoading]=useState(false);
 const [conversation,setConversation]=useState(''),[conversations,setConversations]=useState<Conversation[]>([]),[search,setSearch]=useState('');
 const [cursor,setCursor]=useState<string|null>(null),[messageCursor,setMessageCursor]=useState<string|null>(null),[title,setTitle]=useState(''),[language,setLanguage]=useState('auto');
 const [answerMode,setAnswerMode]=useState('auto'),[streamStatus,setStreamStatus]=useState(''),[progressText,setProgressText]=useState('');
 const retryNewId=useRef(false);
 const chatOptions=useRef<HTMLDetailsElement>(null);
 const sending=useRef(false),request=useRef<{question:string;body:Record<string,unknown>}|null>(null);
 const [mobile,setMobile]=useState(false);
 useEffect(()=>{const media=matchMedia('(max-width:700px)');const update=()=>setMobile(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 const [historyOpen,setHistoryOpen]=useState(false),[pendingQuestion,setPendingQuestion]=useState(''),[showLatest,setShowLatest]=useState(false);
 const threadRef=useRef<HTMLElement|null>(null),nearLatest=useRef(true),prepend=useRef<{height:number;top:number}|null>(null);
 useEffect(()=>{const el=threadRef.current;if(el&&prepend.current){el.scrollTop=prepend.current.top+el.scrollHeight-prepend.current.height;prepend.current=null;}else if(el&&nearLatest.current)el.scrollTop=el.scrollHeight;},[messages,busy,progressText]);
 const [report,setReport]=useState(''),[reason,setReason]=useState('');
 const controller=useRef<AbortController|null>(null),epoch=useRef(0);
 useEffect(()=>{
   const keepComposerVisible=()=>{const input=document.getElementById('cloud-question');if(document.activeElement===input)input?.closest('form')?.scrollIntoView({block:'end',behavior:'instant'});};
   window.visualViewport?.addEventListener('resize',keepComposerVisible);window.addEventListener('resize',keepComposerVisible);
   return()=>{window.visualViewport?.removeEventListener('resize',keepComposerVisible);window.removeEventListener('resize',keepComposerVisible);};
 },[]);

 useEffect(()=>{
   let cancelled=false;const turn=++epoch.current,uid=auth.user?.uid;
   controller.current?.abort();request.current=null;setProgressText('');setMessages([]);setConversation('');setConversations([]);setBusy(false);setError('');setCursor(null);setMessageCursor(null);setTitle('');setHistoryLoading(Boolean(uid));
   if(uid)void (async()=>{
     try{
       const result=await backendRequest<Conversation[]>('/api/ai/conversations?limit=20');
       if(cancelled||turn!==epoch.current)return;
       setConversations(result.data);setCursor(result.meta?.nextCursor||null);
       let active='';try{active=sessionStorage.getItem(activeChatKey(uid))||'';}catch{}
       if(active){
         try{
           const saved=await backendRequest<{conversation:Conversation;messages:Message[]}>('/api/ai/conversations/'+encodeURIComponent(active)+'?limit=20');
           if(cancelled||turn!==epoch.current)return;
           setConversation(active);setTitle(saved.data.conversation.title);setMessages([...saved.data.messages].reverse());setMessageCursor(saved.meta?.nextCursor||null);
         }catch(error){if(cancelled||turn!==epoch.current)return;rememberChat(uid,'');if(!(error&&typeof error==='object'&&'status' in error&&error.status===404))throw error;}
       }
     }catch(error){if(!cancelled&&turn===epoch.current)setError(authError(error));}
     finally{if(!cancelled&&turn===epoch.current)setHistoryLoading(false);}
   })();
   return()=>{cancelled=true;controller.current?.abort();};
 },[auth.user?.uid]);
 async function task(run:()=>Promise<void>){const turn=epoch.current;setBusy(true);setError('');try{await run();}catch(e){if(turn===epoch.current){if(e&&typeof e==='object'&&'code' in e&&e.code!=='REQUEST_IN_PROGRESS')retryNewId.current=true;setError(authError(e));}}finally{if(turn===epoch.current)setBusy(false);}}
 async function list(after?:string){const turn=epoch.current;const r=await backendRequest<Conversation[]>('/api/ai/conversations?limit=20'+(after?'&cursor='+after:''));if(turn!==epoch.current)return;setConversations(old=>after?[...old,...r.data]:r.data);setCursor(r.meta?.nextCursor||null);}
 async function open(id:string,after?:string){const turn=epoch.current;const r=await backendRequest<{conversation:Conversation;messages:Message[]}>('/api/ai/conversations/'+id+'?limit=20'+(after?'&cursor='+after:''));if(turn!==epoch.current)return;if(!after){request.current=null;setPendingQuestion('');setDraft('');setError('');setNotice('');setReport('');}rememberChat(auth.user?.uid,id);setConversation(id);setTitle(r.data.conversation.title);setMessageCursor(r.meta?.nextCursor||null);if(!after&&mobile)setHistoryOpen(false);if(after&&threadRef.current)prepend.current={height:threadRef.current.scrollHeight,top:threadRef.current.scrollTop};else nearLatest.current=true;const rows=[...r.data.messages].reverse();setMessages(old=>after?[...rows,...old]:rows);}
 function reset(){rememberChat(auth.user?.uid,'');setHistoryLoading(false);request.current=null;setProgressText('');controller.current?.abort();epoch.current++;setBusy(false);setConversation('');setMessages([]);setMessageCursor(null);setTitle('');setError('');setNotice('');setShowLatest(false);nearLatest.current=true;}
 async function ask(value=draft,retry=false){const question=value.trim();if(question.length<2||busy||historyLoading||sending.current)return;sending.current=true;setProgressText('');setStreamStatus('');setPendingQuestion(question);nearLatest.current=true;const current=new AbortController();controller.current=current;const turn=epoch.current;
 const body=retry&&request.current?.question===question?{...request.current.body,...(retryNewId.current?{requestId:crypto.randomUUID()}:{})}:{requestId:crypto.randomUUID(),answerMode,question,language,historyEnabled:history,...(history&&conversation?{conversationId:conversation}:{context:messages.slice(-8).map(m=>({role:m.role,content:m.content.slice(0,2000)}))})};request.current={question,body};retryNewId.current=false;
 try{await task(async()=>{const result=await backendRequest<Answer>(auth.user?'/api/ai/chat/stream':'/api/ai/greeting',{method:'POST',signal:current.signal,public:!auth.user,onEvent:auth.user?event=>{if(turn!==epoch.current||current.signal.aborted)return;const statuses:Record<string,string>={retrieving_sources:'Finding relevant Islamic sources…',generating:'Preparing your explanation…',validating:'Checking your reply…',delta:'Receiving answer…'};if(statuses[event.event])setStreamStatus(statuses[event.event]);if(event.event==='delta'&&typeof event.data.text==='string')setProgressText(old=>old+event.data.text);}:undefined,body:auth.user?body:{question,language}});if(turn!==epoch.current||current.signal.aborted)return;const a=result.data;
 if(!a||typeof a.text!=='string'||!Array.isArray(a.citations)||a.citations.some(c=>!c.reference||!/^https:\/\//.test(c.href)))throw Error('The assistant returned an invalid response.');
 setProgressText('');setPendingQuestion('');
 setMessages(old=>[...old,{id:crypto.randomUUID(),role:'user',content:question},{id:a.messageId||'unsaved:'+crypto.randomUUID(),role:'assistant',content:a.text+(a.limitations?'\n\n'+a.limitations:''),mode:a.mode,generated:a.mode==='generated'||a.mode==='conversation'||a.mode==='education',citations:a.citations,lessonId:a.lessonId}]);setDraft('');if(a.conversationId){rememberChat(auth.user?.uid,a.conversationId);setConversation(a.conversationId);setTitle(old=>old||question.slice(0,100));try{await list();}catch{if(turn===epoch.current)setNotice(t('Your chat was saved. Chat history could not refresh.'));}}});}finally{sending.current=false;setPendingQuestion('');setProgressText('');}}
 const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);setNotice(t('Copied.'));}catch{setError(t('Could not copy. Select and copy the text manually.'));}};
 useEffect(()=>{
   const wide=window.matchMedia('(min-width:1001px)');
   const sync=()=>setHistoryOpen(wide.matches);
   sync();wide.addEventListener('change',sync);
   return()=>wide.removeEventListener('change',sync);
 },[]);
 const rtl=['ur','ar'].includes(language==='auto'?i18n.language:language);
 const startChat=()=>{reset();setDraft('');setReport('');if(mobile)setHistoryOpen(false);requestAnimationFrame(()=>document.getElementById('cloud-question')?.focus());};
 const historyPanel=<div className="deen-panel">
   <button className="deen-new" onClick={startChat}><Plus size={17}/>{t('New Chat')}</button>
   <h2>{t('Recent chats')}</h2>
   {auth.user?<><label className="sr-only" htmlFor="deen-search">{t('Search conversations')}</label><input id="deen-search" type="search" placeholder={t('Search conversations')} value={search} onChange={e=>setSearch(e.target.value)}/>
   <div className="deen-recents">{conversations.filter(c=>c.title.toLowerCase().includes(search.toLowerCase())).map(c=><div className="deen-history-row" key={c.id}><button className="assistant-history-item" aria-current={conversation===c.id?'page':undefined} disabled={busy||historyLoading} onClick={()=>void task(()=>open(c.id))}><MessageCircle size={15}/>{c.title}</button><button aria-label={t('Manage conversation')+' · '+c.title} disabled={busy||historyLoading} onClick={()=>void task(async()=>{await open(c.id);requestAnimationFrame(()=>{if(chatOptions.current){chatOptions.current.open=true;chatOptions.current.querySelector('input')?.focus();}});})}>⋯</button></div>)}{!historyLoading&&!conversations.length&&<p>{t('Your saved chats will appear here.')}</p>}{cursor&&<button disabled={busy} onClick={()=>void task(()=>list(cursor))}>{t('Load more')}</button>}</div></>:<a href={link('/auth/login?next=%2Fai')}>{t('Sign in to see your chats')}</a>}
   <nav><a href={link('learn')}><GraduationCap size={17}/>{t('AI Academy')}</a><a href={link('account')}><Settings size={16}/>{t('Account')}</a><button onClick={onSourceSearch}><Library size={16}/>{t('Browse sources')}</button></nav>
 </div>;
 return <div className="assistant-workspace deen-studio app-screen" dir={rtl?'rtl':'ltr'}><header className="assistant-top"><div className="deen-brand"><i><MoonStar size={23}/></i><div><h1>Deen AI</h1><small>{t('Your personal Islamic learning companion.')}</small></div></div><div className="assistant-top-actions">{(!historyOpen||mobile)&&<button aria-label={t('New Chat')} className="chip" onClick={startChat}><Plus size={17}/></button>}<button className="chip" aria-label={t('Chat history')} aria-expanded={historyOpen} onClick={()=>setHistoryOpen(!historyOpen)}><History size={18}/></button></div></header>
 <div className={"assistant-layout"+(historyOpen?" with-history":"")}>{mobile?<MobileDrawer open={historyOpen} onClose={()=>setHistoryOpen(false)} title={t('Chat history')}>{historyPanel}</MobileDrawer>:<aside className="assistant-sidebar" hidden={!historyOpen}>{historyPanel}</aside>}
 <main className={'assistant-main'+(!messages.length?' is-welcome':'')}>{conversation&&<details ref={chatOptions} className="assistant-chat-options"><summary>{title||t('Chat options')}</summary><form className="assistant-title" onSubmit={e=>{e.preventDefault();void task(async()=>{await backendRequest('/api/ai/conversations/'+conversation,{method:'PATCH',body:{title:title.trim()}});await list();setNotice(t('Saved.'));});}}><label>{t('Conversation title')}<input required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></label><button className="chip" disabled={busy}>{t('Rename')}</button><button className="chip" type="button" disabled={busy} onClick={()=>{if(window.confirm(t('Delete this conversation and its messages?')))void task(async()=>{await backendRequest('/api/ai/conversations/'+conversation,{method:'DELETE'});reset();await list();});}}>{t('Delete conversation')}</button></form></details>}
 {historyLoading&&<p role="status">{t('Loading your chats…')}</p>}{!messages.length&&!busy?<section className="assistant-welcome"><span className="assistant-emblem"><Sparkles size={26}/></span><h2>{t('Assalamu Alaikum.')}</h2><p>{t('What would you like to learn today?')}</p><small>{t('Explore Islamic knowledge, discover meaningful stories, and learn at your own pace.')}</small></section>:<section ref={threadRef} onScroll={e=>{const el=e.currentTarget;nearLatest.current=el.scrollHeight-el.scrollTop-el.clientHeight<100;setShowLatest(!nearLatest.current);}} className="assistant-thread" aria-label={t('Conversation')}>{messageCursor&&<button className="chip" disabled={busy} onClick={()=>void task(()=>open(conversation,messageCursor))}>{t('Load earlier messages')}</button>}{messages.map((m,index)=><article className={'assistant-message '+m.role} key={m.id}><span className="assistant-speaker">{m.role==='user'?t('You'):t('Deen AI')}</span>{m.role==='assistant'&&<span className="reply-label">{t(m.mode==='conversation'?'AI conversation':m.mode==='education'?'AI explanation':m.generated?'AI-generated explanation':m.mode==='greeting'?'Greeting':m.mode==='navigation'?'App navigation':m.mode==='reference'?'Source passage':m.citations?.length?'Saved explanation':'Insufficient reviewed evidence')}</span>}{m.mode==='education'&&<p className="assistant-source-status">{t('Not checked against reviewed sources.')}</p>}<div className="assistant-prose" dir="auto"><AssistantText text={m.content}/></div>{!!m.citations?.length&&<details className="assistant-evidence" open><summary>{t('Translation & references')} · {m.citations.length}</summary><div className="citation-list">{m.citations.map(c=><div key={c.reference+c.href}><CitationCard citation={c}/><button className="chip" onClick={()=>void copy(c.reference+'\n'+c.href)}>{t('Copy citation')}</button></div>)}</div></details>}{m.role==='assistant'&&<div className="assistant-actions"><button onClick={()=>void copy(m.content)}>{t('Copy answer')}</button>{index===messages.length-1&&<button disabled={busy} onClick={()=>void ask('Explain it more simply.')}>{t('Explain simply')}</button>}<details className="assistant-more-actions"><summary>{t('More options')}</summary><div>{index===messages.length-1&&<button disabled={busy} onClick={()=>void ask('Explain this in more detail.')}>{t('More detail')}</button>}{index===messages.length-1&&messages[index-1]?.role==='user'&&<button disabled={busy} onClick={()=>void ask(messages[index-1].content)}>{t('Regenerate')}</button>}{!m.id.startsWith('unsaved:')&&<button onClick={()=>{setReport(m.id);setReason('');}}>{t('Report answer')}</button>}{m.lessonId&&<a href={link('learn?preview=1&lesson='+encodeURIComponent(m.lessonId))}>{t('Start guided learning')} ↗</a>}</div></details></div>}</article>)}{busy&&pendingQuestion&&<><article className="assistant-message user" dir="auto">{pendingQuestion}</article>{progressText&&<article className="assistant-message assistant"><div className="assistant-prose" dir="auto">{progressText}</div></article>}</>}</section>}
 {showLatest&&<button className="chip" onClick={()=>{const el=threadRef.current;if(el)el.scrollTop=el.scrollHeight;nearLatest.current=true;setShowLatest(false);}}>{t("Jump to latest")}</button>}
 {busy&&pendingQuestion&&<p role="status" className="assistant-generating">{t(streamStatus||'Starting your request…')} <button className="chip" onClick={()=>{controller.current?.abort();epoch.current++;setBusy(false);setNotice(t('Stopped.'));}}>{t('Stop')}</button></p>}
 {!messages.length&&!busy&&<div className="deen-topics">{topics.map(({title,prompt,icon:Icon})=><button key={title} onClick={()=>{setDraft(t(prompt));document.getElementById('cloud-question')?.focus();}}><Icon size={19}/>{t(title)}</button>)}</div>}
 <form className="assistant-composer" onSubmit={e=>{e.preventDefault();void ask();}}><label className="sr-only" htmlFor="cloud-question">{t('Your question')}</label><textarea id="cloud-question" onFocus={e=>{if(window.innerWidth<=700){const form=e.currentTarget.closest("form");requestAnimationFrame(()=>form?.scrollIntoView({block:"end",behavior:"smooth"}));}}} required minLength={2} maxLength={2000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={t('Ask anything about Islam…')} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void ask();}}}/><div><label>{t('Answer in')}<select aria-label={t('Response language')} value={language} onChange={e=>setLanguage(e.target.value)}><option value="auto">{t('Auto-detect')}</option><option value="en">English</option><option value="ur">اردو</option><option value="roman-ur">Roman Urdu</option></select></label><label>{t('Answer style')}<select aria-label={t('Answer style')} value={answerMode} onChange={e=>setAnswerMode(e.target.value)}><option value="auto">{t('Auto')}</option><option value="quick">{t('Quick')}</option><option value="detailed">{t('Detailed')}</option><option value="guided">{t('Guided Learning')}</option></select></label><button className="btn" aria-label={t('Send')} disabled={busy||historyLoading||draft.trim().length<2}><ArrowUp size={19}/></button></div></form>
 {!auth.user&&<p className="assistant-note"><a href={link('/auth/login?next=%2Fai')}>{t('Sign in')}</a> · {t('Sign in to ask questions and continue learning.')}</p>}{auth.user&&!auth.user.emailVerified&&<p className="assistant-note"><a href={link('/account')}>{t('Verify your email to request answers.')}</a></p>}
 {report&&<form className="account-form assistant-report" onSubmit={e=>{e.preventDefault();void task(async()=>{await backendRequest('/api/content-reports',{method:'POST',body:{targetType:'ai-message',targetId:report,reason}});setReport('');setNotice(t('Report submitted.'));});}}><label>{t('Reason for reporting')}<textarea required minLength={5} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label><button className="chip" disabled={busy}>{t('Submit report')}</button><button className="chip" type="button" onClick={()=>setReport('')}>{t('Cancel')}</button></form>}
 {error&&<div role="alert" className="assistant-error">{t(error)}{request.current&&<button className="chip" disabled={busy} onClick={()=>void ask(request.current!.question,true)}>{t('Retry request')}</button>}</div>}{notice&&<p role="status">{notice}</p>}<p className="assistant-note">{t('For personal religious advice, speak with a qualified scholar.')}</p></main></div></div>;
}
