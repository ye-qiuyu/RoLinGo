import { useNavigate } from 'react-router-dom';
import { useEffect, useLayoutEffect, useState, useRef } from 'react';
import useImageStore from '../../store/imageStore';
import { analyzeImage } from '../../services/visionService';
import { Role, VisionAnalysisResult } from '../../types';
import styles from './index.module.css';
import { themeStyle } from '../../utils/roleThemes';
import Icon from '../../components/Icon';
import VoicePractice from '../../components/VoicePractice';
import { useRoleSpeech } from '../../hooks/useRoleSpeech';
import FlipCard from '../../components/FlipCard';
import ShareCard from '../../components/ShareCard';
import { captureShareCard, type ShareSnapshot } from '../../utils/shareCard';
import { useTimedFlip, WORD_FLIP_MS } from '../../hooks/useTimedFlip';

const roles: Role[] = ['Robot', 'RealPerson', 'ProProfessor', 'Poet', 'FunnyBone'];
const roleNames: Record<Role, string> = { Robot: 'Robot', RealPerson: 'Buddy', ProProfessor: 'Professor', Poet: 'Poet', FunnyBone: 'Joker' };
const initialIndices: Record<Role, number> = { Robot: 0, RealPerson: 0, ProProfessor: 0, Poet: 0, FunnyBone: 0 };
function RoleAvatar({ role }: { role: Role }) {
  if (role === 'Robot') return <svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 12v10" stroke="#263238" strokeWidth="4"/><circle cx="40" cy="10" r="5" fill="#ffe4a8"/><rect x="15" y="23" width="50" height="43" rx="12" fill="#e8edf0"/><path d="M10 37v16m60-16v16" stroke="#263238" strokeWidth="6" strokeLinecap="round"/><circle cx="29" cy="40" r="5" fill="#263238"/><circle cx="51" cy="40" r="5" fill="#263238"/><path d="M29 55h22" stroke="#263238" strokeWidth="4" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 80 80" aria-hidden="true">
    <path d="M11 85V69q4-17 29-17t29 17v16" fill={role === 'ProProfessor' ? '#f3e6c6' : role === 'FunnyBone' ? '#684ea5' : role === 'Poet' ? '#418e89' : '#426a99'}/>
    <rect x="34" y="48" width="12" height="14" rx="5" fill="#e5ad83"/><ellipse cx="40" cy="34" rx="19" ry="23" fill="#f3c399"/>
    <path d={role === 'ProProfessor' ? 'M21 33Q12 11 29 14Q40 1 54 15Q68 16 59 34L54 23Q42 29 26 23Z' : role === 'FunnyBone' ? 'M20 32Q13 11 29 15L31 6 42 14 53 7 54 17Q68 20 59 33L53 24Q35 30 26 22Z' : 'M20 35Q12 9 39 10Q66 7 60 35L53 24Q34 31 24 23Z'} fill={role === 'ProProfessor' ? '#e3e4e6' : '#37302f'}/>
    <g fill="#37302f"><circle cx="32" cy="35" r="2"/><circle cx="48" cy="35" r="2"/></g>
    {role === 'ProProfessor' && <g fill="none" stroke="#4e4b4b" strokeWidth="2"><rect x="24" y="29" width="14" height="12" rx="4"/><rect x="42" y="29" width="14" height="12" rx="4"/><path d="M38 33h4"/></g>}
    <path d={role === 'FunnyBone' ? 'M30 44Q40 59 51 43Z' : 'M33 46q7 6 14-1'} fill={role === 'FunnyBone' ? '#fff' : 'none'} stroke="#9e5543" strokeWidth="2" strokeLinecap="round"/>
    {role === 'Poet' && <g><path d="M19 23Q18 5 39 7Q56 6 61 22Z" fill="#386D58"/><path d="M54 24Q58 4 72 7Q69 21 54 24" fill="#f9edca"/><path d="M53 29 66 12" stroke="#386D58" strokeWidth="2"/></g>}
    {role === 'ProProfessor' && <path d="m34 62 6 5 6-5-3 18h-6Z" fill="#a36343"/>}
  </svg>;
}

function LearningText({ text, terms }: { text: string; terms: string[] }) {
  const ranges: { start: number; end: number }[] = [];
  for (const term of [...terms].sort((a, b) => b.length - a.length)) {
    if (!term) continue;
    let start = text.indexOf(term);
    while (start >= 0) {
      const end = start + term.length;
      if (!/[a-zA-Z]/.test(text[start - 1] || '') && !/[a-zA-Z]/.test(text[end] || '') && !ranges.some(r => start < r.end && end > r.start)) ranges.push({ start, end });
      start = text.indexOf(term, end);
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  let cursor = 0;
  const parts = ranges.map(({ start, end }) => {
    const plain = text.slice(cursor, start); cursor = end;
    return <span key={start}>{plain}<u className={styles.learningWord}>{text.slice(start, end)}</u></span>;
  });
  return <>{parts}{text.slice(cursor)}</>;
}
function PhotoLabels({ image, analysis }: { image: string; analysis: VisionAnalysisResult | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState({ width: 1, height: 1 });
  const [display, setDisplay] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const photo = box.current;
    const canvas = photo?.parentElement;
    if (!photo || !canvas) return;
    const measure = () => {
      const css = getComputedStyle(canvas);
      const siblings = Array.from(canvas.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== photo && getComputedStyle(el).position !== 'absolute' && getComputedStyle(el).position !== 'fixed');
      const used = siblings.reduce((total, el) => total + el.getBoundingClientRect().height, 0);
      const available = canvas.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) - used - parseFloat(css.rowGap) * siblings.length;
      const maxHeight = Math.max(1, Math.min(available, window.innerHeight * .54));
      const maxWidth = canvas.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const scale = Math.min(maxWidth / natural.width, maxHeight / natural.height);
      const next = { width: natural.width * scale, height: natural.height * scale };
      setDisplay(old => Math.abs(old.width-next.width)<.5 && Math.abs(old.height-next.height)<.5 ? old : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    Array.from(canvas.children).filter(el => el !== photo).forEach(el => observer.observe(el));
    measure();
    return () => observer.disconnect();
  }, [natural]);
  const [positions, setPositions] = useState<Record<number, { x: number; y: number }>>({});
  const { flipped, flip, reset } = useTimedFlip();
  const [reading, setReading] = useState<number | null>(null);
  const pendingClick = useRef<{ index: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const suppressClick = useRef(false);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const labels = [...(analysis?.keywords || []), ...(analysis?.detection || []).map(d => d.keyword)].filter((word, i, all) => all.findIndex(w => w.toLowerCase() === word.toLowerCase()) === i);
  useEffect(() => {
    setPositions({}); reset(); setReading(null);
    return () => { if (pendingClick.current) clearTimeout(pendingClick.current.timer); pendingClick.current = null; window.speechSynthesis?.cancel(); };
  }, [image, reset]);
  useLayoutEffect(() => {
    const photo = box.current;
    if (!photo || !analysis || !display.width) return;
    const buttons = Array.from(photo.querySelectorAll<HTMLButtonElement>('[data-word]'));
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const next: Record<number, { x: number; y: number }> = {};
    buttons.forEach((button, index) => {
      const w = button.offsetWidth / display.width * 100;
      const h = button.offsetHeight / display.height * 100;
      const bound = (x: number, y: number) => ({ x: Math.max(1, Math.min(99-w,x)), y: Math.max(1, Math.min(99-h,y)) });
      const detection = analysis.detection?.find(d => d.keyword.toLowerCase() === button.dataset.word?.toLowerCase());
      const candidates = Array.from({length:80}, () => bound(2+Math.random()*Math.max(0,96-w), 2+Math.random()*Math.max(0,96-h)));
      if (detection) {
        const {left,top,width,height} = detection.location;
        candidates.unshift(bound(left+width,top),bound(left-w,top),bound(left+(width-w)/2,top+height),bound(left,top-h));
      }
      const score = (p: {x:number;y:number}) => placed.reduce((sum,r) => sum + Math.max(0,Math.min(p.x+w+2,r.x+r.w)-Math.max(p.x-2,r.x)) * Math.max(0,Math.min(p.y+h+2,r.y+r.h)-Math.max(p.y-2,r.y)), 0);
      const best = candidates.reduce((a,b) => score(b)<score(a) ? b : a);
      next[index] = best; placed.push({...best,w,h});
    });
    setPositions(next);
  }, [analysis, display.width, display.height]);
  const activate = (index: number, word: string) => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    if (pendingClick.current?.index === index) {
      clearTimeout(pendingClick.current.timer); pendingClick.current = null;
      if (!window.speechSynthesis) return;
      window.dispatchEvent(new Event('rolingo-stop-audio'));
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word); utterance.lang = 'en-US'; utterance.rate = 0.9;
      utterance.onstart = () => setReading(index);
      utterance.onend = utterance.onerror = () => setReading(null);
      window.speechSynthesis.speak(utterance);
    } else {
      if (pendingClick.current) { clearTimeout(pendingClick.current.timer); flip(String(pendingClick.current.index)); }
      pendingClick.current = { index, timer: setTimeout(() => { flip(String(index)); pendingClick.current = null; }, 250) };
    }
  };
  return <div data-share-photo className={styles.photo} ref={box} style={{width:display.width || undefined,height:display.height || undefined}}>
    <img src={image} alt="分析图片" onLoad={e => setNatural({width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight})} />
    {labels.map((word, index) => {
      const position = positions[index] || { x: 2, y: 2 };
      const translation = analysis?.translations?.find(t => t.en.toLowerCase() === word.toLowerCase())?.zh || word;
      const source = analysis?.detection?.some(d => d.keyword.toLowerCase() === word.toLowerCase()) ? 'aws' : 'llm';
      return <button key={word} data-word={word} data-source={source} className={`${styles.photoLabel} ${source === 'aws' ? styles.awsCard : ''} ${flipped.has(String(index)) ? styles.flipped : ''} ${reading === index ? styles.reading : ''}`} style={{ left: `${position.x}%`, top: `${position.y}%` }}
        title="单击看中文 · 双击听发音 · 拖动调整位置" aria-label={`${word}，单击查看中文，双击朗读，拖动调整位置`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); suppressClick.current = false; drag.current = { x: e.clientX, y: e.clientY, left: position.x, top: position.y, moved: false }; }}
        onPointerMove={e => { const d = drag.current; const rect = box.current?.getBoundingClientRect(); if (!d || !rect) return; const dx = e.clientX - d.x; const dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 5) d.moved = true; if (!d.moved) return; const labelWidth = e.currentTarget.offsetWidth; const labelHeight = e.currentTarget.offsetHeight; setPositions(p => ({ ...p, [index]: { x: Math.max(0, Math.min(100 - labelWidth / rect.width * 100, d.left + dx / rect.width * 100)), y: Math.max(0, Math.min(100 - labelHeight / rect.height * 100, d.top + dy / rect.height * 100)) } })); }}
        onPointerUp={() => { suppressClick.current = !!drag.current?.moved; drag.current = null; }}
        onPointerCancel={() => { drag.current = null; suppressClick.current = false; }}
        onClick={() => activate(index, word)}>
        <FlipCard flipped={flipped.has(String(index))} front={word} back={translation} frontClassName={styles.cardFront} backClassName={styles.cardBack} />
      </button>;
    })}
  </div>;
}
export default function ImageProcess() {
  const navigate = useNavigate();
  const imageData = useImageStore(s => s.imageData);
  const clearImageData = useImageStore(s => s.clearImageData);
  const [analysis, setAnalysis] = useState<VisionAnalysisResult | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role>('Poet');
  const [indices, setIndices] = useState(initialIndices);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [shareSnapshot, setShareSnapshot] = useState<ShareSnapshot | null>(null);
  const sentenceFlip = useTimedFlip(WORD_FLIP_MS * 2);
  const [favorites, setFavorites] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('rolingo-favorite-replies') || '[]'); } catch { return []; } });
  useEffect(() => {
    if (!imageData) { navigate('/'); return; }
    let cancelled = false;
    setLoading(true); setError(''); setAnalysis(null); setIndices({ ...initialIndices });
    analyzeImage(imageData).then(result => { if (!cancelled) setAnalysis(result); }).catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : '分析失败'); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; window.speechSynthesis?.cancel(); };
  }, [imageData, navigate]);
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(''), 3000); return () => clearTimeout(t); } }, [notice]);
  const replies = analysis?.roleReplies?.[selectedRole] || [];
  const index = indices[selectedRole];
  const reply = replies[index];
  useEffect(() => { sentenceFlip.reset(); }, [reply, sentenceFlip.reset]);
  const sentenceFlipped = sentenceFlip.flipped.has('sentence');
  const favorite = reply && favorites.includes(reply.description);
  const roleSpeech = useRoleSpeech(selectedRole, reply?.description, setNotice);
  const save = () => { if (!reply) return; const next = favorite ? favorites.filter(t => t !== reply.description) : [...favorites, reply.description]; try { localStorage.setItem('rolingo-favorite-replies', JSON.stringify(next)); setFavorites(next); } catch { setNotice('浏览器无法保存收藏'); } };
  const share = () => {
    if (!reply) return;
    const photo = document.querySelector<HTMLElement>('[data-share-photo]');
    if (!photo) return;
    try { setShareSnapshot(captureShareCard(photo, sentenceFlipped ? reply.translation : reply.description, sentenceFlipped ? [] : reply.vocabulary)); }
    catch { setNotice('图片尚未准备好，请稍后重试'); }
  };
  if (!imageData) return null;
  return <main className={styles.page} style={themeStyle(selectedRole)} data-role={selectedRole}><div className={styles.canvas}>
    <header className={styles.header}><button aria-label="返回" onClick={() => { clearImageData(); navigate('/'); }}><Icon name="back" /></button><h1 className="brand-wordmark">RoLingo</h1></header>
    <PhotoLabels image={imageData} analysis={analysis} />
    <div className={styles.roles} aria-label="选择角色">{roles.map(role => <button key={role} style={themeStyle(role)} aria-pressed={selectedRole === role} disabled={!reply || loading} onClick={() => setSelectedRole(role)} className={selectedRole === role ? styles.selected : ''}><span className={styles.circle}><RoleAvatar role={role} /></span><span>{roleNames[role]}</span></button>)}</div>
    <section className={styles.replyBox} aria-live="polite">{reply && !loading && !error ? <button className={styles.sentenceButton} data-testid="sentence-card" data-flipped={sentenceFlipped} aria-label="点击查看中文翻译" onClick={() => sentenceFlip.flip('sentence')}>
      <FlipCard flipped={sentenceFlipped} front={<p data-testid="role-reply"><LearningText text={reply.description} terms={reply.vocabulary || []} /></p>} back={<p data-testid="reply-translation">{reply.translation}</p>} frontClassName={styles.sentenceFace} backClassName={styles.sentenceFace} />
    </button> : <p data-testid="role-reply">{loading ? 'Loading...' : error || '请选择一张图片'}</p>}</section>
    <div className={styles.actions}>
      <button aria-label="朗读回复" disabled={!reply} aria-busy={roleSpeech.status === 'loading'} title={roleSpeech.status === 'loading' ? '正在生成角色语音，点击取消' : roleSpeech.status === 'playing' ? '停止朗读' : '朗读当前角色的回复'} onClick={roleSpeech.play}><Icon name={roleSpeech.status === 'playing' ? 'stop' : roleSpeech.status === 'loading' ? 'refresh' : 'speaker'} /></button><div className={styles.actionRight}>
        <button aria-label="再次生成" title={`下一条回复（${index + 1}/3）`} disabled={!reply} onClick={() => setIndices(p => ({ ...p, [selectedRole]: (p[selectedRole] + 1) % replies.length }))}><Icon name="refresh" /></button>
        <button aria-label="收藏回复" aria-pressed={!!favorite} className={favorite ? styles.saved : ''} disabled={!reply} onClick={save}><Icon name="star" /></button>
        <button aria-label="分享回复" disabled={!reply} onClick={share}><Icon name="share" /></button>
      </div>
    </div>
    <span className={styles.srOnly} data-testid="reply-counter">{index + 1} / {replies.length}</span>
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    <VoicePractice key={imageData} disabled={loading || !reply} onNotice={setNotice} />
    {shareSnapshot && <ShareCard snapshot={shareSnapshot} onClose={() => setShareSnapshot(null)} />}
  </div></main>;
}
