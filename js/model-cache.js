export const modelId = 'onnx-community/DeepSeek-R1-Distill-Qwen-1.5B-ONNX';
export const modelRevision = '90c5edf28c2538b20f85a3c83e6413810b7579ee';
const host = 'https://huggingface.co/' + modelId + '/resolve/' + modelRevision + '/';
const cacheName = 'transformers-cache';
const weights = {webgpu: 'onnx/model_q4f16.onnx', wasm: 'onnx/model_q4.onnx'};
const files = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'generation_config.json'];

export async function modelCached(device) {
  if (!globalThis.caches || !(await caches.has(cacheName))) return false;
  const cache = await caches.open(cacheName);
  return Boolean((await cache.match(host + weights[device], {ignoreVary: true}))?.ok);
}

export async function prepareModel(device, report) {
  const cache = await caches.open(cacheName);
  const match = url => cache.match(url, {ignoreVary: true});
  const write = async file => {
    const url = host + file;
    if ((await match(url))?.ok) return;
    const response = await fetch(url, {credentials: 'omit'});
    if (!response.ok || !response.body) throw new Error('HTTP ' + response.status + ' · ' + file);
    const total = Number(response.headers.get('Content-Length'));
    let bytes = 0;
    let last = -1;
    const stream = response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        const percent = total ? Math.min(100, Math.floor(bytes / total * 100)) : null;
        if (percent !== last || !bytes) report({type: 'download', file, percent});
        last = percent;
        controller.enqueue(chunk);
      }
    }));
    try {
      await cache.put(url, new Response(stream, {headers: response.headers}));
    } catch (cause) {
      throw new Error('MODEL_CACHE_WRITE', {cause});
    }
    if (!(await match(url))?.ok) throw new Error('MODEL_CACHE_WRITE');
  };
  const stage = async () => {
    await Promise.all(files.map(write));
    await write(weights[device]);
  };
  if (navigator.locks) await navigator.locks.request('feed-cientifico-deepseek-' + modelRevision, stage);
  else await stage();
  // Read via the canonical Hub URL, including files saved by earlier versions.
  return {match, put: (url, response) => cache.put(url, response)};
}
