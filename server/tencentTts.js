const crypto = require('crypto');
// Official voice catalog: https://cloud.tencent.com/document/product/1073/92668
const VOICES = {
  Robot: { id: 101050, name: 'WeJack', gender: 'male', speed: -0.6 },
  RealPerson: { id: 501009, name: 'WeWinny', gender: 'female', speed: 0 },
  ProProfessor: { id: 501008, name: 'WeJames', gender: 'male', speed: -0.4 },
  Poet: { id: 403006, name: 'YunMia', gender: 'female', speed: -0.4 },
  FunnyBone: { id: 403007, name: 'YunLeo', gender: 'male', speed: 0.3 },
};
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const hmac = (key, value) => crypto.createHmac('sha256', key).update(value).digest();
function signedHeaders(body, secretId, secretKey, timestamp = Math.floor(Date.now()/1000)) {
  const date = new Date(timestamp*1000).toISOString().slice(0,10);
  const scope = `${date}/tts/tc3_request`;
  const canonical = `POST\n/\n\ncontent-type:application/json; charset=utf-8\nhost:tts.tencentcloudapi.com\n\ncontent-type;host\n${hash(body)}`;
  const toSign = `TC3-HMAC-SHA256\n${timestamp}\n${scope}\n${hash(canonical)}`;
  const key = hmac(hmac(hmac(`TC3${secretKey}`,date),'tts'),'tc3_request');
  const signature = hmac(key,toSign).toString('hex');
  return { 'Content-Type':'application/json; charset=utf-8', Host:'tts.tencentcloudapi.com',
    'X-TC-Action':'TextToVoice', 'X-TC-Version':'2019-08-23', 'X-TC-Timestamp':String(timestamp),
    Authorization:`TC3-HMAC-SHA256 Credential=${secretId}/${scope}, SignedHeaders=content-type;host, Signature=${signature}` };
}
function ttsError(message, status=502) { const error=new Error(message);error.status=status;return error; }
function createTtsService({ secretId=process.env.TENCENT_SECRET_ID, secretKey=process.env.TENCENT_SECRET_KEY, request=fetch }={}) {
  const cache = new Map(), inFlight = new Map();
  return async function synthesize(role, input) {
    if (!Object.hasOwn(VOICES,role) || typeof input!=='string' || !input.trim() || input.length>500 || /[<>]/.test(input)) throw ttsError('角色或朗读文本无效（最多 500 字符）',400);
    if (!secretId || !secretKey) throw ttsError('腾讯云语音合成尚未配置完整凭据',503);
    const voice=VOICES[role], text=input.trim(), key=hash(JSON.stringify([voice,text]));
    const cached=cache.get(key);
    if(cached && Date.now()-cached.createdAt<24*60*60*1000) return cached.audio;
    if(inFlight.has(key))return inFlight.get(key);
    const task=(async()=>{
      const body=JSON.stringify({Text:text,SessionId:crypto.randomUUID(),VoiceType:voice.id,Speed:voice.speed,PrimaryLanguage:2,SampleRate:16000,Codec:'mp3',ModelType:1});
      let response;
      try{response=await request('https://tts.tencentcloudapi.com/',{method:'POST',headers:signedHeaders(body,secretId,secretKey),body,signal:AbortSignal.timeout(30000)});}
      catch{throw ttsError('语音服务暂时无法连接，请稍后重试');}
      let data;try{data=(await response.json()).Response;}catch{throw ttsError('语音服务返回格式异常');}
      if(data?.Error){
        const code=data.Error.Code||'Unknown';
        console.warn('[TTS] Tencent error:',code);
        if(code==='UnsupportedOperation.ServerNotOpen')throw ttsError('请先在腾讯云控制台开通 TTS 语音合成服务（ASR 不能替代 TTS）',503);
        if(code==='UnsupportedOperation.PkgExhausted' || code==='UnsupportedOperation.NoFreeAccount')throw ttsError('腾讯云 TTS 资源包额度不足，请在控制台领取或补充对应音色的资源包',503);
        if(/Auth|Unauthorized/.test(code))throw ttsError(`腾讯云 TTS 尚未开通或密钥无权限（${code}）`,503);
        if(/Balance|Resource|Arrears/.test(code))throw ttsError(`腾讯云 TTS 额度或计费状态不可用（${code}）`,503);
        throw ttsError(`语音生成失败（${code}）`);
      }
      if(!response.ok || typeof data?.Audio!=='string' || !data.Audio)throw ttsError('语音服务未返回音频');
      const audio=Buffer.from(data.Audio,'base64');
      cache.set(key,{audio,createdAt:Date.now()});
      while(cache.size>100)cache.delete(cache.keys().next().value);
      return audio;
    })();
    inFlight.set(key,task);
    try{return await task;}finally{inFlight.delete(key);}
  };
}
module.exports={VOICES,createTtsService,signedHeaders};
