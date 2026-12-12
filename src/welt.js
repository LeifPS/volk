// Durable Object "Welt": eine persistente Welt (je Welt eine Instanz über idFromName(weltId); die Hauptwelt heißt "welt") (SQLite-Speicher, WebSocket-Hibernation, Alarm auf das nächste Ereignis).
import { DurableObject } from 'cloudflare:workers';
import { WeltServer } from './server.js';
import { VerwaltungServer } from './verwaltung.js';

export class Welt extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx; this.env = env; this.server = null;
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS daten (k TEXT PRIMARY KEY, v TEXT)');
      this.speicher = {
        alle: () => { const m = new Map(); for (const r of ctx.storage.sql.exec('SELECT k, v FROM daten')) m.set(r.k, r.v); return m; },
        schreibe: (zeilen) => {
          for (const [k, v] of zeilen) {
            if (v == null) ctx.storage.sql.exec('DELETE FROM daten WHERE k = ?', k);
            else ctx.storage.sql.exec('INSERT INTO daten (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v);
          }
        },
      };
      this.sockets = {
        alle: () => ctx.getWebSockets(),
        sende: (ws, text) => { try { ws.send(text); } catch (e) { /* Verbindung schon zu */ } },
        info: (ws) => { try { return ws.deserializeAttachment(); } catch { return null; } },
        setzeInfo: (ws, info) => { try { ws.serializeAttachment(info); } catch (e) { /* Socket schon zu */ } },
      };
      // Eine Welt mit Daten startet sofort (Hauptwelt, angelegte Welten). Eine leere wartet auf "/intern/anlegen" –
      // außer der Hauptwelt selbst (Name "welt"), die mit der Standardkarte beginnt.
      const leer = ctx.storage.sql.exec('SELECT COUNT(*) AS n FROM daten').one().n === 0;
      if (!leer) { this.server = new WeltServer(this.speicher, env, this.sockets); await this.alarmSetzen(); }
    });
  }

  serverFuer(weltId, einstellungen) {
    if (!this.server && (weltId === 'welt' || einstellungen)) this.server = new WeltServer(this.speicher, this.env, this.sockets, einstellungen ? { einstellungen } : {});
    return this.server;
  }

  async alarmSetzen() {
    if (!this.server) return;
    const t = this.server.naechsterAlarm();
    const jetzt = await this.ctx.storage.getAlarm();
    if (t == null) { if (jetzt != null) await this.ctx.storage.deleteAlarm(); return; }
    if (jetzt !== t) await this.ctx.storage.setAlarm(t);
  }

  async fetch(request) {
    const url = new URL(request.url);
    // Nur der Worker ruft hier an; er hat das Konto bei der Verwaltung geprüft und setzt die Kopfzeilen selbst.
    const weltId = request.headers.get('X-Volk-Welt') || 'welt';
    if (url.pathname === '/intern/anlegen') {
      const d = await request.json();
      if (this.server) return Response.json({ ok: true, schon: true });
      this.serverFuer(weltId, d.einstellungen || {}); this.server.nachAenderung?.(); await this.alarmSetzen();
      return Response.json({ ok: true });
    }
    if (url.pathname === '/intern/loeschen') {
      for (const ws of this.ctx.getWebSockets()) { try { ws.close(4001, 'Welt gelöscht'); } catch { /* egal */ } }
      this.server = null;
      await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
      return Response.json({ ok: true });
    }
    const server = this.serverFuer(weltId);
    if (!server) return Response.json({ ok: false, fehler: 'Diese Welt gibt es nicht (mehr).' }, { status: 404 });
    if (url.pathname.startsWith('/intern/')) {
      const d = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
      const r = server.intern(url.pathname, d); await this.alarmSetzen();
      return Response.json(r, { status: r.status || 200 });
    }
    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
      const info = server.verbindungPruefen(request.headers.get('X-Volk-Konto'));
      if (!info) return new Response('Sitzung ungültig', { status: 401 });
      const paar = new WebSocketPair();
      this.ctx.acceptWebSocket(paar[1]);
      paar[1].serializeAttachment(info);
      server.verbunden(paar[1]);
      await this.alarmSetzen();
      return new Response(null, { status: 101, webSocket: paar[0] });
    }
    let daten = null;
    if (request.method === 'POST') { try { daten = await request.json(); } catch { daten = null; } }
    const ip = request.headers.get('CF-Connecting-IP') || '?';
    let r;
    try { r = await this.server.http(url.pathname, request.method, daten, ip, request.headers.get('Authorization')); }
    catch (e) {
      // Fehlertext sichtbar machen (Client zeigt ihn an, Cloudflare-Logs auch), statt der leeren Cloudflare-Fehlerseite
      console.error('[Volk] HTTP ' + url.pathname + ': ' + (e && e.stack || e));
      await this.alarmSetzen();
      return Response.json({ ok: false, fehler: 'Serverfehler: ' + (e && e.message || e) }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
    }
    await this.alarmSetzen();
    const status = r.status || 200; delete r.status;
    return Response.json(r, { status, headers: { 'Cache-Control': 'no-store' } });
  }

  async webSocketMessage(ws, nachricht) {
    if (!this.server) { try { ws.close(4001, 'Welt gelöscht'); } catch { /* egal */ } return; }
    await this.server.nachricht(ws, typeof nachricht === 'string' ? nachricht : new TextDecoder().decode(nachricht));
    await this.alarmSetzen();
  }
  async webSocketClose(ws) { this.server?.getrennt(ws); await this.alarmSetzen(); }
  async webSocketError(ws) { this.server?.getrennt(ws); await this.alarmSetzen(); }
  async alarm() { if (!this.server) return; this.server.alarm(); await this.alarmSetzen(); }
}

// Durable Object "Verwaltung": Konten, Sitzungen, Liste der Welten (genau eine Instanz: idFromName('verwaltung')).
export class Verwaltung extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS daten (k TEXT PRIMARY KEY, v TEXT)');
      const speicher = {
        alle: () => { const m = new Map(); for (const r of ctx.storage.sql.exec('SELECT k, v FROM daten')) m.set(r.k, r.v); return m; },
        schreibe: (zeilen) => {
          for (const [k, v] of zeilen) {
            if (v == null) ctx.storage.sql.exec('DELETE FROM daten WHERE k = ?', k);
            else ctx.storage.sql.exec('INSERT INTO daten (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v);
          }
        },
      };
      this.server = new VerwaltungServer(speicher, { rufe: (weltId, pfad, daten) => weltRufen(env, weltId, pfad, daten) });
    });
  }
  async fetch(request) {
    const url = new URL(request.url);
    let daten = null;
    if (request.method === 'POST') { try { daten = await request.json(); } catch { daten = null; } }
    let r;
    try {
      if (url.pathname.startsWith('/intern/')) r = await this.server.intern(url.pathname, daten);
      else if (url.pathname.startsWith('/api/admin/')) {
        const soll = this.env.ADMIN_TOKEN;
        if (!soll || typeof soll !== 'string' || soll.length < 16) r = { ok: false, fehler: 'Admin-Zugang ist deaktiviert (kein ADMIN_TOKEN gesetzt).', status: 404 };
        else if (request.headers.get('Authorization') !== 'Bearer ' + soll) r = { ok: false, fehler: 'Nicht berechtigt.', status: 403 };
        else r = await this.server.admin(url.pathname.slice(11), daten);
      }
      else r = await this.server.http(url.pathname, request.method, daten, request.headers.get('CF-Connecting-IP') || '?', request.headers.get('Authorization'));
    } catch (e) {
      console.error('[Volk] Verwaltung ' + url.pathname + ': ' + (e && e.stack || e));
      return Response.json({ ok: false, fehler: 'Serverfehler: ' + (e && e.message || e) }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
    }
    const status = r.status || 200; delete r.status;
    return Response.json(r, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}

/** Ruft eine Welt intern an (Verwaltung -> Welt). */
export async function weltRufen(env, weltId, pfad, daten) {
  const stub = env.WELT.get(env.WELT.idFromName(weltId));
  const res = await stub.fetch(new Request('https://intern' + pfad, { method: 'POST', headers: { 'content-type': 'application/json', 'X-Volk-Welt': weltId }, body: JSON.stringify(daten || {}) }));
  try { return await res.json(); } catch { return { ok: false, fehler: 'Welt antwortet nicht (' + res.status + ')' }; }
}
