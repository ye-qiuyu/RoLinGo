export interface ShareSnapshot {
  sentenceColor: string; underlineColor: string; image: string; width: number; height: number; sentence: string; vocabulary: string[];
  labels: { text: string; x: number; y: number; width: number; height: number; color: string; fontSize: number }[];
}
export function captureShareCard(photo: HTMLElement, sentence: string, vocabulary: string[]): ShareSnapshot {
  const rect = photo.getBoundingClientRect();
  const image = photo.querySelector('img');
  if (!image || !rect.width || !rect.height) throw new Error('图片尚未准备好');
  const theme = getComputedStyle(photo);
  return {
    sentenceColor: theme.getPropertyValue('--role-main').trim() || '#a9ce52',
    underlineColor: theme.getPropertyValue('--ink').trim() || '#191b16',
    image: image.src, width: rect.width, height: rect.height, sentence, vocabulary,
    labels: Array.from(photo.querySelectorAll<HTMLElement>('[data-word]')).map(label => {
      const face = label.querySelector<HTMLElement>('[data-face][aria-hidden="false"]')!;
      const box = label.getBoundingClientRect(); const css = getComputedStyle(face);
      return { text: face.textContent || '', x: box.x-rect.x, y: box.y-rect.y, width: box.width, height: box.height, color: css.backgroundColor, fontSize: parseFloat(css.fontSize) };
    }),
  };
}
function lines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const result: { text: string; start: number }[] = [];
  let line = '', start = 0, offset = 0;
  // Prefer word boundaries in English, while allowing natural wrapping in Chinese.
  const tokens = text.match(/[A-Za-z0-9'’\-]+|\s+|[^A-Za-z0-9'’\-\s]/gu) || [];
  for (const token of tokens) {
    if (line && ctx.measureText(line + token).width > maxWidth) {
      result.push({ text: line.trimEnd(), start }); line = ''; start = offset;
    }
    if (!line && /^\s+$/.test(token)) { offset += token.length; start = offset; continue; }
    for (const char of token) {
      if (line && ctx.measureText(line + char).width > maxWidth) {
        result.push({ text: line, start }); line = ''; start = offset;
      }
      line += char; offset += char.length;
    }
  }
  if (line) result.push({ text: line.trimEnd(), start });
  return result;
}
export async function renderShareCard(snapshot: ShareSnapshot): Promise<Blob> {
  await document.fonts.ready;
  const image = new Image(); image.src = snapshot.image; await image.decode();
  const width = 1080, inset = 32, innerWidth = width-inset*2;
  const scale = innerWidth / snapshot.width, photoHeight = snapshot.height*scale;
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器无法生成分享图片');
  ctx.font = '650 42px Arial, sans-serif';
  const sentenceLines = lines(ctx, snapshot.sentence, innerWidth-80);
  const textHeight = sentenceLines.length*60 + 64;
  canvas.width = width; canvas.height = Math.ceil(inset + photoHeight + textHeight + inset);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.save(); ctx.beginPath(); ctx.roundRect(inset,inset,innerWidth,photoHeight+textHeight,28); ctx.clip();
  ctx.drawImage(image,inset,inset,innerWidth,photoHeight);
  snapshot.labels.forEach(label => {
    const x = inset+label.x*scale, y = inset+label.y*scale, w = label.width*scale, h = label.height*scale;
    ctx.fillStyle = label.color; ctx.beginPath(); ctx.roundRect(x,y,w,h,11.5*scale); ctx.fill(); ctx.strokeStyle="#191b16"; ctx.lineWidth=1.5*scale; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const size = label.fontSize*scale; ctx.font = `700 ${size}px Arial, sans-serif`; ctx.fillStyle='#191b16';
    const textLines=lines(ctx,label.text,Math.max(1,w-20*scale));
    ctx.textAlign='center'; ctx.textBaseline='middle';
    textLines.forEach((line,i)=>ctx.fillText(line.text,x+w/2,y+h/2+(i-(textLines.length-1)/2)*size*1.4));ctx.restore();
  });
  ctx.fillStyle=snapshot.sentenceColor;ctx.fillRect(inset,inset+photoHeight,innerWidth,textHeight);
  ctx.font='650 42px Arial, sans-serif';ctx.fillStyle='#191b16';ctx.textAlign='center';ctx.textBaseline='middle';
  const ranges: {start:number;end:number}[]=[];
  snapshot.vocabulary.forEach(term=>{if(!term)return;let i=snapshot.sentence.indexOf(term);while(i>=0){ranges.push({start:i,end:i+term.length});i=snapshot.sentence.indexOf(term,i+term.length);}});
  sentenceLines.forEach((line,i)=>{
    const y=inset+photoHeight+32+30+i*60;
    ctx.fillText(line.text,width/2,y);
    const left=width/2-ctx.measureText(line.text).width/2;
    ranges.forEach(range=>{const a=Math.max(0,range.start-line.start),b=Math.min(line.text.length,range.end-line.start);if(a>=b)return;
      ctx.strokeStyle=snapshot.underlineColor;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(left+ctx.measureText(line.text.slice(0,a)).width,y+25);ctx.lineTo(left+ctx.measureText(line.text.slice(0,b)).width,y+25);ctx.stroke();
    });
  });
  ctx.restore();
  ctx.strokeStyle="#191b16";ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(inset,inset,innerWidth,photoHeight+textHeight,28);ctx.stroke();
  ctx.beginPath();ctx.moveTo(inset,inset+photoHeight);ctx.lineTo(inset+innerWidth,inset+photoHeight);ctx.stroke();
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片生成失败')),'image/png'));
}
