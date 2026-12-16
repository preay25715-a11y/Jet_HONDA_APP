/* =====================================================================
 * Jet Honda App — license.js
 * Offline licence check (ECDSA P-256 / WebCrypto) — คีย์กลางชุดเดียวกับ
 * Jet Flash และ Jet ECU Remap (ออกด้วย Jet Flash LicenseMaker)
 * คีย์ = base64url(payload) "." base64url(sig)
 *   payload = deviceId|product|expiry(0=ถาวร,ไม่งั้น yyyyMMdd)|name
 * แอปเก็บแค่ public key; private key อยู่ที่ร้านเท่านั้น
 * ===================================================================== */
(function (root) {
  'use strict';
  // public key กลาง (P-256) รูปแบบ JWK — คู่กับ private key ใน LicenseMaker
  const PUB_JWK = {
    kty: 'EC', crv: 'P-256',
    x: '0KF7bRMBwEpP-Z7CzORa1aLoMaZq0sO_AtdSkGgj6uU',
    y: 'WvEXqUxoT6TOpJ5KA4FQbHhaEzgGu-mUu19NciEMjAA',
  };
  const PRODUCT = 'Jet Honda App';
  const subtle = (root.crypto && root.crypto.subtle) || null;
  let pubKeyP = null;
  function pubKey() { if (!pubKeyP) pubKeyP = subtle.importKey('jwk', PUB_JWK, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); return pubKeyP; }

  const b64u2b = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const r = atob(s), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; };
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } } };
  const fmtId = (h) => h.slice(0, 5).toUpperCase() + '-' + h.slice(5, 10).toUpperCase();

  function deviceId() {
    let id = null;
    try { if (root.JetNative && JetNative.deviceId) id = String(JetNative.deviceId() || ''); } catch (e) { id = null; }
    if (id && /^[0-9a-fA-F]{10}/.test(id)) return fmtId(id);
    let s = LS.get('jht.devid');
    if (!s) { const a = new Uint8Array(5); (root.crypto || root.msCrypto).getRandomValues(a); s = Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); LS.set('jht.devid', s); }
    return fmtId(s);
  }

  // async → { ok, reason, name, exp }   reason: 'none'|'format'|'sig'|'device'|'expired'|'clock'
  async function check(key) {
    key = String(key || '').replace(/\s+/g, '');
    if (!key) return { ok: false, reason: 'none' };
    try {
      if (!subtle) return { ok: false, reason: 'sig' };
      const parts = key.split('.'); if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'format' };
      const pb = b64u2b(parts[0]), sig = b64u2b(parts[1]);
      if (sig.length !== 64) return { ok: false, reason: 'sig' };
      const okSig = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await pubKey(), sig, pb);
      if (!okSig) return { ok: false, reason: 'sig' };
      const f = new TextDecoder().decode(pb).split('|');
      if (f.length < 4) return { ok: false, reason: 'format' };
      if (f[1] !== PRODUCT) return { ok: false, reason: 'sig' };   // คีย์ของโปรแกรมอื่น
      if (f[0].toUpperCase() !== deviceId().replace(/-/g, '').toUpperCase()) return { ok: false, reason: 'device' };
      let exp = 0;
      if (f[2] && f[2] !== '0') {
        const y = +f[2].slice(0, 4), mo = +f[2].slice(4, 6), d = +f[2].slice(6, 8);
        exp = new Date(y, mo - 1, d, 23, 59, 59).getTime();
      }
      const now = Date.now();
      if (exp) {
        const seen = +LS.get('jht.seen') || 0;
        if (now < seen - 86400000) return { ok: false, reason: 'clock' };
        if (now > exp) return { ok: false, reason: 'expired', name: f[3], exp };
        if (now > seen) LS.set('jht.seen', String(now));
      }
      return { ok: true, name: f[3] || '', exp };
    } catch (e) { return { ok: false, reason: 'format' }; }
  }

  let state = { ok: false };
  const $ = (s) => document.querySelector(s);
  const MSG = {
    none: '', format: 'รูปแบบ License ไม่ถูกต้อง — คัดลอกให้ครบทุกตัวอักษร', sig: 'License ไม่ถูกต้อง', device: 'License นี้ออกให้เครื่องอื่น (รหัสเครื่องไม่ตรง)',
    expired: 'License หมดอายุแล้ว — ติดต่อ เปรียวจูนเนอร์ เพื่อต่ออายุ', clock: 'นาฬิกาเครื่องผิดปกติ — ตั้งวันเวลาให้ถูกต้องแล้วลองใหม่',
  };
  function show(reason) {
    const el = $('#lic'); if (!el) return;
    $('#licId').textContent = deviceId();
    const m = $('#licMsg'); m.textContent = MSG[reason] || ''; m.className = 'licmsg' + (reason && reason !== 'none' ? ' bad' : '');
    el.classList.add('show'); document.body.classList.add('locked');
  }
  function hide() { const m = $('#licMsg'); if (m) m.textContent = ''; const el = $('#lic'); if (el) el.classList.remove('show'); document.body.classList.remove('locked'); }
  function info() {
    const e = $('#licInfo'); if (!e) return;
    const dt = state.exp ? new Date(state.exp).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' }) : 'ถาวร';
    e.innerHTML = '<span>เจ้าของ</span><span>' + (state.name || '—').replace(/[<>&]/g, '') + '</span><span>รหัสเครื่อง</span><span>' + deviceId() + '</span><span>หมดอายุ</span><span>' + dt + '</span>';
  }
  async function verifyStored() {
    const r = await check(LS.get('jht.lic'));
    state = r; if (r.ok) { hide(); info(); } else show(r.reason);
    return r.ok;
  }
  async function activate() {
    const r = await check($('#licKey').value);
    if (!r.ok) { show(r.reason === 'none' ? 'format' : r.reason); return; }
    LS.set('jht.lic', $('#licKey').value.replace(/\s+/g, '')); state = r; hide(); info();
    if (root.JetCore) root.JetCore.toast('เปิดใช้งานสำเร็จ — สวัสดี ' + (r.name || ''));
  }
  root.JetLic = { ok: () => !!state.ok, deviceId, check, verify: verifyStored };
  const start = () => {
    $('#licBtn').onclick = activate;
    $('#licCopy').onclick = () => { const t = deviceId(); try { navigator.clipboard.writeText(t); } catch (e) { /* ignore */ } const b = $('#licCopy'); b.textContent = 'คัดลอกแล้ว ✓'; setTimeout(() => (b.textContent = 'คัดลอก'), 1500); };
    $('#licPaste').onclick = async () => { try { $('#licKey').value = await navigator.clipboard.readText(); } catch (e) { $('#licKey').focus(); } };
    if (root.JET_DEV) { state = { ok: true, name: 'DEV' }; hide(); info(); return; }
    document.body.classList.add('locked'); const el = $('#lic'); if (el) el.classList.add('show');   // ล็อกไว้ก่อนจนกว่าจะตรวจเสร็จ
    verifyStored();
    setInterval(() => { if (state.ok) check(LS.get('jht.lic')).then((r) => { if (!r.ok) verifyStored(); }); }, 60000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
