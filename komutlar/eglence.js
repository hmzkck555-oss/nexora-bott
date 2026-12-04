const ESPRILER = [
  'Dünyanın en hızlı giden treni hangisidir? Ekspres.',
  'Kedi neden bilgisayarın başından kalkmaz? Fareyi kovalamaktan.',
  'Yazılımcı neden kahve içer? Çünkü Java olmadan uyanamaz.',
  'Denizler neden tuzlu? Balıklar tuzlu yemiyor, denizler tuzlu!',
  'Matematik kitabı neden çok üzgün? Çünkü içinde çok fazla problem var.',
  'Bilgisayar neden üşüdü? Çünkü Windows açıktı.',
  'Hangi kalem yazmaz? Tükenmez kalem... adı üstünde, tükenmez!'
];

const SEKIZ_TOP_YANITLARI = [
  'Kesinlikle evet, hiç şüphen olmasın.',
  'Bana sorarsan ihtimal oldukça yüksek.',
  'Şu an net değil, birazdan tekrar dene.',
  'Pek sanmıyorum ama imkansız da değil.',
  'Kesinlikle hayır, başka plan yap.',
  'Yıldızlar bu konuda kararsız görünüyor.',
  'Tam zamanı, hiç bekleme!'
];

const SOZLER = [
  'Büyük işler sakin hazırlık ve sağlam disiplinle çıkar.',
  'Bugün attığın ufak adım, yarın fark yaratır.',
  'Baskı anında soğukkanlı kalan, oyunun yönünü değiştirir.',
  'İyi bir ekip, tek tek yıldızlardan daha çok maç kazanır.'
];

const TAKILMA_SOZLERI = [
  'Klavyeye kafa atsa daha anlamlı cümle kurar ama yine de seviliyor!',
  'Pingi yüksek değil ama refleksleri biraz geç yükleniyor.',
  'Tam bir "önce denerim, bozulursa bakarım" enerjisi var.',
  'Sohbete girdiği an ortamın enerjisi bir anda değişiyor.'
];

function ayirici() {
  return '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
}

function rastgeleSec(dizi) {
  return dizi[Math.floor(Math.random() * dizi.length)];
}

function uyumCubugu(yuzde) {
  const dolu = Math.max(0, Math.min(10, Math.round(yuzde / 10)));
  const bos = 10 - dolu;
  return `${'🟩'.repeat(dolu)}${'⬜'.repeat(bos)} **%${yuzde}**`;
}

function karistirDizi(dizi) {
  const kopya = [...dizi];
  for (let i = kopya.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
  }
  return kopya;
}

module.exports = {
  isimler: [
    'zar',
    'yazitura',
    'espri',
    'anket',
    'sec',
    'seç',
    '8top',
    'ship',
    'ters',
    'sans',
    'şans',
    'kadro',
    'soz',
    'söz',
    'takil',
    'takıl',
    'sayi',
    'sayı',
    'karistir',
    'karıştır',
    'kura'
  ],
  async calistir({ olay, argumanlar, prefix = '!' }) {
    const komut = olay.icerik
      .trim()
      .split(/\s+/)[0]
      .slice(prefix.length)
      .toLowerCase();

    if (komut === 'zar') {
      const sayi = Math.floor(Math.random() * 6) + 1;
      const zarSimge = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'][sayi - 1] || '🎲';
      await olay.yanitla(
        [`🎲 **ZAR ATILDI**`, ayirici(), `${zarSimge} Gelen sayı: **${sayi}**`].join('\n')
      );
      return;
    }

    if (komut === 'yazitura') {
      const sonuc = Math.random() < 0.5 ? 'Yazı' : 'Tura';
      const simge = sonuc === 'Yazı' ? '🪙' : '👑';
      await olay.yanitla(
        [`🪙 **YAZI TURA**`, ayirici(), `${simge} Sonuç: **${sonuc}**`].join('\n')
      );
      return;
    }

    if (komut === 'espri') {
      await olay.yanitla([`😂 **GÜNÜN ESPİRİSİ**`, ayirici(), rastgeleSec(ESPRILER)].join('\n'));
      return;
    }

    if (komut === 'soz' || komut === 'söz') {
      await olay.yanitla(
        [`✨ **GÜNÜN SÖZÜ**`, ayirici(), `*"${rastgeleSec(SOZLER)}"*`].join('\n')
      );
      return;
    }

    if (komut === 'takil' || komut === 'takıl') {
      const etiketli =
        Array.isArray(olay?.etiketlenenKullanicilar) && olay.etiketlenenKullanicilar[0];
      const hedef = etiketli?.username || argumanlar.join(' ').trim() || olay?.yazarAdi || 'Birisi';
      await olay.yanitla(
        [
          `😏 **DOSTLUK TAKILMASI**`,
          ayirici(),
          `• **Hedef:** **${hedef}**`,
          `• **Yorum:** *${rastgeleSec(TAKILMA_SOZLERI)}*`
        ].join('\n')
      );
      return;
    }

    if (komut === 'ship') {
      const etiketliler = Array.isArray(olay?.etiketlenenKullanicilar)
        ? olay.etiketlenenKullanicilar
        : [];
      let kisi1 = etiketliler[0]?.username || argumanlar[0];
      let kisi2 = etiketliler[1]?.username || argumanlar[1];

      if (!kisi1 && !kisi2) {
        kisi1 = olay?.yazarAdi || 'Oyuncu 1';
        kisi2 = 'Gizemli Kişi';
      } else if (kisi1 && !kisi2) {
        kisi2 = olay?.yazarAdi && olay.yazarAdi !== kisi1 ? olay.yazarAdi : 'Şanslı Kişi';
      }

      const oran = Math.floor(Math.random() * 101);
      const kalp = oran >= 75 ? '💖' : oran >= 45 ? '💘' : oran >= 20 ? '💛' : '💔';
      await olay.yanitla(
        [
          `${kalp} **UÇUK UYUM ÖLÇER**`,
          ayirici(),
          `• **İkili:** **${kisi1}** × **${kisi2}**`,
          `• **Uyum:** ${uyumCubugu(oran)}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'sayi' || komut === 'sayı') {
      let min = 1;
      let max = 100;
      if (argumanlar.length === 1 && /^-?\d+$/.test(argumanlar[0])) {
        const tek = parseInt(argumanlar[0], 10);
        if (tek > 1) max = tek;
      } else if (argumanlar.length >= 2 && /^-?\d+$/.test(argumanlar[0]) && /^-?\d+$/.test(argumanlar[1])) {
        const a = parseInt(argumanlar[0], 10);
        const b = parseInt(argumanlar[1], 10);
        if (a !== b) {
          min = Math.min(a, b);
          max = Math.max(a, b);
        }
      }
      const sonuc = Math.floor(Math.random() * (max - min + 1)) + min;
      await olay.yanitla(
        [
          `🔢 **RASTGELE SAYI**`,
          ayirici(),
          `• **Aralık:** \`${min}\` — \`${max}\``,
          `• **Seçilen Sayı:** **${sonuc}**`
        ].join('\n')
      );
      return;
    }

    if (komut === 'karistir' || komut === 'karıştır') {
      const metin = argumanlar.join(' ').trim();
      if (!metin) {
        await olay.yanitla(`🔀 **Kullanım:** \`${prefix}${komut} merhaba sunucu\``);
        return;
      }
      const karisik = karistirDizi([...metin]).join('');
      await olay.yanitla(
        [`🔀 **KARIŞTIRILMIŞ METİN**`, ayirici(), `\`${karisik}\``].join('\n')
      );
      return;
    }

    if (komut === 'kura') {
      const adaylar = argumanlar
        .join(' ')
        .split(/[,\|]/)
        .map((a) => a.trim())
        .filter(Boolean);
      if (adaylar.length < 2) {
        await olay.yanitla(
          `🎟️ **Kullanım:** \`${prefix}kura Aday1 | Aday2 | Aday3\``
        );
        return;
      }
      const kazanan = rastgeleSec(adaylar);
      await olay.yanitla(
        [
          `🎟️ **KURA SONUCU**`,
          ayirici(),
          `• **Katılımcılar (${adaylar.length}):** ${adaylar.join(', ')}`,
          `• **Kazanan:** 🏆 **${kazanan}**`
        ].join('\n')
      );
      return;
    }

    if (komut === 'sans' || komut === 'şans') {
      const konu = argumanlar.join(' ').trim() || 'Bugünkü şansın';
      const oran = Math.floor(Math.random() * 101);
      await olay.yanitla(
        [`🍀 **ŞANS ÖLÇER**`, ayirici(), `• **Konu:** ${konu}`, uyumCubugu(oran)].join('\n')
      );
      return;
    }

    if (komut === 'kadro') {
      const kisiler = argumanlar
        .join(' ')
        .split(/[,\|]/)
        .map((k) => k.trim())
        .filter(Boolean);

      if (kisiler.length < 2) {
        await olay.yanitla(
          `⚠️ **En Az 2 Kişi:** \`${prefix}kadro Oyuncu1 | Oyuncu2 | Oyuncu3 | Oyuncu4\``
        );
        return;
      }

      const karisik = karistirDizi(kisiler);
      const orta = Math.ceil(karisik.length / 2);
      const takimA = karisik.slice(0, orta);
      const takimB = karisik.slice(orta);

      await olay.yanitla(
        [
          `⚽ **TAKIM KADROLARI OLUŞTURULDU**`,
          ayirici(),
          `🔴 **A Takımı (${takimA.length}):** ${takimA.join(', ') || '-'}`,
          `🔵 **B Takımı (${takimB.length}):** ${takimB.join(', ') || '-'}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'anket') {
      const hamMetin = argumanlar.join(' ').trim();
      if (!hamMetin) {
        await olay.yanitla(
          `⚠️ **Soru Eksik:** \`${prefix}anket Akşam maç var mı?\` veya \`${prefix}anket Harita? | A | B | C\``
        );
        return;
      }

      const parcalar = hamMetin.split('|').map((p) => p.trim()).filter(Boolean);
      const soru = parcalar[0];
      const secenekler = parcalar.length > 1 ? parcalar.slice(1) : ['Evet', 'Hayır'];
      const numaralar = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'];

      const secenekSatirlari = secenekler
        .slice(0, 6)
        .map((secenek, i) => `${numaralar[i] || `${i + 1}.`} **${secenek}**`)
        .join('\n');

      await olay.yanitla(
        [
          `📊 **ANKET: ${soru}**`,
          ayirici(),
          secenekSatirlari,
          ayirici(),
          `🗳️ *Oyunu mesaja yazarak belirtebilirsin!*`
        ].join('\n')
      );
      return;
    }

    if (komut === 'sec' || komut === 'seç') {
      const hamMetin = argumanlar.join(' ').trim();
      const secenekler = hamMetin
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);

      if (secenekler.length < 2) {
        await olay.yanitla(`⚠️ **En Az 2 Seçenek:** \`${prefix}sec Seçenek 1 | Seçenek 2\``);
        return;
      }

      const secilen = rastgeleSec(secenekler);
      await olay.yanitla(
        [
          `🎯 **SEÇİM YAPILDI**`,
          ayirici(),
          `• **Seçenekler:** ${secenekler.join(' / ')}`,
          `• **Sonuç:** **${secilen}**`
        ].join('\n')
      );
      return;
    }

    if (komut === '8top') {
      const soru = argumanlar.join(' ').trim();
      if (!soru) {
        await olay.yanitla(`🔮 **Soru Sor:** \`${prefix}8top Bugün şansımız açık mı?\``);
        return;
      }

      await olay.yanitla(
        [
          `🔮 **SİHİRLİ 8-TOP**`,
          ayirici(),
          `• **Soru:** ${soru}`,
          `• **Yanıt:** *${rastgeleSec(SEKIZ_TOP_YANITLARI)}*`
        ].join('\n')
      );
      return;
    }

    if (komut === 'ters') {
      const metin = argumanlar.join(' ').trim();
      if (!metin) {
        await olay.yanitla(`↩️ **Metin Gir:** \`${prefix}ters Nexora Bot\``);
        return;
      }

      const tersMetin = [...metin].reverse().join('');
      await olay.yanitla([`↩️ **TERS METİN**`, ayirici(), `\`${tersMetin}\``].join('\n'));
    }
  }
};
