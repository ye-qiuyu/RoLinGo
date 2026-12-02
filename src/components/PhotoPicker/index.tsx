import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../Icon';
import styles from './index.module.css';
export default function PhotoPicker({ onClose, onLibrary, onNativeCamera, onCapture }: {
  onClose:()=>void; onLibrary:()=>void; onNativeCamera:()=>void; onCapture:(file:File)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const video=useRef<HTMLVideoElement>(null);
  const [mode,setMode]=useState<'choice'|'camera'>('choice');
  const [error,setError]=useState('');
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{const el=dialog.current!;el.showModal();return()=>el.close();},[]);
  useEffect(()=>{
    if(mode!=='camera')return;
    let cancelled=false,stream:MediaStream|undefined;
    setError('');setReady(false);
    if(!navigator.mediaDevices?.getUserMedia){setError('当前浏览器无法预览相机，请使用设备相机或选择已有照片');return;}
    navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false}).then(async acquired=>{
      stream=acquired;if(cancelled){stream.getTracks().forEach(t=>t.stop());return;}
      if(video.current){video.current.srcObject=stream;await video.current.play();if(!cancelled)setReady(true);}
    }).catch(()=>{if(!cancelled)setError('无法打开相机，请检查摄像头权限，或选择已有照片');});
    return()=>{cancelled=true;stream?.getTracks().forEach(t=>t.stop());};
  },[mode]);
  const capture=()=>{
    const preview=video.current;if(!preview?.videoWidth || !ready)return;
    setBusy(true);const canvas=document.createElement('canvas');canvas.width=preview.videoWidth;canvas.height=preview.videoHeight;
    const ctx=canvas.getContext('2d');if(!ctx){setBusy(false);setError('无法拍摄，请重试');return;}
    ctx.drawImage(preview,0,0);
    canvas.toBlob(blob=>{if(blob){onCapture(new File([blob],`RoLingo-${Date.now()}.jpg`,{type:'image/jpeg'}));}else{setBusy(false);setError('拍照失败，请重试');}},'image/jpeg',.92);
  };
  return createPortal(<dialog ref={dialog} className={styles.dialog} aria-labelledby="photo-picker-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className={styles.panel}>
      <header><h2 id="photo-picker-title">{mode==='choice'?'添加一张照片':'拍摄这一刻'}</h2><button aria-label="关闭照片选择" onClick={onClose}>×</button></header>
      {mode==='choice'?<div className={styles.choices}>
        <button onClick={()=>setMode('camera')}><span><Icon name="camera"/></span><strong>拍照</strong></button>
        <button onClick={onLibrary}><span><Icon name="image"/></span><strong>从已有照片选择</strong></button>
      </div>:<>
        <video ref={video} autoPlay muted playsInline aria-label="相机预览" className={styles.video}/>
        <p role="status">{error || (ready?'准备好后，点击下方按钮拍照':'正在打开相机…')}</p>
        <div className={styles.cameraActions}><button onClick={()=>setMode('choice')}>返回</button>{error?<button onClick={onNativeCamera}>使用设备相机</button>:<button disabled={!ready||busy} onClick={capture}><Icon name="camera"/>{busy?'正在处理…':'拍照'}</button>}</div>
      </>}
    </div>
  </dialog>,document.body);
}
