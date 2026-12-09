/* Kilas Chat: pembaca ekspor chat WhatsApp + penghitung statistik.
 * Semua berjalan di perangkat pengguna. Bisa dipakai di browser (window.Kilas) dan Node (module.exports). */
(function (root) {
  'use strict';

  const RE_IOS = /^\[(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\]\s(.*)$/;
  const RE_ANDROID = /^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\s*[-–]\s(.*)$/;
  const INVIS = /[‎‏‪-‮⁦-⁩﻿]/g;
  const SPACES = /[   ]/g;

  const MEDIA_RE = /^(<\s*(media omitted|media tidak disertakan|media dihilangkan|media disembunyikan)\s*>|(image|photo|video|audio|sticker|gif|document|contact card|gambar|foto|stiker|dokumen|kartu kontak|audio) (omitted|tidak disertakan|dihilangkan)|<(attached|terlampir|lampiran):|.+\.(jpe?g|png|webp|gif|mp4|3gp|opus|ogg|m4a|pdf|docx?|xlsx?|vcf) \((file attached|file terlampir|berkas terlampir)\)$)/i;
  const DELETED_RE = /^(this message was deleted|you deleted this message|pesan ini (telah |sudah )?dihapus|anda menghapus pesan ini|kamu menghapus pesan ini)\.?$/i;
  const EDITED_RE = /\s*<\s*(this message was edited|pesan ini diedit|pesan diedit|diedit)\s*>\s*$/i;
  const ENCRYPT_RE = /(end-to-end|ujung ke ujung|terenkripsi|encrypted)/i;
  const CALL_RE = /^(missed (voice|video) call|panggilan (suara|video) tak terjawab|voice call|video call|panggilan suara|panggilan video)\b/i;

  function clean(line) { return line.replace(INVIS, '').replace(SPACES, ' '); }

  /* ---------- parsing ---------- */
  function splitRaw(text) {
    const lines = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
    const raw = [];
    let cur = null;
    for (const orig of lines) {
      const line = clean(orig);
      const m = RE_IOS.exec(line) || RE_ANDROID.exec(line);
      if (m) {
        cur = { a: +m[1], b: +m[2], c: +m[3], al: m[1].length, h: +m[4], mi: +m[5], s: +(m[6] || 0),
                ap: (m[7] || '').toLowerCase(), rest: m[8], lrm: /:\s‎/.test(orig) };
        raw.push(cur);
      } else if (cur) {
        cur.rest += '\n' + line;
      }
    }
    return raw;
  }

  function detectOrder(raw) {
    if (raw[0].al === 4) return 'YMD';
    let dmy = false, mdy = false;
    for (const r of raw) { if (r.a > 12) dmy = true; if (r.b > 12) mdy = true; }
    if (dmy && !mdy) return 'DMY';
    if (mdy && !dmy) return 'MDY';
    // ambigu: pilih urutan yang paling jarang "mundur" waktunya
    const back = (o) => { let n = 0, p = 0; for (let i = 0; i < raw.length && i < 5000; i++) { const t = toTime(raw[i], o); if (t && t < p - 36e5) n++; if (t) p = t; } return n; };
    return back('MDY') < back('DMY') ? 'MDY' : 'DMY';
  }

  function toTime(r, order) {
    let y, mo, d;
    if (order === 'YMD') { y = r.a; mo = r.b; d = r.c; }
    else if (order === 'MDY') { mo = r.a; d = r.b; y = r.c; }
    else { d = r.a; mo = r.b; y = r.c; }
    if (y < 100) y += 2000;
    let h = r.h;
    if (r.ap) { if (r.ap[0] === 'p' && h < 12) h += 12; if (r.ap[0] === 'a' && h === 12) h = 0; }
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || r.mi > 59) return 0;
    return new Date(y, mo - 1, d, h, r.mi, r.s).getTime();
  }

  function parse(text) {
    const raw = splitRaw(text);
    if (!raw.length) return [];
    const order = detectOrder(raw);
    const msgs = [];
    for (const r of raw) {
      const ts = toTime(r, order);
      if (!ts) continue;
      const idx = r.rest.indexOf(': ');
      if (idx <= 0) continue;                     // pesan sistem (tanpa nama pengirim)
      const name = r.rest.slice(0, idx).trim();
      let body = r.rest.slice(idx + 2).trim().replace(EDITED_RE, '').trim();
      if (!name || name.length > 60 || /\n/.test(name)) continue;
      let type = 'text';
      if (MEDIA_RE.test(body)) type = 'media';
      else if (DELETED_RE.test(body)) type = 'deleted';
      else if (CALL_RE.test(body)) continue;
      else if (r.lrm) continue;                   // pesan sistem iOS (diawali tanda arah tersembunyi)
      else if (ENCRYPT_RE.test(body) && body.length < 260 && /(messages|pesan)/i.test(body)) continue;
      msgs.push({ ts, name, body, type });
    }
    msgs.sort((x, y) => x.ts - y.ts);
    return msgs;
  }

  /* ---------- statistik ---------- */
  const STOP = new Set(('yang di ke dari dan atau aku kamu gue gua gw lo lu loe elu ga gak nggak ngga engga enggak gk tdk tidak ya yaa iya iyaa yg aja ajaa udah udh sudah sih si kok deh dong itu ini juga tapi tp ada mau bisa lagi lg kalo kalau klo apa buat sama sm nya jadi jd kan kak kok tuh nih aja trs terus emang emg mah pun lah kah dah aj ok oke okay okey okee sip yuk ayo kita kami mereka dia dgn dengan untuk utk pada dalam akan masih belum blm baru cuma cm banget bgt pas gitu gini gimana gmn kenapa knp kapan mana siapa bukan bkn pake pakai sampe sampai karena karna krn soalnya biar the and you to is it that of in for on me my a an be are was so but not no yes yeah just have do can what this with your all get got im i\'m dont don\'t its it\'s https http www com media omitted tidak disertakan dihapus pesan message deleted').split(' '));
  const LAUGH_RE = /(w+k+w+k*|(?:wk){2,}|(?:ha){2,}h?|(?:he){2,}|(?:hi){2,}|(?:xi){2,}|awok\w*|kwkw\w*|\bakwk\w*|lol|lmao|wkwk)/i;
  const LAUGH_TOKEN = /^(w*k*w+k+[wk]*|(?:ha)+h?|(?:he)+|(?:hi)+|(?:xi)+|awok\w*|akwk\w*|kwk\w*|lol|lmao)$/i;
  const EMOJI_RE = /\p{Extended_Pictographic}/gu;
  const WORD_RE = /[\p{L}][\p{L}'’]*/gu;
  const FUN = [
    ['sayang', 'kata sayang', /\b(sayang|syg|sayangku|love|luv|cinta|beb|bebeb)\b/i],
    ['kangen', 'kangen', /\b(kangen|kgn|miss you|missyou|rindu)\b/i],
    ['maaf', 'minta maaf', /\b(maaf|maap|sorry|sori|sorri|mf)\b/i],
    ['makasih', 'makasih', /\b(makasih|makasi|mksh|thanks|thank you|thx|tq|terima kasih|trims)\b/i],
    ['otw', '"otw"', /\botw\b/i],
    ['anjir', 'kata "anjir" dkk', /\b(anjir|anjay|anjr|njir|anjrit|anjim)\b/i],
    ['tanya', 'pertanyaan', /\?\s*$/],
  ];

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const top = (obj, n) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);

  function stats(msgs) {
    if (!msgs.length) return null;
    const P = {};
    const person = (n) => P[n] || (P[n] = { name: n, msgs: 0, words: 0, chars: 0, media: 0, deleted: 0, starts: 0, night: 0, laughs: 0, replies: [], emoji: {}, wordc: {}, fun: {}, longest: 0 });
    const hours = new Array(24).fill(0), week = new Array(7).fill(0), days = {}, emoji = {}, words = {}, fun = {};
    let laughs = 0, media = 0, deleted = 0, prev = null;

    for (const m of msgs) {
      const p = person(m.name);
      p.msgs++;
      const d = new Date(m.ts);
      hours[d.getHours()]++; week[d.getDay()]++;
      const dk = dayKey(m.ts); days[dk] = (days[dk] || 0) + 1;
      if (d.getHours() < 4) p.night++;
      const gap = prev ? m.ts - prev.ts : Infinity;
      if (gap >= 6 * 36e5) p.starts++;
      if (prev && prev.name !== m.name && gap <= 12 * 36e5) p.replies.push(gap);
      prev = m;
      if (m.type === 'media') { p.media++; media++; continue; }
      if (m.type === 'deleted') { p.deleted++; deleted++; continue; }
      const b = m.body;
      p.chars += b.length; if (b.length > p.longest) p.longest = b.length;
      if (LAUGH_RE.test(b)) { p.laughs++; laughs++; }
      for (const e of b.match(EMOJI_RE) || []) { emoji[e] = (emoji[e] || 0) + 1; p.emoji[e] = (p.emoji[e] || 0) + 1; }
      for (const [k, , re] of FUN) if (re.test(b)) { fun[k] = (fun[k] || 0) + 1; p.fun[k] = (p.fun[k] || 0) + 1; }
      if (/https?:\/\//i.test(b) && b.split(/\s+/).length < 3) continue;
      for (let w of b.toLowerCase().match(WORD_RE) || []) {
        p.words++;
        w = w.replace(/[’']/g, '');
        if (w.length < 3 || STOP.has(w) || LAUGH_TOKEN.test(w)) continue;
        words[w] = (words[w] || 0) + 1; p.wordc[w] = (p.wordc[w] || 0) + 1;
      }
    }

    const people = Object.values(P).filter((p) => p.msgs >= 1).sort((a, b) => b.msgs - a.msgs);
    for (const p of people) {
      p.reply = median(p.replies); delete p.replies;
      p.topEmoji = top(p.emoji, 1)[0] || null;
      // kata khas: sering dipakai orang ini dan relatif jarang dipakai yang lain
      let best = null, score = 0;
      for (const [w, c] of Object.entries(p.wordc)) {
        if (c < 3) continue;
        const s = c * (c / words[w]);
        if (s > score) { score = s; best = [w, c]; }
      }
      p.signature = best;
      delete p.wordc; delete p.emoji;
    }

    const dayList = Object.keys(days).sort();
    let streak = 1, run = 1, streakEnd = dayList[0];
    for (let i = 1; i < dayList.length; i++) {
      const diff = Math.round((new Date(dayList[i] + 'T12:00') - new Date(dayList[i - 1] + 'T12:00')) / 864e5);
      run = diff === 1 ? run + 1 : 1;
      if (run > streak) { streak = run; streakEnd = dayList[i]; }
    }
    const busiestDay = top(days, 1)[0];
    const first = msgs[0].ts, last = msgs[msgs.length - 1].ts;
    const span = Math.max(1, Math.round((new Date(dayKey(last) + 'T12:00') - new Date(dayKey(first) + 'T12:00')) / 864e5) + 1);
    const peakHour = hours.indexOf(Math.max(...hours));

    return {
      total: msgs.length, first, last, span, activeDays: dayList.length,
      perDay: msgs.length / dayList.length,
      people, isGroup: people.length > 2,
      hours, week, peakHour, peakWeekday: week.indexOf(Math.max(...week)),
      busiestDay: busiestDay ? { day: busiestDay[0], count: busiestDay[1] } : null,
      streak, streakEnd,
      emoji: top(emoji, 5), words: top(words, 10), fun, laughs, media, deleted,
    };
  }

  /* ---------- nama chat dari nama file ---------- */
  function chatTitle(filename) {
    const f = String(filename || '').replace(/\.(txt|zip)$/i, '');
    const m = f.match(/(?:WhatsApp Chat with|WhatsApp Chat -|Chat WhatsApp dengan|Chat WhatsApp -|Obrolan WhatsApp dengan)\s*(.+)$/i);
    const t = (m ? m[1] : '').replace(/\s*\(\d+\)$/, '').trim();
    return t && !/^_?chat$/i.test(t) ? t : '';
  }

  const api = { parse, stats, chatTitle, _detectOrder: detectOrder, _splitRaw: splitRaw };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kilas = api;
})(typeof self !== 'undefined' ? self : this);
