import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import styles from './index.module.css';

export interface PreviewCard { image: string; sentence: string; showCaption?: boolean }
export default function CardPreview({ card, onClose }: { card: PreviewCard; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef(document.activeElement);
  useEffect(() => {
    const modal = dialog.current!;
    const overflow = document.body.style.overflow;
    const previousFocus = returnFocus.current;
    document.body.style.overflow = 'hidden';
    modal.showModal();
    return () => {
      modal.close(); document.body.style.overflow = overflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({preventScroll:true});
    };
  }, []);
  return createPortal(<dialog ref={dialog} className={styles.dialog} aria-label="卡片放大预览"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.panel}>
      <button className={styles.close} aria-label="关闭卡片预览" onClick={onClose}>×</button>
      <figure className={styles.card}>
        <img src={card.image} alt={card.sentence}/>
        {card.showCaption && <figcaption>{card.sentence}</figcaption>}
      </figure>
    </div>
  </dialog>, document.body);
}
