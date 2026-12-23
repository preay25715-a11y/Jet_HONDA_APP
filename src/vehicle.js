/* =====================================================================
 * Jet Smart Gauge — vehicle.js
 * What the app knows about the connected vehicle: the make / year / country from the VIN, petrol or diesel, motorcycle or car, and the numbers the owner set in Setup
 * (gears, dial scale, redline, tank, injectors, throttle 0 %) which the app remembers for each vehicle. There is NO model list and no model name (v1.6.20, like the screen's v1.5.4).
 * ===================================================================== */
(function () {
  'use strict';
  const C = window.JetCore, P = window.HP;
  const { st, S, $, $$, toast, log } = C;

  /* ---------- the make, from the VIN (a name for the info line only — no model) ---------- */
  const BRANDS = ['Toyota', 'Honda', 'Isuzu', 'Mitsubishi', 'Nissan', 'Mazda'];
  // dial scale and shift-warning for a car whose numbers the owner has not set yet: generic by fuel (the middle of the Thai-market cars' redlines)
  const CAR_DEF = { p: { rpm: 8000, red: 6600 }, h: { rpm: 7000, red: 6000 }, d: { rpm: 6000, red: 4600 } };
  // VIN world-manufacturer codes -> brand index (0..5 = BRANDS, 100+ = another make that is only named)
  const OTHER = ['Ford', 'Suzuki', 'MG', 'Chevrolet', 'Subaru', 'BMW', 'Hino', 'GWM', 'Mercedes-Benz', 'Volvo', 'Kia', 'Hyundai'];
  const WMIS = [['MR0', 0], ['MR1', 0], ['MR2', 0], ['JT', 0], ['4T1', 0], ['2T1', 0], ['5TD', 0], ['MHF', 0], ['SB1', 0],
    ['MRH', 1], ['JHM', 1], ['JH1', 1], ['1HG', 1], ['2HG', 1], ['19X', 1], ['SHH', 1], ['MHR', 1], ['LHG', 1],
    ['MPA', 2], ['MP1', 2], ['JAA', 2], ['JAB', 2], ['JAL', 2], ['JAC', 2],
    ['MMA', 3], ['MMB', 3], ['MMC', 3], ['MMD', 3], ['MMT', 3], ['ML3', 3], ['JA3', 3], ['JA4', 3], ['JA7', 3], ['JMB', 3], ['JMY', 3], ['JMA', 3],
    ['MNT', 4], ['MDH', 4], ['JN1', 4], ['JN6', 4], ['JN8', 4], ['SJN', 4], ['3N1', 4], ['1N4', 4],
    ['MM0', 5], ['MM6', 5], ['MM7', 5], ['MM8', 5], ['MP2', 5], ['JM1', 5], ['JM2', 5], ['JM6', 5], ['JM7', 5], ['JMZ', 5], ['JM0', 5], ['3MZ', 5], ['3MV', 5],
    ['MNA', 100], ['MNB', 100], ['MNC', 100], ['MPB', 100], ['MMS', 101], ['MML', 102], ['MMM', 103], ['MMR', 104], ['MMF', 105], ['WBA', 105],
    ['MNK', 106], ['MNU', 107], ['WDB', 108], ['WDD', 108], ['YV1', 109], ['KNA', 110], ['KMH', 111]];
  // Honda motorcycle plants (Thai Honda MLH, Japan JH2/JH3, Vietnam RLH, Indonesia MH1, India ME4, Italy ZDC, China LAL/LWB, USA 1HF)
  const HWMI = ['MLH', 'JH2', 'JH3', 'RLH', 'MH1', 'ME4', 'ZDC', 'LAL', 'LWB', '1HF', '478'];
  const COUNTRY = (v) => {
    const a = v[0], b = v[1];
    if (a === 'M') return b <= 'E' ? 'อินเดีย' : b <= 'K' ? 'อินโดนีเซีย' : b <= 'R' ? 'ไทย' : 'เอเชียอื่น';
    if (a === 'R') return b >= 'L' && b <= 'R' ? 'เวียดนาม' : b >= 'F' && b <= 'K' ? 'ไต้หวัน' : '';
    return ({ J: 'ญี่ปุ่น', K: 'เกาหลี', L: 'จีน', W: 'เยอรมนี', S: 'อังกฤษ', V: 'ฝรั่งเศส/สเปน', Z: 'อิตาลี', 1: 'สหรัฐฯ', 4: 'สหรัฐฯ', 5: 'สหรัฐฯ', 2: 'แคนาดา', 3: 'เม็กซิโก', 6: 'ออสเตรเลีย', 9: 'บราซิล' })[a] || '';
  };
  /** VIN -> { brand index / name, moto, country, year (approx.) } — no model */
  P.identifyVin = (vin) => {
    vin = String(vin || '').toUpperCase(); if (vin.length < 11) return null;
    const o = { vin, brand: -1, brandName: '', moto: false, country: COUNTRY(vin) };
    if (HWMI.some((w) => vin.startsWith(w))) { o.brand = 1; o.brandName = 'Honda'; o.moto = true; }
    else { const w = WMIS.find((x) => vin.startsWith(x[0])); if (w) { o.brand = w[1]; o.brandName = w[1] < 6 ? BRANDS[w[1]] : OTHER[w[1] - 100] || ''; } }
    const y = 'ABCDEFGHJKLMNPRSTVWXY'.indexOf(vin[9]); o.year = y >= 0 ? 2010 + y : /[1-9]/.test(vin[9]) ? 2000 + +vin[9] : 0;
    return o;
  };
  ['bike', 'bikeBack', 'bikeUser'].forEach((k) => { delete S[k]; });         // the model that older versions kept is gone

  /* ---------- vehicle memory: the ECU's own ID (or the VIN's first 8 characters) -> this vehicle's numbers ----------
   * No model list and no model name (v1.6.20): what the app can read is the ID.
   *   S.bikeMem = the numbers bound to that ID: gears / dial / redline / tank / injectors / ratios / throttle 0 % the owner changed or learned (motorcycles AND cars)
   * A vehicle that is not in it gets the neutral profile (a bike: no gear display, dial that grows by itself; a car: generic by fuel) until its numbers are set once in Setup. */
  const tbuf = [];                                     // last raw throttle samples (closed-throttle learning)
  const idKeys = (id) => [].concat(id && id.cal ? ['ECU:' + String(id.cal).toUpperCase()] : [], id && id.vin ? ['VIN:' + String(id.vin).toUpperCase().slice(0, 8)] : []);
  const snap = (adopt) => {
    return { g: S.gears != null ? S.gears : 0, rm: S.rpmMax || 12000, rl: S.redline || 0, tk: S.tankL || 0, ij: S.injFlow || 0, cy: S.cyl || 1, r: S.gearRatios || '', l: S.gearLearned ? 1 : 0, tz: S.tpsZ != null ? S.tpsZ : null, tf: S.tpsF != null ? S.tpsF : null, t: Date.now(), a: adopt ? 1 : 0 };
  };
  const savedProfile = (keys) => {
    const m = S.bikeMem || {};
    for (const k of keys) { const e = m[k]; if (e && !e.a) return { e, key: k }; }                                       // numbers set by the owner
    for (const k of keys) { const e = m[k]; if (e) return { e, key: k }; }                                              // only carried over from before
    return null;
  };
  const remember = (adopt) => {                  // bind the profile that is on screen to the connected bike's ID
    const keys = st.veh && st.veh.keys; if (!keys || !keys.length) return;
    const m = (S.bikeMem = S.bikeMem || {}), prev = keys.map((k) => m[k]).find(Boolean), e = snap(adopt && (!prev || prev.a));
    keys.forEach((k) => { m[k] = e; });
    const all = Object.keys(m); if (all.length > 60) all.sort((x, y) => m[x].t - m[y].t).slice(0, all.length - 60).forEach((k) => delete m[k]);
    C.saveS();
  };
  const useProfile = (e, car) => {
    S.fromCar = !!car; S.cvt = !e.g; S.gears = e.g; S.rpmMax = e.rm; S.redline = e.rl; S.tankL = e.tk; S.injFlow = e.ij; S.cyl = e.cy; S.gearRatios = e.r; S.gearLearned = !!e.l; S.tpsZ = e.tz != null ? e.tz : null; S.tpsF = e.tf != null ? e.tf : null; tbuf.length = 0;
    C.saveS(); refresh(); window.dispatchEvent(new Event('jetvehicle'));
  };
  const neutral = () => useProfile({ g: 0, rm: 12000, rl: 0, tk: 0, ij: 0, cy: 1, r: '', l: 0 });

  // starting ratio guess (rpm per km/h) — refined by "learn gear"; rough shape only
  const DEFAULT_RATIOS = { 4: '150 95 70 56', 5: '150 95 70 56 47', 6: '140 92 68 54 45 38', 7: '140 92 68 54 45 38 33' };

  function refresh() {
    const gb = $('.gearbox'); if (gb) gb.style.display = S.cvt ? 'none' : '';
    const wide = $('.botrow .wide'); if (wide) wide.style.gridColumn = S.cvt ? '1 / -1' : '';
    
  }

  /* ---------- Setup block ---------- */
  (function ui() {
    const card = $('#mSet .card'), anchor = card.querySelector('h3:nth-of-type(2)');
    const blk = document.createElement('div');
    blk.innerHTML = `<h3 style="margin-top:16px">🏍🚗 รถ</h3><div class="gsect">
      <div class="mut" id="sVeh" style="margin:6px 0;font-size:13px">ต่อรถแล้วแอปจะอ่านรหัสรถและตั้งค่าให้เอง (ค่าด้านล่างปรับเองได้ แอปจำไว้ให้รถแต่ละคัน)</div>
      <div class="row" style="margin:4px 0 8px"><button class="btn" id="sTilesAuto">↺ ช่องหน้าหลัก: ให้แอปเลือกอัตโนมัติ</button></div>
      <label class="f">ชนิดรถ (ใช้เมื่อแอปแยกเองไม่ได้)<select id="sVehKind"><option value="auto">อัตโนมัติ</option><option value="bike">มอเตอร์ไซค์</option><option value="car">รถยนต์</option></select></label>
      <label class="f">แหล่งค่า AFR (OBD-II)<select id="sAfrSrc"><option value="auto">อัตโนมัติ (Lambda → O2 → ECU สั่ง)</option><option value="wb">Lambda ไวด์แบนด์ (PID 24/34)</option><option value="o2">เซ็นเซอร์ O2 (ค่าประมาณ)</option><option value="cmd">ค่าที่ ECU สั่ง (PID 44)</option></select></label>
      <div class="grid g3">
        <label class="f">จำนวนเกียร์ (0 = ออโต้/CVT)<input id="sGears" type="number" min="0" max="8"></label>
        <label class="f">RPM เต็มสเกลหน้าปัด<input id="sRpmMax" type="number" step="500"></label>
        <label class="f">อัตราส่วนเกียร์ (rpm ต่อ km/h)<input id="sRatios" placeholder="140 92 68 54 45 38" autocapitalize="none"></label>
        <label class="f">ความจุถังน้ำมัน (ลิตร)<input id="sTank" type="number" step="0.1" min="0"></label>
        <label class="f">หัวฉีด รวม (cc/นาที)<input id="sInj" type="number" step="5" min="0"></label>
        <label class="f">รอบเรดไลน์ (rpm)<input id="sRed" type="number" step="100" min="0"></label>
      </div>
      <div class="mut" style="margin-top:10px;font-size:13px">ปีกผีเสื้อ (TPS): ปิดคันเร่ง = 0% ถึงบิดสุด = 100% — แอปเรียนรู้จุด 0% เอง (ตอนปิดคันเร่งนิ่งๆ) ตั้งเองได้ที่นี่ แอปจำไว้ให้รถแต่ละคัน</div>
      <div class="row" style="margin:4px 0 0;flex-wrap:wrap;gap:6px"><button class="btn" id="sTps0">ตั้ง 0% ตอนนี้ (ปิดคันเร่ง)</button><button class="btn" id="sTps1">ตั้ง 100% ตอนนี้ (บิดสุด)</button><button class="btn" id="sTpsC">ล้างค่า TPS</button></div>
      <div class="mut" id="sTpsMsg" style="margin:6px 0;font-size:13px"></div>
      <div class="row" id="gearLearn" style="margin-top:8px;align-items:center"><span class="mut">เรียนรู้เกียร์:</span>
        <select id="sLg"></select><button class="btn" id="sLgGo">บันทึกเกียร์นี้ (ขับค้างเกียร์ไว้ 2 วิ)</button></div>
      <div class="mut" id="sLgMsg" style="margin-top:6px;font-size:13px"></div>
    </div>`;
    card.insertBefore(blk, anchor);
    const fill = () => {
      $('#sVehKind').value = S.vehKind || 'auto'; $('#sAfrSrc').value = S.afrSrc || 'auto'; $('#sGears').value = S.gears != null ? S.gears : 6; $('#sRpmMax').value = S.rpmMax || 12000; $('#sRatios').value = S.gearRatios || ''; $('#sTank').value = S.tankL || ''; $('#sInj').value = S.injFlow || ''; $('#sRed').value = S.redline || '';
      const n = +$('#sGears').value; $('#sLg').innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">เกียร์ ${i + 1}</option>`).join('');
      $('#gearLearn').style.display = n ? '' : 'none';
    };
    $('#bSet').addEventListener('click', fill);
    window.addEventListener('jetvehicle', fill);                 // the bike's profile was just applied on connect: show it
    $('#sVehKind').onchange = () => { S.vehKind = $('#sVehKind').value; C.saveS(); toast('ชนิดรถ: ' + $('#sVehKind').selectedOptions[0].textContent + ' — มีผลตอนเชื่อมต่อครั้งถัดไป'); };
    $('#sAfrSrc').onchange = () => { S.afrSrc = $('#sAfrSrc').value; C.saveS(); if (st.t && st.t.kind === 'obd') st.t.afrPref = S.afrSrc; toast('แหล่งค่า AFR: ' + $('#sAfrSrc').selectedOptions[0].textContent); };
    $('#sTilesAuto').onclick = () => { C.resetTiles(); toast('ช่องหน้าหลักกลับเป็นอัตโนมัติแล้ว'); };
    $('#sGears').onchange = () => { S.gears = Math.max(0, Math.min(8, +$('#sGears').value || 0)); S.cvt = S.gears === 0; if (S.gears && !S.gearRatios) S.gearRatios = DEFAULT_RATIOS[S.gears] || DEFAULT_RATIOS[6]; C.saveS(); refresh(); fill(); remember(); };
    $('#sRpmMax').onchange = () => { S.rpmMax = Math.max(3000, +$('#sRpmMax').value || 12000); C.saveS(); remember(); window.dispatchEvent(new Event('jetvehicle')); };
    $('#sRatios').onchange = () => { S.gearRatios = $('#sRatios').value.trim(); S.gearLearned = true; C.saveS(); remember(); };
    const tpsMsg = () => {
      const m = $('#sTpsMsg'); if (!m) return;
      m.textContent = lastRaw == null ? 'TPS: ยังไม่มีค่า — เชื่อมต่อและกด LIVE' : 'TPS ดิบ ' + lastRaw.toFixed(1) + '% · 0% ที่ ' + (S.tpsZ != null ? S.tpsZ.toFixed(1) + '%' : 'ยังไม่เรียนรู้') + ' · 100% ที่ ' + (S.tpsF != null ? S.tpsF.toFixed(1) + '%' : '100% (ค่าตั้งต้น)');
    };
    P.tpsMsg = tpsMsg; setInterval(() => { if ($('#mSet') && $('#mSet').classList.contains('show')) tpsMsg(); }, 700);
    $('#sTps0').onclick = () => { if (lastRaw == null) { toast('ยังไม่มีค่า TPS — เชื่อมต่อและกด LIVE ก่อน'); return; } S.tpsZ = Math.round(lastRaw * 10) / 10; if (S.tpsF != null && S.tpsF <= S.tpsZ + 20) S.tpsF = null; C.saveS(); remember(); tpsMsg(); toast('ตั้ง TPS 0% = ' + S.tpsZ.toFixed(1) + '% (ดิบ) แล้ว'); };
    $('#sTps1').onclick = () => { if (lastRaw == null) { toast('ยังไม่มีค่า TPS — เชื่อมต่อและกด LIVE ก่อน'); return; } const z = S.tpsZ != null ? S.tpsZ : 0; if (lastRaw < z + 20) { toast('บิดคันเร่งสุดค้างไว้ก่อน แล้วกดอีกครั้ง'); return; } S.tpsF = Math.round(lastRaw * 10) / 10; C.saveS(); remember(); tpsMsg(); toast('ตั้ง TPS 100% = ' + S.tpsF.toFixed(1) + '% (ดิบ) แล้ว'); };
    $('#sTpsC').onclick = () => { S.tpsZ = null; S.tpsF = null; tbuf.length = 0; C.saveS(); remember(); tpsMsg(); toast('ล้างค่า TPS แล้ว — แอปจะเรียนรู้จุด 0% ใหม่เอง'); };
    $('#sTank').onchange = () => { S.tankL = Math.max(0, +$('#sTank').value || 0); C.saveS(); remember(); };
    $('#sInj').onchange = () => { S.injFlow = Math.max(0, +$('#sInj').value || 0); C.saveS(); remember(); };
    $('#sRed').onchange = () => { S.redline = Math.max(0, +$('#sRed').value || 0); C.saveS(); remember(); window.dispatchEvent(new Event('jetvehicle')); };
    // learn: average rpm/speed while a gear is held
    $('#sLgGo').onclick = async () => {
      const g = +$('#sLg').value, msg = $('#sLgMsg'); if (!st.last || st.last.RPM == null) { msg.textContent = 'ยังไม่มีค่ารอบเครื่อง — เชื่อมต่อก่อน'; return; }
      const acc = []; msg.textContent = 'กำลังเก็บค่า… ค้างเกียร์ ' + g + ' และคงความเร็วไว้';
      const t0 = Date.now();
      while (Date.now() - t0 < 2000) { const d = st.last, sp = d.SPD != null ? d.SPD : d.GPS; if (d.RPM > 1200 && sp > 8) acc.push(d.RPM / sp); await new Promise((r) => setTimeout(r, 50)); }
      if (acc.length < 10) { msg.textContent = 'เก็บค่าไม่พอ — ต้องมีความเร็ว > 8 km/h และรอบ > 1200 ขณะกด'; return; }
      acc.sort((a, b) => a - b); const med = acc[acc.length >> 1];
      const r = P.parseRatios(S.gearRatios || DEFAULT_RATIOS[S.gears || 6]); while (r.length < (S.gears || 6)) r.push(r[r.length - 1] * 0.85);
      r[g - 1] = Math.round(med * 10) / 10; S.gearRatios = r.join(' '); S.gearLearned = true; C.saveS(); $('#sRatios').value = S.gearRatios;
      remember(); msg.textContent = 'บันทึกเกียร์ ' + g + ' = ' + med.toFixed(1) + ' rpm/(km/h) แล้ว';
    };
    refresh();
  })();

  /* ---------- automatic vehicle identification (OBD): VIN make / year / country + fuel type + hybrid; the numbers come from the vehicle's own memory, else generic ---------- */
  const FUELTH = (t) => !t ? '' : (t.fuelType === 5 ? 'LPG' : t.fuelType === 6 ? 'CNG' : t.fuelType === 3 ? 'เอทานอล' : t.fuel === 'd' ? 'ดีเซล' : 'เบนซิน') + (t.hybrid ? ' ไฮบริด' : '');
  P.vehOnObd = (t) => {
    const id = (t && t.ident) || {}, det = id.vin ? P.identifyVin(id.vin) : null, v = { det, fuel: FUELTH(t), text: '' };
    const kind = S.vehKind || 'auto';                   // Setup → ชนิดรถ: auto / bike / car (for adapters that give no VIN)
    const keysOf = () => { const k = t ? idKeys(id) : []; if (t && !k.length && t.name) k.push('DEV:' + String(t.name)); return k; };     // no VIN / ECU id on this bus (CAN / KWP often send none): remember the vehicle per adapter
    const sayId = () => (!id.vin && !id.cal ? 'อแดปเตอร์ ' + (t && t.name) + ' · ' : '') + (id.vin ? 'VIN ' + id.vin + ' · ' : '') + (id.cal ? 'ECU ' + id.cal + ' · ' : '');
    if (!t || t.honda || kind === 'bike' || (kind !== 'car' && (t.bridge || (det && det.moto)))) {          // a motorcycle: the ECU's ID / VIN finds this bike's remembered numbers
      v.bike = !!t;
      v.text = !t ? '' : t.honda ? 'HONDA PGM-FI (มอเตอร์ไซค์)' : det && det.moto ? 'Honda มอเตอร์ไซค์' + (det.year ? ' ' + det.year : '') + (det.country ? ' · ' + det.country : '') : t.bridge ? 'Honda มอเตอร์ไซค์ (กล่อง HONDA-KLINE)' : 'มอเตอร์ไซค์ (ตั้งชนิดรถไว้เอง)';
      v.keys = keysOf();
      st.veh = v;
      const mem0 = S.bikeMem && Object.keys(S.bikeMem).length > 0;
      let how = '';
      if (t && v.keys.length) {
        const hit = savedProfile(v.keys);
        if (hit) { useProfile(hit.e); how = !hit.e.a ? 'ค่าประจำรถคันนี้ที่จำไว้' : hit.e.g ? 'ใช้ค่าที่ตั้งไว้เดิม (จำให้รถคันนี้แล้ว)' : 'รถคันนี้ยังไม่เคยตั้งค่า — ใช้ค่ากลาง: ไม่แสดงเกียร์ หน้าปัดขยายเอง ปรับค่าด้านล่างครั้งเดียวแอปจำให้'; }
        else if (!mem0) {                                // the first vehicle this app has met: the numbers already set (older versions) belong to it
          if (S.gears == null || S.fromCar) neutral();
          remember(true); how = 'ใช้ค่าที่ตั้งไว้เดิม และจำให้รถคันนี้';
        } else { neutral(); how = 'รถคันนี้ยังไม่เคยตั้งค่า — ใช้ค่ากลาง: ไม่แสดงเกียร์ หน้าปัดขยายเอง ปรับค่าด้านล่างครั้งเดียวแอปจำให้'; }
        log('info', 'รหัสรถ: ' + sayId() + how);
      } else if (t) how = 'อ่านรหัสรถไม่ได้ — ใช้ค่าที่ตั้งไว้';
      const el0 = $('#sVeh'); if (el0 && t) el0.textContent = '🔎 ตรวจพบรถ: ' + v.text + (id.vin ? ' · VIN ' + id.vin : '') + (id.cal ? ' · รหัส ECU ' + id.cal : '') + (how ? ' (' + how + ')' : '');
      return v;
    }
    // a car: the same memory per vehicle; the first time only the generic scale of its fuel (no model, no brand table)
    const parts = [];
    if (det) parts.push((det.brandName || 'VIN ' + det.vin.slice(0, 3)) + (det.year ? ' ' + det.year : '') + (det.country ? ' · ' + det.country : ''));
    parts.push(v.fuel);
    v.keys = keysOf(); v.text = parts.join(' · '); st.veh = v;
    const hit = v.keys.length ? savedProfile(v.keys) : null;
    let how;
    if (hit) { useProfile(hit.e, true); how = 'ค่าประจำรถคันนี้ที่จำไว้'; }
    else {
      const g = CAR_DEF[t.fuel === 'd' ? 'd' : t.hybrid ? 'h' : 'p'];
      S.fromCar = true; S.cvt = true; S.gears = 0; S.gearRatios = ''; S.gearLearned = false; S.rpmMax = g.rpm; S.redline = g.red; S.tankL = 0; S.injFlow = 0;
      C.saveS(); refresh(); window.dispatchEvent(new Event('jetvehicle'));
      how = 'รถคันนี้ยังไม่เคยตั้งค่า — ใช้ค่ากลางตามชนิดเชื้อเพลิง ปรับค่าด้านล่างครั้งเดียวแอปจำให้';
    }
    if (v.keys.length) log('info', 'รหัสรถ: ' + sayId() + how);
    const el = $('#sVeh'); if (el) el.textContent = '🔎 ตรวจพบรถ: ' + v.text + (id.vin ? ' · VIN ' + id.vin : '') + (id.cal ? ' · ECU ' + id.cal : '') + ' (' + how + ')';
    return v;
  };

  /* ---------- derived values (only when the ECU/gauge does not provide them) ---------- */
  let baro = null, runStart = null, lastT = null, dist = 0, o2f = null, o2t = 0, over = 0, lastRaw = null;
  /* throttle: the ECU reports the sensor itself (closed throttle ≈ 10-12 %). The app learns the closed position (lowest value that stays steady) and shows 0 % there, 100 % at full throttle.
   * Cars are left alone (their own absolute/relative throttle PIDs). The calibration is kept per bike (see snap/useProfile) */
  const tpsHook = (d) => {
    if (d.TPS == null || !isFinite(d.TPS) || (st.veh && !st.veh.bike)) return;
    const raw = +d.TPS; lastRaw = raw; d.TPSraw = raw;
    tbuf.push(raw); if (tbuf.length > 8) tbuf.shift();
    if (tbuf.length >= 8) {
      let lo = 1e9, hi = -1e9; for (const x of tbuf) { if (x < lo) lo = x; if (x > hi) hi = x; }
      if (hi - lo <= 1.0) {                                // steady for 8 samples: a resting throttle
        const m = tbuf.slice().sort((a, b) => a - b)[4];
        if (m < 40 && (S.tpsZ == null || m < S.tpsZ - 0.25)) { S.tpsZ = Math.round(m * 10) / 10; if (S.tpsF != null && S.tpsF <= S.tpsZ + 20) S.tpsF = null; C.saveS(); remember(true); }
      }
    }
    const z = S.tpsZ; if (z == null) return;
    const full = S.tpsF != null && S.tpsF > z + 20 ? S.tpsF : 100, x = raw - z;
    d.TPS = x < 0.8 ? 0 : Math.max(0, Math.min(100, x / (full - z) * 100));
  };
  const hook = (d) => {
    if (d.demo) { if (d.AFR != null && !d.afrSrc) d.afrSrc = 'gauge'; if (d.AFR != null && d.LAMB == null) d.LAMB = d.AFR / 14.7; return; }     // the screen's DEMO numbers: shown as they are, nothing learned from them (throttle, rev scale, distance)
    const now = d.t || Date.now();
    tpsHook(d);
    // a dial scale that is too small (bike not in the table): five samples in a row near the end of the scale -> widen it, remembered for this bike
    if (d.RPM > 0 && d.RPM < 20000 && S.rpmMax > 0 && S.rpmMax < 16000 && d.RPM > S.rpmMax * 0.97) {
      if (++over >= 5) { over = 0; S.rpmMax = Math.min(16000, Math.ceil(d.RPM * 1.1 / 1000) * 1000); C.saveS(); remember(); window.dispatchEvent(new Event('jetvehicle')); }
    } else over = 0;
    // barometric estimate: MAP with engine stopped / cranking, else sea-level default
    if (d.MAP != null && d.RPM != null && d.RPM < 100) baro = d.MAP;
    const B0 = baro || 101;
    if (d.BARO == null && d.MAP != null) { d.BARO = B0; d.baroEst = 1; }
    if (d.LOAD == null && d.MAP != null && d.RPM > 0) d.LOAD = Math.max(0, Math.min(100, d.MAP / B0 * 100));
    if (d.ABSL == null && d.LOAD != null) d.ABSL = d.LOAD;
    // AFR over OBD-II: measured lambda (PID 24/34 wideband) x stoichiometric ratio; if the car has none, the ECU's commanded lambda (PID 44) as a target value
    const obd = st.t && st.t.kind === 'obd', stoich = (obd && st.t.stoich) || 14.7, dsl = obd && st.t.fuel === 'd';
    // sources, best first (Setup can force one): wb = measured wideband lambda · o2 = narrowband O2 voltage (PID 14, smoothed, an ESTIMATE) · cmd = lambda the ECU commands (PID 44)
    let o2a = null;
    if (obd && !dsl && d.O2 != null && d.O2 >= 0 && d.O2 <= 1.3) {
      const dt = Math.min(2000, Math.max(30, now - (o2t || now))); o2t = now;
      o2f = o2f == null ? d.O2 : o2f + (d.O2 - o2f) * (1 - Math.exp(-dt / 800));           // the sensor flips 0.1 ↔ 0.9 V with every fuel-trim correction: ~0.8 s average
      o2a = P.o2ToAfr(o2f, stoich);
    } else { o2f = null; o2t = 0; }
    if (d.AFR == null) {
      const okE = obd && d.EQR != null && d.EQR > 0.4 && d.EQR < 3, pref = S.afrSrc || 'auto';
      const cand = { wb: d.LAMB != null && d.LAMB > 0.4 && d.LAMB < (dsl ? 12 : 3) ? d.LAMB * stoich : null, o2: o2a, cmd: okE ? d.EQR * stoich : null };
      for (const k of (pref !== 'auto' ? [pref, 'wb', 'o2', 'cmd'] : ['wb', 'o2', 'cmd'])) if (cand[k] != null) { d.AFR = cand[k]; d.afrSrc = k; break; }
      if (d.afrSrc === 'cmd') d.LAMB = d.EQR;
    } else if (!d.afrSrc) d.afrSrc = 'gauge';
    if (d.AFR != null) { if (d.LAMB == null) d.LAMB = d.AFR / stoich; if (d.EQR == null && d.LAMB > 0) d.EQR = d.LAMB; }
    if (d.RPM > 300) { if (runStart == null) runStart = now; d.RUNT = Math.round((now - runStart) / 1000); } else if (runStart != null) d.RUNT = Math.round((now - runStart) / 1000);
    const sp = d.SPD != null ? d.SPD : d.GPS;
    if (sp != null && lastT != null && now > lastT && now - lastT < 2000) dist += sp * (now - lastT) / 3.6e6;
    lastT = now; if (d.DISTC == null) d.DISTC = Math.round(dist * 100) / 100;
    if (d.FRATE == null && d.INJ > 0.3 && d.RPM > 300 && S.injFlow > 0) {     // L/h from injector pulse: (pulse - dead time) x flow x injections/s
      d.FRATE = Math.max(0, (d.INJ - 0.6) / 1000 * (S.injFlow / 60) * (d.RPM / 120) * 3.6); d.frateEst = 1;
    }
    if (d.FRATE != null && d.KPL == null) d.KPL = d.FRATE > 0.05 && sp > 3 ? sp / d.FRATE : 0;
    if (d.TPSR == null && d.TPS != null) d.TPSR = d.TPS;
    if (d.CMDT == null && d.TPS != null) d.CMDT = d.TPS;
  };
  (window.JetDeriveHooks = window.JetDeriveHooks || []).push(hook);
  window.addEventListener('jetlang', refresh);
})();
