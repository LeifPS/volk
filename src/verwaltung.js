// Verwaltung (eigenes Durable Object "Verwaltung", genau eine Instanz): Konten, Sitzungen und die Liste der Welten.
// Unabhängig von Cloudflare testbar; der Zugriff auf die Welt-Objekte läuft über welten.rufe(weltId, pfad, daten).
//
// Entscheidung (Idas Update, Dezember 2026):
// - Ein Konto für alle Welten. In jeder Welt hat ein Konto höchstens ein eigenes Volk; Neulingsschutz, Rangliste,
//   Diplomatie usw. gelten nur innerhalb der Welt (sie stecken im Spielzustand der Welt).
// - Konten und Welten liegen hier in einem Durable Object (SQLite) statt in D1 oder KV: stark konsistent (Passwörter,
//   eindeutige Namen), keine neue Datenbank nötig, und die bisherige Technik (Durable Objects mit SQLite) bleibt dieselbe.
// - Die Hauptwelt heißt weiter "welt" (idFromName('welt')). Beim ersten Start übernimmt die Verwaltung einmalig alle Konten
//   und Sitzungen aus ihr: Niemand muss sich neu anmelden, niemand verliert sein Volk.
import { Konten } from './konten.js';
import { KARTEN_GROESSEN } from '../public/shared/karte.js';
import { STADTSTAATEN } from '../public/shared/daten/akteure.js';

export const HAUPTWELT = 'welt';
export const MAX_WELTEN = 40, MAX_EIGENE_WELTEN = 4;
const TAG = 24 * 3600e3;

export function weltNameFehler(n) {
  if (typeof n !== 'string' || n.trim().length < 3 || n.trim().length > 32) return 'Der Name der Welt muss 3 bis 32 Zeichen lang sein.';
  if (!/^[\p{L}\p{N} .,'!?&()-]+$/u.test(n.trim())) return 'Im Namen der Welt sind nur Buchstaben, Ziffern, Leerzeichen und einfache Satzzeichen erlaubt.';
  return null;
}

/**
 * speicher: { alle(): Map, schreibe(Map) }   welten: { rufe(weltId, pfad, daten) -> Promise<Antwort> }
 * jetzt: () => ms   zufall: (n) => Hex-String (für IDs und Seeds)
 */
export class VerwaltungServer {
  constructor(speicher, welten, o = {}) {
    this.speicher = speicher; this.welten = welten;
    this.jetzt = o.jetzt || (() => Date.now());
    this.zufall = o.zufall || ((n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => b.toString(16).padStart(2, '0')).join(''); });
    const zeilen = speicher.alle();
    const kd = { konten: Object.create(null), sitzungen: Object.create(null) };
    this.weltListe = Object.create(null);
    for (const [k, v] of zeilen) {
      if (k.startsWith('konto:')) kd.konten[k.slice(6)] = JSON.parse(v);
      else if (k.startsWith('sitzung:')) kd.sitzungen[k.slice(8)] = JSON.parse(v);
      else if (k.startsWith('welt:')) this.weltListe[k.slice(5)] = JSON.parse(v);
    }
    this.meta = zeilen.get('meta') ? JSON.parse(zeilen.get('meta')) : { importiert: false };
    this.konten = new Konten(kd, this.jetzt);
    this.weltenSchmutzig = new Set();
  }

  speichern() {
    const z = this.konten.aenderungen();
    for (const id of this.weltenSchmutzig) z.set('welt:' + id, this.weltListe[id] ? JSON.stringify(this.weltListe[id]) : null);
    this.weltenSchmutzig.clear();
    z.set('meta', JSON.stringify(this.meta));
    this.speicher.schreibe(z);
  }

  /** Einmalig: Konten und Sitzungen aus der Hauptwelt übernehmen und die Hauptwelt in die Liste eintragen. */
  sicherstellen() {
    if (this.meta.importiert) return Promise.resolve();
    // Gleichzeitige erste Anfragen warten alle auf dieselbe Übernahme
    if (!this._import) this._import = this.importieren().finally(() => { this._import = null; });
    return this._import;
  }
  async importieren() {
    if (this.meta.importiert) return;
    const r = await this.welten.rufe(HAUPTWELT, '/intern/konten-export', {});
    if (!r || !r.ok) throw new Error('Die Konten der Hauptwelt konnten nicht übernommen werden.');
    const mitglieder = [];
    for (const [k, konto] of Object.entries(r.konten || {})) {
      if (!this.konten.konten[k]) { const { volk, ...rest } = konto; this.konten.konten[k] = { ...rest }; this.konten.schmutzig.add('konto:' + k); }
      if (konto.volk) mitglieder.push(k);
    }
    for (const [t, s] of Object.entries(r.sitzungen || {})) if (!this.konten.sitzungen[t] && s.ablauf > this.jetzt()) { this.konten.sitzungen[t] = s; this.konten.schmutzig.add('sitzung:' + t); }
    if (!this.weltListe[HAUPTWELT]) {
      this.weltListe[HAUPTWELT] = { id: HAUPTWELT, name: 'Hauptwelt', ersteller: null, erstellt: null, haupt: true, privat: false, einstellungen: { groesse: 'gross', stadtstaaten: STADTSTAATEN.length }, mitglieder, zuletzt: {} };
      this.weltenSchmutzig.add(HAUPTWELT);
    }
    for (const k of mitglieder) if (this.konten.konten[k] && !this.konten.konten[k].zuletzt_welt) { this.konten.konten[k].zuletzt_welt = HAUPTWELT; this.konten.schmutzig.add('konto:' + k); }
    this.meta.importiert = true; this.meta.importiert_um = this.jetzt();
    this.speichern();
  }

  kontoAus(auth) {
    const t = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : auth;
    return this.konten.sitzung(t);
  }

  weltOeffentlich(w, k) {
    return {
      id: w.id, name: w.name, ersteller: w.ersteller ? (this.konten.konten[w.ersteller]?.name || w.ersteller) : null, erstellt: w.erstellt, haupt: !!w.haupt,
      privat: !!w.privat, groesse: w.einstellungen?.groesse || 'gross', stadtstaaten: w.einstellungen?.stadtstaaten ?? STADTSTAATEN.length,
      spieler: (w.mitglieder || []).length, mitglied: !!(k && (w.mitglieder || []).includes(k)), eigene: !!(k && w.ersteller === k),
      zuletzt_gespielt: k ? w.zuletzt?.[k] || null : null,
      // Die Karte erzeugt der Browser selbst aus Seed und Größe (bei privaten Welten erst nach dem Beitritt)
      karte: !w.privat || (k && ((w.mitglieder || []).includes(k) || w.ersteller === k)) ? { seed: w.einstellungen?.seed ?? null, groesse: w.einstellungen?.groesse || 'gross' } : null,
    };
  }

  /** HTTP-Anfragen von außen (über den Worker). auth = Authorization-Header. */
  async http(pfad, methode, daten, ip, auth) {
    await this.sicherstellen();
    const r = await this.httpIntern(pfad, methode, daten, ip, auth);
    this.speichern();
    return r;
  }

  async httpIntern(pfad, methode, daten, ip, auth) {
    // Konten (die alten Adressen ohne /konto/ bleiben für offene, alte Clients bestehen)
    if ((pfad === '/api/konto/registrieren' || pfad === '/api/registrieren') && methode === 'POST') return this.konten.registrieren(daten?.name, daten?.passwort, ip);
    if ((pfad === '/api/konto/anmelden' || pfad === '/api/anmelden') && methode === 'POST') {
      const r = await this.konten.anmelden(daten?.name, daten?.passwort, ip);
      if (r.ok) { const k = this.konten.konten[r.name.toLowerCase()]; r.zuletzt_welt = k?.zuletzt_welt || null; }
      return r;
    }
    if ((pfad === '/api/konto/abmelden' || pfad === '/api/abmelden') && methode === 'POST') { this.konten.abmelden(daten?.token); return { ok: true }; }
    if (pfad === '/api/konto/ich') {
      const k = this.kontoAus(auth);
      if (!k) return { ok: false, fehler: 'Bitte melde dich an.', status: 401 };
      const konto = this.konten.konten[k];
      const zw = konto.zuletzt_welt && this.weltListe[konto.zuletzt_welt] ? this.weltOeffentlich(this.weltListe[konto.zuletzt_welt], k) : null;
      return { ok: true, name: konto.name, zuletzt_welt: zw };
    }
    // Welten
    if (pfad === '/api/welten' && methode === 'GET') {
      const k = this.kontoAus(auth);
      const l = Object.values(this.weltListe).map((w) => this.weltOeffentlich(w, k));
      l.sort((a, b) => (b.haupt - a.haupt) || (b.mitglied - a.mitglied) || ((b.erstellt || 0) - (a.erstellt || 0)));
      return { ok: true, welten: l, groessen: Object.fromEntries(Object.entries(KARTEN_GROESSEN).map(([id, g]) => [id, { name: g.name, text: g.text }])), stadtstaaten_max: STADTSTAATEN.length };
    }
    if (pfad === '/api/welten' && methode === 'POST') return this.weltErstellen(daten, auth);
    if (pfad === '/api/welten/beitreten' && methode === 'POST') {
      const k = this.kontoAus(auth);
      if (!k) return { ok: false, fehler: 'Bitte melde dich an.', status: 401 };
      const w = this.weltListe[daten?.welt];
      if (!w) return { ok: false, fehler: 'Diese Welt gibt es nicht.', status: 404 };
      const f = await this.zugangFehler(w, k, daten?.passwort);
      if (f) return { ok: false, fehler: f };
      this.beitreten(w, k);
      return { ok: true, welt: this.weltOeffentlich(w, k) };
    }
    if (pfad === '/api/welten/loeschen' && methode === 'POST') {
      const k = this.kontoAus(auth);
      if (!k) return { ok: false, fehler: 'Bitte melde dich an.', status: 401 };
      const w = this.weltListe[daten?.welt];
      if (!w) return { ok: false, fehler: 'Diese Welt gibt es nicht.' };
      if (w.haupt) return { ok: false, fehler: 'Die Hauptwelt kann niemand löschen.' };
      if (w.ersteller !== k) return { ok: false, fehler: 'Nur wer die Welt erstellt hat, kann sie löschen.' };
      if ((w.mitglieder || []).some((m) => m !== k) && daten?.sicher !== true) return { ok: false, fehler: 'In dieser Welt spielen noch andere. Wirklich löschen?', nachfragen: true };
      await this.welten.rufe(w.id, '/intern/loeschen', {});
      delete this.weltListe[w.id]; this.weltenSchmutzig.add(w.id);
      for (const konto of Object.values(this.konten.konten)) if (konto.zuletzt_welt === w.id) { konto.zuletzt_welt = null; this.konten.schmutzig.add('konto:' + konto.name.toLowerCase()); }
      return { ok: true };
    }
    return { ok: false, fehler: 'Unbekannte Adresse.', status: 404 };
  }

  async zugangFehler(w, k, passwort) {
    if (!w.privat || (w.mitglieder || []).includes(k) || w.ersteller === k) return null;
    if (typeof passwort !== 'string' || !passwort) return 'Diese Welt ist privat. Bitte gib ihr Passwort ein.';
    if (this.konten.begrenzt('welt:' + w.id + ':' + k)) return 'Zu viele falsche Versuche. Bitte warte 15 Minuten.';
    const { passwortHash } = await import('./konten.js');
    if ((await passwortHash(passwort, w.pw_salz)) !== w.pw_hash) { this.konten.fehlversuch('welt:' + w.id + ':' + k); return 'Das Passwort der Welt stimmt nicht.'; }
    return null;
  }

  beitreten(w, k) {
    w.mitglieder = w.mitglieder || [];
    if (!w.mitglieder.includes(k)) w.mitglieder.push(k);
    (w.zuletzt ||= {})[k] = this.jetzt();
    this.weltenSchmutzig.add(w.id);
    const konto = this.konten.konten[k];
    if (konto && konto.zuletzt_welt !== w.id) { konto.zuletzt_welt = w.id; this.konten.schmutzig.add('konto:' + k); }
  }

  async weltErstellen(daten, auth) {
    const k = this.kontoAus(auth);
    if (!k) return { ok: false, fehler: 'Bitte melde dich an.', status: 401 };
    const name = String(daten?.name || '').trim();
    const nf = weltNameFehler(name); if (nf) return { ok: false, fehler: nf };
    if (Object.values(this.weltListe).some((w) => w.name.toLowerCase() === name.toLowerCase())) return { ok: false, fehler: 'Eine Welt mit diesem Namen gibt es schon.' };
    if (Object.keys(this.weltListe).length >= MAX_WELTEN) return { ok: false, fehler: 'Es gibt schon sehr viele Welten. Lösche zuerst eine alte.' };
    if (Object.values(this.weltListe).filter((w) => w.ersteller === k).length >= MAX_EIGENE_WELTEN) return { ok: false, fehler: `Du kannst höchstens ${MAX_EIGENE_WELTEN} eigene Welten haben.` };
    const groesse = KARTEN_GROESSEN[daten?.groesse] ? daten.groesse : 'mittel';
    const ss = Number.isFinite(+daten?.stadtstaaten) ? Math.max(0, Math.min(STADTSTAATEN.length, Math.round(+daten.stadtstaaten))) : 12;
    const pw = typeof daten?.passwort === 'string' ? daten.passwort : '';
    if (pw && (pw.length < 4 || pw.length > 100)) return { ok: false, fehler: 'Das Passwort der Welt muss 4 bis 100 Zeichen lang sein.' };
    const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'welt';
    const id = 'w-' + slug + '-' + this.zufall(3);
    const seed = parseInt(this.zufall(4), 16) | 0;
    const einstellungen = { seed, groesse, stadtstaaten: ss };
    const w = { id, name, ersteller: k, erstellt: this.jetzt(), haupt: false, privat: !!pw, einstellungen, mitglieder: [k], zuletzt: {} };
    if (pw) { const { passwortHash } = await import('./konten.js'); w.pw_salz = this.zufall(16); w.pw_hash = await passwortHash(pw, w.pw_salz); }
    const r = await this.welten.rufe(id, '/intern/anlegen', { einstellungen });
    if (!r || !r.ok) return { ok: false, fehler: 'Die Welt konnte nicht angelegt werden: ' + (r?.fehler || 'unbekannter Fehler') };
    this.weltListe[id] = w; this.weltenSchmutzig.add(id);
    this.beitreten(w, k);
    return { ok: true, welt: this.weltOeffentlich(w, k) };
  }

  /** Interne Aufrufe vom Worker. */
  async intern(pfad, daten) {
    await this.sicherstellen();
    let r;
    if (pfad === '/intern/pruefen') {
      // Darf das Token in diese Welt? Öffentliche Welten tritt man beim ersten Verbinden automatisch bei.
      const k = this.konten.sitzung(daten?.token);
      const w = this.weltListe[daten?.welt || HAUPTWELT];
      if (!k) r = { ok: false, fehler: 'Sitzung ungültig', status: 401 };
      else if (!w) r = { ok: false, fehler: 'Diese Welt gibt es nicht.', status: 404 };
      else if (w.privat && !(w.mitglieder || []).includes(k) && w.ersteller !== k) r = { ok: false, fehler: 'Diese Welt ist privat.', status: 403 };
      else { this.beitreten(w, k); r = { ok: true, konto: k, welt: w.id, einstellungen: w.einstellungen }; }
    } else if (pfad === '/intern/welt') {
      const w = this.weltListe[daten?.welt || HAUPTWELT];
      r = w ? { ok: true, welt: w.id } : { ok: false, status: 404, fehler: 'Diese Welt gibt es nicht.' };
    } else r = { ok: false, status: 404, fehler: 'Unbekannt.' };
    this.speichern();
    return r;
  }

  /** Admin (nur mit ADMIN_TOKEN): Passwort setzen, sperren, Konto löschen (entfernt sein Volk in allen Welten). */
  async admin(befehl, daten) {
    await this.sicherstellen();
    let r;
    if (befehl === 'passwort') r = await this.konten.passwortSetzen(daten?.name, daten?.passwort);
    else if (befehl === 'sperren') r = this.konten.sperren(daten?.name, daten?.gesperrt !== false);
    else if (befehl === 'loeschen') {
      const k = String(daten?.name || '').toLowerCase();
      r = this.konten.loeschen(daten?.name);
      if (r.ok) for (const w of Object.values(this.weltListe)) if ((w.mitglieder || []).includes(k)) {
        await this.welten.rufe(w.id, '/intern/volk-entfernen', { konto: k });
        w.mitglieder = w.mitglieder.filter((m) => m !== k); this.weltenSchmutzig.add(w.id);
      }
    } else if (befehl === 'konten') r = { ok: true, konten: Object.values(this.konten.konten).map((k) => ({ name: k.name, gesperrt: k.gesperrt, erstellt: k.erstellt, zuletzt_welt: k.zuletzt_welt || null })), welten: Object.values(this.weltListe).map((w) => this.weltOeffentlich(w, null)) };
    else if (befehl === 'statistik' || befehl === 'karte') r = await this.welten.rufe(this.weltListe[daten?.welt] ? daten.welt : HAUPTWELT, '/intern/admin', { befehl });
    else r = { ok: false, fehler: 'Unbekannter Admin-Befehl.' };
    this.speichern();
    return r;
  }
}

export { TAG };
