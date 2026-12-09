// Tes pembaca chat dengan contoh buatan (nama & isi fiktif). Jalankan: node test/run.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const K = require('../site/parser.js');
const Z = require('../site/zip.js');

const LRM = '‎', NNBSP = ' ';
let pass = 0;
function t(name, fn) { return Promise.resolve().then(fn).then(() => { pass++; console.log('ok  ', name); }, (e) => { console.error('FAIL', name, '\n', e); process.exitCode = 1; }); }

const androidEN = [
  `12/31/24, 9:00${NNBSP}PM - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.`,
  `12/31/24, 9:01${NNBSP}PM - Rina: Happy new year eve!! 🎉🎉`,
  `12/31/24, 9:02${NNBSP}PM - Dimas: wkwkwk same 😂`,
  `12/31/24, 9:02${NNBSP}PM - Dimas: <Media omitted>`,
  `12/31/24, 11:59${NNBSP}PM - Rina: this is a long message`,
  `that continues on a second line`,
  `1/1/25, 12:00${NNBSP}AM - Dimas: This message was deleted`,
  `1/1/25, 12:05${NNBSP}AM - Rina: otw sayang <This message was edited>`,
  `1/13/25, 7:30${NNBSP}AM - Dimas: makasih ya`,
].join('\n');

const androidID = [
  `31/12/24 21.00 - Pesan dan panggilan terenkripsi secara end-to-end. Tidak seorang pun di luar chat ini yang dapat membaca atau mendengarkannya.`,
  `31/12/24 21.01 - Rina: Selamat tahun baru!! 🎉`,
  `31/12/24 21.02 - Dimas: wkwk iya 😂😂`,
  `31/12/24 21.03 - Dimas: <Media tidak disertakan>`,
  `01/01/25 00.10 - Rina: Pesan ini telah dihapus`,
  `02/01/25 08.00 - Rina: kangen`,
  `02/01/25 08.01 - Budi: anjir`,
  `02/01/25 08.02 - Rina menambahkan Budi`,
].join('\n');

const iosID = [
  `[31/12/24 21.00.05] Kelompok Seru: ${LRM}Pesan dan panggilan terenkripsi secara end-to-end. Tidak seorang pun di luar chat ini yang dapat membacanya.`,
  `[31/12/24 21.00.06] Kelompok Seru: ${LRM}Rina membuat grup "Kelompok Seru"`,
  `[31/12/24 21.01.10] Rina: Halo semua 👋`,
  `[31/12/24 21.02.11] Dimas: ${LRM}gambar dihilangkan`,
  `[31/12/24 21.03.12] Sari: hahaha halo`,
  `[31/12/24 21.03.40] Sari: baris pertama`,
  `baris kedua`,
  `[01/01/25 07.00.00] Dimas: ${LRM}Pesan ini telah dihapus.`,
  `[01/01/25 07.05.00] Rina: ${LRM}Panggilan suara tak terjawab`,
].join('\n');

const iso = [
  `2025-03-05, 14:00 - Ana: hi`,
  `2025-03-06, 14:01 - Bo: hello`,
].join('\n');

(async () => {
  await t('android EN: urutan bulan/hari, AM/PM, sistem, media, hapus, multi-baris, edit', () => {
    const m = K.parse(androidEN);
    assert.strictEqual(m.length, 7);
    assert.deepStrictEqual([...new Set(m.map((x) => x.name))], ['Rina', 'Dimas']);
    assert.strictEqual(m.filter((x) => x.type === 'media').length, 1);
    assert.strictEqual(m.filter((x) => x.type === 'deleted').length, 1);
    const d0 = new Date(m[0].ts); assert.strictEqual(d0.getFullYear(), 2024); assert.strictEqual(d0.getMonth(), 11); assert.strictEqual(d0.getHours(), 21);
    const midnight = m.find((x) => x.type === 'deleted'); assert.strictEqual(new Date(midnight.ts).getHours(), 0);
    assert.ok(m.find((x) => x.body.includes('second line')));
    assert.strictEqual(m.find((x) => x.body.startsWith('otw')).body, 'otw sayang');
    const last = new Date(m[m.length - 1].ts); assert.strictEqual(last.getMonth(), 0); assert.strictEqual(last.getDate(), 13);
  });
  await t('android ID: tanggal/bulan, jam titik, pesan sistem tanpa nama', () => {
    const m = K.parse(androidID);
    assert.strictEqual(m.length, 6);
    assert.strictEqual(m.filter((x) => x.type === 'media').length, 1);
    assert.strictEqual(m.filter((x) => x.type === 'deleted').length, 1);
    const k = new Date(m.find((x) => x.body === 'kangen').ts); assert.strictEqual(k.getDate(), 2); assert.strictEqual(k.getMonth(), 0);
  });
  await t('iPhone ID: kurung siku, detik, sistem bertanda LRM, panggilan dibuang', () => {
    const m = K.parse(iosID);
    assert.deepStrictEqual([...new Set(m.map((x) => x.name))].sort(), ['Dimas', 'Rina', 'Sari']);
    assert.strictEqual(m.length, 5);
    assert.strictEqual(m.filter((x) => x.type === 'media').length, 1);
    assert.strictEqual(m.filter((x) => x.type === 'deleted').length, 1);
    assert.ok(m.some((x) => x.body === 'baris pertama\nbaris kedua'));
  });
  await t('tahun 4 digit di depan (ISO)', () => {
    const m = K.parse(iso);
    assert.strictEqual(m.length, 2);
    assert.strictEqual(new Date(m[1].ts).getDate(), 6);
  });
  await t('teks bukan chat -> kosong', () => {
    assert.deepStrictEqual(K.parse('halo ini bukan ekspor chat\nbaris lain'), []);
  });
  await t('statistik: hitungan, tertawa, emoji, fun, streak, balasan', () => {
    const s = K.stats(K.parse(androidEN));
    assert.strictEqual(s.total, 7);
    assert.strictEqual(s.people[0].msgs + s.people[1].msgs, 7);
    assert.strictEqual(s.laughs, 1);
    assert.strictEqual(s.emoji[0][0], '🎉'); assert.strictEqual(s.emoji[0][1], 2);
    assert.strictEqual(s.fun.otw, 1); assert.strictEqual(s.fun.sayang, 1); assert.strictEqual(s.fun.makasih, 1);
    assert.strictEqual(s.streak, 2);
    assert.strictEqual(s.media, 1); assert.strictEqual(s.deleted, 1);
    const dimas = s.people.find((p) => p.name === 'Dimas');
    assert.strictEqual(dimas.reply, 60000);
    assert.strictEqual(s.isGroup, false);
  });
  await t('judul chat dari nama file', () => {
    assert.strictEqual(K.chatTitle('WhatsApp Chat with Rina.txt'), 'Rina');
    assert.strictEqual(K.chatTitle('Chat WhatsApp dengan Geng Kos (2).txt'), 'Geng Kos');
    assert.strictEqual(K.chatTitle('WhatsApp Chat - Kelompok Seru.zip'), 'Kelompok Seru');
    assert.strictEqual(K.chatTitle('_chat.txt'), '');
  });
  await t('zip iPhone (deflate) -> _chat.txt', async () => {
    const buf = fs.readFileSync(path.join(__dirname, 'fixture-ios.zip'));
    assert.ok(Z.isZip(new Uint8Array(buf)));
    const f = await Z.extractChat(buf);
    assert.strictEqual(f.name, '_chat.txt');
    const m = K.parse(new TextDecoder().decode(f.bytes));
    assert.strictEqual(m.length, 5);
  });
  await t('performa: 200.000 pesan', () => {
    const lines = []; const names = ['Rina', 'Dimas', 'Sari'];
    let t0 = new Date(2024, 0, 1).getTime();
    for (let i = 0; i < 200000; i++) { t0 += 60000 * (1 + (i % 7)); const d = new Date(t0);
      lines.push(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)} ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')} - ${names[i % 3]}: pesan ke ${i} wkwk 😂`); }
    const s0 = Date.now(); const s = K.stats(K.parse(lines.join('\n'))); const ms = Date.now() - s0;
    assert.strictEqual(s.total, 200000);
    console.log('      200k pesan diproses dalam', ms, 'ms');
    assert.ok(ms < 8000);
  });
  console.log(`\n${pass} tes lulus`);
})();
