const test=require('node:test');const assert=require('node:assert/strict');
const {VOICES,createTtsService}=require('./tencentTts');
const success=()=>({ok:true,json:async()=>({Response:{Audio:Buffer.from('test-audio').toString('base64')}})});
test('five distinct role voices with a three male/two female balance; same text caches per voice',async()=>{
 const calls=[];const speak=createTtsService({secretId:'test-id',secretKey:'test-key',request:async(url,options)=>{calls.push({url,...options});return success();}});
 for(const role of Object.keys(VOICES)){await speak(role,'Hello.');await speak(role,'Hello.');}
 assert.equal(calls.length,5);assert.equal(new Set(calls.map(c=>JSON.parse(c.body).VoiceType)).size,5);
 assert.equal(Object.values(VOICES).filter(v=>v.gender==='female').length,2);
 assert.ok(calls.every(c=>c.url==='https://tts.tencentcloudapi.com/'&&c.headers['X-TC-Action']==='TextToVoice'&&JSON.parse(c.body).Codec==='mp3'));
});
test('concurrent playback requests synthesize once',async()=>{
 let count=0;const speak=createTtsService({secretId:'id',secretKey:'key',request:async()=>{count++;await new Promise(r=>setTimeout(r,10));return success();}});
 await Promise.all([speak('Robot','Hello'),speak('Robot','Hello')]);assert.equal(count,1);
});
test('invalid inputs never call Tencent; provider failures are not cached or silently replaced',async()=>{
 let count=0;const speak=createTtsService({secretId:'id',secretKey:'key',request:async()=>{count++;return {ok:true,json:async()=>({Response:{Error:{Code:'UnsupportedOperation.ServerNotOpen'}}})};}});
 for(const [role,text]of [['Other','Hi'],['Robot',''],['Robot','x'.repeat(501)],['Robot','<speak>Hi</speak>']])await assert.rejects(speak(role,text),{status:400});
 assert.equal(count,0);await assert.rejects(speak('Robot','Hi'),/开通 TTS/);await assert.rejects(speak('Robot','Hi'),/开通 TTS/);assert.equal(count,2);
});

test('exhausted TTS package gives an actionable message without retrying',async()=>{
 let count=0;const speak=createTtsService({secretId:'id',secretKey:'key',request:async()=>{count++;return {ok:true,json:async()=>({Response:{Error:{Code:'UnsupportedOperation.PkgExhausted'}}})};}});
 await assert.rejects(speak('Robot','Hello'),{status:503,message:'腾讯云 TTS 资源包额度不足，请在控制台领取或补充对应音色的资源包'});assert.equal(count,1);
});
