'use client';
import './academy-editorial.css';
import {MobileDrawer} from '../../components/MobileDrawer';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookOpen, Check, GraduationCap, MessageCircle, Search, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRoute, link, navigate } from '../../lib/router';
import { AnimatedButton } from '../../components/motion/AnimatedButton';
import { QuranCredit, type QuranChapter } from '../shared';
import { academyRequest, catalog, decodeExplanation, readGuestAcademy, saveGuestAcademy, type Difficulty, type Explanation, type Lesson, type Mode, type Session, type Source, type TutorLanguage } from './client';

import { Artwork, trackArt, AcademyIllustration } from './Artwork';
import { updatePreferences } from '../../services/guest/preferencesStorage';
import { useGuestPreferences } from '../../hooks/useGuestData';
import { backendRequest } from '../../services/account/backendClient';

export default function Academy() {
  const auth=useAuth(), route=useRoute(), { t,i18n }=useTranslation();
  const defaults=useGuestPreferences();
  const course=catalog.tracks.find(track=>track.id===route.query.get('track'));
  const preview=route.query.get('preview')==='1';
  const lesson=catalog.lessons.find(l=>l.id===route.query.get('lesson'));
  const [language,setLanguage]=useState<TutorLanguage>(defaults.learning?.language||(i18n.language==='ur'?'ur':'en'));
  const [difficulty,setDifficulty]=useState<Difficulty>(defaults.learning?.difficulty||'beginner'),[mode,setMode]=useState<Mode>('guided');
  const [outlineOpen,setOutlineOpen]=useState(true),[mobile,setMobile]=useState(false),[drawerOpen,setDrawerOpen]=useState(false);
  useEffect(()=>{const media=window.matchMedia('(max-width:700px)');const change=()=>{setOutlineOpen(!media.matches);setMobile(media.matches);if(!media.matches)setDrawerOpen(false);};change();media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
  const [topic,setTopic]=useState('');
  const [filter,setFilter]=useState('all'),[search,setSearch]=useState('');
  const progressOwner = auth.user?.uid ?? null;
  const [progress, setProgress] = useState<{owner: string | null; sessions: Session[]}>({owner: null, sessions: []});
  const rows = !auth.loading && !auth.syncing && progress.owner === progressOwner ? progress.sessions : [];
  const [session,setSession]=useState<Session|null>(null),[response,setResponse]=useState<Explanation|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[question,setQuestion]=useState(''),[note,setNote]=useState('');
  const [quizKind,setQuizKind]=useState<'mcq'|'true-false'>('mcq');
  const [sourceOpen,setSourceOpen]=useState(defaults.learning?.showSources!==false),[sources,setSources]=useState<Source[]>([]),[choice,setChoice]=useState<number|null>(null),[score,setScore]=useState<{score:number;total:number;explanation:string}|null>(null);
  const [available,setAvailable]=useState<boolean|null>(null),[online,setOnline]=useState(false),[consent,setConsent]=useState(false);
  const [thread,setThread]=useState<{question:string;answer:Explanation}[]>([]);
  const lock=useRef(false),epoch=useRef(0);
  const preferredLanguage=defaults.learning?.language,preferredDifficulty=defaults.learning?.difficulty,preferredSources=defaults.learning?.showSources;
  useEffect(()=>{if(preferredLanguage)setLanguage(preferredLanguage);if(preferredDifficulty)setDifficulty(preferredDifficulty);if(preferredSources!==undefined)setSourceOpen(preferredSources);},[preferredLanguage,preferredDifficulty,preferredSources]);
  const text=(en:string,ur:string,roman:string=en)=>language==='ur'?ur:language==='roman-ur'?roman:t(en);
  const title=(l:Lesson)=>language==='ur'?l.titleUr:l.title;
  const preferences={language,difficulty,mode};
  const step=session?.currentStep||0;
  useEffect(()=>{ let live=true; academyRequest('/tracks',{public:true}).then(()=>{if(live)setOnline(true);}).catch(()=>{if(live)setOnline(false);});return()=>{live=false;}; },[]);
  useEffect(()=>{
    const turn=++epoch.current;lock.current=false;setBusy(false);setError('');setNotice('');setResponse(null);setThread([]);setScore(null);setChoice(null);setSession(null);setNote('');
    const load=async()=>{
      if(auth.loading || auth.syncing)return;
      const list=auth.user?await academyRequest<Session[]>('/sessions'):Object.values(readGuestAcademy());
      if(turn!==epoch.current)return;setProgress({owner: progressOwner, sessions: list});
      if(!lesson||preview)return;
      let row:Session;
      if(auth.user){ const existing=list.find(r=>r.lessonId===lesson.id);row=existing?await academyRequest<Session>('/sessions/'+existing.id):await academyRequest<Session>('/sessions',{method:'POST',body:{lessonId:lesson.id,language,difficulty,mode}}); }
      else row=readGuestAcademy()[lesson.id]||{id:'guest',lessonId:lesson.id,currentStep:0,version:0,status:'in_progress',note:'',selectedLanguage:language,selectedDifficulty:difficulty,mode};
      if(turn!==epoch.current)return;setSession(row);setNote(row.note||'');setLanguage(row.selectedLanguage);setDifficulty(row.selectedDifficulty);setMode(row.mode||'guided');
    };
    load().catch(()=>{if(turn===epoch.current)setError(t('Academy progress could not be loaded. Retry or continue as a guest.'));});
    return()=>{if(epoch.current===turn)epoch.current=turn+1;};
    // Loading is tied to identity and lesson, not editing preferences.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[lesson?.id,preview,progressOwner,auth.loading,auth.syncing]);
  useEffect(()=>{
    let live=true;const controller=new AbortController();setSources([]);setAvailable(null);
    if(!lesson)return;
    const refs=lesson.steps[step].sourceRefs;
    const load=async()=>{
      const list:Source[]=[];
      for(const ref of refs){
        if(ref.startsWith('hadith:')){
          const r=await fetch('/content/hadiths.json',{signal:controller.signal});if(!r.ok)throw Error('Source text could not be loaded.');
          const records: {id:string;hadeeth:string;urdu:string;grade:string;urduGrade:string;attribution:string;urduAttribution:string}[]=await r.json();const h=records.find(h=>h.id===ref.split(':')[1]);if(!h)throw Error('Source reference could not be found.');
          list.push({id:ref,kind:'hadith',reference:`Hadith ${h.id}`,excerpt:language==='ur'?h.urdu:h.hadeeth,language:language==='ur'?'ur':'en',href:`https://hadeethenc.com/en/browse/hadith/${h.id}`,edition:'HadeethEnc',authenticity:language==='ur'?h.urduGrade:h.grade,attribution:language==='ur'?h.urduAttribution:h.attribution});continue;
        }
        const [surah,ayah]=ref.split(':').map(Number);if(!surah||!ayah)continue;
        const r=await fetch(`/content/quran/${surah}.json`,{signal:controller.signal});if(!r.ok)throw Error('Source text could not be loaded.');
        const chapter:QuranChapter=await r.json(),verse=chapter.verses.find(v=>v.id===ayah);if(!verse)throw Error('Source reference could not be found.');
        list.push({id:`quran:${ref}:ar`,kind:'quran',reference:`Quran ${ref}`,excerpt:verse.arabic,language:'ar',href:`https://quranenc.com/en/browse/english_saheeh/${surah}#${ayah}`,edition:'Arabic Quran text'});
        list.push({id:`quran:${ref}:${language==='ur'?'ur':'en'}`,kind:'quran',reference:`Quran ${ref}`,excerpt:language==='ur'?verse.ur:verse.en,footnotes:language==='ur'?verse.urNotes:verse.enNotes,language:language==='ur'?'ur':'en',href:`https://quranenc.com/en/home/api`,edition:language==='ur'?'Muhammad Ibrahim Junagarhi v1.1.3':'Noor International Center v1.1.2',authenticity:language==='roman-ur'?'English translation shown; no generated sacred text.':undefined});
      }
      if(live)setSources(list);
      try{const detail=await academyRequest<{steps:{available:boolean;sourceReferences?:Source[]}[]}>('/lessons/'+encodeURIComponent(lesson.id)+'?language='+language,{public:true,signal:controller.signal});if(live){setAvailable(detail.steps[step].available);const refs=detail.steps[step].sourceReferences||[];const checked=decodeExplanation({generated:false,sourceReferences:refs}).sourceReferences;setSources([...list,...checked.filter(s=>!list.some(b=>b.id===s.id))]);}}catch{if(live)setAvailable(null);}
    };load().catch(e=>{if(live&&e.name!=='AbortError')setError(t('Source text could not be loaded.'));});return()=>{live=false;controller.abort();};
  },[lesson,step,language,t]);
  async function task(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');const turn=epoch.current;try{await fn();}catch(e){if(turn===epoch.current)setError(e instanceof Error?e.message:t('The request failed. Please retry.'));}finally{if(turn===epoch.current){lock.current=false;setBusy(false);}}}
  async function save(action:'next'|'previous'|'save'|'finish'){
    if(!session||!lesson)return;const turn=epoch.current;
    let row:Session;
    if(auth.user)row=await academyRequest<Session>('/sessions/'+session.id,{method:'PATCH',body:{action,expectedVersion:session.version,note,...preferences}});
    else {row={...session,currentStep:Math.max(0,Math.min(lesson.steps.length-1,step+Number(action==='next')-Number(action==='previous'))),selectedLanguage:language,selectedDifficulty:difficulty,mode,note,status:action==='finish'?'completed':session.status,lastAccessedAt:new Date().toISOString()};saveGuestAcademy(row);}
    if(turn!==epoch.current)return;setSession(row);setProgress(before=>({owner: progressOwner, sessions: [row,...before.sessions.filter(r=>r.lessonId!==row.lessonId)]}));setNotice(t('Progress saved.'));if(action==='next'||action==='previous'){setResponse(null);setThread([]);setChoice(null);setScore(null);}
  }
  async function explain(action:string){
    if(!session)return;if(!auth.user){setError(t('Sign in to use the AI tutor. Public source reading stays available.'));return;}
    const turn=epoch.current;
    // The session stores only position/preferences/notes. Questions remain in this tab.
    const raw=await academyRequest<unknown>('/sessions/'+session.id+'/explain',{method:'POST',body:{requestId:crypto.randomUUID(),action,quizKind,...preferences,...(['question','feedback'].includes(action)?{question,context:thread.slice(-4).map(entry=>({question:entry.question.slice(0,1000),answer:(entry.answer.explanation||'').slice(0,2000)}))}: {})}});
    const result=decodeExplanation(raw);if(turn!==epoch.current)return;
    setResponse(result);setScore(null);setChoice(null);
    if(action==='question'||action==='feedback'){setResponse(null);setThread(before=>[...before.slice(-5),{question,answer:result}]);setQuestion('');}
    if(action==='quiz'){const updated=await academyRequest<Session>('/sessions/'+session.id);if(turn===epoch.current)setSession(updated);}
  }
  async function importGuest(){
    const turn = epoch.current;
    const guests = Object.values(readGuestAcademy());
    await academyRequest('/import',{method:'POST',body:{consent,lessons:guests.map(r=>({lessonId:r.lessonId,currentStep:r.currentStep,status:r.status,note:r.note||'',language:r.selectedLanguage,difficulty:r.selectedDifficulty}))}});
    if (turn !== epoch.current) return;
    const sessions = await academyRequest<Session[]>('/sessions');
    if (turn !== epoch.current) return;
    setProgress({owner: progressOwner, sessions});
    setNotice(t('Guest learning imported. Device data was kept.'));
    setConsent(false);
  }
  const complete=rows.filter(r=>r.status==='completed').length;
  const normalize=(value:string)=>value.toLowerCase().replace(/badar|بدر/g,'badr').replace(/seerat|سیرت/g,'seerah').replace(/hijrat|ہجرت/g,'hijrah').replace(/ghazwa|gazwa|battle of|غزوہ|[-_]/g,' ').replace(/\s+/g,' ').trim();
  const candidates=catalog.lessons.filter(l=>(filter==='all'||l.trackId===filter)&&normalize(search).split(' ').every(word=>normalize(l.title+' '+l.titleUr+' '+l.trackId+' '+(catalog.tracks.find(t=>t.id===l.trackId)?.title||'')).includes(word)));

  const sessionsByLesson = new Map(rows.map(row => [row.lessonId, row]));
  const quiz=response?.knowledgeCheck?.[0];
  function SourceCards({items}:{items:Source[]}){return <div className="academy-sources">{items.map(s=><article key={s.id} className="academy-source"><span>{s.kind==='quran'?text('Quranic evidence','قرآنی شواہد','Qurani shawahid'):s.kind==='hadith'?text('Hadith evidence','حدیث کے شواہد','Hadith ke shawahid'):s.kind==='seerah'?text('Seerah report','سیرت کی روایت','Seerat ki riwayat'):s.kind==='history'?text('Historical evidence','تاریخی شواہد','Tareekhi shawahid'):s.kind==='tafsir'?text('Tafsir','تفسیر','Tafsir'):text('Scholarly opinion','علمی رائے','Ilmi raye')}</span><h4>{s.title||s.reference}</h4>{s.title&&<strong>{s.reference}</strong>}{s.author&&<small>{s.author}</small>}<p dir={s.language==='ar'||s.language==='ur'?'rtl':'ltr'} lang={s.language} className={s.language==='ar'?'academy-arabic':''}>{s.excerpt}</p>{s.footnotes&&<details><summary>{text('Translation footnotes','ترجمے کے حواشی','Tarjumay ke hawashi')}</summary><p dir={s.language==='ur'?'rtl':'ltr'}>{s.footnotes}</p></details>}<small>{s.edition} · {s.authenticity||s.attribution}</small><a href={s.href} target="_blank" rel="noreferrer">{text('Open source','ماخذ کھولیں','Maakhaz kholein')} ↗</a></article>)}</div>;}
  function Answer({answer}:{answer:Explanation}){return <article className="academy-answer" aria-live="polite"><span className="academy-kicker">{answer.generated?text('AI explanation · check the evidence','اے آئی وضاحت · شواہد دیکھیں','AI wazahat · shawahid dekhein'):text('Awaiting source review','ماخذ کے جائزے کا انتظار','Maakhaz ke jaizay ka intezar')}</span><p className="academy-prose">{answer.explanation}</p>{answer.keyTerms?.length?<div className="academy-actions" aria-label={text('Key terms','اہم اصطلاحات','Aham istilahat')}>{answer.keyTerms.map(term=><span className="chip" key={term}>{term}</span>)}</div>:null}{answer.keyPoints?.length? <ul>{answer.keyPoints.map((point,i)=><li key={i}>{point}</li>)}</ul>:null}{answer.uncertaintyNotes?.map((n,i)=><p className="academy-caution" key={i}>{n}</p>)}{answer.limitations&&<p className="academy-caution">{answer.limitations}</p>}<SourceCards items={answer.sourceReferences}/></article>;}
  return <div className={"academy"+(defaults.learning?.reading==="large"?" academy-large-text":"")} lang={language==='roman-ur'?'ur-Latn':language} dir={language==='ur'?'rtl':'ltr'}>
    <header className="academy-header"><a href={link('learn')} className="academy-brand"><GraduationCap aria-hidden="true"/>Deen AI Academy</a><a className="chip academy-my-learning" href={link('account?tab=learning')}>{text('My Learning','میرا مطالعہ','Mera mutalaa')}</a><details className="academy-preferences"><summary>{text('Learning preferences','مطالعے کی ترجیحات','Mutalaay ki tarjeehat')}</summary><div className="academy-settings"><div><label htmlFor="academy-language">{text('Learning language','مطالعے کی زبان','Parhnay ki zaban')}</label><select id="academy-language" value={language} onChange={e=>{setLanguage(e.target.value as TutorLanguage);updatePreferences({learning:{reading:'comfortable',showSources:true,...defaults.learning,language:e.target.value as TutorLanguage,difficulty}});setResponse(null);}} disabled={busy}><option value="en">English</option><option value="ur">اردو</option><option value="roman-ur">Roman Urdu</option></select></div><label>{text('Learning level','مطالعے کی سطح','Ilmi satah')}<select value={difficulty} onChange={e=>{setDifficulty(e.target.value as Difficulty);updatePreferences({learning:{reading:'comfortable',showSources:true,...defaults.learning,language,difficulty:e.target.value as Difficulty}});setResponse(null);}} disabled={busy}><option value="beginner">{text('Beginner','ابتدائی','Ibtidai')}</option><option value="intermediate">{text('Intermediate','درمیانی','Darmiyani')}</option><option value="advanced">{text('Advanced','اعلیٰ','Aala')}</option></select></label></div></details></header>
    {!lesson&&course?<section className="academy-course"><a className="academy-back" href={link('learn')}>← {text('All learning tracks','تمام شعبے','Tamam shobay')}</a><div className="academy-course-intro"><Artwork name={trackArt[course.id]}/><div><span className="academy-kicker">Deen AI Academy</span><h1>{language==='ur'?course.titleUr:course.title}</h1><p>{t(course.description)}</p><p>{catalog.lessons.filter(l=>l.trackId===course.id).length} {text('lessons','اسباق','asbaaq')}</p></div></div><h2>{text('Course outline','سبق کا خاکہ','Sabaq ka khaka')}</h2><ol className="academy-curriculum">{catalog.lessons.filter(l=>l.trackId===course.id).map(l=><li key={l.id}><div><h3>{title(l)}</h3><p>{t(l.limitation)}</p><small>{sessionsByLesson.get(l.id)?.status==='completed'?text('Completed','مکمل','Mukammal'):l.coverage==='awaiting-review'?text('Awaiting historical source review','تاریخی ماخذ کے جائزے کا انتظار','Tareekhi maakhaz ke jaizay ka intezar'):text('Source-linked passage study','حوالوں کے ساتھ آیات کا مطالعہ','Hawalon ke saath aayat ka mutalaa')}</small></div><a className="chip" href={link('learn?preview=1&lesson='+encodeURIComponent(l.id))}>{text('Explore lesson','سبق دیکھیں','Sabaq dekhein')} →</a></li>)}</ol></section>:!lesson?<>
      <section className="academy-hero"><div><span className="academy-kicker">{text('LEARN WITH PURPOSE','مقصد کے ساتھ سیکھیں','Maqsad ke saath seekhein')}</span><h1>{text('Discover Islam, one meaningful lesson at a time.','اسلام کو جانیں، ایک بامقصد سبق کے ساتھ۔','Islam ko jaaniye, aik bamaqsad sabaq ke saath.')}</h1><p>{text('Read, ask questions, and learn at your own pace.','پڑھیں، سوال پوچھیں اور اپنی رفتار سے سیکھیں۔','Parhein, sawal poochhein aur apni raftaar se seekhein.')}</p><AnimatedButton href={link('learn?lesson=academy:patience')}>{text('Start Learning','مطالعہ شروع کریں','Mutalaa shuru karein')}<ArrowRight size={18}/></AnimatedButton></div><Artwork name="hero" className="academy-hero-art" priority/></section>
      <section className="academy-summary" aria-label={text('Learning progress','مطالعے کی پیش رفت','Mutalaay ki pesh raft')}><div><strong>{complete}</strong><span>{text('Lessons completed','مکمل اسباق','Mukammal asbaaq')}</span></div><div><strong>{rows.length}</strong><span>{text('Lessons explored','دیکھے گئے اسباق','Dekhay gaye asbaaq')}</span></div><div><strong>{catalog.tracks.length}</strong><span>{text('Learning tracks','مطالعے کے شعبے','Mutalaay ke shobay')}</span></div><p>{auth.user?text('Progress and notes save to your account.','پیش رفت اور نوٹس آپ کے اکاؤنٹ میں محفوظ ہوتے ہیں۔','Pesh raft aur notes account mein mehfooz hotay hain.'):text('Explore as a guest. Your progress stays on this device.','بطور مہمان پڑھیں۔ پیش رفت اسی آلے میں محفوظ رہتی ہے۔','Mehman ke taur par parhein. Pesh raft isi device par rehti hai.')}</p></section>
      {rows.length>0&&<section className="academy-continue"><h2>{text('Continue Learning','مطالعہ جاری رکھیں','Mutalaa jari rakhein')}</h2><div className="academy-recent">{rows.slice(0,3).map(r=>{const l=catalog.lessons.find(l=>l.id===r.lessonId);return l&&<a href={link('learn?lesson='+encodeURIComponent(l.id))} key={r.lessonId}><BookOpen/><span>{title(l)}<small>{text('Step','مرحلہ','Marhala')} {r.currentStep+1} / {l.steps.length} · {r.status==='completed'?text('Completed','مکمل','Mukammal'):text('In progress','جاری','Jari')}</small></span><ArrowRight/></a>;})}</div></section>}
      <section className="academy-tutor-intro"><Sparkles aria-hidden="true"/><div><h2>{text('A patient teacher, one step at a time.','ایک وقت میں ایک مرحلہ، تحمل سے رہنمائی۔','Aik waqt mein aik marhala, tahammul se rehnumai.')}</h2><p>{text('Choose Guided Learning, Ask Anything or Story Learning inside a lesson. The tutor uses approved evidence and explains its limits.','سبق میں رہنمائی، سوال یا کہانی کا انداز چنیں۔ معاون منظور شدہ شواہد اور ان کی حدود واضح کرتا ہے۔','Sabaq mein rehnumai, sawal ya kahani ka andaaz chunein. Tutor manzoor shuda shawahid aur un ki hudood wazeh karta hai.')}</p><form className="academy-topic" onSubmit={e=>{e.preventDefault();void task(async()=>{const match=await academyRequest<{id:string}|null>('/topics?q='+encodeURIComponent(topic),{public:true});if(match)navigate('learn?lesson='+encodeURIComponent(match.id));else setNotice(text('No supported lesson matched. Browse a track or try a specific topic.','متعلقہ سبق نہیں ملا۔ شعبہ دیکھیں یا واضح موضوع لکھیں۔','Mutaliqa sabaq nahin mila. Shoba dekhein ya wazeh mauzu likhein.'));});}}><label htmlFor="academy-topic">{text('What would you like to learn?','آپ کیا سیکھنا چاہتے ہیں؟','Aap kya seekhna chahtay hain?')}</label><div className="academy-actions"><input id="academy-topic" value={topic} maxLength={500} onChange={e=>setTopic(e.target.value)} placeholder="Mujhe Ghazwa-e-Badr sikhao"/><button className="chip" disabled={busy||topic.trim().length<3||!online}>{text('Find my lesson','میرا سبق تلاش کریں','Mera sabaq talash karein')}</button></div></form></div></section>
      <div className="academy-browser-heading"><h2>{text('Find your next learning path','اگلا مطالعہ منتخب کریں','Agla mutalaa chunein')}</h2><label className="academy-search"><Search size={18}/><span className="sr-only">{text('Search learning topics','موضوع تلاش کریں','Mauzu talash karein')}</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={text('Search learning topics','موضوع تلاش کریں','Mauzu talash karein')}/></label></div>
      <nav className="academy-categories" aria-label={text('Learning categories','مطالعے کے شعبے','Mutalaay ke shobay')}><button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>{text('All topics','تمام موضوعات','Tamam mauzuat')}</button>{catalog.tracks.map(track=><button key={track.id} aria-pressed={filter===track.id} onClick={()=>setFilter(track.id)}>{language==='ur'?track.titleUr:track.title}</button>)}</nav>
      {search&&<button className="chip" onClick={()=>setSearch('')}>{text('Clear Search','تلاش صاف کریں','Talash saaf karein')}</button>}<div className="academy-tracks">
        {catalog.tracks.map(track => {
          const matchingLessons = candidates.filter(lesson => lesson.trackId === track.id);
          if (!matchingLessons.length) return null;

          const trackLessons = catalog.lessons.filter(lesson => lesson.trackId === track.id);
          const completed = trackLessons.filter(lesson => sessionsByLesson.get(lesson.id)?.status === 'completed').length;
          const resume = rows
            .filter(row => row.status === 'in_progress' && matchingLessons.some(lesson => lesson.id === row.lessonId))
            .sort((a, b) => (b.lastAccessedAt ?? '').localeCompare(a.lastAccessedAt ?? ''))[0];
          const nextLesson = matchingLessons.find(lesson => sessionsByLesson.get(lesson.id)?.status !== 'completed');
          const actionLesson = resume?.lessonId ?? nextLesson?.id ?? matchingLessons[0].id;
          const actionLabel = resume
            ? text('Continue Learning', 'مطالعہ جاری رکھیں', 'Mutalaa jari rakhein')
            : nextLesson
              ? text('Start Learning', 'مطالعہ شروع کریں', 'Mutalaa shuru karein')
              : text('Review lessons', 'اسباق دہرائیں', 'Asbaaq dohrayein');

          return <section className="academy-track" key={track.id}>
            <Artwork name={trackArt[track.id]}/>
            <h3><a href={link('learn?track='+encodeURIComponent(track.id))}>{language === 'ur' ? track.titleUr : track.title}</a></h3>
            <p>{t(track.description)}</p>
            <div className="academy-track-meta">
              <span>{text('Beginner', 'ابتدائی', 'Ibtidai')}</span>
              <span>{trackLessons.length} {text('lessons', 'اسباق', 'asbaaq')}</span>
            </div>
            {trackLessons.some(lesson => sessionsByLesson.has(lesson.id)) &&
              <p className="academy-track-progress">
                {text('Completed lessons', 'مکمل اسباق', 'Mukammal asbaaq')} <bdi>{completed} / {trackLessons.length}</bdi>
              </p>}
            <div className="academy-track-action">
              <AnimatedButton href={link((resume ? 'learn?lesson=' : 'learn?preview=1&lesson=') + encodeURIComponent(actionLesson))}>
                {actionLabel}<ArrowRight size={16}/>
              </AnimatedButton>
            </div>
            <details open={filter === track.id}>
              <summary>{text('Explore lessons', 'اسباق دیکھیں', 'Asbaaq dekhein')} <span>{matchingLessons.length}</span></summary>
              {matchingLessons.map(lesson => <a className="academy-lesson-link" key={lesson.id} href={link('learn?preview=1&lesson=' + encodeURIComponent(lesson.id))}>
                <span>{sessionsByLesson.get(lesson.id)?.status === 'completed' ? <Check size={16}/> : <BookOpen size={16}/>}</span>
                <span>{title(lesson)}<small>{lesson.coverage === 'awaiting-review'
                  ? text('Awaiting historical source review', 'تاریخی ماخذ کے جائزے کا انتظار', 'Tareekhi maakhaz ke jaizay ka intezar')
                  : text('Source-linked passage study', 'حوالوں کے ساتھ آیات کا مطالعہ', 'Hawalon ke saath aayat ka mutalaa')
                }</small></span><ArrowRight size={16}/>
              </a>)}
            </details>
          </section>;
        })}
      </div>
      {!candidates.length && <p role="status">{text('No matching lessons. Try a broader topic.', 'کوئی سبق نہیں ملا۔ دوسرا موضوع تلاش کریں۔', 'Koi sabaq nahin mila. Doosra mauzu talash karein.')}</p>}
      {auth.user&&Object.keys(readGuestAcademy()).length>0&&<section className="academy-panel"><h2>{text('Bring your guest learning with you','مہمان کی پیش رفت ساتھ لائیں','Mehman ki pesh raft saath layein')}</h2><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{text('I consent to importing guest academy progress and notes into this account.','میں مہمان اکیڈمی کی پیش رفت اور نوٹس اس اکاؤنٹ میں منتقل کرنے کی اجازت دیتا ہوں۔','Main mehman academy ki pesh raft aur notes is account mein import karne ki ijazat deta hoon.')}</label><button className="chip" disabled={!consent||busy} onClick={()=>void task(importGuest)}>{text('Import guest learning','مہمان کا مطالعہ منتقل کریں','Mehman ka mutalaa import karein')}</button></section>}
      <a href={link('course?path=foundations')}>{text('Visit the original introductory study library','ابتدائی مطالعے کی پرانی لائبریری دیکھیں','Ibtidai mutalaay ki purani library dekhein')} ↗</a>
    </>:<>
      <a className="academy-back" href={link('learn')}>← {text('All learning tracks','تمام شعبے','Tamam shobay')}</a>
      {preview?<section className="academy-preview"><AcademyIllustration key={lesson.id} trackId={lesson.trackId} lessonId={lesson.id}/><div><span className="academy-kicker">{text('YOUR NEXT CHAPTER','آپ کا اگلا باب','Aap ka agla baab')}</span><h1>{title(lesson)}</h1><p>{text('Explore the linked evidence through a guided reading, thoughtful questions and reflection.','مرحلہ وار مطالعے، سوالات اور غور و فکر کے ذریعے منسلک شواہد دیکھیں۔','Marhala waar mutalaa, sawalat aur ghor o fikr se munsalik shawahid dekhein.')}</p><p className="academy-caution">{t(lesson.limitation)}</p><h2>{text('Learning objectives','مطالعے کے مقاصد','Mutalaay ke maqaasid')}</h2><ul>{lesson.objectives.map(o=><li key={o}>{t(o)}</li>)}</ul><h2>{text('Course outline','سبق کا خاکہ','Sabaq ka khaka')}</h2><ol>{lesson.steps.map(s=><li key={s.id}>{t(s.title)}</li>)}</ol><AnimatedButton href={link('learn?lesson='+encodeURIComponent(lesson.id))}>{text('Start Lesson','سبق شروع کریں','Sabaq shuru karein')}<ArrowRight size={18}/></AnimatedButton></div></section>:<div className="academy-workspace">{mobile?<><button className="chip" onClick={()=>setDrawerOpen(true)}>{text('Course outline','سبق کا خاکہ','Sabaq ka khaka')}</button><MobileDrawer open={drawerOpen} onClose={()=>setDrawerOpen(false)} title={text('Course outline','سبق کا خاکہ','Sabaq ka khaka')}><details open={true} onToggle={e=>setOutlineOpen(e.currentTarget.open)}><summary>{text('Course outline','سبق کا خاکہ','Sabaq ka khaka')}</summary><h2>{title(lesson)}</h2><ol>{lesson.steps.map((s,i)=><li key={s.id} aria-current={step===i?'step':undefined}><span>{i<step?<Check size={15}/>:i+1}</span>{text(s.title, ['شواہد پڑھیں','معنی اور حدود سمجھیں','غور و فکر اور جائزہ'][i],['Shawahid parhein','Maani aur hudood samjhein','Ghor o fikr aur jaiza'][i])}</li>)}</ol><progress aria-label={text('Learning progress','مطالعے کی پیش رفت','Mutalaay ki pesh raft')} value={session?.status==='completed'?lesson.steps.length:step} max={lesson.steps.length}/><p>{text('Step','مرحلہ','Marhala')} {step+1} / {lesson.steps.length}</p></details></MobileDrawer></>:<aside className="academy-outline"><details open={outlineOpen} onToggle={e=>setOutlineOpen(e.currentTarget.open)}><summary>{text('Course outline','سبق کا خاکہ','Sabaq ka khaka')}</summary><h2>{title(lesson)}</h2><ol>{lesson.steps.map((s,i)=><li key={s.id} aria-current={step===i?'step':undefined}><span>{i<step?<Check size={15}/>:i+1}</span>{text(s.title, ['شواہد پڑھیں','معنی اور حدود سمجھیں','غور و فکر اور جائزہ'][i],['Shawahid parhein','Maani aur hudood samjhein','Ghor o fikr aur jaiza'][i])}</li>)}</ol><progress aria-label={text('Learning progress','مطالعے کی پیش رفت','Mutalaay ki pesh raft')} value={session?.status==='completed'?lesson.steps.length:step} max={lesson.steps.length}/><p>{text('Step','مرحلہ','Marhala')} {step+1} / {lesson.steps.length}</p></details></aside>}
      <section className="academy-lesson"><AcademyIllustration key={lesson.id} trackId={lesson.trackId} lessonId={lesson.id} step={String(step)} className="academy-story-header"/><span className="academy-kicker">{text('YOUR LEARNING SPACE','آپ کی مطالعہ گاہ','AAP KI MUTALAA GAH')}</span><h1>{title(lesson)}</h1><button className="chip" disabled={busy||!auth.user} onClick={()=>void task(async()=>{await backendRequest('/api/bookmarks',{method:'POST',body:{contentType:'lesson',contentRef:lesson.id}});setNotice(text('Lesson saved to your account.','سبق آپ کے اکاؤنٹ میں محفوظ ہو گیا۔','Sabaq aap ke account mein mehfooz ho gaya.'));})}>{text('Save lesson','سبق محفوظ کریں','Sabaq mehfooz karein')}</button><p className="academy-caution">{text('Passage study. Full historical lessons await scholarly review.','ماخذ کا مطالعہ۔ مکمل تاریخی اسباق علمی جائزے کے منتظر ہیں۔','Maakhaz ka mutalaa. Mukammal tareekhi asbaaq ilmi jaizay ke muntazir hain.')}</p><h2>{text(lesson.steps[step].title,['شواہد پڑھیں','معنی اور حدود سمجھیں','غور و فکر اور جائزہ'][step],['Shawahid parhein','Maani aur hudood samjhein','Ghor o fikr aur jaiza'][step])}</h2><details className="academy-objectives"><summary>{text('Learning objectives','مطالعے کے مقاصد','Mutalaay ke maqaasid')}</summary><ul>{lesson.objectives.map(o=><li key={o}>{t(o)}</li>)}</ul></details>
      <div className="academy-mode" role="group" aria-label={text('Tutoring mode','تدریس کا انداز','Tadrees ka andaaz')}>{(['guided','ask','story'] as const).map(m=><button className="chip" key={m} aria-pressed={mode===m} disabled={busy} onClick={()=>{setMode(m);setResponse(null);}}>{m==='guided'?text('Guided Learning','مرحلہ وار مطالعہ','Marhala waar mutalaa'):m==='ask'?text('Ask Anything','سوال پوچھیں','Sawal poochhein'):text('Story Learning','واقعات سے سیکھیں','Waqiat se seekhein')}</button>)}</div>
      {!online&&<p className="academy-caution">{text('Academy service unavailable. Public source reading remains available.','اکیڈمی سروس دستیاب نہیں۔ عوامی ماخذ پڑھ سکتے ہیں۔','Academy service dastiyab nahin. Awaami maakhaz parh saktay hain.')}</p>}
      {available===false&&<p className="academy-caution">{text('AI teaching is awaiting approved evidence for this step. Read the linked passages; no unsupported narrative will be generated.','اس مرحلے کی اے آئی تدریس کے لیے منظور شدہ شواہد درکار ہیں۔ منسلک آیات پڑھیں؛ غیر مصدقہ کہانی نہیں بنائی جائے گی۔','Is marhalay ki AI tadrees ke liye manzoor shuda shawahid darkar hain. Munsalik aayat parhein; ghair musaddaqa kahani nahin banai jaye gi.')}</p>}
      {!auth.user&&<p><a href={link('/auth/login?next='+encodeURIComponent('/learn?lesson='+lesson.id))}>{text('Sign in to use the AI tutor. Public source reading stays available.','اے آئی معاون کے لیے سائن ان کریں۔ عوامی ماخذ پڑھ سکتے ہیں۔','AI tutor ke liye sign in karein. Awaami maakhaz parh saktay hain.')}</a></p>}
      <div className="academy-actions"><AnimatedButton disabled={busy||!session||!auth.user} onClick={()=>void task(()=>explain('explain'))}><Sparkles size={18}/>{busy?text('Preparing your lesson…','سبق تیار ہو رہا ہے…','Sabaq tayyar ho raha hai…'):text('Teach this step','یہ مرحلہ سمجھائیں','Yeh marhala samjhayein')}</AnimatedButton>{[['simple','Explain Simply','آسان وضاحت','Asan wazahat'],['detail','Explain in More Detail','مزید وضاحت','Mazeed wazahat'],['example','Give Example','مثال دیں','Misaal dein'],['summary','Summarize','خلاصہ','Khulasa']].map(([a,en,ur,roman])=><button className="chip" disabled={busy||!auth.user||!session} key={a} onClick={()=>void task(()=>explain(a))}>{text(en,ur,roman)}</button>)}</div>
      {response&&!quiz&&<Answer answer={response}/>}
      <button className="academy-source-toggle" aria-expanded={sourceOpen} onClick={()=>setSourceOpen(!sourceOpen)}>{text('Show Sources','ماخذ دیکھیں','Maakhaz dekhein')} · {sources.length}</button>{sourceOpen&&<section aria-label={text('Source references','ماخذ کے حوالے','Maakhaz ke hawalay')}><SourceCards items={sources}/>{!sources.length&&<p>{text('No reviewed source mapping yet. This topic is awaiting content review.','ابھی مصدقہ ماخذ موجود نہیں۔ موضوع مواد کے جائزے کا منتظر ہے۔','Abhi musaddaqa maakhaz maujood nahin. Mauzu mawad ke jaizay ka muntazir hai.')}</p>}{sources.some(s=>s.kind==='quran')&&<QuranCredit/>}</section>}
      <details className="academy-panel academy-tutor" open={outlineOpen||mode==='ask'}><summary>{text('Open AI tutor','اے آئی معاون کھولیں','AI tutor kholein')}</summary><h3><MessageCircle size={20}/>{text('Ask AI Tutor','اے آئی معاون سے پوچھیں','AI tutor se poochhein')}</h3><p>{text('Ask about this step. Your notes stay private; chat stays in this tab.','اس مرحلے کے بارے میں پوچھیں۔ نوٹس ذاتی ہیں؛ گفتگو اسی ٹیب میں رہتی ہے۔','Is marhalay ke baray mein poochhein. Notes zaati hain; chat isi tab mein rehti hai.')}</p>{thread.map((entry,i)=><div key={i}><p className="academy-question">{entry.question}</p><Answer answer={entry.answer}/></div>)}<form onSubmit={e=>{e.preventDefault();void task(()=>explain('question'));}}><label htmlFor="academy-question">{text('Your question or reflection','آپ کا سوال یا جواب','Aap ka sawal ya jawab')}</label><textarea id="academy-question" value={question} maxLength={1500} onChange={e=>setQuestion(e.target.value)} placeholder={text('What would you like to understand?','آپ کیا سمجھنا چاہتے ہیں؟','Aap kya samajhna chahtay hain?')}/><div className="academy-actions"><button className="chip" disabled={busy||!auth.user||question.trim().length<3}>{text('Ask AI','اے آئی سے پوچھیں','AI se poochhein')}</button><button type="button" className="chip" disabled={busy||!auth.user||question.trim().length<3} onClick={()=>void task(()=>explain('feedback'))}>{text('Review my understanding','میری سمجھ کا جائزہ لیں','Meri samajh ka jaiza lein')}</button></div></form><small>{text('Feedback is formative guidance, not a qualification or personal fatwa.','رائے تربیتی رہنمائی ہے، سند یا ذاتی فتویٰ نہیں۔','Raye tarbiyati rehnumai hai, sanad ya zaati fatwa nahin.')}</small></details>
      <section className="academy-panel"><h3>{text('Check your understanding','اپنی سمجھ جانچیں','Apni samajh jaanchein')}</h3><label htmlFor="academy-quiz-kind">{text('Question format','سوال کی قسم','Sawal ki qism')}</label><select id="academy-quiz-kind" value={quizKind} onChange={e=>setQuizKind(e.target.value as 'mcq'|'true-false')} disabled={busy}><option value="mcq">{text('Multiple choice','کثیر الانتخاب','Kaseer-ul-intikhab')}</option><option value="true-false">{text('True or false','درست یا غلط','Durust ya ghalat')}</option></select><button className="chip" disabled={busy||!auth.user||!session} onClick={()=>void task(()=>explain('quiz'))}>{text('Take Quiz','مختصر امتحان','Mukhtasar imtihan')}</button>{quiz&&<fieldset disabled={busy||Boolean(score)}><legend>{quiz.question}</legend>{quiz.options.map((option,i)=><label className="academy-option" key={i}><input type="radio" name="academy-answer" checked={choice===i} onChange={()=>setChoice(i)}/>{option}</label>)}<button className="chip" disabled={choice===null||Boolean(score)} onClick={()=>void task(async()=>{if(!session)return;const turn=epoch.current;const value=await academyRequest<{score:number;total:number;explanation:string}>('/sessions/'+session.id+'/quiz',{method:'POST',body:{assessmentId:quiz.id,answers:[choice],submissionId:crypto.randomUUID()}});if(turn===epoch.current)setScore(value);})}>{text('Check answer','جواب جانچیں','Jawab jaanchein')}</button></fieldset>}{quiz&&response&&<SourceCards items={response.sourceReferences}/>} {score&&<div role="status"><strong>{score.score} / {score.total}</strong><p>{score.explanation}</p></div>}</section>
      <label className="academy-note">{text('Your private study notes','آپ کے ذاتی مطالعے کے نوٹس','Aap ke zaati mutalaay ke notes')}<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={4000}/></label><div className="academy-actions academy-step-actions"><button className="chip" disabled={busy||!session||step===0} onClick={()=>void task(()=>save('previous'))}>{text('Previous Step','پچھلا مرحلہ','Pichla marhala')}</button><button className="chip" disabled={busy||!session} onClick={()=>void task(()=>save('save'))}>{text('Save Progress','پیش رفت محفوظ کریں','Pesh raft mehfooz karein')}</button><AnimatedButton disabled={busy||!session} onClick={()=>void task(()=>save(step===lesson.steps.length-1?'finish':'next'))}>{step===lesson.steps.length-1?text('Finish Lesson','سبق مکمل کریں','Sabaq mukammal karein'):text('Continue','جاری رکھیں','Jari rakhein')}<ArrowRight size={16}/></AnimatedButton></div>{session?.status==='completed'&&<p role="status">{text('Lesson completed. Return whenever you want to review.','سبق مکمل۔ دوبارہ مطالعے کے لیے کبھی بھی واپس آئیں۔','Sabaq mukammal. Dobara mutalaay ke liye kabhi bhi wapas aayein.')}</p>}
      </section></div>}
    </>}{error&&<div className="academy-error" role="alert">{t(error)}<button className="chip" onClick={()=>navigate('learn')}>{text('Back to Academy','اکیڈمی واپس جائیں','Academy wapas jayein')}</button></div>}{notice&&<p className="academy-notice" role="status">{t(notice)}</p>}<p className="academy-footer-note">{text('Check sources. Consult qualified scholars for religious rulings.','ماخذ جانچیں۔ دینی مسائل میں مستند علماء سے رجوع کریں۔','Maakhaz jaanchein. Deeni masail mein mustanad ulama se rujoo karein.')}</p>
  </div>;
}
