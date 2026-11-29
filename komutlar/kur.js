const SUNUCU_SABLONU = {
  eskiyiTemizle: true,
  roller: [
    { ad: '👑・Kurucu', renk: '#E74C3C', yonetici: true },
    { ad: '⚜️・Yardımcı Kurucu', renk: '#C0392B', yonetici: true },
    { ad: '🛡️・Yönetici', renk: '#E67E22', yonetici: true },
    { ad: '⚔️・Moderatör', renk: '#9B59B6', yetkili: true },
    { ad: '🎧・Destek Ekibi', renk: '#1ABC9C', yetkili: true },
    { ad: '🎉・Etkinlik Sorumlusu', renk: '#E91E63', yetkili: true },
    { ad: '🌟・Özel Üye', renk: '#F1C40F' },
    { ad: '💎・VIP', renk: '#00BCD4' },
    { ad: '🔥・Aktif Üye', renk: '#3498DB' },
    { ad: '💬・Üye', renk: '#2ECC71' },
    { ad: '🆕・Yeni Üye', renk: '#A3E635' },
    { ad: '🔇・Susturulmuş', renk: '#7F8C8D' }
  ],
  kategoriler: [
    {
      ad: '📌・KARŞILAMA & BİLGİ',
      kanallar: [
        '👋・hoş-geldiniz',
        { ad: '📢・duyurular', sadeceYoneticiYazar: true },
        { ad: '📜・kurallar', sadeceYoneticiYazar: true },
        '🎉・etkinlikler',
        '❓・sss-rehber'
      ]
    },
    {
      ad: '💬・SOHBET & MEDYA',
      kanallar: [
        '🗨️・genel-sohbet',
        '🤖・bot-komut',
        '📸・medya-galeri',
        '🎨・tasarım-vitrin'
      ]
    },
    {
      ad: '🎮・OYUN & TURNUVA',
      kanallar: [
        '🎲・oyun-odası',
        '🏟️・maç-ve-turnuva',
        '👥・takım-arama',
        '🏆・skor-ve-kayıt'
      ]
    },
    {
      ad: '🎙️・SESLİ ODALAR',
      kanallar: [
        { ad: '🔊・Genel Sohbet', tip: 2 },
        { ad: '🎮・Oyun Odası 1', tip: 2 },
        { ad: '🎮・Oyun Odası 2', tip: 2 },
        { ad: '🎧・Müzik & Takılma', tip: 2 }
      ]
    },
    {
      ad: '🗞️・GÜNDEM & GÜNDELİK',
      kanallar: [
        '📰・gündem-tartışma',
        '😂・mizah-caps',
        '💡・öneri-kutusu'
      ]
    },
    {
      ad: '🛡️・YÖNETİM & LOG',
      ozelKanal: true,
      kanallar: [
        { ad: '📋・mod-log', ozelKanal: true },
        { ad: '⚠️・uyarı-kayıt', ozelKanal: true },
        { ad: '🚨・güvenlik-alarm', ozelKanal: true }
      ]
    }
  ]
};

function ayirici() {
  return '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
}

module.exports = {
  isimler: ['kur', 'sunucukur', 'sablonkur', 'şablonkur'],
  async calistir({ olay, prefix = '!' }) {
    // Tüm kanalları ve rolleri sildiği için sadece sunucu sahibi veya ADMIN_IDS
    if (!olay.sahipMi) {
      await olay.yanitla(
        [
          `🚫 **Yetki Hatası — Sunucu Kurulumu**`,
          ayirici(),
          `Bu komut tüm kanalları ve rolleri sildiği için yalnızca **sunucu sahibi** veya bot yöneticisi (\`ADMIN_IDS\`) çalıştırabilir.`
        ].join('\n')
      );
      return;
    }

    if (typeof olay.sunucuKur !== 'function') {
      await olay.yanitla(
        [
          `⚠️ **Bağlantı Eksik**`,
          ayirici(),
          `Tebhos rol ve kanal oluşturma aksiyonu henüz bağlanmadı.`
        ].join('\n')
      );
      return;
    }

    const rolSayisi = SUNUCU_SABLONU.roller.length;
    const kategoriSayisi = SUNUCU_SABLONU.kategoriler.length;
    const kanalSayisi = SUNUCU_SABLONU.kategoriler.reduce(
      (toplam, kat) => toplam + kat.kanallar.length,
      0
    );

    const kategoriOzeti = SUNUCU_SABLONU.kategoriler
      .map((k) => `• **${k.ad}** (${k.kanallar.length} kanal)`)
      .join('\n');

    await olay.yanitla(
      [
        `🛠️ **NEXORA SIFIRDAN SUNUCU KURULUMU BAŞLADI**`,
        ayirici(),
        `• 🗑️ **Eski Yapı:** Mevcut kanallar ve silinebilir roller temizlenecek`,
        `• 👑 **Yeni Roller:** ${rolSayisi} adet renkli rol`,
        `• 📂 **Yeni Kategoriler:** ${kategoriSayisi} adet kategori`,
        `• 💬 **Yeni Kanallar:** ${kanalSayisi} adet kanal (sesli odalar dahil)`,
        `• 🔒 **Özel & Kilitli Kanallar:** Yönetim logları gizli, duyuru/kurallar yöneticilere özel`,
        ayirici(),
        `📂 **Kategori Planı:**`,
        kategoriOzeti,
        ayirici(),
        `⏳ *Temizlik ve kurulum tamamlanana kadar lütfen bekle...*`
      ].join('\n')
    );

    const rapor = await olay.sunucuKur(SUNUCU_SABLONU);

    await olay.yanitla(
      [
        `✅ **SUNUCU KURULUMU BAŞARIYLA TAMAMLANDI**`,
        ayirici(),
        `• 🗑️ **Silinen Eski Kanal:** ${rapor?.silinenKanal ?? 0} adet`,
        `• 🧹 **Silinen Eski Rol:** ${rapor?.silinenRol ?? 0} adet`,
        `• 👑 **Oluşturulan Rol:** ${rapor?.olusanRol ?? rolSayisi} adet`,
        `• 📂 **Oluşturulan Kategori:** ${rapor?.olusanKategori ?? kategoriSayisi} adet`,
        `• 💬 **Oluşturulan Kanal:** ${rapor?.olusanKanal ?? kanalSayisi} adet`,
        `• 🔒 **İzin Ayarlanan Kanal:** ${rapor?.izinAyarlanan ?? 0} adet`,
        ayirici(),
        `💡 *İpucu:* Kanal yavaş modları için \`${prefix}yavasmod\` komutunu kullanabilirsin.`
      ].join('\n')
    );
  }
};