// 拾词 SnapWord 5.1 本地预览与通义千问旗舰级联转发（Qwen3-VL-Plus 非思考极速模式 -> Qwen-VL-Max -> Qwen-VL-Plus）
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=__dirname
const port=Number(process.env.PORT)||40719
const DASHSCOPE_URL='https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

function loadDotEnv(){
  const envFile=path.join(root,'.env')
  if(!fs.existsSync(envFile))return
  for(const raw of fs.readFileSync(envFile,'utf8').split(/\r?\n/)){
    const line=raw.trim()
    if(!line||line.startsWith('#'))continue
    const eq=line.indexOf('=')
    if(eq<1)continue
    const k=line.slice(0,eq).trim(),v=line.slice(eq+1).trim().replace(/^['"]|['"]$/g,'')
    if(k&&!process.env[k])process.env[k]=v
  }
}
loadDotEnv()

const VISION_MODELS=(process.env.QWEN_MODEL?[process.env.QWEN_MODEL]:[]).concat(['qwen3-vl-plus','qwen-vl-max','qwen-vl-plus'])
const CHAT_PRIMARY=process.env.QWEN_CHAT_MODEL||'qwen-plus'
const ENRICH_MODEL=process.env.QWEN_ENRICH_MODEL||'qwen-turbo'

async function callDashScopeCascade(apiKey,payload,models){
  const list=[...new Set(models.filter(Boolean))]
  let lastErr='通义千问调用失败'
  for(const model of list){
    const isQwen3=/^qwen3/i.test(model)
    for(const useJson of [true,false]){
      const body={...payload,model}
      if(isQwen3)body.enable_thinking=false
      if(!useJson)delete body.response_format
      const res=await fetch(DASHSCOPE_URL,{
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization':`Bearer ${apiKey}`},
        body:JSON.stringify(body)
      })
      const text=await res.text()
      let data=null;try{data=JSON.parse(text)}catch{}
      if(res.ok){
        const content=data?.choices?.[0]?.message?.content
        return {model,content:Array.isArray(content)?content.map(c=>c.text||'').join('\n'):String(content||'')}
      }
      lastErr=`(${res.status}) ${data?.error?.message||data?.message||text.slice(0,180)||res.status}`
      if(useJson&&/response_format|json_object|enable_thinking/i.test(text))continue
      break
    }
  }
  throw Error(`通义千问返回错误：${lastErr}`)
}

function buildEnrichPrompt(word,zh,scene){
  return `英语词汇助教。针对英文词 "${word}"（${zh}，场景：${scene||'日常'}），快速补充纯JSON（不要markdown）：
{"ipa_uk":"英音音标无斜杠","gloss_en":"简明英文释义(10词内)","examples":[{"tag":"日常对话","en":"自然口语对话例句","zh":"中文翻译"},{"tag":"生活拓展","en":"另一生活场景例句","zh":"中文翻译"}],"collocations":[{"en":"高频搭配1","zh":"中文"},{"en":"高频搭配2","zh":"中文"},{"en":"高频搭配3","zh":"中文"}],"alternatives":[{"en":"同义表达1","zh":"中文"},{"en":"同义表达2","zh":"中文"}]}`
}

async function readJsonBody(req){
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

const server=http.createServer(async(req,res)=>{
  const urlObj=new URL(req.url,`http://127.0.0.1:${port}`)
  const pathname=urlObj.pathname
  if(pathname==='/api/health'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
    return res.end(JSON.stringify({ok:true,configured:Boolean(process.env.DASHSCOPE_API_KEY),model:VISION_MODELS[0],chatModel:CHAT_PRIMARY,enrichModel:ENRICH_MODEL}))
  }
  if((pathname==='/api/identify'||pathname==='/api/chat'||pathname==='/api/enrich')&&req.method==='POST'){
    const apiKey=process.env.DASHSCOPE_API_KEY||''
    if(!apiKey){
      res.writeHead(503,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({error:'服务端尚未配置 DASHSCOPE_API_KEY 环境变量（可在同目录 .env 文件中设置）'}))
    }
    try{
      const body=await readJsonBody(req)
      let out
      if(pathname==='/api/enrich'){
        const word=String(body.word||'').trim()
        if(!word)throw Error('缺少 word 参数')
        out=await callDashScopeCascade(apiKey,{temperature:0.3,max_tokens:480,response_format:{type:'json_object'},messages:[{role:'user',content:buildEnrichPrompt(word,String(body.zh||''),String(body.scene||''))}]},[ENRICH_MODEL,CHAT_PRIMARY])
      }else if(pathname==='/api/chat'){
        const sys=String(body.system||''),messages=Array.isArray(body.messages)?body.messages.slice(-14):[]
        out=await callDashScopeCascade(apiKey,{temperature:0.7,max_tokens:650,response_format:{type:'json_object'},messages:[...(sys?[{role:'system',content:sys}]:[]),...messages]},[CHAT_PRIMARY,ENRICH_MODEL])
      }else{
        const mime=body.mimeType||'image/jpeg',base64=String(body.image||''),prompt=String(body.prompt||'')
        if(!base64||!prompt)throw Error('缺少图片或提示词')
        out=await callDashScopeCascade(apiKey,{temperature:0.1,max_tokens:1100,response_format:{type:'json_object'},messages:[{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:`data:${mime};base64,${base64}`}}]}]},VISION_MODELS)
      }
      res.writeHead(200,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({ok:true,model:out.model,result:out.content}))
    }catch(e){
      res.writeHead(502,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({error:e.message||'通义千问转发失败'}))
    }
  }
  const p=pathname==='/'?'index.html':pathname.slice(1)
  const filePath=path.join(root,p)
  if(!/^[a-z0-9._-]+\.(png|js|html|webmanifest|apk|svg|css)$/i.test(p)||!fs.existsSync(filePath)){
    return res.writeHead(404).end('Not Found')
  }
  const ext=p.split('.').pop().toLowerCase()
  const type={js:'text/javascript; charset=utf-8',png:'image/png',svg:'image/svg+xml',css:'text/css; charset=utf-8',webmanifest:'application/manifest+json',html:'text/html; charset=utf-8',apk:'application/vnd.android.package-archive'}[ext]||'application/octet-stream'
  res.setHeader('Content-Type',type)
  res.setHeader('Cache-Control','no-cache')
  res.end(fs.readFileSync(filePath))
})
server.listen(port,'127.0.0.1',()=>{
  console.log(`SnapWord 5.1 (Qwen3-VL-Plus Accuracy-First) -> http://127.0.0.1:${port}/`)
  if(!process.env.DASHSCOPE_API_KEY)console.log('[Hint] Put DASHSCOPE_API_KEY=sk-... in .env or env var to enable live Qwen.')
})
setTimeout(()=>server.close(),1000*60*60*10)
