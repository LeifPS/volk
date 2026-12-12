// Worker: verteilt Anfragen auf die Durable Objects.
// - Konten, Sitzungen und die Liste der Welten: "Verwaltung" (eine Instanz).
// - Jede Welt: eigenes "Welt"-Objekt über idFromName(weltId). Die Hauptwelt heißt weiter "welt" (unverändert).
// Der Worker prüft das Token bei der Verwaltung und gibt der Welt nur das geprüfte Konto weiter (Kopfzeile X-Volk-Konto);
// Kopfzeilen dieser Art vom Browser werden nie durchgereicht.
export { Welt, Verwaltung } from './welt.js';

const VERWALTUNG_PFADE = ['/api/konto/', '/api/welten', '/api/admin/', '/api/registrieren', '/api/anmelden', '/api/abmelden'];
const weltIdOk = (w) => typeof w === 'string' && /^(welt|w-[a-z0-9-]{1,40})$/.test(w);

function verwaltung(env) { return env.VERWALTUNG.get(env.VERWALTUNG.idFromName('verwaltung')); }
function welt(env, id) { return env.WELT.get(env.WELT.idFromName(id)); }
function sauber(request, url, extra = {}) {
  const h = new Headers(request.headers);
  for (const k of [...h.keys()]) if (k.toLowerCase().startsWith('x-volk-')) h.delete(k);
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Request(url, { method: request.method, headers: h, body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/intern/')) return new Response('Nicht gefunden', { status: 404 });
    if (VERWALTUNG_PFADE.some((p) => url.pathname.startsWith(p))) return verwaltung(env).fetch(sauber(request, url));
    if (url.pathname === '/ws' || url.pathname.startsWith('/ws/')) {
      const weltId = url.searchParams.get('welt') || 'welt';
      if (!weltIdOk(weltId)) return new Response('Unbekannte Welt', { status: 404 });
      const p = await verwaltung(env).fetch(new Request('https://intern/intern/pruefen', { method: 'POST', body: JSON.stringify({ token: url.searchParams.get('token'), welt: weltId }) }));
      const r = await p.json().catch(() => ({ ok: false }));
      if (!r.ok) return new Response(r.fehler || 'Sitzung ungültig', { status: p.status === 200 ? 401 : p.status });
      return welt(env, r.welt).fetch(sauber(request, new URL('/ws', url), { 'X-Volk-Konto': r.konto, 'X-Volk-Welt': r.welt }));
    }
    if (url.pathname.startsWith('/api/')) {
      // Welt-Endpunkte (Status, Test-Zeitregler): ?welt=<id>, sonst die Hauptwelt
      const weltId = url.searchParams.get('welt') || 'welt';
      if (!weltIdOk(weltId)) return Response.json({ ok: false, fehler: 'Unbekannte Welt.' }, { status: 404 });
      if (weltId !== 'welt') {
        const p = await verwaltung(env).fetch(new Request('https://intern/intern/welt', { method: 'POST', body: JSON.stringify({ welt: weltId }) }));
        if (!(await p.json().catch(() => ({}))).ok) return Response.json({ ok: false, fehler: 'Diese Welt gibt es nicht.' }, { status: 404 });
      }
      return welt(env, weltId).fetch(sauber(request, url, { 'X-Volk-Welt': weltId }));
    }
    return env.ASSETS.fetch(request);
  },
};
