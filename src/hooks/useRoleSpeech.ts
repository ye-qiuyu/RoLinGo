import { API_BASE_URL } from '../config/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Role } from '../types';
export function useRoleSpeech(role: Role, text: string | undefined, onNotice: (message:string)=>void) {
  const [status,setStatus]=useState<'idle'|'loading'|'playing'>('idle');
  const audio=useRef<HTMLAudioElement|null>(null);
  const request=useRef<AbortController|null>(null);
  const generation=useRef(0);
  const cache=useRef(new Map<string,string>());
  const stop=useCallback(()=>{
    generation.current++;request.current?.abort();request.current=null;
    audio.current?.pause();audio.current=null;setStatus('idle');
  },[]);
  useEffect(()=>{stop();},[role,text,stop]);
  useEffect(()=>{
    window.addEventListener('rolingo-stop-audio',stop);
    return ()=>{window.removeEventListener('rolingo-stop-audio',stop);generation.current++;request.current?.abort();audio.current?.pause();cache.current.forEach(URL.revokeObjectURL);cache.current.clear();};
  },[stop]);
  const play=async()=>{
    if(!text)return;
    if(status!=='idle'){stop();return;}
    window.dispatchEvent(new Event('rolingo-stop-audio'));
    window.speechSynthesis?.cancel();
    const current=++generation.current;
    const key=JSON.stringify([role,text]);
    setStatus('loading');
    try{
      let url=cache.current.get(key);
      if(!url){
        const controller=new AbortController();request.current=controller;
        const response=await fetch(`${API_BASE_URL}/api/tts`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role,text}),signal:controller.signal});
        if(!response.ok){const data=await response.json();throw new Error(data.error||'语音生成失败');}
        const blob=await response.blob();
        if(current!==generation.current)return;
        url=URL.createObjectURL(blob);cache.current.set(key,url);
        while(cache.current.size>30){const oldest=cache.current.keys().next().value!;URL.revokeObjectURL(cache.current.get(oldest)!);cache.current.delete(oldest);}
      }
      if(current!==generation.current)return;
      const player=new Audio(url);audio.current=player;
      player.onended=()=>{if(current===generation.current)setStatus('idle');};
      player.onerror=()=>{if(current===generation.current){setStatus('idle');onNotice('音频播放失败，请重试');}};
      await player.play();
      if(current===generation.current)setStatus('playing');else player.pause();
    }catch(error){
      if(current!==generation.current)return;
      setStatus('idle');onNotice(error instanceof Error?error.message:'语音服务暂时不可用');
    }
  };
  return {play,status};
}
