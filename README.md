# Jet Smart Gauge

> **อัปเดตล่าสุด:** เอาหน้า TUNE, ดูดไฟล์ และอัดไฟล์ออกแล้ว หน้าที่เหลือคือ Dash · Grid · Graph · AFR · Drag · DTC · Tools · Setup (ส่วนอธิบายหน้าที่ถูกเอาออกด้านล่างเป็นของเก่า)

โปรแกรมดูด/อัดไฟล์ ECU Honda (Keihin K-line) ธีมน้ำเงิน-ดำ เชื่อมกับ Smart Gauge ได้
เป็นไฟล์ HTML ไฟล์เดียว: `dist/Jet_Smart_Gauge.html` เปิดด้วย **Chrome / Edge** บนมือถือ Android หรือคอม

## เปิดใช้งาน
- Web Serial และ Web Bluetooth ต้องรันใน "secure context" ให้เปิดไฟล์ผ่าน `https://` (เช่น GitHub Pages / Netlify) หรือ `http://localhost`
  บนคอมจะเปิดแบบ `file://` ก็ใช้ได้
- โหมด **DEMO** ใช้กล่องจำลองที่ตอบเฟรมแบบเดียวกับกล่องจริง ใช้ลองได้ทุกฟังก์ชัน (ดูด อัด DTC EEPROM LIVE)

## ช่องทางเชื่อมต่อ
| ช่องทาง | ใช้อะไร | หมายเหตุ |
|---|---|---|
| สาย K-LINE USB | FTDI FT232R + วงจร K-line (L9637D / MC33290 / ออปโต้ PC817 x2) หรือสาย KKL | 10400 baud ปลุกกล่องด้วย BREAK 70ms ถ้าเป็น CH340 ให้เลือก "Low-baud" ในตั้งค่า |
| Smart Gauge (BLE / USB) | เกจ ESP32 ที่ลงเฟิร์มแวร์ `firmware/MFB_KLine_Bridge` แล้ว | เกจเป็นคนจับเวลา K-line ให้ ส่วนแอปส่งคำสั่งผ่าน MFB-LINK |
| เชื่อมเกจเพื่อส่งไฟล์อย่างเดียว | BLE | ส่ง .bin ไปเก็บใน `/ecu/<ชื่อ>.bin` ของเกจ แล้วกด FLASH ที่หน้าเกจ |

ปลั๊กเช็ค Honda 4 ขา (DLC): K-line / GND / +12V (สีสายต่างกันตามรุ่น ให้ดูคู่มือซ่อม) ถ้าต่อบนโต๊ะ ให้ใช้แหล่งจ่ายไฟอย่างน้อย 2.5A

## ฟังก์ชัน
- **ECU LIVE**: ตรวจสถานะกล่อง (OK / SECURE / READ / FLASH / RECOVER_OLD / RECOVER_NEW / OFF) อ่าน ECU ID กับ flash count
  ค่าสด RPM, TPS, MAP, ECT, IAT, BATT, SPD, INJ, IGN จากตาราง 0x11 และอ่านตารางดิบทั้งหมด
- **FLASH**
  - ดูด (Read): อ่านทีละ 12 byte (`82 82 00`) จนกล่องหยุดตอบ ทำให้รู้ขนาดจริงเอง
    ถ้าเลือกรุ่นเป็น AUTO โปรแกรมจะหา Start Offset ให้เอง (0 / 0x4000 / 0x8000 / 0x10000)
  - อัด (Write): เข้าโหมดแฟลช (`7D` PGM-FI / `7B` กู้) → erase (`7E 01 02…04`) → เขียนทีละ 128 byte
    (ถ้าไม่ผ่านจะลดเป็น 64) → post-write (`7E 01 08…0D`)
    โปรแกรมจะไม่ลบอะไรจนกว่าจะยืนยันได้ว่ากล่องอยู่ในโหมดแฟลชแล้ว
  - ตรวจและแก้ checksum (ผลรวมทั้งไฟล์ = 0x00 โดยปรับ byte ที่ตำแหน่ง checksum)
  - คลังไฟล์ในเครื่อง (IndexedDB) นำเข้า, บันทึก .bin, เปลี่ยนชื่อ, ลบ, ส่งไปเกจ
- **DTC**: อ่านโค้ดปัจจุบันและโค้ดที่เคยเกิด แล้วลบได้ (`72 74/73`, `72 60 03`)
- **EEPROM**: อ่าน เขียน ฟอร์แมต FF/00 (`82 82 10/14/18/19`)
- **HEX / COMPARE**: ดูไฟล์เป็น hex เทียบสองไฟล์ และกระโดดไปจุดที่ต่างกัน
- **SETTING**: ธีมสี 5 สี, วิธีปลุกกล่อง, timeout, เวลารอก่อนลบ, ขนาด block, รหัส Security Access, ฐานข้อมูลรุ่น (JSON แก้ได้)

## ฐานข้อมูลรุ่น — ควรอ่านก่อนใช้
- รุ่นที่มีเครื่องหมาย ✔ (MSX125, CRF110F, CBR250R, CBR300R HRC, CB500, CB650F, CBR600RR, CBR1000RR …)
  ใช้ค่า ขนาด / start / checksum จากตารางของโปรเจกต์ HondaECU
- รุ่นตลาดไทยที่มีเครื่องหมาย ⚠ (Wave, Click, PCX, ADV, Scoopy, CBR150R ฯลฯ) ใช้ **ค่าตั้งต้นของตระกูลกล่อง Keihin ขนาดเล็ก**
  (64KB, start 0x8000, checksum ที่ 0) ยังไม่ได้ยืนยันทีละรุ่น ให้ทำแบบนี้:
  **ดูดไฟล์เดิมก่อนเสมอ** ดูขนาดจริงกับ checksum แล้วค่อยแก้ค่าในตั้งค่าและบันทึก
- กล่องรุ่นใหม่บางรุ่นอาจขอรหัส Security Access หรือไม่รองรับคำสั่งชุดนี้ ถ้าดูดไม่ได้เลย แอปจะแจ้ง และกล่องจะไม่เสียหาย

## ความปลอดภัยตอนอัด
1. แบตต้องเต็ม หรือต่อชาร์จไว้
2. ดูดไฟล์เดิมของกล่องเก็บไว้ทุกครั้ง
3. ระหว่างอัด ห้ามปิดกุญแจ ห้ามถอดสาย และห้ามปิดแอป (แอปจะขอให้หน้าจอไม่ดับ)
4. ถ้าอัดค้างกลางทาง กล่องจะอยู่ในโหมด RECOVER ให้กดอัดซ้ำทันทีโดยไม่ปิดกุญแจ แอปจะใช้ลำดับคำสั่งกู้ให้เอง
5. อัดเสร็จแล้ว ปิดกุญแจ 10 วินาที แล้วค่อยเปิดใหม่

## เชื่อมกับ Smart Gauge (เฟิร์มแวร์ ESP32)
`firmware/MFB_KLine_Bridge/MFB_KLine_Bridge.ino`
- ถ้าจะรวมเข้ากับเฟิร์มแวร์เกจเดิม ให้ตั้ง `MFB_STANDALONE 0` แล้วเรียก `mfbBridgeBegin()` ใน setup() กับ `mfbBridgeLoop()` ใน loop()
- ช่วงที่ `mfbBridgeBusy()` เป็น true ให้หยุดการอ่าน K-line ของเกจเองไว้ก่อน
- เขียนฟังก์ชัน `mfbOnFileReceived(path, size)` เพื่อให้ไฟล์ที่ได้รับไปโผล่ในหน้า FLASH ของเกจ
- ขา K-line ตั้งค่าเริ่มต้นไว้ที่ RX=16 / TX=17 ถ้าวงจรออปโต้กลับขั้ว ให้ตั้ง `KL_INVERT true`
- BLE ใช้ Nordic UART Service ชื่อเครื่อง `MFB-PRO GAUGE`

### โปรโตคอล MFB-LINK (แอป ⇄ เกจ)
`55 AA | type | lenL lenH | payload | xor(type,len,payload)` — คำตอบคือ `type|0x80` และ payload[0] เป็นสถานะ (0 = OK, 1 = timeout, 2 = error)

| type | ชื่อ | payload ขาไป | payload ขากลับ |
|---|---|---|---|
| 01 | PING | – | สถานะ + ข้อความชื่อเฟิร์มแวร์ |
| 02 | WAKE | – | สถานะ (เกจดึง K-line ลง low 70ms แล้ว high 130ms) |
| 03 | TXRX | ml, timeoutL, timeoutH, เฟรม K-line | สถานะ + เฟรมตอบกลับ (ตัด echo ออกแล้ว) |
| 04 | SENSE | – | สถานะ + ระดับไฟ K-line |
| 10 | FILE_BEGIN | size u32, nameLen, name | สถานะ |
| 11 | FILE_CHUNK | offset u32, data (≤160) | สถานะ |
| 12 | FILE_END | crc32 u32 | สถานะ (0 = CRC ตรง) |
| 13 | FILE_LIST | – | สถานะ + "ชื่อ:ขนาด\n…" |

### เฟรม Honda K-line
`[mtype][len][data…][ck]` โดย len คือความยาวทั้งเฟรม และ ck คือ two's complement ของผลรวม (ทั้งเฟรมรวมกันต้องได้ 0)
ตัวอย่าง: ping `FE 04 72 8C` → `0E 04 72 7C`, ตาราง 11 `72 05 71 11 07`


## ฟังก์ชันจูน / เกจ (เพิ่มเติม)
| แท็บ | ทำอะไร | แหล่งข้อมูล |
|---|---|---|
| **Grid** | เกจ 12 ช่อง: TPS, W.TEMP, BATT, AFR, INJ, IGN, RPM, MAP, SPD, EOT, IAT, O2 | ECU (ตาราง 0x11) + เกจ (AFR/EOT/O2) |
| **Graph** | การ์ด RPM/TPS/GPS/AFR พร้อม min/max และกราฟเส้นย้อนหลัง 30 วินาที | ECU + เกจ |
| **Tune** | แก้ตารางแมพจากไฟล์ .bin ด้วย XDF: ตั้งค่า, ±, ±%, ×, เกลี่ย, ไล่ค่า, Undo/Redo, Copy/Paste, ดับเบิลแตะเพื่อใส่ค่า, มุมมอง 3D (ลากหมุน/บีบซูม), LIVE ชี้ช่องที่เครื่องวิ่งอยู่, ทับ AFR, FIT | ไฟล์ในคลัง + XDF |
| **AFR** | บันทึก AFR เฉลี่ยลงช่อง RPM×TPS (REC/ล้าง) แตะช่องเพื่อดู n/เฉลี่ย/min/max | AFR จากเกจ (wideband) |
| **Drag** | จับเวลา 201/402/500/1000 m, 0-100 km/h, ความเร็วสูงสุด, 3 รอบ | GPS เกจ (แนะนำ 10Hz) หรือ GPS มือถือ |
| **Tools** | EEPROM · Hex/เทียบไฟล์ · Log | — |

### Tune — ขั้นตอน
1. ดูดไฟล์ หรือนำเข้า .bin → แท็บ **Tune** → **ไฟล์ ▾** → เลือกไฟล์
2. **โหลด XDF** ของรุ่นนั้น (รองรับ XDF ของ TunerPro: XDFTABLE/XDFCONSTANT, 8/16/32-bit, signed, LSB-first, column-major, BASEOFFSET, สูตร MATH)
   ไม่มี XDF ให้ใช้ **กำหนดตารางเอง** (ใส่ address, ขนาด, ชนิด, สูตร, แกน)
3. แก้ค่า → **✅** บันทึกเป็นไฟล์ใหม่ (แก้ checksum ให้อัตโนมัติ) → แท็บ **อัดไฟล์** เพื่ออัดลงกล่อง
4. **FIT**: ใช้ AFR log ปรับตารางน้ำมัน `ค่าใหม่ = ค่าเดิม × AFR ที่วัดได้ / AFR เป้า` (เป้าเดินทาง/เต็มคันเร่ง และจำกัด ±% ต่อครั้งในตั้งค่า)
   ใช้เฉพาะช่องที่มีข้อมูล ≥ 3 ครั้ง — ใช้ได้กับตารางที่ค่ามากขึ้น = น้ำมันมากขึ้นเท่านั้น
   ถ้าไม่ได้เลือกช่องไว้ FIT จะใช้กับทั้งตาราง

> ตำแหน่งตารางในไฟล์ของแต่ละรุ่นต้องมาจาก XDF ที่ถูกต้อง โปรแกรมไม่เดา address ให้ ถ้าตารางเกินขนาดไฟล์ จะขึ้น ⚠ และไม่ยอมแก้

### คำสั่งเซ็นเซอร์เกจ (MFB-LINK 0x20 SENSORS)
คำตอบ: status + 18 byte (little-endian)
`afr u16 ×100 · gpsSpeed u16 ×10 (km/h) · sats u8 · satsInView u8 · lat i32 ×1e7 · lon i32 ×1e7 · eot+40 u8 · o2 u8 ×100 (V) · reserved · flags`
flags: bit0 AFR ถูกต้อง, bit1 GPS fix, bit2 EOT, bit3 O2
ในเฟิร์มแวร์เกจ ให้เขียนฟังก์ชัน `void mfbGetSensors(MfbSensors &s)` เติมค่าจากเซ็นเซอร์จริงของเกจ เกจรุ่นที่ยังไม่รองรับคำสั่งนี้ แอปจะหยุดถามเอง
แท็บ Drag จะเลือก GPS เกจก่อน ถ้าไม่มีจึงใช้ GPS มือถือ (~1Hz แม่นยำน้อยกว่า) เปลี่ยนได้ที่ปุ่ม "แหล่ง"

## แอป Android (APK)
โฟลเดอร์ `android/` เป็นแอป Android แบบ native ที่ห่อหน้าโปรแกรมเดียวกันไว้ข้างใน และมีตัวเชื่อม (JetBridge) ที่เขียนให้ใช้ฮาร์ดแวร์ได้จริง
- **USB OTG**: ใช้ไลบรารี usb-serial-for-android รองรับชิป FTDI, CH340/CH341/CH9102, CP210x, PL2303 และ ESP32 (CDC)
  ใช้คำสั่ง BREAK ปลุกกล่องได้ และตั้ง latency ของ FTDI เป็น 1ms เพื่อให้ดูด/อัดเร็วขึ้น
- **Bluetooth LE**: สแกนแล้วให้เลือกเกจจากรายการ (เกจที่มี ★ คือตัวที่มี MFB-LINK) ขอ MTU 247 และส่งข้อมูลแบบมีคิว
- **บันทึกไฟล์** ไปที่ `Download/JetHondaTune/` และเลือกไฟล์ .bin จากเครื่องได้
- ระหว่างอัดไฟล์ หน้าจอจะไม่ดับ จอเป็นแนวนอนเต็มจอ และปุ่มย้อนกลับจะปิดหน้าต่างหรือกลับหน้าแรก

### สร้าง APK ฟรีด้วย GitHub (ไม่ต้องลงโปรแกรมอะไร)
1. สร้าง repo ใหม่บน GitHub เช่น `JetHondaTune` แล้วอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ ต้องมีโฟลเดอร์ `.github/workflows/` ไปด้วย
   ถ้าอัปโหลดผ่านเว็บแล้วโฟลเดอร์ `.github` ไม่ขึ้น ให้กด Add file → Create new file ตั้งชื่อ `.github/workflows/build-apk.yml`
   แล้ววางเนื้อหาจากไฟล์นั้นลงไป
2. เข้าแท็บ **Actions** → เลือก "Build Jet Smart Gauge APK" → กด **Run workflow** (ทุกครั้งที่ push ก็จะ build ให้เอง) ใช้เวลาราว 4–6 นาที
3. เข้าแท็บ **Releases** แล้วดาวน์โหลด `Jet_Smart_Gauge.apk` บนมือถือได้เลย
4. ติดตั้ง: อนุญาต "ติดตั้งแอปที่ไม่รู้จัก" ให้เบราว์เซอร์หรือแอปไฟล์ → เปิดแอป → อนุญาต "อุปกรณ์ใกล้เคียง/Bluetooth" ตอนเสียบสาย OTG
   จะมีหน้าต่างขออนุญาตใช้ USB ให้กดตกลง

### สร้างด้วย Android Studio
เปิดโฟลเดอร์ `android/` แล้วรัน `python3 build.py` ที่โฟลเดอร์หลักก่อน เพื่อคัดลอกหน้าเว็บไปไว้ใน assets จากนั้นกด Build → Build APK

APK เซ็นด้วยคีย์ `android/app/jet-release.jks` (รหัส `jethonda123`) ที่ใส่มาให้ในโปรเจกต์ ใช้คีย์เดิมทุกครั้ง จึงอัปเดตทับของเดิมได้โดยไม่ต้องถอนแอป
ถ้าจะเผยแพร่สู่สาธารณะ ควรสร้างคีย์ใหม่ของตัวเองและเก็บเป็นความลับ

**หมายเหตุ:** เกจ ESP32 ที่ต่อผ่านสาย USB บางบอร์ดจะรีเซ็ตตัวเองตอนเปิดพอร์ต แอปจึงตั้งค่า DTR/RTS เป็น low ให้แล้ว แต่ถ้ายังรีเซ็ต ให้ใช้ Bluetooth แทน

## โครงสร้างไฟล์
```
src/proto.js       เฟรม, checksum, MFB-LINK, DTC, ถอดค่า live, ฐานข้อมูลรุ่น
src/ecu.js         คำสั่ง ECU ทั้งหมด (detect / read / write / DTC / EEPROM / security)
src/sim.js         กล่องจำลองสำหรับ DEMO และชุดทดสอบ (มีแมพ น้ำมัน/ไฟจุด + เซ็นเซอร์ AFR/GPS จำลอง)
src/tune.js        XDF parser, อ่าน/เขียนตาราง, AFR log, FIT, ตัวจับเวลา Drag
src/ui-extra.js    หน้า Grid / Graph / Tune / AFR / Drag / Tools
src/transports.js  Web Serial (สาย USB) และ Smart Gauge (BLE / USB)
src/app.js, style.css, index.html   UI

build.py           รวมทุกไฟล์เป็น dist/Jet_Smart_Gauge.html
test/test.js       node test/test.js (ทดสอบทั้ง workflow กับกล่องจำลอง)
test/gaugelink.js  node test/gaugelink.js (โทรศัพท์เป็นอะแดปเตอร์ ELM327 ให้จอ Smart Gauge)
test/gaugefeed.js  node test/gaugefeed.js (ค่าจากจอ Smart Gauge → แอป: LIVE / ตาราง AFR)
android/           แอป Android (MainActivity + JetBridge: USB OTG / BLE / บันทึกไฟล์)
.github/workflows/build-apk.yml   สร้าง APK อัตโนมัติบน GitHub
```

## ที่มาของโปรโตคอล
พอร์ตมาจากโปรเจกต์โอเพนซอร์ส GPL ได้แก่ eculib/HondaECU (RyanHope และ fork) และ TunerPro-HondaECU (AlexDev-TH)
รวมถึงบันทึก Honda_Keihin_KLine_Protocol ถ้าจะแจกจ่ายต่อ ควรใช้สัญญาอนุญาต GPL-3.0 ด้วย

## License (ต้องมี License ก่อนใช้งาน)
- เปิดแอปครั้งแรกจะเจอหน้าล็อก แสดง **รหัสเครื่อง** (เช่น `326E2-26C26`) → ส่งให้ร้านเพื่อขอ License → วางแล้วกด "เปิดใช้งาน"
- License ผูกกับเครื่องเดียว (Android ใช้ ANDROID_ID) ตรวจแบบออฟไลน์ด้วยลายเซ็น Ed25519 — ในแอปมีเฉพาะกุญแจสาธารณะ
- ออก License ด้วย `Jet_License_Generator_PRIVATE.html` (เก็บเฉพาะที่ร้าน) หรือ `python3 tools/license_issue.py --seed <ไฟล์กุญแจลับ> --device XXXXX-XXXXX --name ชื่อ --days 365`
- **ห้ามอัปกุญแจลับขึ้น GitHub / ห้ามแจกลูกค้า** · ถ้าลูกค้าล้างข้อมูลแอปบนเว็บ รหัสเครื่องอาจเปลี่ยน (บน APK ไม่เปลี่ยน)
- โหมด DEMO ถูกเอาออกจากตัวแอปแล้ว (เหลือเฉพาะใน `python3 build.py --dev` สำหรับทดสอบ ไม่ใช้แจก)

## เวอร์ชันและอัปเดต
- เลขเวอร์ชันอยู่ในไฟล์ `VERSION` (เช่น `1.1.0`) — ใช้ทั้งในแอป (Setup → เวอร์ชันและอัปเดต), versionName/versionCode ของ APK และชื่อ Release ใน GitHub (`v1.1.0`)
- ออกอัปเดต: แก้เลขใน `VERSION` → อัปโหลดขึ้น GitHub → Actions build → ได้ Release ใหม่พร้อม APK
- ในแอป: ใส่ `ชื่อ/โปรเจกต์` ของ GitHub แล้วกด "ตรวจสอบอัปเดต" → ถ้ามีเวอร์ชันใหม่จะมีปุ่มดาวน์โหลด APK (ติดตั้งทับของเดิมได้ License ยังอยู่) · เช็กอัตโนมัติวันละครั้งเมื่อตั้งค่าไว้

## v1.2.0 — OBD-II Bluetooth (ELM327)
- Setup → **ค้นหาบลูทูธ / Search Bluetooth** now lists paired devices + Classic discovery + BLE scan together, labelled **★ Smart Gauge**, **🚗 OBD** or other. Pick one and the app connects by type.
- **🚗 เชื่อม OBD-II (ELM327)** (Setup or Connect menu) supports the ELM327 Mini and clones: Bluetooth Classic SPP (pair in phone settings first, PIN `1234` or `0000`) and BLE UART (FFF0, FFE0, 18F0, ISSC, Nordic, or any notify+write service).
- `src/elm.js`: AT init, protocol auto-detect, supported-PID scan, multi-PID polling (petrol + diesel), battery via `ATRV`, DTC read (03/07) and clear (04). Values feed Dash/Grid/Graph/Logs; generic P/U-code descriptions added.
- ELM327 connects through the car's OBD port only (not the Honda K-line ECU tools).

## v1.3.0 — Honda Thailand models, faster live data, AFR/CRP log fix
- Setup → 🏍 **รุ่นรถ**: ~65 Honda models sold in Thailand (Wave/Dream/Cub, Click/PCX/ADV/Forza/Scoopy…, Monkey/MSX/Dax/CT125, CBR/CB, Rebel, CRF/Transalp/Africa Twin, Gold Wing). Sets gauge RPM scale and gear count; CVT models hide the gear box. Gear ratios are rough defaults — use **เรียนรู้เกียร์** (hold a gear 2 s) to learn the real ones.
- Live data: no pause between requests, gauge sensors polled on their own loop, ELM327 polls RPM/SPD/TPS/MAP every cycle and slower values less often, removed the per-segment glow filter and bar transitions (the main cause of lag on phones), Grid only repaints changed cells.
- Grid: **✔ เฉพาะค่าที่มี** (default) shows only values that actually arrive; derived values (load, lambda, baro, run time, distance) are filled in when the ECU doesn't provide them.
- Fixed: **CRP Log never recorded** (CRP volt was rejected by the AFR range filter). AFR Log verified.

## v1.3.1 — ELM327 / AFR Log
- ELM327: wide-band lambda (PID 24/34) → AFR, narrow-band O2 voltage (PID 14); on older ISO/KWP/J1850 cars one PID per request (auto-detected from the protocol, and adaptively if the car answers fewer PIDs than asked).
- AFR Log works from an ELM327 (RPM × throttle, or engine load when the car has no throttle PID). New orange status line on the AFR page says why it is not recording (not connected, no LIVE, no RPM, no AFR/lambda from the car, REC off).

## v1.3.2
- Version badge (e.g. `v1.3.3`) placed after "By เปรียวจูนเนอร์" in the header and on the licence screen.

## v1.6.20 — no vehicle model any more (the same as Smart Gauge screen v1.5.4 / v1.5.5)
- The built-in **table of bike and car models is removed**, together with every model name and model preset (dial scale, redline, tank, gear count by model). The Smart Gauge screen did the same in its v1.5.4 ("ไม่ต้องเลือกรุ่นรถแล้ว"): the app and the screen now treat a vehicle the same way. The Setup page shows what the ECU tells (make / year / country from the VIN, fuel, VIN, ECU code) — never a model.
- **What the app uses instead:**
  - a **motorcycle** (Honda by VIN, the HONDA-KLINE box, or "ชนิดรถ = มอเตอร์ไซค์") starts with the neutral profile: no gear display, a dial that grows by itself;
  - a **car** starts with generic numbers by fuel: petrol 8,000 rpm dial / redline 6,600 · petrol hybrid 7,000 / 6,000 · diesel 6,000 / 4,600 (the middle of the old table's redlines; no tank size, no injector size);
  - the numbers you set in Setup (gears, dial, redline, tank, injectors, gear ratios, throttle 0 %) are **remembered for each vehicle** — now **cars too** (before, only bikes were remembered and a car got the table's numbers again at every connect). The vehicle is recognised by its VIN (first 8 characters), its ECU code, or — when the adapter gives neither — by the adapter's name.
- Numbers an older version saved for a bike are kept and used as before. The model names those versions kept are dropped from the saved settings.
- Removed: `HP.setModel`, `HP.BIKES`, `HP.KNOWN_IDS`, the VIN → Mazda model decode. Kept: `HP.identifyVin` (make, year, country, motorcycle yes/no) and `HP.vehOnObd`.
- Nothing changes in the link to the Smart Gauge screen (MFB-LINK is the same since screen v1.4.0), the AFR LOG, or the start-up clip.
- Tests: `node test/test.js` and the link tests pass; a browser test connects a petrol, a petrol-hybrid and a diesel car, a Honda bike by VIN and the HONDA-KLINE box in turn and checks that the numbers set for each one come back (car → bike → car → bike) and that no model name appears anywhere. Not tried on a real phone with a real car.

## v1.6.19 — new start-up clip
- The clip that plays when the app opens is now the new **JetHONDAAPP By เปรียวจูนเนอร์** clip (7.9 s, with sound, electric effect on the new logo). Everything else about the start-up is as in v1.6.15: nothing shows before the first frame plays, a tap skips the clip and stops the sound, the licence page (or the app) comes after it, and if the clip cannot play the still new logo is shown instead.
- Encoded for the app: H.264 1280×720 24 fps + AAC 96 kbit/s, CRF 26 (1.5 MB, a little smaller than the old clip), `assets/intro.mp4`.
- To change the clip again: `ffmpeg -i <new>.mp4 -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -r 24 -c:a aac -b:a 96k -movflags +faststart assets/intro.mp4`, then `python3 build.py`.

## v1.6.18 — new logo and new app icon
- **New logo "JetHONDAAPP By เปรียวจูนเนอร์"** (round badge) in the app: start-up logo, licence page, header and the browser-tab icon. The badge is cut out of the picture with a transparent background, so it sits on the dark screens without a black square around it.
- **New launcher icon on Android** — round badge on the dark background colour of the app; the adaptive icon keeps the badge inside the part that every phone shows, so a round, square or rounded-square icon shape never cuts the picture.
- The start-up **video clip** is unchanged (it still shows the old logo); the new logo appears from the page after it.
- Tools to change the logo again: `python3 tools/make_logo.py <picture>` (cuts the badge out → `assets/logo.png`), then `python3 tools/make_icons.py` (every in-app size and all Android icon sizes), then `python3 build.py`.

## v1.6.17 — faster USB link to the Smart Gauge screen (needs the screen's next firmware; nothing changes until then)
- **New MFB-LINK command BAUD 0x28.** After connecting at 115200 (always), the Android app asks the screen for **460800**; the screen answers at the old speed, then both change. A 55-byte LIVE answer takes 4.8 ms at 115200 and 1.2 ms at 460800, so every question → answer round trip is about 4 ms shorter.
- **Safe with every firmware:** a screen without the command refuses (status 2) and nothing changes; if the phone cannot change its port speed or the screen does not answer at the new speed, the app goes back by itself. The screen falls back to 115200 after 2 s without a frame, and the app asks for the fast speed again when the screen stops answering (e.g. after the phone was asleep). On disconnect the app asks the screen to go back to 115200 first.
- The connect handshake tries PING three times (1.5 s, then 0.9 s twice) instead of once for 2 s: an app restarted within 2 s of a crash finds a screen that has not yet fallen back.
- Setup shows the speed when it is fast: "🟢 Receiving … · USB 460800 · asked 62/s · new values 24 · screen answers in 8 ms". The line now shows both the questions a second and the new values a second (a steady value — key ON, engine off — has 0 new values and that is fine).
- Only the Android app (USB through the app's driver) negotiates; Web Serial in a browser stays at 115200.
- Screen side (separate repo, branch `fast-link`, **not released**): command 0x28 + the fallback + a 1 ms service tick for the app-link task. K-line (motorcycle) mode is unchanged: there the app link is served between two K-line requests.
- Tests: simulated screen that really drops anything sent at the wrong speed — negotiation (460800 both sides, values flow), quiet screen falls back → app re-negotiates by itself, disconnect restores 115200, old firmware (no change, no port calls), phone cannot switch (still works), app restarted while the screen is still fast.

## v1.6.16 — much less delay between the Smart Gauge screen and the app
Measured with a simulated screen that refreshes 25 values a second and a 10 ms answer time (desktop Chrome; the same test before / after):

| | before (v1.6.15) | now |
|---|---|---|
| values of the screen that reach the Dash | 15.7 of 25 a second | **25 of 25** |
| delay screen → Dash (RPM), mean / worst | 29 ms / 51 ms | **21 ms / 28 ms** |
| **AFR** shown on the Dash | 113 ms late, 19 of 150 values | **21 ms, 150 of 150 values** |
| questions to the screen a second | 19 | up to ~65 (only new values are processed) |

What changed (all in the app; the screen's firmware is untouched, v1.0.15+ with LIVE, USB or Bluetooth):
- **AFR / oil temperature / CRP were taken from the slow SENSORS block**, which was asked only every 5th round (~3 times a second) and was written over the newer values of the LIVE answer. They now come from the LIVE answer itself, every time. SENSORS is only used for what LIVE does not carry (O2 volts) and is asked 4 times a second (once a second while the screen has no values).
- **No pause between questions:** the next LIVE question goes out the moment the answer is in — before the answer is processed — so the screen is already answering while the app draws. (The old loop slept 50 ms after every answer; with an OBD adapter also reading it slept 500 ms.) At most one question every 15 ms.
- **Each new value is processed once:** an answer with nothing new is not drawn / logged again (the AFR LOG, graphs and learning see the same number of samples as before — a repeat is still passed on every 100 ms). A screen with no values (car off) is asked ~6 times a second only; a silent screen is reported "NO REPLY" after ~2.6 s (was ~3.6 s).
- **Questions wait in a queue** instead of polling every 1 ms (the SENSORS read of the OBD page and the LIVE read no longer delay each other).
- **A leak fixed:** the USB reader piled every byte it ever received into an array that was never emptied (a few MB an hour, more with faster asking). It now hands the bytes straight to the link.
- **Setup shows the real speed:** "🟢 receiving … · USB · 24 new values/s · screen answers in 12 ms"; the header icon's tooltip shows the same. If the number of new values a second is lower than the screen's refresh rate, the screen (or the car behind it) is the limit, not the app.
- Tests: browser suite with the simulated screen — steady values are asked ~70/s but processed once + 10/s heartbeat, a change shows within 120 ms, O2 volts still merged, quiet screen polled gently, two questions at once answered in order, no reply → NO REPLY → back to SYNC, old firmware stops asking, OBD loop + screen at the same time (screen only fills gaps), USB byte pile stays empty.

## v1.6.15 — nothing shows before the logo clip any more (no play button, no other page)
- The video is **invisible (plain black) until its first frame is really playing**, then fades in (`#splash.vid.go`). Before that the Android WebView's own ▶ play button / poster / controls can no longer be seen: a 1×1 transparent `poster`, and every `::-webkit-media-controls*` part is hidden.
- The splash now sits **above the licence page** (z-index 100000 > 99999) and the licence page is no longer hidden under `body.locked` while the clip plays: a phone without a licence used to show the licence / app page behind the loading clip. Now the clip plays first, then the licence page appears.
- A tap on the screen now **pauses the clip** as well as hiding it, so the sound stops at once.
- Tests: the clip is on top and visible at 1.6 s on an unlicensed phone, hidden (opacity 0, paused) while `play()` is delayed by 1.8 s, plays to its end in ~9 s, tap skip, licence page after it, no page errors.

## v1.6.14 — the shop's animated logo clip plays at start-up instead of the still logo
- **Start-up splash:** the clip `assets/intro.mp4` (logo reveal with sparks, lightning and smoke, 1280×720, 7.9 s, with its sound; the original 4.5 MB re-encoded to 1.6 MB, H.264 + AAC, same look) now plays full-screen where the still logo / title / progress bar were. It is built **into the app** (`@@INTRO@@` in `src/index.html`, base64 in the single HTML, so the Android APK and the stand-alone HTML both have it and nothing is loaded from the network or a second file).
- The app is ready after about two seconds; the splash then **waits for the clip to end** (or **a tap on the screen skips it** — a small "แตะเพื่อข้าม" shows at the bottom). The last frame (the full logo) fades out into the app.
- A tall phone shows the clip larger (only its quiet sides are cut), a wide / landscape phone shows it whole; the frame edges fade into black.
- **Safety nets:** sound is tried first (the Android app allows autoplay); if the system refuses sound it plays muted. If the clip cannot start (no codec, blocked, stuck) within 3.5 s, or errors, the **old still splash** comes back and the app opens as before — a broken clip can never block the app. Hard fail-safe at 14 s.
- The still logo on the licence screen, in the header and in the app is unchanged.
- Tests: browser run with the real clip — plays (time advances, sound on), stays up while it plays, ends and the app opens (~9 s from launch), tap skips (~3 s), a clip that never starts / a refused-sound autoplay (muted retry) / a broken clip all end in an open app; portrait, tall, narrow and landscape screenshots checked. **Not verified on a real phone** (Android WebView plays it with the same `<video>` element; H.264 High profile level 4.0 + AAC, which every Android phone decodes).

## v1.6.13 — header icon for the Smart Gauge link (right side, next to LIVE); the "Smart Gauge screen link" setting is removed
- **New header icon next to ▶ LIVE (right side):** it shows what the link to the Smart Gauge screen is doing, for Bluetooth and USB alike. **📺 CONNECT** (yellow, pulsing: the connection is being made) · **📺 RETRY** (yellow, pulsing: the Bluetooth link dropped and the app looks for the screen again) · **📺 WAIT** (open, no answer yet) · **📺⇄ SYNC** (green, pulsing: values are flowing) · **📺 NO DATA** (the screen answers but has no values: key OFF / not linked to the car) · **📺⇄ DEMO** (amber: the screen is in DEMO) · **📺 NO REPLY** / **📺 OLD FW** (red). Without a screen it is the plain grey **GAUGE** chip (it still turns "GAUGE ✓" for a gauge that is only used for files). Tap = open Setup; the long-press / hover title says the link (Bluetooth / USB) and the request rate.
- A narrow portrait phone shows only the icon while everything is fine (the words appear for anything that needs attention); landscape phones show the icon only. The chip that used to sit with GPS / ECU on the left is gone — it is this one now.
- **Removed from Setup: "📺 ลิงก์จอ Smart Gauge" (Smart Gauge screen link)** — the v1.6.8 / v1.6.9 feature where the phone pretended to be an ELM327 adapter for the screen, with its 📺 READY / SYNC / IDLE chip and the "data synced with the screen" panel. The screen is now the one that reads the car and the phone takes values from it (v1.6.10 – v1.6.12), so the phone never has to be an adapter and the two Bluetooth directions can no longer meet. `src/gaugelink.js` and its test stay in the repository but are **no longer built into the app** (nothing starts it, so no hidden Bluetooth advertising); the native Android part is left as it was and is not called.
- Setup text about who owns the OBD adapter no longer refers to the removed link.
- Tests: browser suites (USB + simulated Bluetooth screen) now check the icon in every state (connecting, retry, sync, demo, no reply, failed connect), that Setup has no screen-link block, English text of the icon, and the header layout at 360 / 412 px portrait and landscape (no overflow, the icon sits next to LIVE).

## v1.6.12 — Smart Gauge firmware v1.0.17 / v1.0.18: the screen's DEMO values now show in the app
- **Why "connected but no values":** firmware **v1.0.18 brings back the DEMO mode** of the screen (SETUP → MORE → DEMO, a bench test without a car). While it is on, `LIVE` carries the made-up readings with the **demo bit set and the ECU-link bit cleared**. Up to v1.6.11 the app saw the demo bit and showed nothing (the AFR LOG must not learn made-up numbers), so a screen on the bench looked dead. 
- **Now:** the numbers are **shown** (Dash, rev arc, tiles, graphs) and the header says **DEMO · BT** / **DEMO · USB**, Setup says why — but they are **marked `demo` and nothing is recorded or learned from them**: no AFR LOG samples, no throttle-closed / rev-scale learning, no distance, no import of the screen's (simulated) AFR table, and a real OBD sample is never filled from them. That is how the app can be tried without a car.
- **When the values still do not show**, Setup now says what the link does: `ถามจอแล้ว N ครั้ง · จอตอบ M` (how many LIVE requests were sent / answered) next to the state, and every state change is written to the Log page (link, firmware name, the two counters). A screen that answers but has no values yet (not linked to the car / key OFF) says so; one that does not answer says "check the cable / are you near it".
- Setup text now says what the screen needs for Bluetooth: firmware v1.0.17 or newer, Bluetooth name **"Jet Smart Gauge"**, and the **BLE** button in the screen's SETUP → MORE switched on (it is on by default; off = the screen does not advertise at all).
- Read from the firmware repo (v1.0.17 / v1.0.18, released): the Bluetooth link there is the same Nordic UART + MFB-LINK frames the app already uses (answers cut into 20-byte notifications until the phone asks for a bigger MTU); `INFO` flags bit 64 = a phone is on Bluetooth, settings bit 128 = the BLE link switch; a PING over Bluetooth makes the screen keep off the K wire for 8 s in K-line mode.
- Tests: the browser suites for the USB and the simulated Bluetooth screen (DEMO shows on the Dash, nothing learned, no AFR import, OBD sample untouched, header text, English text), `node test/gaugefeed.js` (decoders identical to the firmware repo's `gauge_sync.js` of v1.0.18). **Not verified on a real phone + real screen.**

## v1.6.11 — values from the Smart Gauge screen over Bluetooth, without the signals colliding
- **New: the app takes the screen's values over Bluetooth LE** (no cable). It is the same MFB-LINK feed as v1.6.10 (`LIVE 0x21`, `LOG_GET 0x22`) — only the transport differs. Connect → **"รับค่าสดจากจอ Smart Gauge ผ่าน Bluetooth"** (or Setup → 📶 เชื่อม Bluetooth). The header shows **GAUGE BT**, the 📺⇄ SYNC chip lights as with the cable, and the AFR LOG import works the same. **Needs the screen firmware v1.0.17** (Nordic UART service, data only — see the firmware repo, branch `ble-sync`, experimental until it is released); the USB cable keeps working with v1.0.15 and newer.
- **Wi-Fi was deliberately not used:** the screen image has no Wi-Fi in the gauge firmware (only its OTA updater uses it, in another slot), the phone's Wi-Fi is the one that reaches Wi-Fi OBD adapters, and Wi-Fi + Bluetooth on the ESP32 share one radio. Bluetooth LE is already there and is the lighter link.
- **How the signals do not collide:** (1) only ONE device talks to the OBD adapter — if the screen is on it, the phone takes the values from the screen over its own link (a BLE ELM327 adapter serves a single client, so the phone must not connect to the same adapter); (2) the link is data only: it never touches the K-line / CAN wire, so reading the screen cannot disturb the ECU session; (3) the two Bluetooth directions are never open together — **"Screen link" (v1.6.8, the phone is the adapter of the screen)** and **"values from the screen" (v1.6.11, the screen sends to the phone)** close each other (toast says so). The USB cable feed + the phone-as-adapter link may still run together (different radios / no clash; values that came from the screen are never sent back to it).
- **If the Bluetooth link drops** (out of range, screen restarted) the Android app looks for the same screen again every 6 s for about a minute; a press on the button, or a disconnect, cancels that. A browser (Web Bluetooth) needs a tap.
- An older gauge that is not the Smart Gauge screen (name without "JET SMART GAUGE") still connects over Bluetooth for files only, as before.
- Tests: browser suite with a simulated Bluetooth screen (answers split into 20-byte notifications like a real link): connect → values in Dash / AFR LOG, header, chip, exclusion in both directions, drop and automatic reconnect, button off, English text, older gauge, connect-modal option; the v1.6.10 USB suite unchanged. **Not verified on a real phone + real screen** (firmware branch only compiled by CI: gauge 1,803,088 B of 2,228,224, updater 1,494,448 B of 1,900,544).

## v1.6.10 — values from the Smart Gauge screen now feed the app (RPM, speed, AFR, AFR LOG ...)
- The screen firmware **v1.0.15 / v1.0.16 already answers the app over its USB cable** (MFB-LINK, 115200 baud): `LIVE 0x21` (every live reading) and `LOG_GET 0x22` (its own AFR map). The app did not use them yet — now it does. **No change to the screen.** (The screen has no Bluetooth server, so this part is USB only: the screen's USB cable into the phone through OTG, or into a PC with Chrome / Edge.)
- **How to use:** Connect → **"รับค่าสดจากจอ Smart Gauge ผ่านสาย USB"** (or Setup → 📥 → เชื่อมสาย USB รับค่าจากจอ). The header shows **GAUGE USB** and the 📺⇄ SYNC chip.
- **What goes where (same path as an OBD sample, so everything that already works with OBD works with the screen):** RPM (rev arc), speed, throttle, MAP, coolant, intake, battery, ignition timing, injector, **AFR** + lambda, oil temperature, engine load, CRP volts, fuel rate → Dash tiles, Grid, Graph, Drag log and the **AFR LOG** (it records from the screen's RPM / throttle / AFR exactly as it does from OBD). Polled about 10–20 times a second; the oxygen-sensor volts come with SENSORS 0x20.
- **If the app also has an OBD adapter / K-line:** the OBD value always wins; only a value OBD does not have (for example the screen's wideband AFR on a car whose OBD has none) is filled in from the screen. Values that came from the screen are never sent back to the screen over the Bluetooth link of v1.6.8 (they would never expire).
- **Screen in DEMO mode** → its numbers are made up, so they are **not** taken into the app (the AFR LOG would learn them). A screen with nothing valid yet (not linked to the car) says so; a screen that stops answering shows a red message and recovers by itself; a firmware older than v1.0.15 says to update.
- **Setup → "⬇ นำเข้า AFR LOG จากจอ"**: the screen logs by itself while the phone is away (7 throttle rows × 8 rpm columns, with sample counts). The import puts those samples into the app's AFR LOG at the matching rpm / throttle cell (middle of each band) and **only the new part** each time (the app remembers what it has taken; a cleared log on either side starts again). Only for the AFR log with a throttle axis (not CRP, not a MAP axis).
- Tests: `node test/gaugefeed.js` (the decoders give the same result as the firmware repo's own `gauge_sync.js` on the same bytes; key mapping; AFR map import incl. incremental / cleared / motorcycle 2000 rpm columns / swapped axes); browser suite with a simulated screen over the USB bridge (connect, Dash, AFR LOG, OBD-wins fill-in, no feedback to the screen, import twice, DEMO, stall + recovery, old firmware, English, disconnect).
- Not verified on a real phone + real screen (the Java side did not change; the USB driver and the screen's replies are the existing ones).

## v1.6.9 — Smart Gauge link: "syncing" icon and a panel with all the data synced with the screen
- **Header icon** (next to GAUGE; only while the screen link is on): **📺 READY** (waiting for the screen) · **📺⇄ SYNC** green, pulsing while the screen is asking for values · **📺 IDLE** yellow (screen connected but no request for ~3 s). Phones in landscape show the icon only. Tap it to open the panel.
- **Panel "ข้อมูลที่ซิงค์กับจอ Smart Gauge"** (also from Setup → 📋 ดูข้อมูลที่ซิงค์กับจอ), refreshed twice a second: status line (screen name, number of requests, requests per second, how long it has been connected) and one row per value the app offers — name, PID, **the value being sent to the screen right now** (or "no value" when the app has no fresh one), how many times the screen asked for it and when last. Below: what the screen asked for that the app **cannot** give (fault codes, VIN, freeze frame, other PIDs). Counters start again with every new connection. English and Thai.
- It is a one-way sync: the app sends the values it reads from the car; the screen sends nothing back, and an icon **on the screen itself** would need a change in the screen firmware (not done — the screen is unchanged).
- Tests: node (request counters), browser suite (icon states, panel rows / values / misses, English, restart of counters).

## v1.6.8 — link to the Smart Gauge screen of the Jet_SmartGauge_CAR project (no change to the screen)
- The ESP32 CYD screen (firmware v1.0.x) looks for an **ELM327 OBD-II adapter over Bluetooth** and asks it for values; it has no input for a phone. So the **phone now presents itself as such an adapter** and answers the screen with the values the app is reading from the car. Nothing to flash or update on the screen, no wires.
- **Setup → "📺 ลิงก์จอ Smart Gauge" → เปิดลิงก์จอ.** Then on the screen: SETUP → Bluetooth → pick the Bluetooth name of the phone (it is listed as an OBD adapter; a screen that has no adapter chosen yet picks it by itself when it is the only one nearby). The Setup text shows the state: waiting for the screen / screen connected + how many requests it made / no car values yet. The setting is remembered and the link comes back on when the app starts.
- **What the screen gets** (SAE J1979, protocol "CAN 11/500" so it asks several values in one request): RPM, speed (OBD speed, else phone GPS), coolant, intake air, MAP, throttle, engine load, timing, MAF, battery voltage, engine oil temperature, ambient / barometric pressure, and the **AFR the app shows as lambda** (PID 24, from the wideband / O2 value). The list of supported PIDs is fixed, so the screen sets itself up even before the car is read. Values older than 4 s are not sent (the screen shows "--"); the app must be connected to the car with LIVE running for the screen to have values. Fault codes, VIN and freeze frame are not offered (the screen shows "no data").
- Android 12+: the app also asks for the new **Bluetooth "nearby devices"** permission (advertise). The phone stays awake while the screen is linked. Phones that cannot advertise over Bluetooth LE say so in Setup.
- **Known limit:** Android changes the phone's Bluetooth LE address now and then, and the screen remembers the adapter by address — after a change pick the phone again on the screen (a screen firmware that finds the adapter by name would remove this; not done, the screen is unchanged).
- Tests: `node test/gaugelink.js` replays what the screen firmware does (ATZ/ATE0/ATL0/ATS0/ATH0/ATSP, 0100, ATDPN, support bitmaps 0100/0120/0140, one and six PIDs per request with the trailing count digit, NO DATA) with a port of its reply parser, and the app's own ELM327 client reads the emulated adapter; a browser suite with a simulated native bridge covers the Setup section (start, advertising, screen connects, values, stop, missing permission, auto start, English). **Not tried with a real phone and a real screen yet** — the Android part (BLE server / advertising) is only compile-checked by the build.

## v1.6.7 — connecting while the engine runs / is started (WiFi and Bluetooth)
- **The car does not answer when connecting** (key OFF, engine not started yet, engine cranking): the adapter now **stays connected and the app waits for the car** (asks again every ~1.5 s, up to 3 min; Setup shows "รอรถตอบ", **ตัดการเชื่อมต่อ** cancels). As soon as the car answers everything continues as normal. Before, the app gave up after one long search and had to be connected again by hand.
- **Mid-session loss of the car** (key OFF, ECU asleep, engine start): LIVE no longer stops. The app puts the adapter back into a known state (bare CR to re-sync the prompt, ATE0/ATL0/ATS0/ATH0/ATAT1/ATST, remembered protocol with `ATSP<n>`, then `0100`) and keeps asking until the car answers, then LIVE restarts by itself. The same recovery runs after 4 empty cycles in a row without waiting for the stall timeout. Reason: an engine start dips the battery and cheap adapters reset themselves and forget the protocol, and the automatic protocol search is interrupted by every new request — so the app never got values again.
- **Answers shifted by one** (clones that send a second prompt): an empty answer makes the next request wait 150 ms and drop late bytes; the recovery re-syncs the prompt.
- **WiFi:** the TCP connection is retried 3 times (a WiFi adapter serves one client at a time and may still hold the old one); an adapter that does not answer at all gets its link reopened up to 2 times; the search probe closes its test connection with a reset so the adapter is free for the real connection.
- **Android bug fixed (Bluetooth + WiFi):** an old reader thread that woke up late could report the **new** connection as lost (and a close could report a fake "connect failed"). Every open/close now starts a new generation; stale threads stay silent.
- **Reconnect after a drop:** tries for about 2 minutes (was 30 s) — an adapter that lost power while the engine was cranked needs a few seconds to come back. A **single** drop no longer switches the adapter to the slow "safe" mode (level 1 after 2 drops, level 2 after 3 within 6 h): starting the engine can power-cycle the adapter, that says nothing about a fragile adapter.
- **Log page:** the raw answers of the adapter (`ELM trace: 0100 → … | ATSP5 → OK | …`) are written when the adapter is silent or the car is not found and now and then while recovering — so a connection problem can be read from the Log instead of guessed.
- Tests: node suite (wait for the car, battery-dip recovery, key-off recovery, abort) and a browser suite with a simulated adapter (car silent at connect for 9 s over WiFi and Bluetooth, cancel while waiting, battery dip mid-session, key OFF for 15 s, adapter with stray prompts, TCP refused once, adapter silent on the first link, one drop does not slow the adapter down) + all earlier suites re-run. **Simulator only — not verified on a real car / adapter.** The Java changes are only compile-checked by the CI build.

## v1.6.6 — AFR scale wording: "รวย" → "หนา"
- The colour scale under the AFR LOG table now reads "11.5 หนา · 14.7 · 16.5 บาง" (English: "11.5 rich · 14.7 · 16.5 lean" — unchanged). Text change only.

## v1.6.5 — AFR / CRP LOG grid 20 × 13, fits the screen without scrolling
- **Grid:** 20 RPM rows × 13 TPS columns (was 26 × 23, which had to be scrolled up/down and left/right).
- **Evenly spaced axes:** RPM rows are spread evenly from idle to the redline (rounded to 50 / 100 rpm; before, they were bunched at the low end); TPS columns are twelfths of 0–100 % (0, 8, 17, 25, 33, 42, 50, 58, 67, 75, 83, 92, 100).
- **Fits the screen:** the table always takes the whole box and the text size follows the cell size (portrait, landscape, tablet; it re-fits when the phone is turned). On a small phone in landscape the cells are small (about 7 px text) — portrait is easier to read.
- **Old log kept:** an AFR / CRP log recorded on the old 26 × 23 grid (same RPM range) is carried over to the new grid when it is first opened — counts, averages, min and max are summed into the nearest new cell; the old copy stays stored.
- Tests: browser suite for the new grid (7 screen sizes without scrolling, even axes, old-log carry-over with totals checked, CRP log, turning the phone, live recording / cursor / tap detail, English) + all earlier suites re-run.

## v1.6.4 — WiFi OBD2 (ELM327 WiFi) for testing, next to the Bluetooth search
- **Setup → "📡 ค้นหา WiFi OBD2" button beside "📶 ค้นหาบลูทูธ".** For WiFi ELM327 adapters (e.g. "WIFI SUPER OBD MINI V1.5"). Everything after the connection is the same as Bluetooth: same ELM327 driver, same LIVE values, same per-adapter memory, same automatic reconnect and gentle mode after drops.
- **How it works:** the phone joins the adapter's own WiFi (open network, name like `WiFi_OBDII` / `OBDII` / `V-LINK`), the app opens a TCP connection to the adapter (usually `192.168.0.10`, port `35000`). The search checks the gateway of the WiFi the phone is on plus the usual adapter addresses and shows the ones that answer an `ATI`. If the phone is not on the adapter's WiFi, the nearby WiFi names are listed (needs the Location permission) and Android 10+ can join one from inside the app (the system asks to confirm); on older Android the app opens the WiFi settings. "ใส่ IP เอง" accepts any `IP:port`.
- **Native side (Android):** new bridge calls `wifiSearch`, `wifiJoin`, `openWifiSettings`, `tcpOpen`, `tcpWrite`, `tcpClose` (events `wifi-search`, `wifi-join`, `tcp-open`, `tcp-data`, `tcp-lost`); sockets are bound to the WiFi network so the adapter still works while the phone has mobile data and the adapter's WiFi has no internet. New permissions: ACCESS_WIFI_STATE, CHANGE_WIFI_STATE, ACCESS_NETWORK_STATE, CHANGE_NETWORK_STATE.
- **Browser version:** the button says it works only in the Android app (no raw TCP in a browser).
- Tests: browser suite with a simulated native bridge (button placement, WiFi off, joining open and secured networks, password dialog, failed join, manual IP incl. bad input and default port, TCP failure, link drop → automatic reconnect, English texts, no-bridge message, Bluetooth path unchanged) + all earlier suites re-run. **Not verified on a real phone / adapter** — the Java side is only compile-checked by the CI build; whether a given adapter and phone behave as described (WiFi without internet, the system prompts) has to be confirmed by trying it.

## v1.6.3 — Honda motorcycles on CAN and KWP (standard OBD-II) are recognised as motorcycles
- **What was missing:** a Honda bike on CAN (ISO 15765) or KWP2000 (ISO 14230) was read correctly, but the app treated it as a bike only if it sent a Honda VIN. Many bikes send none; the app then used the car logic (car dial scale, car Dash tiles, throttle not shown as 0–100 %).
- **HONDA-KLINE box = motorcycle on any bus:** the box is only ever plugged into a Honda bike, so when it talks CAN or KWP to the bike (not the Honda tables) it is now treated as a motorcycle too. Same result as before for the Honda tables.
- **Setup → รถ → "ชนิดรถ" (อัตโนมัติ / มอเตอร์ไซค์ / รถยนต์):** for other adapters (ELM327, KONNWEI) when the app cannot tell. Default is automatic (VIN or the box decide). "มอเตอร์ไซค์" gives the bike treatment (throttle 0–100 % learning, motorcycle Dash tiles, per-bike profile); "รถยนต์" forces the car logic. Takes effect at the next connection.
- **Bike without ECU id / VIN:** its settings (gears, dial, tank …) are remembered per adapter (`DEV:<adapter name>`), like the VIN / ECU id profiles.
- **Bug fixed:** the first motorcycle connected after a car no longer inherits the car's generic dial scale and redline (it starts with the neutral bike profile: dial 12000 rpm that widens by itself, no redline).
- Tests: node (bridge flag per adapter / bus) + browser suite for CAN / KWP bikes (auto → car, forced bike, box on CAN and on KWP, forced car, Honda VIN, throttle 0 % on a forced bike, neutral first bike after a car) and the earlier suites re-run. **Not verified on a real bike** — whether a given bike answers standard OBD-II at all depends on the model and the cable.

## v1.6.2 — faster, more real-time values on K-line cars (one value per request)
- **Why K-line cars were slow:** ISO 9141 / KWP / J1850 cars (and gentle mode) answer one value per request, about 6–10 requests per second at best. The old order spent most of them on a long rotation: throttle and speed were read only 1 cycle in 4 (≈ 1 per second), temperatures and MAP almost never.
- **New order:** **RPM and throttle in every cycle.** The other slots go to the value that is most overdue for its own refresh rate — the AFR source first, then speed, MAP / load / airflow, ignition and the Dash tiles; temperatures, battery, trims and the rest only now and then (never starved). The cycle is about 320 ms on a 100 ms/request link and shorter on a faster one (RPM + throttle + up to 4 more values).
- **Fresher on screen:** RPM is asked **last** in every cycle and throttle just before it, so when the cycle ends and the screen updates they are one request old instead of a whole cycle (also on the Honda bridge, one value per request).
- **Log page:** a "LIVE: x.x รอบ/วินาที · คำสั่งละ nn ms · …" line every 15 s shows the real speed of the adapter and the car (send it when something is still slow).
- Simulator numbers (K-line car, 100 ms per request, **not a real car**): throttle refresh 1.0 → 3.1 per second; RPM 3.2 → 3.1 per second; RPM age on screen 206 → 0 ms and throttle age 427 → 101 ms; speed 1.2 → 1.2 per second, AFR source 3.2 → 1.4 per second, MAP 0.2 → 0.5 per second (the AFR source gives up cycles to the throttle). At 150 ms per request the cycle goes from 2.1 to 2.5 per second. CAN adapters (several values per request) are unchanged.
- The speed of a K-line link is set by the car's ECU and the adapter (ELM327 asks one value at a time); this version spends the requests where they show — it cannot make the ECU answer faster. **Not verified on a real car.**
- Tests: node (order of requests inside a cycle, throttle every cycle, AFR/speed shares, slow-link cycle length, LIVE line) + the browser suites re-run unchanged.

## v1.6.1 — update test release
- No functional change: the version number only, to test the in-app update (v1.6.0 → v1.6.1, Setup → ตรวจสอบอัปเดต → อัปเดตเลย). The APK keeps the same package name and signing key, and its version code (10601) is higher than v1.6.0's (10600), so Android installs it over the old one with settings and licence kept.

## v1.6.0 — Setup → updates: the project address and links are no longer shown
- **Removed from Setup → "เวอร์ชันและอัปเดต":** the "ที่อยู่โปรเจกต์ GitHub" field. The section now shows only the installed version, the latest version, "ตรวจสอบอัปเดต" and "อัปเดตเลย". The update check itself is unchanged (the source is built into the app), and it still runs once a day after the licence is OK.
- **No address or link in any message:** the "no release in this project" message is now "ยังไม่มีข้อมูลเวอร์ชันล่าสุด"; network errors show only a short text (`HTTP nnn`, "เชื่อมต่อไม่ได้", "ดาวน์โหลดไม่สำเร็จ") instead of the raw error (which can contain a host name); when a new version has no APK file the project page is no longer opened as a fallback — the button stays hidden and the message says the file is not ready.
- **Saved settings:** the old stored project address (`updRepo`, `updRepoV`) is deleted from the phone's settings on first start.
- **Not a privacy measure for the repository itself:** the address is still inside the app code and the repository is still public; this only keeps it off the customer's screen. Making the repo private would stop the in-app update check (a private repo needs a login token).
- Tests: browser suite for the update section (no field, no address/`http`/GitHub text anywhere in Setup in every state: new version, 404, 500, no network, release without APK, install error), the node suite and the v1.5.7–v1.5.10 browser suites re-run unchanged.

## v1.5.10 — less lag: faster refresh of the live values
- **CAN / ELM327 / KONNWEI adapters:** a fast cycle is now **one** request carrying RPM, speed, throttle, MAP and lambda (up to 6 values per request); the slow values (coolant, intake temp, battery, fuel trim …) ride in a second request only every 2nd–4th cycle, depending on how fast the adapter answers (before: every cycle was 2 requests). Gentle mode (for fragile adapters) keeps the old, longer cycle.
- **Honda bridge, current firmware (one value per request):** the cycle is cut to 3–4 requests chosen from the adapter's response time; RPM and throttle every cycle, speed every 2nd cycle, the rest rotate.
- **Honda bridge with the multi-PID firmware:** the 4 fast values every cycle in 1–2 requests; slow values every 2nd–4th cycle.
- Simulator numbers (fixed 40 ms per request, **not a real adapter**): CAN 8.4 → 16.6 cycles/s at 40 ms, 6.2 → 9.2 at 80 ms; Honda bridge, one value per request: RPM/throttle 5.0 → 6.4 per second; Honda bridge, multi-value firmware: 12.4 → 16.6 per second. On a real adapter the gain depends on its response time and the bike/car ECU — **not verified on a real vehicle**. The big gain on a Honda needs the bridge firmware with multi-PID (`honda-bridge.bin`) flashed.
- Tests: node (requests per cycle and PIDs per cycle for CAN, Honda single/multi, gentle mode) + the browser suites from v1.5.7–v1.5.9 re-run unchanged.

## v1.5.9 — throttle starts at 0 %, faster Honda bridge readings
- **Throttle (TPS) 0–100 %:** the ECU reports the sensor itself (closed throttle ≈ 10–12 %). The app now learns the closed position — the lowest value that stays steady for 8 samples (jitter and one-sample glitches are ignored, a part-throttle hold never lowers it) — and shows **0.0 % with the throttle closed**, 100 % at full throttle, linear in between. Dash value, bar, AFR-log throttle columns and the logs all use the corrected value (`TPSraw` keeps the raw one).
- **Setup → TPS:** "ตั้ง 0% ตอนนี้" / "ตั้ง 100% ตอนนี้ (บิดสุด)" / "ล้างค่า TPS", with the raw value shown. The default 100 % point is raw 100 %; set it with the button if the bike's raw value at full throttle is lower. The calibration is kept per bike (same ECU-ID profile as v1.5.8). Cars keep their own throttle values.
- **Honda bridge, current firmware (one value per request):** RPM, throttle, MAP and speed are read in **every** cycle (before, throttle/speed took turns with other values); temperatures, injector, O2 and battery rotate in the remaining 1–2 slots.
- **Honda bridge, combined requests:** at connection the app asks `010C11`; a bridge that answers both values in one line is switched to combined mode automatically (all values in 1–2 requests per cycle instead of 5–6). The bridge firmware needs a small change for that (answer every PID of the request, up to 6) — until it is flashed nothing changes for the user.
- Tests: node (per-cycle PIDs, request count, multi-value bridge detection) + browser (zero learned from the live stream, steady/jitter/glitch rules, per-bike restore, manual buttons, cars untouched). **Not verified on a real bike.**

## v1.5.8 — no model picker: the app sets itself up from the bike
- **Removed:** the "เลือกรุ่นรถ" list in Setup. The ECU does not report a model name (neither the Honda K-line table nor OBD-II Mode 09 carries one for these bikes), so the app works from what the bike does send: its ECU ID (or the VIN's first 8 characters).
- **Per-bike profile:** gears (0 = auto/CVT), dial scale, redline, tank, injector flow and gear ratios are remembered for each bike's ID. Change them once in Setup (or learn the ratios) and they come back by themselves on the next connection; a second bike has its own set. Whatever was set in earlier versions (including a model chosen from the old list) moves to the first bike that connects.
- **Bike not known yet:** neutral profile — no gear display (the app does not guess a gear it cannot know), dial 12000 rpm that **widens by itself** when the needle stays at the end of the scale (5 samples in a row, up to 16000, remembered for the bike), shift light off until a redline is set.
- **Built-in table:** `HP.KNOWN_IDS` in `src/vehicle.js` (`'ECU:<id>'` / `'VIN:<8 chars>'` → model preset id) is still empty — there is no verified ID→model list for Thai-market bikes (the HondaECU table lists flash part numbers, not the ID the ECU sends on the K-line). A listed bike gets the whole preset (gears, ratios, dial, redline, tank, injectors) on connect with nothing to set. Fill it from real bikes: Setup → the 🔎 line (and the log line "รหัสรถ:") shows the ID.
- Cars are unchanged (VIN → model, fuel type, hybrid). The model presets (`BIKES`) stay in the app as the table's targets.
- Tests: fresh install, values set once come back, second bike neutral and independent, built-in table, owner numbers outrank the table, carried-over entry loses to a later table entry, OBD-II bike by VIN, dial widening (spike and short touch ignored). **Not verified on a real bike.**

## v1.5.7 — motorcycle model chosen automatically on connect
- **What the bike tells us:** a Honda motorcycle ECU does not report its model name. What can be read is the ECU's own ID (the Honda K-line / HONDA-KLINE bridge `0904`) or, on an OBD-II bike, the VIN (first 8 characters). The app uses that ID as the bike's identity.
- **Remembered per bike:** choose the model in Setup once; the app binds it (and the gear ratios you learned) to that ECU ID / VIN. Next time the same bike connects, the model and ratios are set by themselves, a different bike gets its own entry, and a correction made later only changes that bike. Choices made while disconnected are not bound to any bike.
- **Never-seen bike:** keeps the model already selected (so nothing changes for a single-bike owner) and remembers it for this ID; if no model is selected, Setup says the model is not known yet and shows the ECU ID / VIN. A model adopted this way never overrides a built-in table entry added later.
- **Built-in table:** `HP.KNOWN_IDS` in `src/vehicle.js` (`'ECU:<id>'` or `'VIN:<8 chars>'` → model id) is empty on purpose — there is no verified ID→model list yet and a wrong guess would set the wrong gear/RPM scale. It is filled from real bikes: send the ID shown in Setup (🔎 line / log "รหัสรถ:") together with the model name.
- The Setup 🔎 line and the log show the detected ECU ID / VIN and how the model was decided (remembered / built-in table / last selection / unknown). Car detection and the restore of the bike after a car are unchanged.
- Tests (simulated bridge + OBD-II bike): unknown → pick → reconnect restores it, second bike adopts then is corrected independently, learned gear ratios follow the bike, built-in table beats an adopted binding, no binding while disconnected. **Not verified on a real bike.**

## v1.5.6 — clearing trouble codes (DTC)
- **Clear (service 04):** the ELM327 is given a long reply window (ST FF ≈ 1 s, adaptive timing off) for reading and clearing codes and returns to the quick live timing afterwards — clearing can keep the ECU busy longer than the short live timeouts allowed (v1.5.1 tuning). After the clear the app waits ~0.8 s and re-reads the codes.
- **Honest result:** instead of a bare "ลบไม่สำเร็จ" the app says what happened — ECU refused (negative response 22: switch the engine off, key ON), not supported, no answer, adapter silent — or, when the ECU confirmed the clear but the code is back at the next read, that the fault is probably still present (e.g. P0118 with an unplugged / shorted coolant sensor is re-set at once). The raw ELM answers go to the log ("ลบโค้ด: ECU ตอบ …", "DTC ที่ ECU ตอบ …").
- **Reading codes (03/07):** on CAN the count byte after the mode decides how many codes there are (frames padded with zeros no longer produce phantom codes such as P1800 next to the real one), and multi-frame answers (several codes) are joined instead of dropped.
- Tests: padded frame, multi-frame with four codes, clear with timing set/restored, refusal reasons (22 / 11 / no data), sticky fault, K-line timing; UI check with the simulator. **Not verified on a real ECU** — if a code still will not clear, please send the two log lines mentioned above.

## v1.5.5 — fixed update source, one Bluetooth button
- **Update source locked:** the "ที่อยู่โปรเจกต์ GitHub" field in Setup is read-only and always `preay25715-a11y/Jet_HONDA_APP`; whatever an older version stored there is overwritten. The update check and the daily quiet check always use it.
- **Setup → Bluetooth:** the separate "เชื่อม OBD-II (ELM327)" button was removed. OBD-II adapters (ELM327, KONNWEI, HONDA-KLINE bridge) are connected from "ค้นหาบลูทูธ" (same picker as before, lists every kind of device) or from the status chip at the top.

## v1.5.4 — portrait + landscape, AFR log axes follow the engine
- **Screen rotation:** the Android app is no longer locked to landscape (`fullSensor`: follows how the phone is held, all four directions). Setup → "การหมุนจอ" can pin it to landscape or portrait instead (applied immediately, remembered). In portrait the Dash scrolls vertically and all seven tabs (including Setup) stay on screen; layouts were checked at 360×740, 390×844, 768×1024 and landscape 844×390, 915×412, 1024×768 with no horizontal overflow. Not yet tried on a real phone.
- **AFR log axes:** the RPM rows now run from idle (about 7 % of the top, at least 600 rpm) to the redline of the chosen vehicle (90 % of the dial when no redline is set), closer together at low rpm, and the throttle columns run 0–100 %. They follow Setup / vehicle detection; each axis set keeps its own log. **Note:** the table from earlier versions (fixed 840–9,800 rpm × 0–72) is no longer shown — its data stays stored but is not migrated.
- **Removed:** the Smart Gauge status box in Setup (status / name / channel / firmware / K-line / sensors) and the orange explanation bar on the AFR log page. The O2-estimate caveat remains on the Dash label ("AFR (O2 ประมาณ)") and in this README.

## v1.5.3 — link stability, AFR from the O2 sensor, clone-tolerant start-up
- **Info box:** the ⚡ diagnostics line was removed from Settings → OBD-II.
- **AFR from the O2 sensor:** when the car has no wideband lambda (PID 24/34), AFR is estimated from the narrowband O2 voltage (PID 14, 0–1.275 V) with a voltage → AFR table (0.1 V→17.0 · 0.2→15.5 · 0.45→14.7 · 0.8→13.5 · 0.9→12.0, scaled by the stoichiometric ratio of the fuel) and averaged over ~0.8 s because the sensor flips fast. The Dash tile says "AFR (O2 ประมาณ)" and the AFR help text explains it. **Honest limit:** a narrowband sensor is only accurate close to 14.7 — treat the number as a rich/lean indicator, not a measurement. Not offered for diesel. Source selector in Setup: auto / wideband (24·34) / O2 (14) / commanded (44).
- **Blue ELM327 MINI and other clones — start-up:** short gaps between the AT commands (clones lose commands when Bluetooth outruns the bus side); if `ATSP0` gives up ("UNABLE TO CONNECT") the protocols 6 / 5 / 3 / 4 / 8 are tried one by one and each attempt is logged; the error text now includes what the adapter really answered (`ELM ตอบ: …`); a start-up line in the log shows adapter version, protocol, count digit and AT2.
- **Link drops:** the reason is logged (adapter closed the link / read error / BLE status N) and the app reconnects by itself (5 tries). An adapter that dropped within the last 6 h is started in a gentler mode: level 1 = no count digit, no AT2; level 2 = one value per request with pauses and at most 2 requests per cycle. A user-initiated disconnect never reconnects. If the adapter is connected but nothing fresh arrives for 8 s, the old numbers are no longer shown as live.
- **Ideas ported from the JetSmartGaugeCAR firmware:** the protocol that worked last time is remembered per adapter and tried first (connects in about a second; a wrong memory falls back to the normal search); a PID the car never answers sits out for 30 cycles instead of costing a request slot every time; if a car answers only part of combined requests 6 times running, requests switch to one value each; CAN requests time out after 0.8 s (K-line 1.5 s, gentle modes 1.5 s) and K-line uses `ATST64` for slow ECUs; "not available" answers (all ones, e.g. 16383 rpm or lambda 1.99997) are dropped instead of shown; a pending request ends at once when the link is lost.
- **Not verified on real hardware.** Everything above is tested against the simulator only (FakeElm: multi-frame, protocol ladder, deaf/partial/junk PIDs, silent adapter, link loss, reconnect with escalating safe modes). The real cause of the blue adapter's drops is still unknown: after trying it, please send the log lines "OBD หลุดการเชื่อมต่อ — …", "อแดปเตอร์ … · โปรโตคอล …" and any "(ELM ตอบ: …)" text.

## v1.5.2 — update field
- The update field (Settings → อัปเดต) is pre-filled with `preay25715-a11y/Jet_HONDA_APP`. Whatever an older version had stored there (empty or mistyped) is replaced once on first launch; after that it can be edited. An empty field, or a pasted GitHub link, falls back to / is normalised to `owner/repo`. The once-a-day quiet update check therefore works out of the box.

## v1.5.1 — faster live data, KONNWEI adapters
- **Bug fixed — long CAN answers:** an ELM327 prints an answer longer than 7 bytes as a byte-count line plus numbered lines (`00B` / `0: …` / `1: …`). The driver dropped those lines, concluded the car "answered too few PIDs" and fell back to one PID per request (5–8x slower) on CAN cars. They are now joined into one message.
- **Response-count digit:** requests carry a trailing `1` (`010C0D111`), so the adapter returns as soon as the car has answered instead of waiting for its timeout. It is probed at connect time and dropped automatically (also in the middle of a session) if the adapter answers `?`. Not used with the HONDA-KLINE bridge.
- **Timing:** `ATAT2` (+ `ATST19` on CAN) is applied after the VIN is read, checked with real requests and reverted to `ATAT1`/`ATST32` when the adapter rejects it or the car stops answering. Live requests time out after 1.5 s instead of 2.5 s.
- **Rotating read queue:** RPM and AFR (PID 24/34, else 44) in every cycle; all other values rotate, so a cycle always takes the same time (the old "everything every 12th cycle" burst froze the display). The number of requests per cycle follows the adapter's measured speed. One-value-per-request cars: RPM + AFR every cycle, TPS / SPD alternate, the rest rotate.
- **KONNWEI KW902 / 903 / 905 / 906** (ELM327 v1.5 clones, some dual-mode BLE): the first `ATZ` is retried, unsupported tuning commands are tolerated, classic Bluetooth (SPP) is preferred for paired dual-mode adapters, and BLE connections ask for the high-priority connection interval. AFR works exactly as with any ELM327 (wideband lambda PID 24/34 or commanded lambda PID 44).
- **Info box (Settings → OBD-II):** measured refresh rate (cycles/s), one-value or multi-value mode, response-count and AT2 status, adapter id — handy for reporting results.
- Tests: multi-frame joining, count digit and its fallback (including mid-session), clone adapter profile, request budget per cycle (deterministic request counting, no timing), rotation coverage, Honda bridge untouched. Simulated benchmark (FakeElm with 30 ms bus + 40 ms ELM wait): CAN RPM/AFR 2.6 → 11 samples/s, worst cycle 1.06 s → 0.09 s; ISO/KWP at 90 ms/request: RPM 1.3 → 3.6, AFR 0.2 → 3.6 samples/s. **These are simulator numbers; not yet measured on a real adapter.**

## v1.5.0 — AFR over OBD-II, automatic Dash tiles, vehicle detection
- **AFR via OBD-II:** measured lambda (PID 24/34, second sensor 25/35) × the stoichiometric ratio of the fuel in use (petrol 14.7, diesel 14.5, LPG 15.5, CNG 17.2, ethanol 9.0 — from PID 51); if the car has no lambda PID, the ECU's commanded lambda (PID 44) is used and clearly labelled "ECU สั่ง" (a target, not a measurement). The source is shown on the AFR Log page and under the centre gauge. Same rule as the CAR gauge (PID 24, else 44).
- **Dash 6 tiles follow the car:** after connecting, only values the vehicle really reports are shown — petrol: coolant, oil/fuel trim, load, intake, battery, AFR; diesel: coolant, oil, load, EGT/rail pressure, battery, boost (ported from the CAR gauge `autoSlots()`). Battery voltage comes from the adapter (`ATRV`) when the car has no PID 42. Your own choice is remembered per profile (petrol / diesel / motorcycle); **Setup → "ช่องหน้าหลัก: ให้แอปเลือกอัตโนมัติ"** resets it. Tile picker lists the car's channels first and can use every OBD channel.
- **Vehicle detection:** reads the VIN (Mode 09) and ECU calibration id, decodes brand / country / model year (approx.) and, for Mazda Thailand, the model; fuel type (petrol/diesel/LPG/CNG/hybrid) from PID 51. A unique match sets scale, redline, tank automatically; otherwise the brand/fuel generic scale. Car catalogue (62 models: Toyota, Honda, Isuzu, Mitsubishi, Nissan, Mazda) taken from the CAR project. A model chosen by hand in Setup is not overridden.
- **Yamaha XMAX 300** 2017–2025 + Tech MAX / SP added to the model list (292 cc, 13 L / 13.2 L from 2023, CVT). Yamaha's ECU is neither OBD-II nor Honda K-line, so this only sets the model defaults (live values from the ECU are not available; GPS speed works). Redline is not published in the sources used, so no shift light is set (enter it in Setup).
- Tests: VIN (CAN multi-frame and ISO/KWP), EQR-only petrol, diesel keys; browser runs for petrol / EQR-only / diesel.

## v1.4.1
- **Shift light / redline:** the RPM arc turns red exactly from the redline of the selected bike (Setup → "รอบเรดไลน์"), and the RPM number blinks red from 95 % of the redline. Redline 0 = off (arc keeps the old colours).

## v1.4.0
- Data brought over from the user's own projects **JetOBD2HONDA** (Smart Gauge HONDA K-line + CAN) and **JetSmartGaugeCAR** (Smart Gauge CAR):
  - **HONDA-KLINE bridge** (ESP32 presenting itself as ELM327): recognised by name in the Bluetooth finder, protocol `H` detected (one PID per request, petrol), custom **PID D1 = injector pulse (ms)** read, Honda **blink-code DTCs** (`12-1`, `21-2` …) decoded from Mode 03/07 and cleared with Mode 04, shown with the Thai descriptions.
  - **Model data** for every Honda motorcycle from the gauge firmware: tank (L), redline (rpm), cylinders, injector flow (cc/min) and gearbox set → picking a model in Setup fills gauge scale, **gear ratios**, tank, injector flow and redline (all editable).
  - **Fuel rate / economy** derived from injector pulse × injector flow × injections (`FRATE` L/h, `KPL` km/L) when the bike has no fuel-rate PID.
  - New group **Honda cars (ELM327)** (City, Civic, Jazz, Brio, Mobilio, BR-V, HR-V, CR-V, Accord) with tank/redline from the CAR project; 36 more OBD-II fault codes with Thai text.
- Verified: table 0x11 layout in the app is identical to the bridge's (RPM, TPS, ECT, IAT, MAP, battery, speed, injector, ignition).
- Test: `HONDA-KLINE bridge tests passed` (node) + Playwright run with an emulated bridge.

## v1.3.3
- Version badge moved behind "By เปรียวจูนเนอร์".
