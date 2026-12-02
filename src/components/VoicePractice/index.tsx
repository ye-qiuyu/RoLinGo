import { useEffect, useRef, useState } from 'react';
import Icon from '../Icon';
import styles from '../../pages/ImageProcess/index.module.css';

interface Props { disabled: boolean; onNotice: (message: string) => void }

export default function VoicePractice({ disabled, onNotice }: Props) {
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'recording' | 'saving'>('idle');
  const [hasRecording, setHasRecording] = useState(false);
  const [playing, setPlaying] = useState(false);
  const held = useRef(false);
  const pending = useRef(false);
  const mounted = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recordingUrl = useRef<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

  const stopPlayback = () => {
    if (player.current) { player.current.pause(); player.current.currentTime = 0; }
    setPlaying(false);
  };
  const release = () => {
    held.current = false;
    if (recorder.current?.state === 'recording') {
      setPhase('saving');
      recorder.current.stop();
    }
  };
  useEffect(() => {
    mounted.current = true;
    const onHidden = () => { if (document.hidden) release(); };
    window.addEventListener('blur', release);
    window.addEventListener('rolingo-stop-audio', stopPlayback);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      mounted.current = false; held.current = false;
      window.removeEventListener('blur', release);
      window.removeEventListener('rolingo-stop-audio', stopPlayback);
      document.removeEventListener('visibilitychange', onHidden);
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach(track => track.stop());
      player.current?.pause();
      if (recordingUrl.current) URL.revokeObjectURL(recordingUrl.current);
    };
  }, []);

  const start = async () => {
    if (disabled || pending.current || recorder.current || held.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotice('当前浏览器不支持录音，请使用新版浏览器打开本地网站'); return;
    }
    held.current = true; pending.current = true;
    window.dispatchEvent(new Event('rolingo-stop-audio'));
    stopPlayback(); window.speechSynthesis?.cancel(); setPhase('requesting');
    let acquired: MediaStream | null = null;
    try {
      acquired = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || !held.current) {
        acquired.getTracks().forEach(track => track.stop());
        if (mounted.current) setPhase('idle');
        return;
      }
      stream.current = acquired;
      const current = new MediaRecorder(acquired);
      recorder.current = current;
      const chunks: Blob[] = [];
      let failed = false;
      current.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      current.onerror = () => {
        failed = true; held.current = false;
        acquired?.getTracks().forEach(track => track.stop());
        recorder.current = null; stream.current = null;
        if (mounted.current) { setPhase('idle'); onNotice('录音失败，请重新按住录音'); }
      };
      current.onstop = () => {
        acquired?.getTracks().forEach(track => track.stop());
        recorder.current = null; stream.current = null;
        if (!mounted.current) return;
        setPhase('idle');
        if (failed) return;
        const blob = new Blob(chunks, { type: current.mimeType || chunks[0]?.type });
        if (!blob.size) { onNotice('没有录到声音，请重新按住录音'); return; }
        player.current?.pause();
        if (recordingUrl.current) URL.revokeObjectURL(recordingUrl.current);
        recordingUrl.current = URL.createObjectURL(blob);
        const audio = new Audio(recordingUrl.current);
        audio.onended = () => { if (mounted.current) setPlaying(false); };
        audio.onerror = () => { if (mounted.current) { setPlaying(false); onNotice('无法播放这段录音，请重新录制'); } };
        player.current = audio;
        setHasRecording(true); setPlaying(false);
      };
      current.start(); setPhase('recording');
    } catch (error) {
      acquired?.getTracks().forEach(track => track.stop());
      recorder.current = null; stream.current = null; held.current = false;
      if (mounted.current) {
        setPhase('idle');
        onNotice(error instanceof DOMException && error.name === 'NotAllowedError' ? '请允许麦克风权限，然后重新按住录音' : '无法使用麦克风，请检查设备后重试');
      }
    } finally { pending.current = false; }
  };
  const play = async () => {
    if (!player.current) return;
    if (playing) { stopPlayback(); return; }
    try {
      window.dispatchEvent(new Event('rolingo-stop-audio'));
      window.speechSynthesis?.cancel();
      player.current.currentTime = 0;
      setPlaying(true);
      await player.current.play();
    } catch { if (mounted.current) { setPlaying(false); onNotice('播放失败，请再试一次'); } }
  };
  return <footer className={styles.practice}>
    <button aria-label={playing ? '停止播放录音' : '播放我的录音'} title={hasRecording ? '播放最近一次录音' : '先按住右侧按钮录音'} disabled={disabled || !hasRecording || phase !== 'idle'} onClick={play}><Icon name={playing ? 'stop' : 'play'} /></button>
    <button className={`${styles.tryButton} ${phase === 'recording' ? styles.recording : ''}`} disabled={disabled || phase === 'saving'} aria-label="按住录音，松手保存" aria-pressed={phase === 'recording'} title="按住录音，松手保存；也可按住空格或回车"
      onPointerDown={event => { if (!event.isPrimary || event.button !== 0) return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); void start(); }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) void start(); } }}
      onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); release(); } }}
      onBlur={release} onContextMenu={event => event.preventDefault()}>
      <span aria-live="polite" className={styles.practiceLabel}>{phase === 'recording' ? <>Recording…<span className={styles.practiceHint}>松手保存</span></> : phase === 'requesting' ? '正在开启麦克风…' : phase === 'saving' ? 'Saving…' : <>Try it!<span className={styles.practiceHint}>按住录音</span></>}</span>
    </button>
  </footer>;
}
