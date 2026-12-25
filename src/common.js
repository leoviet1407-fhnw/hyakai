// Small helpers shared by the booking pages and the editor.
window.hyakai = (() => {
  const en = document.documentElement.lang.startsWith('en'), T = (de, english) => en ? english : de;
  // Words the team can change (words.js); the page brings them along.
  let words; const W = (key, vars = {}) => { words ??= JSON.parse(document.getElementById('words')?.textContent || '{}'); return (words[key] ?? '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''); };
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
  async function api(method, path, body) {
    let r, d;
    if (en) path += (path.includes('?') ? '&' : '?') + 'lang=en';
    try {
      r = window.hyakaiApi ? await window.hyakaiApi(method, path, body) : await fetch(path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
      d = await r.json();
    } catch { throw new Error(W('errOffline') || T('Keine Verbindung. Bitte versuchen Sie es noch einmal oder rufen Sie uns an.', 'No connection. Please try again or call us.')); }
    if (!r.ok) throw Object.assign(new Error(d.fehler), { code: d.code });
    return d;
  }
  return { $: id => document.getElementById(id), preview: !!window.hyakaiApi, T, W, el, api };
})();
