import {spawn} from 'node:child_process';
import {isAbsolute,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Settings,checkModel} from './settings.js';

export class TtsSetup {
  #child = null;
  #completion = null;
  #cancelled = false;
  #state = {status:'idle',log:''};

  constructor(runtime,onReady){
    this.runtime=runtime;
    this.onReady=onReady;
  }
  status(){return {...this.#state};}
  async wait(){await this.#completion;return this.status();}
  start({model,existing=''}){
    if(!['qwen3','audio8'].includes(model))throw Error('Choose Qwen3 or Audio8.');
    if(typeof existing!=='string'||existing&&(!isAbsolute(existing)||/[\0\r\n]/.test(existing)))throw Error('Choose an absolute model folder.');
    if(this.#child||this.runtime.busy||this.runtime.closed)throw Error('Wait for the current speech task or installation.');
    const runtimeDir=join(this.runtime.root,'gui-install',model);
    const bootstrap=join(this.runtime.root,'gui-install','bootstrap');
    const script=fileURLToPath(new URL('../scripts/setup-gui.py',import.meta.url));
    this.#cancelled=false;
    this.#state={model,status:'running',log:'Preparing the private CPU runtime.'};
    this.#child=spawn(process.platform==='win32'?'python':'python3',['-B',script,bootstrap,runtimeDir,model,existing],{
      stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32',
    });
    const append=message=>{this.#state.log=(this.#state.log+'\n'+String(message)).slice(-16000);};
    this.#child.stdout.on('data',append);this.#child.stderr.on('data',append);
    this.#child.on('error',append);
    this.#completion=new Promise(resolve=>this.#child.once('close',async code=>{
      try {
        if(this.#cancelled){this.#state.status='cancelled';return;}
        if(code!==0)throw Error('TTS setup exited with status '+code+'.');
        const installed=await new Settings(runtimeDir).load();
        await checkModel(installed,model);
        const {settings}=await this.runtime.settings.list();
        const profile={...settings.profiles[model]};
        for(const key of ['python','runtimeDir','modelDir',...(model==='audio8'?['voicesDir']:[])]) {
          profile[key]=installed.profiles[model][key];
        }
        await this.runtime.settings.save({...settings,model,profiles:{...settings.profiles,[model]:profile}});
        this.onReady(model);
        this.#state.status='complete';
      } catch(error){this.#state.status='failed';append(error.message);}
      finally {this.#child=null;resolve();}
    }));
    return this.status();
  }
  cancel(){
    if(!this.#child)return this.status();
    this.#cancelled=true;
    this.#state.status='cancelling';
    const child=this.#child;
    const stop=signal=>{
      try {if(process.platform!=='win32')process.kill(-child.pid,signal);else child.kill(signal);}
      catch {}
    };
    stop('SIGTERM');
    const timer=setTimeout(()=>stop('SIGKILL'),3000);
    timer.unref();
    this.#completion.finally(()=>clearTimeout(timer));
    return this.status();
  }
  async dispose(){this.cancel();await this.#completion;}
}
