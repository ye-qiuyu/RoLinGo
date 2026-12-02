import type { ReactNode } from 'react';
import styles from './index.module.css';
export default function FlipCard({ flipped, front, back, frontClassName = '', backClassName = '' }: {
  flipped: boolean; front: ReactNode; back: ReactNode; frontClassName?: string; backClassName?: string;
}) {
  return <span className={`${styles.inner} ${flipped ? styles.flipped : ''}`}>
    <span data-face="front" aria-hidden={flipped} className={`${styles.face} ${frontClassName}`}>{front}</span>
    <span data-face="back" aria-hidden={!flipped} className={`${styles.face} ${styles.back} ${backClassName}`}>{back}</span>
  </span>;
}
