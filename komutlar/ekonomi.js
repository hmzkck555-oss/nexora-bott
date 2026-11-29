const fs = require('fs');
const path = require('path');

const veriKlasoru = process.env.DATA_DIR || path.join(__dirname, '..');
const ekonomiDosyasi = path.join(veriKlasoru, 'ekonomi.json');
const PARA_BIRIMI = 'NP';
const GUNLUK_SURE_MS = 24 * 60 * 60 * 1000;
const CALISMA_SURE_MS = 5 * 60 * 1000;

function ekonomiOku() {
  try {
    if (!fs.existsSync(ekonomiDosyasi)) return {};
    return JSON.parse(fs.readFileSync(ekonomiDosyasi, 'utf8'));
  } catch {
    return {};
  }
}

function ekonomiKaydet(veri) {
  const gecici = `${ekonomiDosyasi}.tmp`;
  fs.writeFileSync(gecici, JSON.stringify(veri, null, 2), 'utf8');
  fs.renameSync(gecici, ekonomiDosyasi);
}

function ayirici() {
  return '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
}

function kalanSureBicimle(ms) {
  const toplamSn = Math.max(1, Math.ceil(ms / 1000));
  const saat = Math.floor(toplamSn / 3600);
  const dakika = Math.floor((toplamSn % 3600) / 60);
  const saniye = toplamSn % 60;
  if (saat > 0) return `${saat}sa ${dakika}dk`;
  if (dakika > 0) return `${dakika}dk ${saniye}sn`;
  return `${saniye}sn`;
}

function kullaniciKaydiGetir(sunucuVerisi, kullaniciId, ad) {
  if (!sunucuVerisi[kullaniciId]) {
    sunucuVerisi[kullaniciId] = {
      ad: ad || `Kullanıcı-${kullaniciId}`,
      bakiye: 250,
      sonGunluk: 0,
      sonCalisma: 0
    };
  } else if (ad) {
    sunucuVerisi[kullaniciId].ad = ad;
  }
  return sunucuVerisi[kullaniciId];
}

function hedefKullaniciBilgisi(olay, argumanlar) {
  if (Array.isArray(olay?.etiketlenenKullanicilar) && olay.etiketlenenKullanicilar.length > 0) {
    const ilk = olay.etiketlenenKullanicilar[0];
    if (ilk?.id) {
      return {
        id: String(ilk.id),
        ad: ilk.username || `Kullanıcı-${ilk.id}`,
        etiket: `<@${ilk.id}>`
      };
    }
  }

  const ham = argumanlar[0] || '';
  const idEslesme = String(ham).match(/\d{5,}/);
  if (idEslesme) {
    return {
      id: idEslesme[0],
      ad: `Kullanıcı-${idEslesme[0]}`,
      etiket: ham
    };
  }

  return null;
}

const ISLER = [
  'turnuva sunucusunda yayın düzenledin',
  'sohbet kanalında etkinlik organize ettin',
  'yeni üyelere sunucu kurallarını anlattın',
  'maç kadrosu hazırlayıp takımı toparladın',
  'bot komutlarını test edip hata ayıkladın'
];

module.exports = {
  isimler: [
    'bakiye',
    'cuzdan',
    'cüzdan',
    'gunluk',
    'günlük',
    'calis',
    'çalış',
    'gonder',
    'gönder',
    'transfer',
    'bahis',
    'yatir',
    'yatır',
    'siralama',
    'sıralama',
    'top',
    'bakiyever',
    'bakiyeekle',
    'bakiyesil',
    'bakiyeal',
    'bakiyeayarla'
  ],
  async calistir({ olay, argumanlar, prefix = '!' }) {
    const komut = olay.icerik
      .trim()
      .split(/\s+/)[0]
      .slice(prefix.length)
      .toLowerCase();

    const yazarId = olay?.yazarId ? String(olay.yazarId) : 'yerel-kullanici';
    const yazarAdi = olay?.yazarAdi || 'Oyuncu';
    const sunucuAnahtari = olay?.sunucuId || 'genel';

    const tumVeri = ekonomiOku();
    tumVeri[sunucuAnahtari] = tumVeri[sunucuAnahtari] || {};
    const sunucuVerisi = tumVeri[sunucuAnahtari];
    const kisi = kullaniciKaydiGetir(sunucuVerisi, yazarId, yazarAdi);

    // 0. YÖNETİCİ: BAKİYE VER / SİL / AYARLA (sunucu sahibi veya ADMIN_IDS)
    if (
      komut === 'bakiyever' ||
      komut === 'bakiyeekle' ||
      komut === 'bakiyesil' ||
      komut === 'bakiyeal' ||
      komut === 'bakiyeayarla'
    ) {
      if (!olay.sahipMi) {
        await olay.yanitla(
          [
            `🚫 **Yetki Yetersiz**`,
            ayirici(),
            `Bu komutu yalnızca **sunucu sahibi** veya bot yöneticisi kullanabilir.`
          ].join('\n')
        );
        return;
      }

      // Hedef: etiket, kullanıcı ID'si (15+ hane) veya yoksa komutu yazan kişi
      let hedef = null;
      const etiketli =
        Array.isArray(olay?.etiketlenenKullanicilar) && olay.etiketlenenKullanicilar[0];
      if (etiketli?.id) {
        hedef = { id: String(etiketli.id), ad: etiketli.username || `Kullanıcı-${etiketli.id}` };
      } else {
        const idArg = argumanlar.find((a) => /^(<@!?)?\d{15,}>?$/.test(a));
        const idEslesme = idArg && idArg.match(/\d{15,}/);
        if (idEslesme) hedef = { id: idEslesme[0], ad: `Kullanıcı-${idEslesme[0]}` };
      }

      const sayisalArgumanlar = argumanlar.filter((a) => /^\d{1,12}$/.test(a));
      const miktar = parseInt(sayisalArgumanlar[sayisalArgumanlar.length - 1], 10);
      const ayarlaMi = komut === 'bakiyeayarla';
      const gecerli =
        Number.isFinite(miktar) && miktar <= 1000000000 && (ayarlaMi ? miktar >= 0 : miktar > 0);

      if (!gecerli) {
        await olay.yanitla(
          [
            `⚠️ **Eksik veya Hatalı Kullanım**`,
            ayirici(),
            `• \`${prefix}bakiyever 5000\` — kendine ekler`,
            `• \`${prefix}bakiyever @kişi 5000\` — başkasına ekler`,
            `• \`${prefix}bakiyesil @kişi 500\` — bakiyeden düşer`,
            `• \`${prefix}bakiyeayarla @kişi 1000\` — bakiyeyi o değere ayarlar`
          ].join('\n')
        );
        return;
      }

      const hedefKayit = hedef
        ? kullaniciKaydiGetir(sunucuVerisi, hedef.id, hedef.ad)
        : kisi;
      const eskiBakiye = hedefKayit.bakiye;

      if (ayarlaMi) {
        hedefKayit.bakiye = miktar;
      } else if (komut === 'bakiyesil' || komut === 'bakiyeal') {
        hedefKayit.bakiye = Math.max(0, hedefKayit.bakiye - miktar);
      } else {
        hedefKayit.bakiye += miktar;
      }
      ekonomiKaydet(tumVeri);

      const islem = ayarlaMi
        ? '🔧 Bakiye Ayarlandı'
        : komut === 'bakiyesil' || komut === 'bakiyeal'
          ? '➖ Bakiye Düşüldü'
          : '➕ Bakiye Eklendi';

      await olay.yanitla(
        [
          `🏦 **YÖNETİCİ BAKİYE İŞLEMİ**`,
          ayirici(),
          `• **İşlem:** ${islem}`,
          `• **Kullanıcı:** **${hedefKayit.ad}**`,
          `• **Önceki Bakiye:** ${eskiBakiye} ${PARA_BIRIMI}`,
          `• **Yeni Bakiye:** **${hedefKayit.bakiye} ${PARA_BIRIMI}**`
        ].join('\n')
      );
      return;
    }

    // 1. BAKİYE / CÜZDAN
    if (komut === 'bakiye' || komut === 'cuzdan' || komut === 'cüzdan') {
      const hedef = hedefKullaniciBilgisi(olay, argumanlar);
      if (hedef) {
        const hedefKayit = kullaniciKaydiGetir(sunucuVerisi, hedef.id, hedef.ad);
        ekonomiKaydet(tumVeri);
        await olay.yanitla(
          [
            `💳 **CÜZDAN KARTI**`,
            ayirici(),
            `• **Kullanıcı:** **${hedefKayit.ad}**`,
            `• **Bakiye:** **${hedefKayit.bakiye} ${PARA_BIRIMI}**`
          ].join('\n')
        );
        return;
      }

      ekonomiKaydet(tumVeri);
      await olay.yanitla(
        [
          `💳 **CÜZDAN KARTI**`,
          ayirici(),
          `• **Kullanıcı:** **${kisi.ad}**`,
          `• **Mevcut Bakiye:** **${kisi.bakiye} ${PARA_BIRIMI}**`,
          `• **İpuçları:** \`${prefix}günlük\` • \`${prefix}çalış\` • \`${prefix}bahis [miktar]\``
        ].join('\n')
      );
      return;
    }

    // 2. GÜNLÜK ÖDÜL
    if (komut === 'gunluk' || komut === 'günlük') {
      const simdi = Date.now();
      const gecen = simdi - (kisi.sonGunluk || 0);
      if (kisi.sonGunluk && gecen < GUNLUK_SURE_MS) {
        await olay.yanitla(
          [
            `⏳ **GÜNLÜK ÖDÜL HENÜZ HAZIR DEĞİL**`,
            ayirici(),
            `• **Kalan Süre:** **${kalanSureBicimle(GUNLUK_SURE_MS - gecen)}**`
          ].join('\n')
        );
        return;
      }

      const odul = Math.floor(Math.random() * 151) + 200; // 200 - 350 NP
      kisi.bakiye += odul;
      kisi.sonGunluk = simdi;
      ekonomiKaydet(tumVeri);

      await olay.yanitla(
        [
          `🎁 **GÜNLÜK ÖDÜL ALINDI**`,
          ayirici(),
          `• **Kullanıcı:** **${kisi.ad}**`,
          `• **Kazanılan:** **+${odul} ${PARA_BIRIMI}**`,
          `• **Yeni Bakiye:** **${kisi.bakiye} ${PARA_BIRIMI}**`
        ].join('\n')
      );
      return;
    }

    // 3. ÇALIŞMA
    if (komut === 'calis' || komut === 'çalış') {
      const simdi = Date.now();
      const gecen = simdi - (kisi.sonCalisma || 0);
      if (kisi.sonCalisma && gecen < CALISMA_SURE_MS) {
        await olay.yanitla(
          [
            `☕ **BİRAZ DİNLENMELİSİN**`,
            ayirici(),
            `• **Tekrar Çalışma Süresi:** **${kalanSureBicimle(CALISMA_SURE_MS - gecen)}**`
          ].join('\n')
        );
        return;
      }

      const kazanc = Math.floor(Math.random() * 76) + 45; // 45 - 120 NP
      const yapilanIs = ISLER[Math.floor(Math.random() * ISLER.length)];
      kisi.bakiye += kazanc;
      kisi.sonCalisma = simdi;
      ekonomiKaydet(tumVeri);

      await olay.yanitla(
        [
          `💼 **ÇALIŞMA TAMAMLANDI**`,
          ayirici(),
          `• **Görev:** ${yapilanIs}`,
          `• **Kazanç:** **+${kazanc} ${PARA_BIRIMI}**`,
          `• **Yeni Bakiye:** **${kisi.bakiye} ${PARA_BIRIMI}**`
        ].join('\n')
      );
      return;
    }

    // 4. PUAN GÖNDERME
    if (komut === 'gonder' || komut === 'gönder' || komut === 'transfer') {
      const hedef = hedefKullaniciBilgisi(olay, argumanlar);
      const miktar = parseInt(argumanlar[1], 10);

      if (!hedef || !miktar || miktar <= 0) {
        await olay.yanitla(
          [
            `⚠️ **Eksik veya Hatalı Kullanım**`,
            ayirici(),
            `• **Örnek:** \`${prefix}gönder @kişi 100\``
          ].join('\n')
        );
        return;
      }

      if (hedef.id === yazarId) {
        await olay.yanitla(`⚠️ Kendine puan gönderemezsin.`);
        return;
      }

      if (kisi.bakiye < miktar) {
        await olay.yanitla(
          `❌ **Yetersiz Bakiye:** Mevcut bakiyen **${kisi.bakiye} ${PARA_BIRIMI}**.`
        );
        return;
      }

      const alici = kullaniciKaydiGetir(sunucuVerisi, hedef.id, hedef.ad);
      kisi.bakiye -= miktar;
      alici.bakiye += miktar;
      ekonomiKaydet(tumVeri);

      await olay.yanitla(
        [
          `💸 **PUAN TRANSFERİ BAŞARILI**`,
          ayirici(),
          `• **Gönderen:** **${kisi.ad}**`,
          `• **Alıcı:** **${alici.ad}**`,
          `• **Tutar:** **${miktar} ${PARA_BIRIMI}**`,
          `• **Kalan Bakiyen:** **${kisi.bakiye} ${PARA_BIRIMI}**`
        ].join('\n')
      );
      return;
    }

    // 5. BAHİS
    if (komut === 'bahis' || komut === 'yatir' || komut === 'yatır') {
      const miktar = parseInt(argumanlar[0], 10);
      if (!miktar || miktar <= 0) {
        await olay.yanitla(
          [
            `🎲 **Bahis Kullanımı**`,
            ayirici(),
            `• **Örnek:** \`${prefix}bahis 100\``
          ].join('\n')
        );
        return;
      }

      if (kisi.bakiye < miktar) {
        await olay.yanitla(
          `❌ **Yetersiz Bakiye:** Mevcut bakiyen **${kisi.bakiye} ${PARA_BIRIMI}**.`
        );
        return;
      }

      const kazandiMi = Math.random() < 0.5;
      if (kazandiMi) {
        kisi.bakiye += miktar;
        ekonomiKaydet(tumVeri);
        await olay.yanitla(
          [
            `🎉 **BAHİS KAZANILDI!**`,
            ayirici(),
            `• **Kazanç:** **+${miktar} ${PARA_BIRIMI}**`,
            `• **Yeni Bakiye:** **${kisi.bakiye} ${PARA_BIRIMI}**`
          ].join('\n')
        );
      } else {
        kisi.bakiye -= miktar;
        ekonomiKaydet(tumVeri);
        await olay.yanitla(
          [
            `💥 **BAHİS KAYBEDİLDİ**`,
            ayirici(),
            `• **Kayıp:** **-${miktar} ${PARA_BIRIMI}**`,
            `• **Yeni Bakiye:** **${kisi.bakiye} ${PARA_BIRIMI}**`
          ].join('\n')
        );
      }
      return;
    }

    // 6. SIRALAMA
    if (komut === 'siralama' || komut === 'sıralama' || komut === 'top') {
      ekonomiKaydet(tumVeri);
      const sirali = Object.values(sunucuVerisi)
        .sort((a, b) => (b.bakiye || 0) - (a.bakiye || 0))
        .slice(0, 10);

      if (sirali.length === 0) {
        await olay.yanitla(`ℹ️ Henüz ekonomi sıralamasında kayıtlı kullanıcı yok.`);
        return;
      }

      const madalyalar = ['🥇', '🥈', '🥉'];
      const satirlar = sirali
        .map(
          (u, i) =>
            `${madalyalar[i] || `**${i + 1}.**`} **${u.ad}** — **${u.bakiye} ${PARA_BIRIMI}**`
        )
        .join('\n');

      await olay.yanitla(
        [
          `🏆 **SUNUCU ZENGİNLİK SIRALAMASI**`,
          ayirici(),
          satirlar
        ].join('\n')
      );
    }
  }
};