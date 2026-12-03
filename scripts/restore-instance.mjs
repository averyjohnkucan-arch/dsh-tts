#!/usr/bin/env node
import {join, resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {RecommendedModels} from '../lib/recommended-models.mjs';
import {TtsRuntime} from '../lib/runtime.js';
import {checkModel} from '../lib/settings.js';
import {TtsSetup} from '../lib/setup.js';

const {values} = parseArgs({options:{'models-root':{type:'string'},help:{type:'boolean'}}});
if (values.help) {
  console.log('Usage: node scripts/restore-instance.mjs [--models-root DIRECTORY]\nRestores Qwen3-TTS CustomVoice and its private CPU runtime under DSH_HOME.');
  process.exit(0);
}

const runtime = new TtsRuntime({});
const directory = values['models-root'] ? resolve(values['models-root'], 'dsh-tts') : join(runtime.root, 'recommended-models');
const downloads = new RecommendedModels(new URL('../lib/recommended-models.json', import.meta.url), directory);
const setup = new TtsSetup(runtime, () => {});
const controller = new AbortController();
const stop = () => {controller.abort();setup.cancel();};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  console.error('Downloading or verifying the Qwen3 CustomVoice files in', directory);
  const checkpoint = await downloads.acquire('qwen3', controller.signal);
  const {settings, status} = await runtime.settings.list();
  controller.signal.throwIfAborted();
  if (settings.profiles.qwen3.modelDir === checkpoint.directory && status.qwen3.ready) {
    if (settings.model !== 'qwen3') await runtime.settings.save({...settings, model:'qwen3'});
  } else {
    console.error('Installing the private Qwen3 CPU runtime');
    setup.start({model:'qwen3', existing:checkpoint.directory});
    const result = await setup.wait();
    if (result.status !== 'complete') throw Error(result.log || result.status);
  }
  const saved = await runtime.settings.load();
  const verified = await checkModel(saved);
  console.log(JSON.stringify({id:saved.model, ...verified, modelDir:saved.profiles.qwen3.modelDir}));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await setup.dispose();
  await downloads.dispose();
  await runtime.dispose();
}
