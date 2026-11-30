export const categories = [
  ['computacao', 'Ciência da Computação', 'Computer science', 'computer science', 'software, algorithms, computing, computer science, computação'],
  ['ia', 'Inteligência Artificial', 'Artificial intelligence', 'artificial intelligence', 'artificial intelligence, machine learning, deep learning, inteligência artificial'],
  ['engenharia', 'Engenharia e Eletrônica', 'Engineering and electronics', 'electronic engineering', 'engineering, electronics, circuits, engenharia, eletrônica'],
  ['robotica', 'Robótica', 'Robotics', 'robotics', 'robotics, robot, robots, robótica'],
  ['astronomia', 'Astronomia e Espaço', 'Astronomy and space', 'astronomy', 'astronomy, astrophysics, telescope, planet, astronomia, espaço'],
  ['materiais', 'Ciência dos Materiais', 'Materials science', 'materials science', 'materials science, nanomaterials, alloy, materials, materiais'],
  ['biotecnologia', 'Biotecnologia', 'Biotechnology', 'biotechnology', 'biotechnology, bioengineering, biomaterials, biotecnologia']
].map(([id, name, en, query, keywords]) => ({id, name, en, query, keywords}));

export const normalize = value => String(value ?? '').normalize('NFD')
  .replace(/\p{Mark}/gu, '').toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
const decode = value => {
  try { return decodeURIComponent(value); } catch { return value; }
};
export const doiOf = value => {
  const doi = decode(String(value ?? '')).trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, '');
  return /^10\.\d{4,9}\/[^\s<>]+$/i.test(doi) ? doi.toLowerCase() : '';
};
export const doiUrl = doi => 'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/');
export function httpUrl(value, base) {
  try {
    const url = new URL(value, base || undefined);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
export function plain(value) {
  if (!value) return '';
  const template = document.createElement('template');
  template.innerHTML = String(value);
  template.content.querySelectorAll('script,style,template').forEach(node => node.remove());
  return template.content.textContent.replace(/\s+/g, ' ').trim().slice(0, 16000);
}
function dateOf(value) {
  if (!value) return '';
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
}
function crossDate(parts) {
  if (!parts?.[0]) return '';
  const [year, month = 1, day = 1] = parts;
  return dateOf([year, month, day].map(n => String(n).padStart(2, '0')).join('-'));
}
function abstractOf(index) {
  const words = [];
  for (const [word, positions] of Object.entries(index ?? {})) {
    for (const position of positions) if (Number.isInteger(position) && position >= 0 && position < 16000) words[position] = word;
  }
  return words.join(' ').trim().slice(0, 16000);
}
export function mapCrossref(work) {
  const doi = doiOf(work.DOI);
  return {
    id: doi ? 'work:' + doi : '', kind: 'work', doi, providers: ['Crossref'],
    title: plain(work.title?.[0]), text: plain(work.abstract), language: work.language || '',
    date: crossDate((work.published || work.issued)?.['date-parts']?.[0]),
    url: doi ? doiUrl(doi) : httpUrl(work.URL ?? ''),
    venue: work['container-title']?.[0] || '', publisher: work.publisher || '',
    authors: (work.author ?? []).map(a => a.name || [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean),
    institutions: (work.author ?? []).flatMap(a => (a.affiliation ?? []).map(i => i.name)).filter(Boolean),
    references: (work.reference ?? []).flatMap(r => {
      const reference = doiOf(r.DOI);
      return reference ? [reference] : [];
    }).slice(0, 100)
  };
}
export function mapOpenAlex(work) {
  const doi = doiOf(work.doi);
  const access = work.best_oa_location ?? {};
  return {
    id: doi ? 'work:' + doi : work.id ? 'work:' + work.id.toLowerCase() : '',
    kind: 'work', doi, providers: ['OpenAlex'],
    title: plain(work.title || work.display_name), text: abstractOf(work.abstract_inverted_index),
    date: dateOf(work.publication_date), language: work.language || '',
    url: doi ? doiUrl(doi) : httpUrl(work.primary_location?.landing_page_url || work.id || ''),
    venue: work.primary_location?.source?.display_name || '',
    authors: (work.authorships ?? []).map(a => a.author?.display_name).filter(Boolean),
    institutions: (work.authorships ?? []).flatMap(a => (a.institutions ?? []).map(i => i.display_name)).filter(Boolean),
    topics: (work.topics ?? []).map(t => t.display_name).filter(Boolean),
    citations: work.cited_by_count, openAccess: Boolean(work.open_access?.is_oa),
    openUrl: httpUrl(access.landing_page_url || access.pdf_url || ''),
    references: (work.referenced_works ?? []).filter(Boolean).slice(0, 100)
  };
}
export function classify(item, catalog) {
  const title = normalize([item.title, ...(item.topics ?? []), ...(item.tags ?? [])].join(' '));
  return catalog.filter(category => category.keywords.split(',').some(word => {
    const keyword = normalize(word);
    return keyword && (' ' + title + ' ').includes(' ' + keyword + ' ');
  })).map(category => category.id);
}

export async function fetchChecked(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'omit', redirect: 'follow', referrerPolicy: 'no-referrer',
    ...options, signal: AbortSignal.timeout(13000)
  });
  if (!response.ok) {
    const error = new Error('HTTP ' + response.status);
    error.status = response.status;
    const retry = response.headers.get('Retry-After');
    if (retry) error.retryMs = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
    if (response.status === 429 && new URL(url).hostname === 'api.openalex.org') {
      const body = await response.json().catch(() => null);
      if (body?.reason === 'daily_budget') {
        const reset = new Date();
        reset.setUTCHours(24, 0, 0, 0);
        error.retryMs = reset.getTime() - Date.now();
      }
    }
    throw error;
  }
  return response;
}
export function workUrl(provider, query, date) {
  const url = new URL(provider === 'Crossref' ? 'https://api.crossref.org/works' : 'https://api.openalex.org/works');
  if (provider === 'Crossref') {
    url.search = new URLSearchParams({
      query, filter: 'from-pub-date:' + date, rows: '8', sort: 'published', order: 'desc'
    });
  } else {
    url.search = new URLSearchParams({
      search: query, filter: 'from_publication_date:' + date, per_page: '12', sort: 'publication_date:desc',
      select: 'id,doi,title,publication_date,language,authorships,primary_location,best_oa_location,open_access,topics,cited_by_count,referenced_works,abstract_inverted_index'
    });
  }
  return url;
}
export async function collectProvider(provider, active, catalog, date, all = false) {
  const data = [];
  const errors = [];
  const mapper = provider === 'Crossref' ? mapCrossref : mapOpenAlex;
  // Two simultaneous requests per provider keep refreshes below API burst limits.
  const selected = all ? active : active.slice(0, 3);
  for (let offset = 0; offset < selected.length; offset += 2) {
    const batch = selected.slice(offset, offset + 2);
    const outcomes = await Promise.allSettled(batch.map(async category => {
      const response = await fetchChecked(workUrl(provider, category.query, date));
      const result = await response.json();
      const works = provider === 'Crossref' ? result.message?.items : result.results;
      if (!Array.isArray(works)) throw new Error('Formato inesperado');
      return works.map(mapper).filter(item => item.title && item.url).map(item => {
        item.id ||= 'work:' + item.url;
        item.categories = [...new Set([category.id, ...classify(item, catalog)])];
        return item;
      });
    }));
    for (const result of outcomes) {
      if (result.status === 'fulfilled') data.push(...result.value);
      else errors.push(result.reason);
    }
    if (errors.some(error => [401, 403, 429, 503].includes(error.status))) break;
  }
  return {data, errors};
}
const child = (node, ...names) => [...node.children].find(el => names.includes(el.localName));
const value = (node, ...names) => child(node, ...names)?.textContent.trim() || '';
export function parseFeed(xml, source, base = source.url) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror') || !['rss', 'feed', 'RDF'].includes(doc.documentElement?.localName)) {
    throw new Error('O arquivo não contém um feed RSS, RDF ou Atom válido.');
  }
  const root = doc.documentElement;
  const entries = root.localName === 'rss' ? child(root, 'channel')?.children : root.children;
  return [...(entries ?? [])].filter(el => ['item', 'entry'].includes(el.localName)).slice(0, 150).flatMap(node => {
      const title = plain(value(node, 'title'));
      const links = [...node.children].filter(el => el.localName === 'link');
      const original = links.find(el => !el.getAttribute('rel') || el.getAttribute('rel') === 'alternate');
      const url = httpUrl(original?.getAttribute('href') || original?.textContent.trim() || value(node, 'guid'), base);
      if (!title || !url) return [];
      const content = value(node, 'encoded', 'content') || value(node, 'description', 'summary');
      const mentions = [content, value(node, 'identifier'), ...links.map(el => el.getAttribute('href') || el.textContent)]
        .join(' ').match(/(?:https?:\/\/(?:dx\.)?doi\.org\/|\bdoi:\s*|\b)(10\.\d{4,9}\/[^\s"'<>?#&]+)/gi) ?? [];
      const relatedDois = [...new Set(mentions.map(mention => doiOf(mention.replace(/[.,;)\]]+$/, ''))).filter(Boolean))].slice(0, 10);
      const date = dateOf(value(node, 'pubDate', 'published', 'date', 'updated'));
      return [{
        id: 'news:' + url.split('#')[0], kind: 'news', url, title, date, text: plain(content),
        sourceId: source.id, providers: [source.name], language: source.language,
        categories: source.categories, relatedDois,
        tags: [...node.children].filter(el => el.localName === 'category').map(el => el.getAttribute('term') || el.textContent),
        authors: [...node.children].filter(el => ['author', 'creator'].includes(el.localName))
          .map(el => value(el, 'name') || el.textContent.trim()).filter(Boolean)
      }];
    });
}
export async function collectRSS(source) {
  const response = await fetchChecked(source.url);
  return parseFeed(await response.text(), source, response.url || source.url);
}
export async function enrichDoi(doi) {
  const url = 'https://api.crossref.org/works/' + doi.split('/').map(encodeURIComponent).join('/');
  const openAlex = 'https://api.openalex.org/works/https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/');
  const responses = await Promise.allSettled([
    fetchChecked(url).then(response => response.json()).then(result => mapCrossref(result.message)),
    fetchChecked(openAlex).then(response => response.json()).then(mapOpenAlex)
  ]);
  const works = responses.flatMap(result => result.status === 'fulfilled' && result.value.title && result.value.id
    ? [result.value] : []);
  if (!works.length) throw new Error('Registro indisponível.');
  return works;
}
