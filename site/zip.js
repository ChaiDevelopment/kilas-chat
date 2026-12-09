/* Pembaca ZIP mini: hanya untuk mengambil file teks chat dari ekspor WhatsApp (iPhone mengekspor .zip).
 * Mendukung metode simpan (0) dan deflate (8) via DecompressionStream bawaan browser. */
(function (root) {
  'use strict';
  async function inflateRaw(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  function isZip(u8) { return u8.length > 4 && u8[0] === 0x50 && u8[1] === 0x4b && u8[2] === 0x03 && u8[3] === 0x04; }

  /** Kembalikan {name, bytes} file .txt chat terbaik di dalam zip, atau null. */
  async function extractChat(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('zip-rusak');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const entries = [];
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), usize = dv.getUint32(off + 24, true);
      const nlen = dv.getUint16(off + 28, true), xlen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true);
      const local = dv.getUint32(off + 42, true);
      const name = dec.decode(u8.subarray(off + 46, off + 46 + nlen));
      entries.push({ name, method, csize, usize, local });
      off += 46 + nlen + xlen + clen;
    }
    const txt = entries.filter((e) => /\.txt$/i.test(e.name) && !/(^|\/)__MACOSX\//.test(e.name));
    if (!txt.length) return null;
    const pick = txt.find((e) => /_chat\.txt$/i.test(e.name)) || txt.sort((a, b) => b.usize - a.usize)[0];
    const l = pick.local;
    const start = l + 30 + dv.getUint16(l + 26, true) + dv.getUint16(l + 28, true);
    const data = u8.subarray(start, start + pick.csize);
    let bytes;
    if (pick.method === 0) bytes = data;
    else if (pick.method === 8) bytes = await inflateRaw(data);
    else throw new Error('zip-metode');
    return { name: pick.name.split('/').pop(), bytes };
  }
  const api = { isZip, extractChat };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KilasZip = api;
})(typeof self !== 'undefined' ? self : this);
