window.__ModuleLoader__.load({id:'dsh-tts',factory(require){
 const React=require('react'),h=React.createElement,{useState,useEffect}=React;
 const {DisclosureRow,IconSparkleRegular}=require('@deepseek-ai/dsh-client-ui-primitives');
 let connection=window.__DSH_TTS__;
 async function api(action,payload={},signal){
  const connect=async()=>connection=await fetch('/plugins/dsh-tts/connection',{signal}).then(r=>{if(!r.ok)throw Error('TTS connection unavailable');return r.json();});
  if(!connection)await connect();
  const send=()=>fetch(connection.path,{method:'POST',headers:{Authorization:'Bearer '+connection.token,'Content-Type':'application/json'},body:JSON.stringify({action,payload}),signal});
  let r=await send();if(r.status===401){await connect();r=await send();}const body=await r.json();if(!r.ok)throw Error(body.error||'TTS settings unavailable');return body.result;
 }
 function AudioCard({file}){
  const url='/plugins/dsh-tts/audio?'+new URLSearchParams({id:file.attachmentId,name:file.name});
  return h('figure',{style:{margin:'12px 0'}},h('audio',{controls:true,preload:'metadata',src:url,style:{display:'block',maxWidth:'100%',width:420},'aria-label':'Generated speech'}),h('figcaption',{style:{fontSize:13,marginTop:6}},h('a',{href:url+'&download=1',download:file.name},'Download audio')));
 }
 function TtsResult({phase,block,useDisclosure,callId}){
  const {expanded,toggle}=useDisclosure(),settled=phase==='result';const [percent,setPercent]=useState(null);
  useEffect(()=>{if(settled||!callId){setPercent(null);return;}let alive=true,timer;const c=new AbortController();const refresh=async()=>{try{const p=await api('progress',{callId},c.signal);if(alive)setPercent(p?.percent??null);}catch{}finally{if(alive)timer=setTimeout(refresh,2000);}};void refresh();return()=>{alive=false;clearTimeout(timer);c.abort();};},[settled,callId]);
  const parts=settled&&Array.isArray(block.content)?block.content:[],text=parts.filter(p=>p.type==='text').map(p=>p.text).join('\n');
  const files=parts.filter(p=>p.type==='file'&&p.attachment?.name==='generated-speech.wav');
  return h('div',null,h(DisclosureRow,{icon:h(IconSparkleRegular,{size:14}),title:'Tool call',open:expanded,expandable:phase!=='preparing',running:!settled,expandOnRowClick:true,onToggle:toggle,collapsedContent:h('span',{style:{marginLeft:8,color:'var(--dsw-alias-label-secondary)'}},'text_to_speech'+(block.isError?' · failed':!settled&&Number.isFinite(percent)?' | '+percent+'%':''))},expanded&&h('pre',{style:{whiteSpace:'pre-wrap',maxHeight:200,overflow:'auto',fontSize:13}},settled?text:'Generating speech…')),...files.map(p=>h(AudioCard,{key:p.attachment.attachmentId,file:p.attachment})));
 }
 function CompletedAudio({turn,useTtsChat}){
  const snapshot=useTtsChat(v=>v),files=new Map();
  for(const key of snapshot?.locations.getTurn(turn)||[]){const node=snapshot.nodes.get(key),root=node?.kind==='tool-call'?node.data.root:null;if(root?.kind!=='tool-result'||root.isError||root.name!=='text_to_speech')continue;for(const p of root.content||[])if(p.type==='file'&&p.attachment?.name==='generated-speech.wav')files.set(p.attachment.attachmentId,p.attachment);}
  return files.size?h('section',{'data-generated-speech':true,'aria-label':'Generated speech'},...Array.from(files.values(),file=>h(AudioCard,{key:file.attachmentId,file}))):null;
 }
   function RecommendedModels({request,onUse}){
   const [catalog,setCatalog]=React.useState(null),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false);
   React.useEffect(()=>{let live=true;const refresh=()=>request('recommended').then(value=>{if(live){setCatalog(value);setError('');}}).catch(e=>{if(live)setError(e.message);});refresh();const timer=setInterval(refresh,2000);return()=>{live=false;clearInterval(timer);};},[]);
   async function run(action,payload){setBusy(true);setError('');try{await request(action,payload);setCatalog(await request('recommended'));}catch(e){setError(e.message);}finally{setBusy(false);}}
   return h('details',{'aria-label':'Recommended models',style:{margin:'16px 0',padding:12,border:'1px solid var(--dsw-alias-border-l3)',borderRadius:8}},h('summary',null,'Recommended models · exact revisions and hashes'),
    h('p',null,'These are the models from your saved setup. Download a pinned set or add existing files, then review and save in the normal importer. Downloads do not load models or change your current selection.'),
    error&&h('p',{role:'alert'},error),!catalog&&h('p',null,'Loading recommendations…'),
    catalog?.models.map(model=>{const job=catalog.jobs.filter(j=>j.modelId===model.id).at(-1),downloadable=model.files.length>0&&model.files.every(f=>f.downloadable);return h('div',{key:model.id,style:{margin:'14px 0',overflowWrap:'anywhere'}},h('strong',null,'Recommended · '+model.name),h('p',null,model.notes),model.revision&&h('code',null,model.revision),
     h('details',null,h('summary',null,'Files, sizes and exact identities'),model.files.map((f,i)=>h('div',{key:i,style:{margin:'8px 0'}},h('div',null,f.name+(f.size?' · '+(f.size/1073741824).toFixed(2)+' GiB':'')),f.repo&&h('div',null,f.repo+' @ '+f.revision),h('code',null,f.sha256?'SHA-256 '+f.sha256:f.gitBlob?'Git blob '+f.gitBlob:'Revision '+(f.revision||'Local file; select through importer')),!f.downloadable&&h('p',null,'Local conversion or assembled component; import the existing file.')))),
     downloadable&&h('button',{type:'button',disabled:busy||catalog.jobs.some(j=>j.status==='running'),onClick:()=>run('recommendedDownload',{id:model.id})},'Download / verify recommended'),
     onUse&&h('button',{type:'button',disabled:busy||job?.status==='running',onClick:()=>Promise.resolve(onUse(model,job?.status==='complete'?job:null)).catch(e=>setError(e.message))},job?.status==='complete'?'Add downloaded files':'Add existing model'),
     !downloadable&&h('p',null,'This set needs existing local files or the setup command described above.'),
     job&&h('div',{role:'status'},job.status+' · '+job.progress+(job.total?' · '+Math.min(100,Math.floor(job.received/job.total*100))+'%':''),job.directory&&h('code',{style:{display:'block'}},job.directory),job.status==='running'&&h('button',{type:'button',onClick:()=>run('recommendedCancel',{id:job.id})},'Cancel download')));})
   );
  }

 function Page(){
  const [data,setData]=useState(null),[draft,setDraft]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[browser,setBrowser]=useState(null),[location,setLocation]=useState('');
  useEffect(()=>{const c=new AbortController();api('list',{},c.signal).then(v=>{setData(v);setDraft(v.settings);},e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();},[]);
  const change=(key,value)=>setDraft(d=>({...d,[key]:value}));
  const profileChange=(key,value)=>setDraft(d=>({...d,profiles:{...d.profiles,[d.model]:{...d.profiles[d.model],[key]:value}}}));
  async function save(){setBusy(true);setError('');setNotice('');try{const v=await api('configure',{settings:draft});setDraft(v.settings);setData(v);setNotice('Settings saved. New calls use the selected model; tool instructions have been refreshed.');}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function browse(path){setError('');try{const v=await api('browse',{path});setBrowser({...v,model:draft.model});setLocation(v.path);}catch(e){setError(e.message);}}
  const field=(key,label,type='text',min,max,step,profile=false)=>h('label',{key,style:{display:'flex',flexDirection:'column',gap:6,margin:'12px 0'}},label,h('input',{type,min,max,step,value:profile?draft.profiles[draft.model][key]:draft[key],onChange:e=>(profile?profileChange:change)(key,type==='number'?Number(e.target.value):e.target.value)}));
  const select=(label,key,values,profile=false)=>h('label',{style:{display:'flex',flexDirection:'column',gap:6,margin:'12px 0'}},label,h('select',{value:profile?draft.profiles[draft.model][key]:draft[key],onChange:e=>{(profile?profileChange:change)(key,e.target.value);setBrowser(null);}},...values.map(([value,label])=>h('option',{key:value,value},label))));
  const [setup,setSetup]=React.useState(null);
  const installing=['running','cancelling'].includes(setup?.status);
  React.useEffect(()=>{
   let active=true;
   const refresh=async()=>{
    try {
     const value=await api('setupStatus');if(!active)return;
     setSetup(value);
     if(installing && value.status==='complete'){
      const ready=await api('list');if(active){setData(ready);setDraft(ready.settings);setNotice('Speech model is ready.');}
     }
    } catch(error){if(active)setError(error.message);}
   };
   void refresh();
   if(!installing)return ()=>{active=false;};
   const timer=setInterval(refresh,1500);
   return ()=>{active=false;clearInterval(timer);};
  },[installing]);
  async function setupModel(existing=''){
   setError('');setNotice('');
   try {setSetup(await api('setup',{model:draft.model,existing}));}
   catch(error){setError(error.message);}
  }
  const status=data?.status?.[draft?.model];
  return h('section',{className:'dsh-tts-settings'},h('style',null,'.dsh-tts-settings{font:inherit;color:var(--dsw-alias-label-primary)}.dsh-tts-settings h2{font-size:18px;font-weight:500}.dsh-tts-settings p{line-height:1.5;color:var(--dsw-alias-label-secondary)}.dsh-tts-settings button,.dsh-tts-settings input,.dsh-tts-settings select{font:inherit;color:inherit;padding:8px;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}.dsh-tts-settings button{cursor:pointer}.dsh-tts-settings [role=alert]{color:var(--dsw-alias-state-error-primary)}.dsh-tts-settings :focus-visible{outline:2px solid var(--dsw-alias-state-business-primary)}'),h('h2',null,'Text to Speech'),h('p',null,'Choose the CPU speech model. Each call loads only the selected model, creates a WAV in your chat workspace, then unloads. Your chat model stays loaded. Enable or disable the tool in Plugins.'),error&&h('p',{role:'alert'},error),notice&&h('p',{role:'status'},notice),!draft?h('p',null,'Loading TTS settings…'):h(React.Fragment,null,h(RecommendedModels,{request:api,onUse:async(model,job)=>{setDraft(d=>({...d,model:model.id,profiles:{...d.profiles,[model.id]:{...d.profiles[model.id],...(job?{modelDir:job.directory}:{})}}}));setNotice('Review the model folder and CPU runtime paths, then validate and save.');}}),
   select('Speech model','model',Object.entries(data.modelNames)),
   h('p',{role:'status'},status?.ready?'Model files ready · '+status.provider:status?.error||'Runtime not installed'),
   h('div',null,
    h('button',{disabled:busy||installing,onClick:()=>setupModel()},'Download model and install CPU runtime'),
    h('button',{disabled:busy||installing,onClick:()=>setupModel(draft.profiles[draft.model].modelDir)},'Use selected folder and install CPU runtime'),
    installing&&h('button',{onClick:()=>api('setupCancel').then(setSetup).catch(e=>setError(e.message))},'Cancel setup'),
    setup?.log&&h('details',null,h('summary',null,'Setup details · '+setup.status),h('pre',{style:{whiteSpace:'pre-wrap'}},setup.log))),
   field('modelDir','Model folder on the DSH host','text',undefined,undefined,undefined,true),h('button',{disabled:busy,onClick:()=>browse(draft.profiles[draft.model].modelDir)},'Choose model folder'),
   h('p',null,draft.model==='qwen3'?'Select the complete Qwen3-TTS-12Hz-1.7B-CustomVoice folder, including speech_tokenizer. This CPU model supports delivery instructions in a separate tool field.':'Select the complete Audio8 0.1B ONNX INT8 folder containing runtime_manifest.json, tokenizer and all model components. Audio8 supports plain text only.'),
   browser&&browser.model===draft.model&&h('div',{style:{border:'1px solid var(--dsw-alias-border-l3)',padding:12,borderRadius:8,margin:'12px 0'}},h('label',null,'Folder location',h('input',{value:location,onChange:e=>setLocation(e.target.value),onKeyDown:e=>{if(e.key==='Enter')void browse(location);},style:{width:'100%'}})),h('div',{style:{display:'flex',gap:8,margin:'8px 0'}},h('button',{onClick:()=>browse(location)},'Open'),h('button',{onClick:()=>browse(browser.parent)},'Up'),h('button',{onClick:()=>{profileChange('modelDir',browser.path);setBrowser(null);}},'Use this folder'),h('button',{onClick:()=>setBrowser(null)},'Close')),browser.modelFolder&&h('p',null,'Model configuration found here.'),h('div',{style:{maxHeight:240,overflow:'auto',display:'flex',flexDirection:'column',gap:4}},...browser.entries.map(e=>h('button',{key:e.path,onClick:()=>browse(e.path),style:{textAlign:'left'}},e.name)))),
   draft.model==='qwen3'&&h(React.Fragment,null,select('Default voice','speaker',data.speakers.map(v=>[v,v]),true),select('Default language','language',data.languages.map(v=>[v,v]),true)),
   field('threads','CPU threads (lower values leave more capacity for other work)','number',1,8,1),field('seed','Default random seed','number',0,2147483647,1),field('pauseMs','Pause between text segments (milliseconds)','number',0,1000,10),
   h('details',null,h('summary',null,'Sampling and runtime paths'),h('p',null,'Sampling changes variation and stability; delivery controls are provided through the Qwen tool field. Paths refer to the computer running DSH.'),field('temperature','Temperature','number',0.1,1,0.05,true),field('topP','Top P','number',0.1,1,0.05,true),field('topK','Top K','number',1,100,1,true),field('python','CPU Python executable','text',undefined,undefined,undefined,true),field('runtimeDir','Runtime source folder','text',undefined,undefined,undefined,true),draft.model==='audio8'&&field('voicesDir','Saved default voice folder','text',undefined,undefined,undefined,true)),
   h('p',null,'Qwen delivery examples: warm and conversational; excited; softly spoken; mildly whiny and pleading. Results vary by voice. Inline cough/yawn/laugh tags and SSML are not supported controls here. Fish S2-Pro is on hold. NPU experiments are separate from this model selector.'),h('button',{disabled:busy||installing,onClick:save},busy?'Saving…':'Validate files and save')
  ));
 }
 return {inject:['slots','sessions','uiConversation'],apply(ctx){ctx.slots.inject('settings.section',()=>ctx.slots.register({name:'settings.section',id:'dsh-tts',order:68,label:()=> 'Text to Speech'},Page));ctx.slots.inject('tool.call.toolview',()=>ctx.slots.register({name:'tool.call.toolview',key:'text_to_speech'},TtsResult));ctx.slots.inject('conversation.chat.turnTail',()=>ctx.slots.register({name:'conversation.chat.turnTail',id:'dsh-tts.outputs',order:62,inject:sessionId=>({hooks:{ttsChat:ctx.uiConversation.binding(ctx.sessions.binding(sessionId)).target('chat')}})},CompletedAudio));}};
}});
