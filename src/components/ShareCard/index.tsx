import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { renderShareCard, type ShareSnapshot } from '../../utils/shareCard';
import { saveCard } from '../../services/savedCards';
import styles from './index.module.css';

export default function ShareCard({ snapshot, onClose }: { snapshot: ShareSnapshot; onClose: () => void }) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [result,setResult]=useState<{blob:Blob;url:string}|null>(null);
  const [message,setMessage]=useState('正在生成卡片…');
  const [busy,setBusy]=useState(false);
  const [saved,setSaved]=useState(false);
  const id=useRef(crypto.randomUUID());
  useEffect(()=>{
    const modal=dialog.current!;modal.showModal();
    let cancelled=false,url:string|undefined;
    renderShareCard(snapshot).then(blob=>{
      if(cancelled)return;url=URL.createObjectURL(blob);setResult({blob,url});setMessage('把这一刻，分享出去');
    }).catch(()=>{if(!cancelled)setMessage('卡片生成失败，请关闭后重试');});
    return ()=>{cancelled=true;if(url)URL.revokeObjectURL(url);modal.close();};
  },[snapshot]);
  const download=()=>{if(!result)return;const a=document.createElement('a');a.href=result.url;a.download='RoLingo-card.png';a.click();};
  const share=async(target:string)=>{
    if(!result)return;
    const file=new File([result.blob],'RoLingo-card.png',{type:'image/png'});
    if(navigator.canShare?.({files:[file]})&&navigator.share){
      setBusy(true);setMessage(`请在系统分享菜单中选择${target}`);
      try{await navigator.share({files:[file],title:'RoLingo',text:snapshot.sentence});setMessage('分享操作已完成');}
      catch(error){if(!(error instanceof Error&&error.name==='AbortError'))setMessage('系统分享不可用，请保存图片后分享');}
      finally{setBusy(false);}
    }else{download();setMessage(`图片已下载，请打开${target}选择这张图片分享`);}
  };
  const save=async()=>{
    if(!result)return;setBusy(true);
    try{await saveCard({id:id.current,image:result.blob,sentence:snapshot.sentence,createdAt:Date.now(),layoutVersion:2});setSaved(true);setMessage('已保存到 RoLingo，可在首页查看');}
    catch{setMessage('本机存储不可用，请选择保存图片');}finally{setBusy(false);}
  };
  return createPortal(<dialog ref={dialog} className={styles.dialog} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}} aria-labelledby="share-title">
    <div className={styles.panel}>
      <header><h2 id="share-title">分享这一刻</h2><button aria-label="关闭分享" onClick={onClose}>×</button></header>
      <div className={styles.preview}>{result?<img src={result.url} alt="图片、单词和当前回复组成的分享卡片"/>:<span>{message}</span>}</div>
      <p role="status">{message}</p>
      <div className={styles.targets}>
        <button disabled={!result||busy||saved} onClick={save}><span className={styles.appIcon}><img src="/rolingo-logo.png" alt=""/></span><span>{saved?'已收藏':'RoLingo'}</span></button>
        <button disabled={!result||busy} onClick={()=>share('微信')}><span className={`${styles.appIcon} ${styles.wechat}`}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M27 10C8 3 1 27 15 31l-2 6 8-4c17 1 23-17 6-23" fill="white"/><path d="M32 22c-15-3-20 14-6 18l8-1 5 3-1-5c10-8 3-16-6-15" fill="white" stroke="#36b765" strokeWidth="2"/><g fill="#36b765"><circle cx="17" cy="19" r="2"/><circle cx="27" cy="19" r="2"/><circle cx="28" cy="30" r="1.6"/><circle cx="36" cy="30" r="1.6"/></g></svg></span><span>微信</span></button>
        <button disabled={!result||busy} onClick={()=>share('小红书')}><span className={`${styles.appIcon} ${styles.redbook}`}>小红书</span><span>小红书</span></button>
        <button disabled={!result||busy} onClick={()=>{download();setMessage('图片已下载');}}><span className={`${styles.appIcon} ${styles.download}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5"/></svg></span><span>保存图片</span></button>
      </div>
    </div>
  </dialog>,document.body);
}
