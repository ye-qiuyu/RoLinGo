export interface SavedCard { id: string; image: Blob; sentence: string; createdAt: number; layoutVersion?: number }
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('rolingo-cards',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('cards',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
export async function saveCard(card: SavedCard) {
  const db=await openDatabase();
  try { await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('cards','readwrite');tx.objectStore('cards').put(card);
    tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error);
  }); } finally { db.close(); }
}
async function readSavedCards(): Promise<SavedCard[]> {
  const db=await openDatabase();
  try { return await new Promise((resolve,reject)=>{
    const request=db.transaction('cards').objectStore('cards').getAll();
    request.onsuccess=()=>resolve((request.result as SavedCard[]).sort((a,b)=>b.createdAt-a.createdAt));request.onerror=()=>reject(request.error);
  }); } finally { db.close(); }
}

// Legacy PNGs included a 76px branded footer. Remove only that known footer;
// keep the complete photo and sentence, and mark the migration to avoid cropping twice.
async function migrateCard(card: SavedCard): Promise<SavedCard> {
  if(card.layoutVersion === 2)return card;
  const url=URL.createObjectURL(card.image);
  try {
    const image=new Image();image.src=url;await image.decode();
    if(image.naturalWidth!==1080 || image.naturalHeight<=152)return card;
    const contentHeight=image.naturalHeight-76;
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=contentHeight+32;
    const ctx=canvas.getContext('2d');if(!ctx)return card;
    ctx.fillStyle='#fffdf9';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,1080,contentHeight,0,0,1080,contentHeight);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)return card;
    const updated={...card,image:blob,layoutVersion:2};await saveCard(updated);return updated;
  } finally { URL.revokeObjectURL(url); }
}
export async function getSavedCards(): Promise<SavedCard[]> {
  const cards=await readSavedCards();
  return Promise.all(cards.map(card=>migrateCard(card).catch(()=>card)));
}

export async function createCardPreviewImage(card: SavedCard): Promise<Blob> {
  if (card.layoutVersion !== 2) return card.image;
  const url = URL.createObjectURL(card.image);
  try {
    const image = new Image(); image.src = url; await image.decode();
    if (image.naturalWidth !== 1080 || image.naturalHeight <= 64) return card.image;
    const inset = 32;
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth - inset * 2;
    canvas.height = image.naturalHeight - inset * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return card.image;
    ctx.drawImage(image, inset, inset, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>(resolve => canvas.toBlob(blob => resolve(blob || card.image), 'image/png'));
  } catch { return card.image; }
  finally { URL.revokeObjectURL(url); }
}
