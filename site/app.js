/* Kilas Chat: tampilan. Semua diproses di perangkat; tidak ada data yang dikirim. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const fmt = (n) => Math.round(n).toLocaleString('id-ID');
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const fdate = (t) => { const d = new Date(t); return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); };
  const fday = (k) => { const [y, m, d] = k.split('-').map(Number); return HARI[new Date(y, m - 1, d).getDay()] + ', ' + d + ' ' + BULAN[m - 1] + ' ' + y; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = (n, max = 18) => (n.length > max ? n.slice(0, max - 1) + '…' : n);
  function dur(ms) {
    if (ms == null) return '-';
    const m = Math.round(ms / 60000);
    if (m < 1) return 'kurang dari 1 menit';
    if (m < 60) return m + ' menit';
    const h = Math.floor(m / 60), r = m % 60;
    return h + ' jam' + (r ? ' ' + r + ' menit' : '');
  }
  const hourLabel = (h) => h < 4 ? 'Kalian anak begadang 🌙' : h < 10 ? 'Kalian tim bangun pagi ☀️' : h < 15 ? 'Kalian rame pas jam istirahat 🍱' : h < 19 ? 'Kalian rame pas sore-sore ☕' : 'Kalian rame pas malam 🌃';

  /* ---------- baca file ---------- */
  const err = (msg) => { const e = $('#err'); e.textContent = msg; e.hidden = !msg; if (msg) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const tick = () => new Promise((r) => setTimeout(r, 30));

  async function handleFile(file) {
    err('');
    $('#loading').hidden = false;
    await tick();
    try {
      const buf = await file.arrayBuffer();
      let bytes = new Uint8Array(buf);
      if (KilasZip.isZip(bytes)) {
        if (typeof DecompressionStream === 'undefined') throw new Error('Browser ini belum bisa membuka ZIP. Coba update browser, atau ekstrak dulu lalu pilih file _chat.txt di dalamnya.');
        const f = await KilasZip.extractChat(buf);
        if (!f) throw new Error('Di dalam ZIP ini tidak ada file chat (.txt). Pastikan itu file dari "Ekspor chat" WhatsApp.');
        bytes = f.bytes;
      }
      const text = new TextDecoder('utf-8').decode(bytes);
      await tick();
      const msgs = Kilas.parse(text);
      if (msgs.length < 10) throw new Error(msgs.length ? 'Chatnya masih sedikit banget (' + msgs.length + ' pesan). Coba chat yang lebih rame ya 😄' : 'File ini sepertinya bukan ekspor chat WhatsApp. Coba ikuti langkah "Cara ambil file chat" di bawah.');
      const s = Kilas.stats(msgs);
      const title = Kilas.chatTitle(file.name) || (s.isGroup ? 'Grup kalian' : s.people.map((p) => p.name).join(' & '));
      startStory(s, title);
    } catch (e) {
      err(e && e.message && !/^zip-/.test(e.message) ? e.message : 'File ini tidak bisa dibaca. Coba ekspor ulang chat-nya dengan pilihan "Tanpa media".');
    } finally {
      $('#loading').hidden = true;
    }
  }

  $('#file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) handleFile(f); e.target.value = ''; });
  $('#demo').addEventListener('click', () => handleFile(new File([demoChat()], 'WhatsApp Chat with Contoh Rina & Dimas.txt', { type: 'text/plain' })));
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('ol[data-os]').forEach((o) => (o.hidden = o.dataset.os !== b.dataset.os));
  }));
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) document.querySelector('.tabs button[data-os=ios]').click();

  /* ---------- slide ---------- */
  function rankHTML(rows, valueFn, labelFn) {
    const max = Math.max(...rows.map(valueFn)) || 1;
    return '<div class="rank">' + rows.map((p) => `<div class="r"><span>${esc(short(p.name, 22))}</span><span>${labelFn(p)}</span><div class="bar"><i style="width:${(valueFn(p) / max) * 100}%"></i></div></div>`).join('') + '</div>';
  }

  function buildSlides(s, title) {
    const P = s.people, top5 = P.slice(0, 5), kita = s.isGroup ? 'grup ini' : 'kalian';
    const Kita = kita[0].toUpperCase() + kita.slice(1);
    const rankRows = (rows, valueFn, labelFn) => { const max = Math.max(...rows.map(valueFn)) || 1; return rows.map((p) => ({ name: short(p.name, 18), label: labelFn(p), ratio: valueFn(p) / max })); };
    const hh = (h) => String(h).padStart(2, '0');
    const out = [];
    out.push({ bg: 'bg0', html: `<p class="kick">Kilas Chat</p><h2>${esc(title)}</h2><p>${fdate(s.first)} – ${fdate(s.last)}</p><p style="margin-top:22px;opacity:.75">Ketuk untuk lanjut 👉</p>`,
      card: { kick: 'Rekap chat', h2: title, sub: fdate(s.first) + ' – ' + fdate(s.last) } });
    out.push({ bg: 'bg1', html: `<p class="kick">Total</p><div class="mega">${fmt(s.total)}</div><h2>pesan terkirim</h2><p>Dalam ${fmt(s.span)} hari, ${kita} ngobrol di <b>${fmt(s.activeDays)} hari</b> berbeda. Rata-rata ${fmt(s.perDay)} pesan per hari aktif.</p>`,
      card: { kick: 'Total', mega: fmt(s.total), h2: 'pesan terkirim', sub: `Dalam ${fmt(s.span)} hari, ${kita} ngobrol di ${fmt(s.activeDays)} hari berbeda.` } });
    const tot = P.reduce((a, p) => a + p.msgs, 0);
    out.push({ bg: 'bg6', html: `<p class="kick">Si paling bawel</p><h2>${esc(short(P[0].name, 24))} 🏆</h2><p>${Math.round((P[0].msgs / tot) * 100)}% dari semua pesan datang dari dia.</p>` + rankHTML(top5, (p) => p.msgs, (p) => fmt(p.msgs)),
      card: { kick: 'Si paling bawel', h2: short(P[0].name, 24) + ' 🏆', sub: Math.round((P[0].msgs / tot) * 100) + '% dari semua pesan datang dari dia.', rank: rankRows(top5, (p) => p.msgs, (p) => fmt(p.msgs)) } });
    out.push({ bg: 'bg3', html: `<p class="kick">Jam paling rame</p><h2>Jam ${hh(s.peakHour)}.00–${hh((s.peakHour + 1) % 24)}.00</h2><p>${hourLabel(s.peakHour)}</p><div class="hours">${s.hours.map((v, i) => `<i class="${i === s.peakHour ? 'pk' : ''}" style="height:${(v / Math.max(...s.hours)) * 100}%"></i>`).join('')}</div><div class="hlabels"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>`,
      card: { kick: 'Jam paling rame', h2: `Jam ${hh(s.peakHour)}.00–${hh((s.peakHour + 1) % 24)}.00`, sub: hourLabel(s.peakHour), hours: s.hours, peak: s.peakHour } });
    if (s.busiestDay) out.push({ bg: 'bg7', html: `<p class="kick">Hari paling heboh</p><h2>${fday(s.busiestDay.day)}</h2><div class="mega">${fmt(s.busiestDay.count)}</div><p>pesan dalam sehari. Ada apa nih hari itu? 👀</p><p>Hari favorit ngobrol: <b>${HARI[s.peakWeekday]}</b>.</p>`,
      card: { kick: 'Hari paling heboh', h2: fday(s.busiestDay.day), mega: fmt(s.busiestDay.count), megaAfter: true, sub: 'pesan dalam sehari. Ada apa nih hari itu? 👀', sub2: 'Hari favorit ngobrol: ' + HARI[s.peakWeekday] } });
    if (s.streak > 1) out.push({ bg: 'bg4', html: `<p class="kick">Streak terpanjang</p><div class="mega">${fmt(s.streak)} 🔥</div><h2>hari berturut-turut</h2><p>${Kita} nggak pernah absen chat selama ${fmt(s.streak)} hari, sampai ${fday(s.streakEnd)}.</p>`,
      card: { kick: 'Streak terpanjang', mega: fmt(s.streak) + ' 🔥', h2: 'hari berturut-turut', sub: `${Kita} nggak pernah absen chat selama ${fmt(s.streak)} hari, sampai ${fday(s.streakEnd)}.` } });
    const rep = P.filter((p) => p.reply != null && p.msgs >= 5).sort((a, b) => a.reply - b.reply);
    if (rep.length >= 2) {
      const slow = rep[rep.length - 1];
      out.push({ bg: 'bg5', html: `<p class="kick">Si paling fast respon</p><h2>${esc(short(rep[0].name, 24))} ⚡</h2><p>Biasanya bales dalam <b>${dur(rep[0].reply)}</b>.</p>` + rankHTML(rep.slice(0, 5), (p) => 1 / Math.max(p.reply, 1000), (p) => dur(p.reply)) + `<p style="margin-top:14px">Si paling santai: <b>${esc(short(slow.name))}</b> (${dur(slow.reply)}) 🐢</p>`,
        card: { kick: 'Si paling fast respon', h2: short(rep[0].name, 24) + ' ⚡', sub: 'Biasanya bales dalam ' + dur(rep[0].reply) + '.', rank: rankRows(rep.slice(0, 5), (p) => 1 / Math.max(p.reply, 1000), (p) => dur(p.reply)), foot: `Si paling santai: ${short(slow.name)} (${dur(slow.reply)}) 🐢` } });
    }
    const st = P.slice().sort((a, b) => b.starts - a.starts);
    if (st[0].starts > 0) out.push({ bg: 'bg2', html: `<p class="kick">Si pembuka obrolan</p><h2>${esc(short(st[0].name, 24))} 👋</h2><p>Paling sering memulai obrolan lagi setelah sepi lebih dari 6 jam.</p>` + rankHTML(st.slice(0, 5), (p) => p.starts, (p) => fmt(p.starts) + '×'),
      card: { kick: 'Si pembuka obrolan', h2: short(st[0].name, 24) + ' 👋', sub: 'Paling sering memulai obrolan lagi setelah sepi lebih dari 6 jam.', rank: rankRows(st.slice(0, 5), (p) => p.starts, (p) => fmt(p.starts) + '×') } });
    const nt = P.slice().sort((a, b) => b.night - a.night);
    if (nt[0].night >= 3) out.push({ bg: 'bg3', html: `<p class="kick">Si tukang begadang</p><h2>${esc(short(nt[0].name, 24))} 🦉</h2><p>Paling sering nge-chat jam 00.00–04.00: <b>${fmt(nt[0].night)} pesan</b>.</p>` + rankHTML(nt.slice(0, 5).filter((p) => p.night), (p) => p.night, (p) => fmt(p.night)),
      card: { kick: 'Si tukang begadang', h2: short(nt[0].name, 24) + ' 🦉', sub: `Paling sering nge-chat jam 00.00–04.00: ${fmt(nt[0].night)} pesan.`, rank: rankRows(nt.slice(0, 5).filter((p) => p.night), (p) => p.night, (p) => fmt(p.night)) } });
    if (s.emoji.length) {
      const per = top5.filter((p) => p.topEmoji).slice(0, 4).map((p) => `${short(p.name, 14)}: ${p.topEmoji[0]}`).join(' · ');
      out.push({ bg: 'bg1', html: `<p class="kick">Emoji andalan</p><div class="emojis">${s.emoji.map(([e, c]) => `<span>${e}<small>${fmt(c)}×</small></span>`).join('')}</div><p>${esc(per)}</p>`,
        card: { kick: 'Emoji andalan', emojis: s.emoji.map(([e, c]) => [e, fmt(c) + '×']), foot: per } });
    }
    if (s.words.length) {
      const sig = top5.filter((p) => p.signature).slice(0, 4);
      out.push({ bg: 'bg7', html: `<p class="kick">Kata yang paling sering</p><div class="chips">${s.words.slice(0, 8).map(([w, c]) => `<span>${esc(w)} · ${fmt(c)}</span>`).join('')}</div>` + (sig.length ? `<p style="margin-top:12px"><b>Kata khas masing-masing:</b></p><div class="list">${sig.map((p) => `<div><span>${esc(short(p.name, 16))}</span><span>"${esc(p.signature[0])}"</span></div>`).join('')}</div>` : ''),
        card: { kick: 'Kata yang paling sering', chips: s.words.slice(0, 8).map(([w, c]) => w + ' · ' + fmt(c)), listTitle: sig.length ? 'Kata khas masing-masing:' : '', list: sig.map((p) => [short(p.name, 16), '"' + p.signature[0] + '"']) } });
    }
    if (s.laughs > 0) {
      const lg = P.slice().sort((a, b) => b.laughs - a.laughs);
      out.push({ bg: 'bg4', html: `<p class="kick">Meter ketawa</p><div class="mega">${fmt(s.laughs)}</div><h2>pesan berisi wkwk/haha 😂</h2><p>Paling receh: <b>${esc(short(lg[0].name, 20))}</b> (${fmt(lg[0].laughs)}×).</p>`,
        card: { kick: 'Meter ketawa', mega: fmt(s.laughs), h2: 'pesan berisi wkwk/haha 😂', sub: `Paling receh: ${short(lg[0].name, 20)} (${fmt(lg[0].laughs)}×).` } });
    }
    const FUNL = { sayang: 'Kata sayang/love 💕', kangen: 'Bilang kangen 🥺', maaf: 'Minta maaf 🙏', makasih: 'Bilang makasih 🙌', otw: '"OTW" 🏃', anjir: '"Anjir" dkk 🤯', tanya: 'Pertanyaan ❓' };
    const rows = Object.entries(s.fun).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => [FUNL[k], fmt(c) + '×']);
    if (s.media) rows.push(['Foto, video & stiker 📸', fmt(s.media)]);
    if (s.deleted) rows.push(['Pesan yang ditarik 👀', fmt(s.deleted)]);
    if (rows.length) out.push({ bg: 'bg6', html: `<p class="kick">Fakta random</p><h2>Diam-diam ${kita}…</h2><div class="list">${rows.map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join('')}</div>`,
      card: { kick: 'Fakta random', h2: `Diam-diam ${kita}…`, list: rows } });
    out.push({ bg: 'bg0', final: true, html: `<div class="final" style="display:flex;flex-direction:column"><p class="kick">Selesai! Pilih kartu buat di-share</p><img id="cardimg" alt="Kartu Kilas Chat yang dipilih"><div class="thumbs act" id="thumbs" role="listbox" aria-label="Pilih kartu"></div><div class="acts act"><button class="btn" id="shareCard" type="button">📤 Bagikan kartu ini</button><button class="btn ghost" id="saveCard" type="button">⬇️ Simpan gambar</button><button class="btn ghost" id="again" type="button">🔁 Lihat lagi</button><button class="btn ghost" id="other" type="button">📂 Coba chat lain</button><button class="btn ghost" id="copyLink" type="button">🔗 Salin link</button></div><p class="hint">💡 Mau link-nya bisa dipencet di IG Story? Pakai <b>stiker Link</b>. Link otomatis kami salin waktu kamu share.</p></div>` });
    return out;
  }

  /* ---------- player ---------- */
  let slides = [], idx = 0, cur = null, blobs = {}, sel = 0;
  function startStory(s, title) {
    cur = { s, title };
    slides = buildSlides(s, title); idx = 0; blobs = {}; sel = slides.length - 1;
    $('#bars').innerHTML = slides.map(() => '<i></i>').join('');
    $('#story').hidden = false; document.body.style.overflow = 'hidden';
    show();
  }
  function show() {
    const sl = slides[idx];
    const el = $('#slide');
    el.className = 'slide ' + sl.bg + (sl.final ? ' fin' : ''); el.innerHTML = sl.html;
    el.style.pointerEvents = sl.final ? 'auto' : '';
    document.querySelector('.tapzones').style.display = sl.final ? 'none' : '';
    $('#shareSlide').hidden = !!sl.final;
    [...$('#bars').children].forEach((b, i) => { b.className = i < idx ? 'done' : i === idx ? 'cur' : ''; });
    if (sl.final) setupFinal(); else setTimeout(() => { if (slides[idx] === sl) cardFor(idx); }, 400);
  }
  const go = (d) => { const n = idx + d; if (n < 0 || n >= slides.length) return; idx = n; show(); };
  $('#next').addEventListener('click', () => go(1));
  $('#prev').addEventListener('click', () => go(-1));
  $('#close').addEventListener('click', closeStory);
  document.addEventListener('keydown', (e) => { if ($('#story').hidden) return; if (e.key === 'ArrowRight' || e.key === ' ') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'Escape') closeStory(); });
  function closeStory() { $('#story').hidden = true; document.body.style.overflow = ''; }

  /* kartu untuk slide ke-i: slide terakhir = kartu ringkasan, lainnya = kartu slide itu */
  async function cardFor(i) {
    if (!blobs[i]) {
      const sl = slides[i];
      const c = sl.final ? drawCard(cur.s, cur.title) : drawSlideCard(sl.card, sl.bg, cur.title);
      blobs[i] = await new Promise((r) => c.toBlob(r, 'image/png'));
    }
    return blobs[i];
  }
  const cardName = (i) => 'kilas-chat-' + (slides[i].final ? 'rekap' : (slides[i].card.kick || 'kartu').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) + '.png';
  const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); };
  const LINK = location.origin + '/';
  let toastT = 0;
  function toast(html, ms = 7000) {
    const t = $('#toast'); t.innerHTML = html; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms);
  }
  $('#toast').addEventListener('click', () => ($('#toast').hidden = true));
  async function copyLink() {
    try { await navigator.clipboard.writeText(LINK); return true; } catch (e) { /* lanjut ke cara lama */ }
    try {
      const ta = document.createElement('textarea'); ta.value = LINK; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  const STICKER = 'Di <b>IG Story</b>, tulisan di gambar nggak bisa dipencet. Tambahkan <b>stiker Link</b> 🔗 lalu tempel, biar temanmu bisa langsung buka.';
  // salin link DULUAN (masih dalam ketukan pengguna), baru tunggu gambarnya
  async function shareBlob(blobP, name) {
    const cp = copyLink();
    const blob = await blobP;
    const f = new File([blob], name, { type: 'image/png' });
    const copied = await cp;
    const head = copied ? '✅ <b>Link Kilas Chat sudah disalin.</b><br>' : '🔗 Link: <b>' + esc(location.host) + '</b><br>';
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      toast(head + STICKER, 9000);
      try { await navigator.share({ files: [f], text: 'Rekap chat kami 😂 Bikin punyamu: ' + LINK }); } catch (e) { /* dibatalkan */ }
      toast(head + STICKER, 9000);
    } else {
      saveBlob(blob, name);
      toast('⬇️ <b>Gambar disimpan.</b> ' + (copied ? 'Link juga sudah disalin. ' : '') + STICKER, 9000);
    }
  }
  $('#shareSlide').addEventListener('click', async (e) => {
    e.stopPropagation();
    const b = $('#shareSlide'), i = idx; b.disabled = true;
    try { await shareBlob(cardFor(i), cardName(i)); } finally { b.disabled = false; }
  });

  async function setupFinal() {
    const img = $('#cardimg'), th = $('#thumbs');
    const pick = async (i) => {
      sel = i;
      [...th.children].forEach((t) => t.setAttribute('aria-selected', String(+t.dataset.i === i)));
      const b = await cardFor(i); if (sel === i && img.isConnected) img.src = URL.createObjectURL(b);
    };
    const order = [slides.length - 1, ...slides.map((_, i) => i).slice(0, -1)];
    th.innerHTML = order.map((i) => `<button type="button" role="option" data-i="${i}" aria-label="${esc(slides[i].final ? 'Rekap' : slides[i].card.kick)}"><span class="ph ${slides[i].bg}"></span></button>`).join('');
    th.querySelectorAll('button').forEach((t) => t.addEventListener('click', () => pick(+t.dataset.i)));
    await pick(sel);
    $('#shareCard').onclick = () => shareBlob(cardFor(sel), cardName(sel));
    $('#saveCard').onclick = async () => saveBlob(await cardFor(sel), cardName(sel));
    $('#again').onclick = () => { idx = 0; show(); };
    $('#other').onclick = () => { closeStory(); $('#file').click(); };
    $('#copyLink').onclick = async () => toast(((await copyLink()) ? '✅ <b>Link sudah disalin.</b><br>' : '🔗 Link: <b>' + esc(location.host) + '</b><br>') + STICKER);
    for (const i of order) {
      if (!th.isConnected) return;
      const b = await cardFor(i);
      const t = th.querySelector(`[data-i="${i}"]`);
      if (t) t.innerHTML = `<img alt="" src="${URL.createObjectURL(b)}">`;
      await tick();
    }
  }

  /* ---------- kartu per slide (1080x1920) ---------- */
  const BG = { bg0: ['#7a3cff', '#ff4fa3'], bg1: ['#ff4fa3', '#ff9a3c'], bg2: ['#0f9d8f', '#3d7bff'], bg3: ['#1b1035', '#5b2bd6'], bg4: ['#ff6a3d', '#ffcc3d'], bg5: ['#00b37e', '#0bd3d3'], bg6: ['#e0245e', '#7a3cff'], bg7: ['#3d7bff', '#9a3cff'] };
  const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';
  function drawSlideCard(cd, bg, title) {
    const W = 1080, H = 1920, L = 90, MW = W - 2 * L, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const [c1, c2] = BG[bg] || BG.bg0, dark = bg === 'bg4';
    const ink = dark ? '#2a1300' : '#ffffff', soft = dark ? 'rgba(42,19,0,.72)' : 'rgba(255,255,255,.82)', box = dark ? 'rgba(42,19,0,.12)' : 'rgba(0,0,0,.2)', track = dark ? 'rgba(42,19,0,.2)' : 'rgba(255,255,255,.25)';
    const g = x.createLinearGradient(0, 0, W * .45, H); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.07)'; x.beginPath(); x.arc(990, 230, 300, 0, 7); x.fill(); x.beginPath(); x.arc(60, 1700, 240, 0, 7); x.fill();
    const setF = (w, px) => (x.font = `${w} ${px}px ${FONT}`);
    const fit = (t, w, px, maxW, min = 24) => { let s = px; setF(w, s); while (x.measureText(t).width > maxW && s > min) { s -= 2; setF(w, s); } return s; };
    const wrap = (t, w, px, maxW) => { setF(w, px); const out = []; let line = ''; for (const word of String(t).split(' ')) { const tr = line ? line + ' ' + word : word; if (x.measureText(tr).width > maxW && line) { out.push(line); line = word; } else line = tr; } if (line) out.push(line); return out; };
    // isi dihitung dulu tingginya, lalu digambar di tengah
    const ops = []; let h = 0;
    const add = (height, fn) => { const y0 = h; ops.push((oy) => fn(oy + y0)); h += height; };
    const para = (t, w, px, color, lh, gap) => { const lines = wrap(t, w, px, MW); add(lines.length * lh + gap, (y) => { setF(w, px); x.fillStyle = color; x.textAlign = 'left'; lines.forEach((ln, i) => x.fillText(ln, L, y + px + i * lh)); }); };
    add(70, (y) => { setF(900, 40); x.fillStyle = soft; x.textAlign = 'left'; if ('letterSpacing' in x) x.letterSpacing = '6px'; x.fillText(String(cd.kick).toUpperCase(), L, y + 40); if ('letterSpacing' in x) x.letterSpacing = '0px'; });
    const mega = () => { const px = fit(cd.mega, 900, 230, MW, 80); add(px * 1.02 + 20, (y) => { setF(900, px); x.fillStyle = ink; x.textAlign = 'left'; x.fillText(cd.mega, L - 6, y + px * .86); }); };
    if (cd.mega && !cd.megaAfter) mega();
    if (cd.h2) para(cd.h2, 900, 96, ink, 104, 26);
    if (cd.mega && cd.megaAfter) mega();
    if (cd.sub) para(cd.sub, 600, 48, soft, 64, 24);
    if (cd.sub2) para(cd.sub2, 700, 46, ink, 60, 20);
    if (cd.rank) cd.rank.forEach((r) => add(118, (y) => {
      setF(800, 46); x.fillStyle = ink; x.textAlign = 'left'; x.fillText(r.name, L, y + 46);
      x.textAlign = 'right'; x.fillText(r.label, W - L, y + 46);
      x.fillStyle = track; roundRect(x, L, y + 66, MW, 20, 10); x.fill();
      x.fillStyle = ink; roundRect(x, L, y + 66, Math.max(20, MW * r.ratio), 20, 10); x.fill();
    }));
    if (cd.hours) add(470, (y) => {
      const mx = Math.max(...cd.hours) || 1, bw = MW / 24;
      cd.hours.forEach((v, i) => { const bh = Math.max(8, (v / mx) * 360); x.fillStyle = i === cd.peak ? ink : track; roundRect(x, L + i * bw + 4, y + 30 + 360 - bh, bw - 8, bh, 8); x.fill(); });
      setF(700, 34); x.fillStyle = soft; [[0, '00'], [6, '06'], [12, '12'], [18, '18'], [23, '23']].forEach(([i, t]) => { x.textAlign = 'center'; x.fillText(t, L + i * bw + bw / 2, y + 440); });
    });
    if (cd.emojis) add(300, (y) => {
      const n = cd.emojis.length, cw = MW / n;
      cd.emojis.forEach(([e, k], i) => { const cx = L + cw * i + cw / 2; x.textAlign = 'center'; setF(400, Math.min(150, cw * .8)); x.fillStyle = ink; x.fillText(e, cx, y + 170); setF(800, 40); x.fillStyle = soft; x.fillText(k, cx, y + 250); });
    });
    if (cd.chips) {
      setF(800, 46); const rowsC = [[]]; let rw = 0;
      cd.chips.forEach((t, i) => { const w = x.measureText(t).width + 64; if (rw + w > MW && rowsC[rowsC.length - 1].length) { rowsC.push([]); rw = 0; } rowsC[rowsC.length - 1].push([t, w, i]); rw += w + 18; });
      rowsC.forEach((row) => add(110, (y) => { let cx = L; row.forEach(([t, w, i]) => { x.fillStyle = i === 0 ? ink : box; roundRect(x, cx, y, w, 88, 44); x.fill(); setF(800, 46); x.fillStyle = i === 0 ? (dark ? '#fff' : '#1b1035') : ink; x.textAlign = 'left'; x.fillText(t, cx + 32, y + 60); cx += w + 18; }); }));
    }
    if (cd.listTitle) { h += 20; para(cd.listTitle, 800, 46, ink, 60, 10); }
    if (cd.list) cd.list.forEach(([a, b]) => add(122, (y) => {
      x.fillStyle = box; roundRect(x, L, y, MW, 104, 28); x.fill();
      const vw = (setF(900, 46), x.measureText(b).width);
      x.fillStyle = ink; x.textAlign = 'right'; x.fillText(b, W - L - 36, y + 68);
      const s = fit(a, 700, 44, MW - vw - 110); x.textAlign = 'left'; x.fillText(a, L + 36, y + 68); void s;
    }));
    if (cd.foot) { h += 16; para(cd.foot, 700, 44, ink, 58, 0); }
    // header & footer
    setF(900, 38); x.fillStyle = soft; x.textAlign = 'left'; x.fillText('KILAS CHAT', L, 170);
    const ts = fit(title, 700, 40, MW); x.fillText(title, L, 228); void ts;
    const top = 330, bottom = 1660, oy = Math.max(top, top + (bottom - top - h) / 2);
    ops.forEach((f) => f(oy));
    setF(600, 34); x.fillStyle = soft; x.textAlign = 'center'; x.fillText('Bikin rekap chat kamu:', W / 2, 1780);
    fit(location.host || 'Kilas Chat', 900, 44, MW); x.fillStyle = ink; x.fillText(location.host || 'Kilas Chat', W / 2, 1840);
    return c;
  }

  /* ---------- kartu share (1080x1920) ---------- */
  function drawCard(s, title) {
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#7a3cff'); g.addColorStop(.55, '#ff4fa3'); g.addColorStop(1, '#ff9a3c');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.arc(980, 200, 320, 0, 7); x.fill(); x.beginPath(); x.arc(80, 1750, 260, 0, 7); x.fill();
    const F = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';
    const text = (t, px, y, weight = 800, color = '#fff', maxW = W - 160, align = 'left') => {
      let size = px; x.font = `${weight} ${size}px ${F}`;
      while (x.measureText(t).width > maxW && size > 20) { size -= 2; x.font = `${weight} ${size}px ${F}`; }
      x.fillStyle = color; x.textAlign = align; x.fillText(t, align === 'center' ? W / 2 : 80, y);
    };
    text('KILAS CHAT', 40, 170, 900, 'rgba(255,255,255,.85)');
    text(title, 84, 280, 900);
    text(fdate(s.first) + ' – ' + fdate(s.last), 38, 345, 600, 'rgba(255,255,255,.85)');
    const P = s.people;
    const rep = P.filter((p) => p.reply != null && p.msgs >= 5).sort((a, b) => a.reply - b.reply)[0];
    const boxes = [
      ['Pesan', fmt(s.total)], ['Hari ngobrol', fmt(s.activeDays)],
      ['Streak terpanjang', fmt(s.streak) + ' hari 🔥'], ['Jam paling rame', String(s.peakHour).padStart(2, '0') + '.00'],
      ['Si paling bawel', short(P[0].name, 14)], [rep ? 'Si paling fast respon' : 'Emoji andalan', rep ? short(rep.name, 14) : (s.emoji[0] ? s.emoji[0][0] : '-')],
      ['Emoji andalan', s.emoji[0] ? s.emoji.slice(0, 3).map((e) => e[0]).join(' ') : '-'], ['Pesan wkwk/haha', fmt(s.laughs) + ' 😂'],
    ];
    const bw = 440, bh = 250, gx = 40, top = 430;
    boxes.forEach(([k, v], i) => {
      const bx = 80 + (i % 2) * (bw + gx), by = top + Math.floor(i / 2) * (bh + 36);
      x.fillStyle = 'rgba(0,0,0,.18)'; roundRect(x, bx, by, bw, bh, 36); x.fill();
      x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.8)'; x.font = `700 34px ${F}`; x.fillText(k, bx + 36, by + 70);
      let size = 72; x.font = `900 ${size}px ${F}`;
      while (x.measureText(v).width > bw - 72 && size > 30) { size -= 2; x.font = `900 ${size}px ${F}`; }
      x.fillStyle = '#fff'; x.fillText(v, bx + 36, by + 175);
    });
    if (s.words[0]) text('Kata paling sering: "' + s.words[0][0] + '"', 44, top + 4 * (bh + 36) + 50, 800);
    text('Bikin rekap chat kamu:', 34, 1780, 600, 'rgba(255,255,255,.85)', W - 160, 'center');
    text(location.host || 'Kilas Chat', 44, 1840, 900, '#fff', W - 160, 'center');
    return c;
  }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  /* ---------- contoh chat fiktif ---------- */
  function demoChat() {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const R = ['udah makan belum?', 'wkwkwk sumpah', 'otw ya', 'kangen deh 🥺', 'nanti malem nonton yuk', 'hahaha iya bener', 'makasih ya sayang ❤️', 'aku lagi di kantor', 'besok jadi kan?', 'gas lah 🔥', 'anjir lucu banget 😂😂', 'maaf baru bales', 'lagi apa?', 'pengen bakso', 'jangan lupa minum air', 'mantap 👍', 'hari ini capek banget', 'nonton film apa?', 'seblak level 5 yuk 🌶️', 'tidur gih udah malem 🌙'];
    const D = ['wkwk iya', 'siap bos 🫡', 'otw 5 menit lagi', 'udah dong tadi', 'hahaha ngakak 😂', 'kangen juga ❤️', 'gas!', 'bakso mulu wkwk', 'besok jadi dong', 'makasih juga sayang', 'aku di jalan', 'anjir seriusan?', 'lagi rebahan', 'mau ke mana?', 'sabar ya 🙏', 'sip 👍', 'boleh boleh', 'nanti aku kabarin', 'seblak lagi? 😂', 'good night 🌙'];
    const lines = []; let t = new Date(2025, 0, 1, 8, 0).getTime();
    const end = new Date(2025, 11, 31).getTime();
    while (t < end) {
      if (rnd() < 0.08) { t += 864e5 * (1 + Math.floor(rnd() * 2)); continue; }
      const d0 = new Date(t); const start = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), [7, 12, 19, 21, 22][Math.floor(rnd() * 5)], Math.floor(rnd() * 60)).getTime();
      let tt = start; const n = 4 + Math.floor(rnd() * (d0.getMonth() === 1 && d0.getDate() === 14 ? 60 : 14));
      let who = rnd() < 0.6 ? 'Rina' : 'Dimas';
      for (let i = 0; i < n; i++) {
        tt += 60000 * (who === 'Rina' ? 1 + Math.floor(rnd() * 6) : 1 + Math.floor(rnd() * 14));
        const d = new Date(tt);
        const ts = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)} ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
        const body = rnd() < 0.06 ? '<Media tidak disertakan>' : pick(who === 'Rina' ? R : D);
        lines.push(`${ts} - ${who}: ${body}`);
        if (rnd() < (who === 'Rina' ? 0.55 : 0.65)) who = who === 'Rina' ? 'Dimas' : 'Rina';
      }
      t = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1, 8).getTime();
    }
    return lines.join('\n');
  }

  /* ---------- PWA: pasang & terima file dari tombol Bagikan ---------- */
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#install').hidden = false; });
  $('#install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#install').hidden = true; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (new URLSearchParams(location.search).has('shared') && 'caches' in window) {
    (async () => {
      const c = await caches.open('kilas-share'); const r = await c.match('/shared-file');
      history.replaceState(null, '', '/');
      if (!r) return err('File dari WhatsApp tidak terbaca. Coba bagikan sekali lagi, atau pilih file secara manual.');
      const name = decodeURIComponent(r.headers.get('x-name') || 'chat.txt');
      const blob = await r.blob(); await c.delete('/shared-file');
      handleFile(new File([blob], name));
    })();
  }
})();
