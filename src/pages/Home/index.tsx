import Icon from '../../components/Icon';
import PhotoPicker from '../../components/PhotoPicker';
import CardPreview, { type PreviewCard } from '../../components/CardPreview';
import { getSavedCards, createCardPreviewImage } from '../../services/savedCards';
import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Masonry from 'react-masonry-css';
import useImageStore from '../../store/imageStore';
import { optimizeImage, isImageValid } from '../../utils/imageOptimizer';

const Home = () => {
  const navigate = useNavigate();
  const [previewCard, setPreviewCard] = useState<PreviewCard | null>(null);
  const [savedCards,setSavedCards] = useState<{id:string;url:string;sentence:string}[]>([]);
  useEffect(()=>{
    let cancelled=false;const urls:string[]=[];
    getSavedCards().then(async cards => {
      const previews = await Promise.all(cards.map(async card => ({card, image: await createCardPreviewImage(card)})));
      if (cancelled) return;
      setSavedCards(previews.map(({card, image}) => { const url=URL.createObjectURL(image); urls.push(url); return {id:card.id,url,sentence:card.sentence}; }));
    }).catch(()=>{});
    return ()=>{cancelled=true;urls.forEach(URL.revokeObjectURL);};
  },[]);
  const [pickerOpen,setPickerOpen] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const setImageData = useImageStore((state) => state.setImageData);
  const [cards] = useState([
    {
      id: 1,
      image: 'https://picsum.photos/300/400',
      text: 'When you bring your A-game but your dog decides to outshine you with its nose!'
    },
    {
      id: 2,
      image: 'https://picsum.photos/300/300',
      text: '示例文本 2'
    },
    {
      id: 3,
      image: 'https://picsum.photos/300/350',
      text: '示例文本 3'
    },
    {
      id: 4,
      image: 'https://picsum.photos/300/280',
      text: '示例文本 4'
    },
    {
      id: 5,
      image: 'https://picsum.photos/300/320',
      text: '示例文本 5'
    },
    {
      id: 6,
      image: 'https://picsum.photos/300/360',
      text: '示例文本 6'
    }
  ]);

  const processImage = useCallback(async (file: File) => {
    setPickerOpen(false);
    if (!isImageValid(file)) { alert('请选择有效的图片文件（JPG、PNG、GIF、WebP），大小不超过20MB'); return; }
    try { const optimizedImage = await optimizeImage(file); setImageData(optimizedImage); navigate('/process', { replace: true }); }
    catch { alert('图片处理失败，请重试'); }
  }, [navigate, setImageData]);
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file=event.target.files?.[0];event.target.value='';if(file)void processImage(file);
  };

  const breakpointColumnsObj = {
    default: 2,
    640: 2,
    320: 1
  };

  return (
    <div className="home-page">
      <header className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 z-10">
        <div className="flex justify-between items-center h-14 px-4">
          <h1 className="text-xl font-bold home-brand"><img src="/rolingo-logo.png" alt=""/><span className="brand-wordmark">RoLingo</span></h1>
          <button className="icon-button home-add" aria-label="添加照片" onClick={()=>setPickerOpen(true)}>
            <Icon name="plus" />
          </button>
        </div>
      </header>

      <div className="home-feed mt-14">
        <Masonry
          breakpointCols={breakpointColumnsObj}
          className="card-grid"
          columnClassName="card-column"
        >
          {savedCards.map(card=><button key={card.id} className="feed-card saved-card" aria-label={`放大卡片：${card.sentence}`} onClick={()=>setPreviewCard({image:card.url,sentence:card.sentence})}><img src={card.url} alt={card.sentence}/></button>)}
          {cards.map((card) => (
            <button
              key={card.id}
              className="feed-card"
              aria-label={`放大卡片：${card.text}`}
              onClick={()=>setPreviewCard({image:card.image,sentence:card.text,showCaption:true})}
            >
              <img
                src={card.image}
                alt="card"
                className="w-full h-auto object-cover"
              />
              <div className="feed-caption">
                <p className="text-sm">{card.text}</p>
              </div>
            </button>
          ))}
        </Masonry>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif"
        onChange={handleImageUpload}
      />

      <input type="file" ref={cameraInputRef} className="hidden" accept="image/*" capture="environment" onChange={handleImageUpload}/>
      {previewCard && <CardPreview card={previewCard} onClose={()=>setPreviewCard(null)}/>}
      {pickerOpen && <PhotoPicker onClose={()=>setPickerOpen(false)} onLibrary={()=>{setPickerOpen(false);fileInputRef.current?.click();}} onNativeCamera={()=>{setPickerOpen(false);cameraInputRef.current?.click();}} onCapture={file=>void processImage(file)}/>}
    </div>
  );
};

export default Home; 