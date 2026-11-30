export function validGenerated(value) {
  if (typeof value !== 'string' || !/\p{Letter}/u.test(value)) return false;
  if (/(?:[!?¡¿]\s*){8,}|\uFFFD{3,}/u.test(value)) return false;
  const compact = value.replace(/\s/g, '');
  const symbols = compact.match(/[\p{Letter}\p{Number}]/gu)?.length ?? 0;
  return symbols >= compact.length / 4;
}

export function generatedAnswer(result, operation) {
  let value = result?.generated_text;
  if (Array.isArray(value)) {
    const message = value.at(-1);
    value = message?.role === 'assistant' ? message.content : '';
  }
  if (typeof value !== 'string') return '';
  const close = value.lastIndexOf('</think>');
  if (close !== -1) value = value.slice(close + '</think>'.length);
  value = value.trim();
  if (/<think>/i.test(value) || !validGenerated(value)) return '';
  if (operation === 'title') {
    return value.replace(/^["“]|["”]$/g, '').replace(/\s+/g, ' ').trim();
  }
  return value;
}
