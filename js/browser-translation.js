function languageOf(item) {
  const language = item.language?.toLowerCase().split(/[-_]/)[0];
  if (/^[a-z]{2,3}$/.test(language ?? '') && language !== 'und') return language;
  const title = item.title.toLowerCase();
  if (/[ãõç]/.test(title) || /\b(?:uma|para|pela|pelo|dos|das|entre|estudo|pesquisa|sobre|novas)\b/.test(title)) return 'pt';
  return 'en';
}

export function translationOptions(item, targetLanguage) {
  const sourceLanguage = languageOf(item);
  return sourceLanguage && sourceLanguage !== targetLanguage ? {sourceLanguage, targetLanguage} : null;
}

export function createBrowserTranslation(api) {
  const sessions = new Map();
  const results = new Map();
  const pair = options => options.sourceLanguage + ':' + options.targetLanguage;
  return {
    supported: Boolean(api),
    get(text, options) { return options && results.get(pair(options))?.get(text); },
    async getSession(options, {activate = false, monitor} = {}) {
      if (!options || !api) return {status: 'unavailable'};
      const id = pair(options);
      if (sessions.has(id)) return sessions.get(id);
      if (!activate) {
        const status = await api.availability(options);
        if (sessions.has(id)) return sessions.get(id);
        if (status !== 'available') return {status};
      }
      // On user activation call create immediately, before another async operation.
      const pending = api.create({...options, monitor}).then(session => ({status: 'available', session}));
      sessions.set(id, pending);
      try { return await pending; }
      catch (error) {
        sessions.delete(id);
        if (error.name === 'NotAllowedError') return {status: 'downloadable'};
        throw error;
      }
    },
    async translate(text, options, session) {
      const id = pair(options);
      if (!results.has(id)) results.set(id, new Map());
      const translations = results.get(id);
      if (!translations.has(text)) {
        const translated = await session.translate(text);
        if (!translated?.trim()) throw new Error('Empty translation');
        if (translations.size >= 500) translations.delete(translations.keys().next().value);
        translations.set(text, translated.trim());
      }
      return translations.get(text);
    }
  };
}
