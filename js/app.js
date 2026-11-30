import {categories, classify, collectProvider, collectRSS, doiUrl, enrichDoi, httpUrl, normalize, parseFeed} from './sources.js';
import {MAX_BYTES, historySize, read, unique, updateArticles, writeSetting} from './store.js?v=3';
import {label} from './labels.js?v=3';
import {validGenerated} from './ai-output.js';
import {createBrowserTranslation, translationOptions} from './browser-translation.js';
import {modelCached} from './model-cache.js';

const $ = selector => document.querySelector(selector);
const make = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const button = (text, click, style = 'button secondary') => {
  const element = make('button', text, style);
  element.type = 'button';
  element.onclick = click;
  return element;
};
const link = (text, url, style = '') => {
  const element = make('a', text, style);
  element.href = httpUrl(url);
  element.target = '_blank';
  element.rel = 'noopener noreferrer';
  return element;
};
const providers = ['Crossref', 'OpenAlex'];
const miniPanel = $('#mini');
const defaults = {
  lang: 'pt', theme: 'system', ai: true, browserTranslation: true, device: 'auto',
  disabled: [], custom: [], sources: [], status: {}
};
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const feed = $('#feed');
const interval = 5 * 60 * 1000;
const pageSize = 36;
let settings = {...defaults};
let items = [];
let byId = new Map();
let byDoi = new Map();
let byTitle = new Map();
let size = 0;
let categoryFilter = '';
let selected = '';
let readerTab = '';
let readerDoi = '';
let readerNote = '';
let limit = pageSize;
let refreshing;
let ready = false;
let lastRefresh = 0;
let lastAttempt = 0;
let sourceRotation = 0;
let refreshError = false;
let hiddenSince = 0;
let backoff = {};
let aiWorker;
let aiDevice;
let aiIdle;
let aiJob;
const aiConsent = new Set();
let preferCpu = false;
const translator = createBrowserTranslation(globalThis.Translator);
let pendingTranslation;
let translationQueued = false;
let translationRunning = false;
let miniFrame;
let miniWindow;
let miniObserver;
let historyVersion = 0;

const t = key => label(key, settings.lang);
const locale = () => settings.lang === 'en' ? 'en-US' : 'pt-BR';
const catalog = () => [...categories, ...settings.custom];
const categoryName = category => settings.lang === 'en' ? category.en || category.name : category.name;
const status = id => settings.status[id] ?? {};
const activeCategories = () => catalog().filter(category => !settings.disabled.includes(category.id));
const keyOf = operation => settings.lang + ':' + operation;
function generated(item, operation) {
  const text = item.generated?.[keyOf(operation)];
  return validGenerated(text) ? text : '';
}
function translatedText(item, text) {
  return settings.browserTranslation && translator.get(text, translationOptions(item, settings.lang)) || '';
}
const displayTitle = item => translatedText(item, item.title) || item.title;
const dateTime = value => new Intl.DateTimeFormat(locale(), {timeStyle: 'short'}).format(value);
const formatDate = value => value ? new Intl.DateTimeFormat(locale(), {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(value)) : '';
function storageText() {
  const amount = new Intl.NumberFormat(locale(), {maximumFractionDigits: 2}).format(size / 1_000_000);
  return `${amount} / ${MAX_BYTES / 1_000_000} MB`;
}
function notice(message = '') {
  $('#notice').textContent = message;
  $('#notice').hidden = !message;
}
function saveSettings() {
  return writeSetting('preferences', settings).catch(() => notice(t('localError')));
}
function useHistory(result) {
  items = result.items.sort((a, b) => (b.date || b.firstSeen).localeCompare(a.date || a.firstSeen) || a.id.localeCompare(b.id));
  size = result.size;
  byId = new Map(items.map(item => [item.id, item]));
  byDoi = new Map(items.filter(item => item.doi && item.kind === 'work').map(item => [item.doi, item]));
  byTitle = new Map();
  for (const work of items.filter(item => item.kind === 'work')) {
    const title = normalize(work.title);
    byTitle.set(title, byTitle.has(title) ? null : work);
  }
}
function languageUI() {
  document.documentElement.lang = settings.lang === 'en' ? 'en' : 'pt-BR';
  document.querySelectorAll('[data-label]').forEach(node => { node.textContent = t(node.dataset.label); });
  document.querySelectorAll('[data-close]').forEach(node => node.setAttribute('aria-label', t('close')));
  $('#search').placeholder = t('search');
  miniPanel.querySelector('#mini-close').setAttribute('aria-label', t('close'));
  miniPanel.querySelector('#mini-refresh').setAttribute('aria-label', t('refresh').replace('↻ ', ''));
}
function visibleItems() {
  const enabled = new Set(activeCategories().map(category => category.id));
  const query = normalize($('#search').value);
  return items.filter(item => {
    if (item.categories?.length && !item.categories.some(id => enabled.has(id))) return false;
    if (categoryFilter && !item.categories?.includes(categoryFilter)) return false;
    return !query || normalize([item.title, displayTitle(item), item.doi, ...(item.authors ?? [])].join(' ')).includes(query);
  });
}
function renderFilters() {
  const choices = [{id: '', name: t('all'), en: t('all')}, ...activeCategories()];
  if (!choices.some(category => category.id === categoryFilter)) categoryFilter = '';
  $('#filters').replaceChildren(...choices.map(category => {
    const control = button(categoryName(category), () => {
      categoryFilter = category.id;
      limit = pageSize;
      for (const pill of $('#filters').children) pill.setAttribute('aria-pressed', String(pill === control));
      renderFeed();
    }, 'pill');
    control.setAttribute('aria-pressed', String(category.id === categoryFilter));
    return control;
  }));
}
function articleRow(item, compact) {
  const row = make('li');
  const control = button('', () => {
    const current = byId.get(item.id);
    if (current) openReader(current, compact);
  }, 'item');
  const arrow = make('span', '›', 'arrow');
  arrow.ariaHidden = 'true';
  control.append(make('span', '', 'article-title'), arrow);
  control.dataset.article = item.id;
  row.append(control);
  row.dataset.article = item.id;
  return row;
}
function renderRows(list, articles, compact, getTitle) {
  const existing = new Map([...list.children].map(row => [row.dataset.article, row]));
  const wanted = new Set(articles.map(item => item.id));
  for (const [id, row] of existing) if (!wanted.has(id)) row.remove();
  articles.forEach((item, index) => {
    const row = existing.get(item.id) ?? articleRow(item, compact);
    const text = getTitle(item);
    const title = row.querySelector('.article-title');
    // Compare the source value separately so Chrome can retain its translated DOM.
    if (title.dataset.source !== text) {
      title.textContent = text;
      title.dataset.source = text;
    }
    const translated = Boolean(translatedText(item, item.title));
    title.title = translated ? t('translated') : '';
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  });
}
function applyTheme() {
  const theme = settings.theme === 'system' ? (systemTheme.matches ? 'graphite' : 'forest') : settings.theme;
  document.documentElement.dataset.theme = theme;
  if (miniWindow) miniWindow.document.documentElement.dataset.theme = theme;
  const background = getComputedStyle(document.documentElement).getPropertyValue('--deep').trim();
  $('meta[name="theme-color"]').content = background;
}
function countText(count) { return `${count} ${t(count === 1 ? 'one' : 'count')}`; }
function renderStatus() {
  const control = $('#refresh');
  control.disabled = Boolean(refreshing);
  miniPanel.querySelector('#mini-refresh').disabled = control.disabled;
  $('#sync-status').textContent = refreshing ? t('fetching') : lastRefresh
    ? `${t('updated')} ${dateTime(lastRefresh)} · ${refreshError ? t('failed') : t('idle')}`
    : (refreshError ? t('failed') : t('idle'));
}
function renderFeed(translate = true) {
  const visible = visibleItems();
  const active = document.activeElement?.dataset.article;
  renderRows(feed, visible.slice(0, limit), false, displayTitle);
  if (active && document.activeElement?.dataset.article !== active) {
    [...feed.querySelectorAll('button')].find(node => node.dataset.article === active)?.focus({preventScroll: true});
  }
  const count = countText(visible.length);
  if ($('#count').dataset.source !== count) {
    $('#count').textContent = count;
    $('#count').dataset.source = count;
  }
  $('#empty').hidden = Boolean(visible.length);
  $('#empty').textContent = t(refreshing ? 'waiting' : 'empty');
  $('#more').hidden = visible.length <= limit;
  $('#size').textContent = storageText();
  $('#storage-status').textContent = `${t('storage')} · ${storageText()}`;
  renderMini();
  if (translate) queueTranslations();
}
function scheduleMini() {
  if ((!miniWindow && !$('#mini-dialog').open) || miniFrame) return;
  miniFrame = requestAnimationFrame(() => {
    miniFrame = undefined;
    renderMini();
  });
}
function renderMini() {
  if (!miniWindow && !$('#mini-dialog').open) return;
  const list = miniPanel.querySelector('#mini-list');
  const height = miniWindow ? miniWindow.innerHeight : $('#mini-dialog').clientHeight || 340;
  const count = Math.max(1, Math.ceil((height - 62) / 44));
  const visible = visibleItems();
  const displayed = new Map([...feed.children].map(row =>
    [row.dataset.article, row.querySelector('.article-title')?.textContent]));
  // Chrome translates the opener. Read what it displays, including changes made after PiP opened.
  renderRows(list, visible.slice(0, count), true, item => displayed.get(item.id) || displayTitle(item));
  list.style.maxHeight = Math.max(58, height - 80) + 'px';
  const counter = miniPanel.querySelector('#mini-count');
  const countLabel = $('#count').textContent || countText(visible.length);
  if (counter.textContent !== countLabel) counter.textContent = countLabel;
  if (miniWindow) {
    const root = miniWindow.document.documentElement;
    root.lang = document.documentElement.lang;
    root.dir = document.documentElement.classList.contains('translated-rtl') || document.body.classList.contains('translated-rtl')
      ? 'rtl' : document.documentElement.dir;
  }
}
async function openMini() {
  if (miniWindow || $('#mini-dialog').open) return;
  const panel = miniPanel;
  try {
    if (window.documentPictureInPicture) {
      const pip = await window.documentPictureInPicture.requestWindow({width: 500, height: 390});
      const css = pip.document.createElement('link');
      css.rel = 'stylesheet';
      css.href = new URL('../style.css?v=3', import.meta.url).href;
      pip.document.head.append(css);
      pip.document.title = t('compact');
      pip.document.documentElement.lang = document.documentElement.lang;
      pip.document.body.append(panel);
      miniWindow = pip;
      applyTheme();
      pip.addEventListener('resize', renderMini);
      pip.addEventListener('pagehide', () => {
        $('#mini-dialog').append(panel);
        miniWindow = undefined;
      }, {once: true});
      renderMini();
      return;
    }
  } catch { /* The in-page mode covers unsupported or denied windows. */ }
  $('#mini-dialog').showModal();
  miniObserver = new ResizeObserver(renderMini);
  miniObserver.observe($('#mini-dialog'));
  renderMini();
}
function closeMini() {
  if (miniWindow) miniWindow.close();
  if ($('#mini-dialog').open) $('#mini-dialog').close();
}
function related(item) {
  if (item.kind !== 'news') return [];
  const ids = item.relatedDois ?? [];
  return ids.length ? ids.map(doi => byDoi.get(doi) ?? {doi, url: doiUrl(doi), kind: 'work'})
    : [byTitle.get(normalize(item.title))].filter(Boolean);
}
function openReader(item, fromMini = false) {
  if (fromMini) {
    closeMini();
    window.focus();
  }
  selected = item.id;
  readerTab = item.kind;
  readerDoi = '';
  readerNote = '';
  if (!$('#reader').open) $('#reader').showModal();
  renderReader();
}
function activeRecord() {
  const item = $('#reader').open ? byId.get(selected) : null;
  if (!item || readerTab === item.kind) return item;
  const refs = related(item);
  return refs.find(ref => ref.doi === readerDoi) || refs[0];
}
function renderReader(translate = true) {
  if (!$('#reader').open) return;
  const item = byId.get(selected);
  if (!item) {
    $('#reader').close();
    return;
  }
  const refs = related(item);
  const record = activeRecord();
  $('#reader-type').textContent = t(readerTab);
  $('#reader-title').textContent = (record?.title && displayTitle(record)) || displayTitle(item);
  $('#reader-meta').textContent = [record?.providers?.join(' · '), formatDate(record?.date), record?.venue, record?.publisher,
    record?.authors?.slice(0, 5).join(', '),
    Number.isInteger(record?.citations) ? `${t('citations')} · ${record.citations}` : ''].filter(Boolean).join(' · ');
  const tabs = item.kind === 'news' ? ['news', 'work'].map(tab => {
    const control = button(t(tab), () => {
      readerTab = tab;
      readerNote = '';
      renderReader();
      $('#reader-tabs').querySelector('[aria-pressed="true"]')?.focus();
    }, 'pill');
    control.setAttribute('aria-pressed', String(tab === readerTab));
    return control;
  }) : [];
  $('#reader-tabs').replaceChildren(...tabs);
  const content = $('#reader-content');
  const activeAction = content.contains(document.activeElement) ? document.activeElement.dataset.action : '';
  content.replaceChildren();
  if (!record) {
    content.append(make('p', t('missingWork'), 'empty'));
    return;
  }
  if (refs.length > 1 && readerTab === 'work') {
    const picker = make('label', t('relatedWork'));
    const select = make('select');
    for (const ref of refs) {
      const option = make('option', ref.title || ref.doi);
      option.value = ref.doi;
      option.selected = ref.doi === record.doi;
      select.append(option);
    }
    select.onchange = () => {
      readerDoi = select.value;
      readerNote = '';
      renderReader();
      content.querySelector('select')?.focus();
    };
    picker.append(select);
    content.append(picker);
  }
  if (record.title && translatedText(record, record.title)) {
    content.append(make('p', `${t('translated')} · ${t('originalTitle')}: ${record.title}`, 'meta'));
  }
  const summary = generated(record, readerTab);
  const excerpt = record.text?.slice(0, 2400);
  const translated = excerpt && translatedText(record, excerpt);
  const original = link('', record.url, 'read-original');
  const heading = summary ? t('automated') : translated ? t('translated')
    : excerpt ? t(record.kind === 'news' ? 'sourceText' : 'sourceAbstract') : '';
  if (heading) original.append(make('strong', heading));
  original.append(make('p', summary || translated || excerpt || t(record.id ? 'insufficient' : 'knownReference')));
  original.append(make('span', t(readerTab === 'news' ? 'originalNews' : 'originalWork'), 'link-label'));
  content.append(original);
  if (summary && translated) {
    const block = make('section', '', 'reader-note');
    block.append(make('strong', t('translated')), make('p', translated));
    content.append(block);
  }
  if (record.openUrl) {
    const access = link(t('openAccess'), record.openUrl, 'link-label');
    content.append(access);
  }
  const actions = make('div', '', 'actions');
  if (!record.id && record.doi) {
    actions.append(button(t('findAbstract'), controlEvent => lookupResearch(record.doi, controlEvent.currentTarget)));
  }
  if (record.id) {
    if (settings.ai && record.text?.length >= 100) {
      actions.append(aiButton('generate', readerTab, record));
      if (record.kind === 'work') actions.append(aiButton('explain', 'explain', record));
    }
    const pin = button(t(record.pinned ? 'unpin' : 'pin'), () => pinRecord(record));
    pin.dataset.action = 'pin';
    actions.append(pin);
  }
  if (pendingTranslation?.sourceLanguage &&
      pendingTranslation.sourceLanguage === translationOptions(record, settings.lang)?.sourceLanguage) {
    actions.append(button(t('prepareTranslation'), () => activateTranslation()));
  }
  if (aiJob) {
    const cancel = button(t('cancel'), () => stopAI());
    cancel.dataset.action = 'cancel';
    actions.append(cancel);
  }
  content.append(actions);
  const explanation = generated(record, 'explain');
  if (explanation) {
    const block = make('section', '', 'reader-note');
    block.append(make('strong', t('explanation')), make('p', explanation));
    content.append(block);
  }
  const message = make('p', aiJob?.message || readerNote, 'reader-note meta');
  message.id = 'reader-note';
  message.setAttribute('role', 'status');
  content.append(message);
  if (record.references?.length || record.institutions?.length) {
    const details = make('details');
    details.append(make('summary', t('refs')));
    if (record.institutions?.length) details.append(make('p', record.institutions.join(' · ')));
    const list = make('ul');
    for (const reference of record.references ?? []) {
      const row = make('li');
      row.append(link(reference, httpUrl(reference) || doiUrl(reference)));
      list.append(row);
    }
    details.append(list);
    content.append(details);
  }
  if (activeAction) [...content.querySelectorAll('[data-action]')]
    .find(node => node.dataset.action === activeAction)?.focus({preventScroll: true});
  if (translate) queueTranslations();
}
function aiButton(name, operation, record) {
  const control = button(t(name), () => runAI(operation, record));
  control.dataset.action = operation;
  control.disabled = Boolean(aiJob);
  return control;
}
async function pinRecord(record) {
  if (!record.pinned && size >= MAX_BYTES) {
    readerNote = t('pinLimit');
    renderReader();
    return;
  }
  try {
    useHistory(await updateArticles([], {patch: {id: record.id, fields: {pinned: !record.pinned}}}));
    renderReader();
  } catch { notice(t('localError')); }
}
async function lookupResearch(doi, control) {
  const version = historyVersion;
  control.disabled = true;
  try {
    const works = await enrichDoi(doi);
    if (version !== historyVersion) return;
    await ingest(works);
  } catch { readerNote = t('failureAbstract'); }
  renderReader();
}

function showTranslation(message, options) {
  pendingTranslation = options;
  $('#translation-progress').hidden = !settings.browserTranslation || !message;
  $('#translation-message').textContent = message || '';
  $('#activate-translator').hidden = !options;
}
async function activateTranslation(options = pendingTranslation) {
  if (!options || !settings.browserTranslation) return;
  showTranslation(t('translationPreparing'));
  try {
    const result = await translator.getSession(options, {
      activate: true,
      monitor(progress) {
        progress.addEventListener('downloadprogress', ({loaded}) => {
          showTranslation(t('translationPreparing') + ' ' + Math.round(loaded * 100) + '%');
        });
      }
    });
    if (result.status === 'available') queueTranslations();
    else showTranslation(t('translationNeeded'), options);
  } catch {
    showTranslation(t('translationFailed'), options);
  }
}
function queueTranslations() {
  if (!ready || !settings.browserTranslation || !translator.supported) return;
  translationQueued = true;
  if (!translationRunning) translateVisible();
}
async function translateVisible() {
  translationRunning = true;
  try {
    while (translationQueued && settings.browserTranslation) {
      translationQueued = false;
      const target = settings.lang;
      const records = visibleItems().slice(0, limit);
      const reader = activeRecord();
      const work = records.map(item => ({item, text: item.title, title: true}));
      if (reader?.title && !records.some(item => item.id === reader.id)) work.push({item: reader, text: reader.title});
      if (reader?.text) work.push({item: reader, text: reader.text.slice(0, 2400)});
      const sessions = new Map();
      let pending;
      let failed = false;
      let feedChanged = false;
      let readerChanged = false;
      for (const {item, text, title} of work) {
        if (!settings.browserTranslation || settings.lang !== target) break;
        const options = translationOptions(item, target);
        if (!options || translator.get(text, options)) continue;
        try {
          const key = options.sourceLanguage;
          if (!sessions.has(key)) sessions.set(key, await translator.getSession(options));
          const {status, session} = sessions.get(key);
          if (status === 'downloadable' || status === 'downloading') pending ??= options;
          if (status === 'unavailable') failed = true;
          if (!session) continue;
          await translator.translate(text, options, session);
          feedChanged ||= Boolean(title);
          readerChanged ||= item.id === reader?.id;
        } catch { failed = true; }
      }
      if (settings.lang !== target) continue;
      if (settings.browserTranslation) showTranslation(pending ? t('translationNeeded') : failed ? t('translationFailed') : '', pending);
      if (feedChanged) renderFeed(false);
      if ((readerChanged || pending) && activeRecord()?.id === reader?.id && reader) renderReader(false);
    }
  } finally {
    translationRunning = false;
  }
}
function terminateAI() {
  clearTimeout(aiIdle);
  aiWorker?.terminate();
  aiWorker = undefined;
  aiDevice = undefined;
}
function stopAI() {
  aiJob = undefined;
  terminateAI();
  renderReader();
}
async function approveModel(device) {
  if (aiConsent.has(device)) return true;
  let cached = false;
  try { cached = await modelCached(device); } catch { /* Cache access is verified by the worker. */ }
  if (!cached && !confirm(t('consent').replace('{size}', device === 'wasm' ? '2,0 GB' : '1,4 GB'))) return false;
  aiConsent.add(device);
  navigator.storage?.persist?.().catch(() => {});
  return true;
}
async function runAI(operation, record) {
  if (!settings.ai || aiJob) return;
  const job = {
    message: t('loadingModel'), version: historyVersion, id: record.id, lang: settings.lang, operation,
    source: record.text.slice(0, 3000)
  };
  aiJob = job;
  readerNote = '';
  renderReader();
  let device = aiDevice || 'wasm';
  try {
    if (!aiDevice && settings.device !== 'wasm' && !preferCpu) {
      const adapter = await navigator.gpu?.requestAdapter();
      if (adapter?.features.has('shader-f16')) device = 'webgpu';
    }
  } catch { /* WASM is available when the WebGPU adapter is not supported. */ }
  if (aiJob !== job) return;
  const approved = await approveModel(device);
  if (aiJob !== job) return;
  if (approved) dispatchAI(job, device);
  else stopAI();
}
function dispatchAI(job, device) {
  clearTimeout(aiIdle);
  if (device !== aiDevice) terminateAI();
  try {
    aiWorker ??= new Worker(new URL('./ai-worker.js?v=3', import.meta.url), {type: 'module'});
    aiDevice = device;
    job.device = device;
    aiWorker.onerror = event => failAI(job, {type: 'error', message: event.message});
    aiWorker.onmessage = ({data}) => finishAI(job, data);
    aiWorker.postMessage({
      device, operation: job.operation, lang: job.lang,
      source: job.compact ? job.source.slice(0, 1300) : job.source, compact: job.compact
    });
  } catch (error) {
    failAI(job, {type: 'error', message: error.message});
  }
}
function aiMessage(job, message) {
  job.message = message;
  const note = $('#reader-note');
  if (note) note.textContent = message;
}
async function failAI(job, data) {
  if (aiJob !== job) return;
  const invalid = data.type === 'invalid';
  const runtime = data.code === 'runtime';
  if (runtime && data.phase === 'generate' && !job.compact) {
    job.compact = true;
    aiMessage(job, t('compactRetry'));
    dispatchAI(job, job.device);
    return;
  }
  const gpuError = /webgpu|shader|gpu device|float16|execution provider|invalid logits|probabilit|\bnan\b/i.test(data.message || '');
  if (job.device === 'webgpu' && (invalid || runtime || gpuError)) {
    const accepted = await approveModel('wasm');
    if (aiJob !== job) return;
    if (accepted) {
      preferCpu = true;
      aiMessage(job, t('cpuRetry'));
      dispatchAI(job, 'wasm');
      return;
    }
  }
  if (data.message) console.warn('DeepSeek', job.device, data.phase, data.message);
  const detail = invalid ? 'invalidAnswer' : runtime ? 'runtimeError' : data.code === 'storage' ? 'modelStorageError' : 'aiError';
  readerNote = t(detail);
  stopAI();
}
async function finishAI(job, data) {
  if (aiJob !== job) return;
  if (data.type === 'error' || data.type === 'invalid') {
    await failAI(job, data);
    return;
  }
  if (data.type === 'download') {
    const percent = data.percent === null ? '' : ' ' + data.percent + '%';
    aiMessage(job, t('modelDownloading') + percent + ' · ' + data.file);
    return;
  }
  if (data.type === 'loading' || data.type === 'generating') {
    aiMessage(job, t(data.type === 'loading' ? 'modelLoadingDisk' : 'writing'));
    return;
  }
  if (data.type !== 'answer') return;
  if (!validGenerated(data.answer)) {
    await failAI(job, {type: 'invalid'});
    return;
  }
  try {
    if (job.version === historyVersion) {
      const fields = {generated: {[job.lang + ':' + job.operation]: data.answer}};
      useHistory(await updateArticles([], {patch: {id: job.id, fields}}));
    }
  } catch { readerNote = t('localError'); }
  if (aiJob === job) {
    aiJob = undefined;
    aiIdle = setTimeout(terminateAI, 2 * 60 * 1000);
  }
  renderReader();
}

function setStatus(id, state, detail = '') {
  settings.status[id] = {state, detail, at: Date.now()};
}
function renderSources() {
  const configured = [
    ...providers.map(name => ({id: name, name, integrated: true})),
    ...settings.sources
  ];
  $('#source-list').replaceChildren(...configured.map(source => {
    const entry = make('li');
    const info = make('div');
    const last = status(source.id);
    const kind = source.integrated ? t('automatic') : source.url || t('importedSource');
    const details = [kind, t(last.state || 'sourceIdle'), last.at && dateTime(last.at), last.detail].filter(Boolean);
    info.append(make('strong', source.name), make('div', details.join(' · '), 'meta'));
    entry.append(info);
    if (!source.integrated) {
      const actions = make('div', '', 'actions');
      if (source.url) actions.append(button(t('retry'), () => refresh(true, source.id)));
      actions.append(button(t('remove'), async () => {
        settings.sources = settings.sources.filter(item => item.id !== source.id);
        delete settings.status[source.id];
        delete backoff[source.id];
        await saveSettings();
        renderSources();
      }));
      entry.append(actions);
    }
    return entry;
  }));
  const select = $('#source-category');
  const current = new Set([...select.selectedOptions].map(option => option.value));
  select.replaceChildren(...catalog().map(category => {
    const option = new Option(categoryName(category), category.id);
    option.selected = current.has(category.id);
    return option;
  }));
}
function renderSettings() {
  $('#language').value = settings.lang;
  $('#theme').value = settings.theme;
  $('#use-ai').checked = settings.ai;
  $('#use-translation').checked = settings.browserTranslation;
  $('#device').value = settings.device;
  $('#category-settings').replaceChildren(...catalog().map(category => {
    const check = make('input');
    check.type = 'checkbox';
    check.checked = !settings.disabled.includes(category.id);
    check.onchange = () => {
      settings.disabled = check.checked ? settings.disabled.filter(id => id !== category.id) : [...settings.disabled, category.id];
      saveSettings();
      renderFilters();
      renderFeed();
      refresh(true);
    };
    const row = make('label', '', 'check');
    row.append(check, make('span', categoryName(category)));
    return row;
  }));
}
function sourcesSelected(form, fallback) {
  const values = form.elements;
  return {
    id: crypto.randomUUID(), name: values.name.value.trim() || fallback,
    language: values.language.value, url: httpUrl(values.url.value.trim()),
    categories: [...values.category.selectedOptions].map(option => option.value)
  };
}
async function addSource(event) {
  event.preventDefault();
  if (!ready) return;
  const form = event.currentTarget;
  const submit = event.submitter || form.querySelector('button');
  const source = sourcesSelected(form, settings.lang === 'en' ? 'RSS feed' : 'Feed RSS');
  const message = $('#source-message');
  if (!source.url || settings.sources.some(item => item.url === source.url)) {
    message.textContent = t(source.url ? 'duplicateSource' : 'badUrl');
    return;
  }
  submit.disabled = true;
  message.textContent = t('testing');
  try {
    let harvested = [];
    try {
      harvested = await collectRSS(source);
      setStatus(source.id, 'active');
      message.textContent = t('added');
    } catch (error) {
      setStatus(source.id, 'unsupported', error.message);
      message.textContent = t('noRemote');
    }
    if (settings.sources.some(item => item.url === source.url)) {
      delete settings.status[source.id];
      message.textContent = t('duplicateSource');
      return;
    }
    settings.sources.push(source);
    await saveSettings();
    await ingest(harvested);
    form.reset();
  } catch { message.textContent = t('localError'); }
  finally {
    submit.disabled = false;
    renderSources();
  }
}
async function importFeed(event) {
  if (!ready) return;
  const input = event.target;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  const message = $('#source-message');
  if (file.size > 8_000_000) {
    message.textContent = t('largeFile');
    return;
  }
  const source = sourcesSelected(input.form, file.name || t('localImport'));
  try {
    const harvested = parseFeed(await file.text(), source);
    await ingest(harvested);
    setStatus(source.id, 'active', countText(harvested.length));
    settings.sources.push({...source, url: ''});
    await saveSettings();
    renderSources();
    message.textContent = `${t('imported')} · ${harvested.length}`;
  } catch (error) { message.textContent = error.message; }
}
async function ingest(itemsToSave) {
  if (!itemsToSave.length) return;
  const allCategories = catalog();
  for (const item of itemsToSave) {
    item.categories = unique([...(item.categories ?? []), ...classify(item, allCategories)]);
  }
  useHistory(await updateArticles(itemsToSave));
  renderFeed();
  renderReader();
}
async function refresh(all = false, onlySource = '') {
  if (!ready || refreshing) return refreshing;
  lastAttempt = Date.now();
  refreshError = false;
  const version = historyVersion;
  const dated = new Date(Date.now() - 28 * 86_400_000).toISOString().slice(0, 10);
  const active = activeCategories();
  const rotated = [...active.slice(sourceRotation % (active.length || 1)), ...active.slice(0, sourceRotation % (active.length || 1))];
  sourceRotation += 3;
  const requested = settings.sources.filter(source => source.url && (onlySource ? onlySource === source.id : status(source.id).state !== 'unsupported'));
  const jobs = [];
  if (!onlySource && active.length) {
    for (const provider of providers) {
      if (Math.max(backoff[provider] || 0, status(provider).resumeAt || 0) > Date.now()) {
        settings.status[provider] = {...status(provider), state: 'backoff'};
        refreshError = true;
        continue;
      }
      jobs.push([provider, collectProvider(provider, rotated, catalog(), dated, all)]);
    }
  }
  for (const source of requested) {
    if (!onlySource && backoff[source.id] > Date.now()) continue;
    jobs.push([source.id, collectRSS(source).then(data => ({data, errors: []}), error => ({data: [], errors: [error]}))]);
  }
  refreshing = (async () => {
    const outcomes = await Promise.allSettled(jobs.map(([, task]) => task));
    const harvested = [];
    for (const [index, outcome] of outcomes.entries()) {
      const [id] = jobs[index];
      if (!providers.includes(id) && !settings.sources.some(source => source.id === id)) continue;
      const {data, errors} = outcome.status === 'fulfilled' ? outcome.value : {data: [], errors: [outcome.reason]};
      harvested.push(...data);
      const failure = errors[0];
      if (failure) {
        refreshError = true;
        const throttled = errors.find(error => [429, 503].includes(error.status));
        if (throttled) backoff[id] = Date.now() + Math.max(interval * 2, throttled.retryMs || 0);
        setStatus(id, data.length ? 'partial' : 'unavailable', failure.message);
        if (backoff[id] > Date.now()) settings.status[id].resumeAt = backoff[id];
      } else {
        setStatus(id, 'active');
      }
    }
    await saveSettings();
    if (version === historyVersion) await ingest(harvested);
    if (jobs.length && !onlySource) lastRefresh = Date.now();
  })().catch(() => {
    refreshError = true;
    notice(t('feedError'));
  }).finally(() => {
    refreshing = undefined;
    renderSources();
    renderStatus();
    renderFeed();
  });
  renderStatus();
  renderFeed();
  return refreshing;
}

function registerControls() {
  systemTheme.addEventListener('change', applyTheme);
  const translationObserver = new MutationObserver(scheduleMini);
  translationObserver.observe(feed, {subtree: true, childList: true, characterData: true});
  translationObserver.observe($('#count'), {subtree: true, childList: true, characterData: true});
  for (const root of [document.documentElement, document.body]) {
    translationObserver.observe(root, {attributes: true, attributeFilter: ['lang', 'dir', 'class']});
  }
  $('#activate-translator').onclick = () => activateTranslation();
  $('#theme').onchange = event => {
    settings.theme = event.target.value;
    applyTheme();
    saveSettings();
  };
  $('#search').oninput = () => { limit = pageSize; renderFeed(); };
  $('#more').onclick = () => { limit += pageSize; renderFeed(); };
  $('#refresh').onclick = () => refresh(true);
  $('#compact-button').onclick = openMini;
  $('#mini-close').onclick = closeMini;
  $('#mini-refresh').onclick = () => refresh(true);
  $('#mini-dialog').addEventListener('close', () => miniObserver?.disconnect());
  $('#reader').addEventListener('close', () => {
    const row = [...$('#feed').querySelectorAll('button')].find(node => node.dataset.article === selected);
    row?.focus({preventScroll: true});
  });
  $('#sources-button').onclick = () => { renderSources(); $('#source-dialog').showModal(); };
  $('#settings-button').onclick = () => { renderSettings(); $('#settings').showModal(); };
  document.querySelectorAll('[data-close]').forEach(node => { node.onclick = () => node.closest('dialog').close(); });
  $('#source-form').onsubmit = addSource;
  $('#xml-file').onchange = importFeed;
  $('#language').onchange = event => {
    settings.lang = event.target.value;
    showTranslation('');
    saveSettings();
    languageUI();
    renderSettings();
    renderFilters();
    renderFeed();
    renderStatus();
    renderSources();
  };
  $('#use-ai').onchange = event => {
    settings.ai = event.target.checked;
    if (!settings.ai) stopAI();
    saveSettings();
  };
  $('#use-translation').onchange = event => {
    settings.browserTranslation = event.target.checked;
    saveSettings();
    showTranslation('');
    renderFeed();
  };
  $('#device').onchange = event => {
    settings.device = event.target.value;
    preferCpu = false;
    stopAI();
    saveSettings();
  };
  $('#category-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.elements.name.value.trim();
    const keywords = form.elements.keywords.value.split(',').map(term => term.trim()).filter(term => normalize(term));
    if (!normalize(name) || !keywords.length) {
      form.elements.keywords.setCustomValidity(t('matchCategory'));
      form.reportValidity();
      return;
    }
    if (catalog().some(category => normalize(category.name) === normalize(name))) {
      form.elements.name.setCustomValidity(t('duplicateCategory'));
      form.reportValidity();
      return;
    }
    settings.custom.push({id: crypto.randomUUID(), name, keywords: keywords.join(', '), query: keywords[0]});
    await saveSettings();
    form.reset();
    renderSettings();
    renderFilters();
    renderSources();
    try {
      await ingest(items.filter(item => classify(item, settings.custom).some(id => !item.categories?.includes(id))));
    } catch { notice(t('localError')); }
    refresh(true);
  };
  $('#category-form').oninput = event => event.target.setCustomValidity?.('');
  $('#clear-history').onclick = async () => {
    if (!confirm(t('confirmClear'))) return;
    historyVersion++;
    stopAI();
    try {
      useHistory(await updateArticles([], {clear: true}));
      renderFeed();
    } catch { notice(t('localError')); }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenSince = Date.now();
    else if (hiddenSince && Date.now() - hiddenSince >= 15_000 && Date.now() - lastAttempt >= 30_000) refresh();
  });
  setInterval(() => refresh(), interval);
}
async function start() {
  try {
    const [preferences, saved] = await Promise.all([read('settings', 'preferences'), read('articles')]);
    settings = {...defaults, ...preferences};
    const needsCleanup = saved.some(item => Object.values(item.generated ?? {}).some(text => !validGenerated(text)));
    const history = needsCleanup ? await updateArticles([], {cleanGenerated: true})
      : {items: saved, size: historySize(saved)};
    useHistory(history);
    ready = true;
  } catch {
    notice(t('localError'));
  }
  applyTheme();
  languageUI();
  registerControls();
  renderFilters();
  renderFeed();
  renderStatus();
  if (ready) refresh(true);
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Service worker', error));
  }
}
start();
