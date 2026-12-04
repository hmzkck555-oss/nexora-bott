const fs = require('fs');
const path = require('path');

const veriKlasoru = process.env.DATA_DIR || path.join(__dirname, '..');
const gundemDosyasi = path.join(veriKlasoru, 'gundem.json');
const baslangicZamani = Date.now();

const GUNUN_SORULARI = [
  'Sence gelmiş geçmiş en iyi takım oyunu hangisi ve neden?',
  'Sabahları ilk işin telefonuna bakmak mı, yoksa su/kahve/kahvaltı mı?',
  'Bir günlüğüne süper gücün olsa ne yapardın?',
  'Hızlı ve bol aksiyonlu maçlar mı, yoksa taktiksel çekişmeler mi?',
  'Sunucuda en çok hangi tür etkinlik veya turnuva görmek istersin?',
  'Sence bir ekibi başarıya taşıyan en önemli özellik nedir?'
];

function gundemOku() {
  try {
    if (!fs.existsSync(gundemDosyasi)) return {};
    return JSON.parse(fs.readFileSync(gundemDosyasi, 'utf8'));
  } catch {
    return {};
  }
}

function gundemKaydet(veri) {
  const gecici = `${gundemDosyasi}.tmp`;
  fs.writeFileSync(gecici, JSON.stringify(veri, null, 2), 'utf8');
  fs.renameSync(gecici, gundemDosyasi);
}

function sureBicimle(ms) {
  const toplamSn = Math.floor(ms / 1000);
  const gun = Math.floor(toplamSn / 86400);
  const saat = Math.floor((toplamSn % 86400) / 3600);
  const dakika = Math.floor((toplamSn % 3600) / 60);
  const saniye = toplamSn % 60;
  return `${gun > 0 ? `${gun}g ` : ''}${saat}sa ${dakika}dk ${saniye}sn`;
}

function ayirici() {
  return '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
}

module.exports = {
  isimler: [
    'gundem',
    'gündem',
    'gununsorusu',
    'günün-sorusu',
    'ping',
    'durum',
    'kullanici',
    'kullanıcı',
    'kim',
    'sunucu',
    'botbilgi'
  ],
  async calistir({ olay, argumanlar, prefix = '!', botAdi = 'Nexora', client }) {
    const komut = olay.icerik
      .trim()
      .split(/\s+/)[0]
      .slice(prefix.length)
      .toLowerCase();

    if (komut === 'ping' || komut === 'durum') {
      const gecikmeMs = Math.max(1, Date.now() - (olay?.zamanDamgasi || Date.now()));
      const bellekMb = Math.round(process.memoryUsage().rss / 1024 / 1024);

      await olay.yanitla(
        [
          `⚡ **${botAdi.toUpperCase()} CANLI DURUM RAPORU**`,
          ayirici(),
          `• **Durum:** 🟢 Çevrimiçi ve Bağlı`,
          `• **Tahmini Gecikme:** ~${gecikmeMs} ms`,
          `• **Çalışma Süresi:** ${sureBicimle(Date.now() - baslangicZamani)}`,
          `• **Bellek Kullanımı:** ${bellekMb} MB`,
          `• **Gateway Sequence:** ${client?.seq ?? 0}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'botbilgi') {
      await olay.yanitla(
        [
          `🤖 **${botAdi.toUpperCase()} BOT KİMLİĞİ**`,
          ayirici(),
          `• **Bot Adı:** ${botAdi}`,
          `• **Komut Öneki:** \`${prefix}\``,
          `• **Platform:** Tebhos Gateway v1`,
          `• **Çalışma Süresi:** ${sureBicimle(Date.now() - baslangicZamani)}`,
          `• **Yardım Komutu:** \`${prefix}yardim\``
        ].join('\n')
      );
      return;
    }

    if (komut === 'sunucu') {
      let sunucuAdi = olay?.sunucuId || 'Bilinmeyen Sunucu';
      let uyeSayisi = 'Bilinmiyor';
      let sahipId = 'Bilinmiyor';

      if (
        client &&
        typeof client.sunucuGetir === 'function' &&
        olay?.sunucuId &&
        olay.sunucuId !== 'yerel-sunucu'
      ) {
        try {
          const bilgi = await client.sunucuGetir(olay.sunucuId);
          if (bilgi?.name) sunucuAdi = bilgi.name;
          if (typeof bilgi?.member_count === 'number') uyeSayisi = String(bilgi.member_count);
          if (bilgi?.owner_id) sahipId = String(bilgi.owner_id);
        } catch {
          // Sunucu bilgisi alinamazsa mevcut degerlerle devam et
        }
      }

      await olay.yanitla(
        [
          `🏰 **SUNUCU BİLGİ KARTI**`,
          ayirici(),
          `• **Sunucu Adı:** **${sunucuAdi}**`,
          `• **Sunucu ID:** \`${olay?.sunucuId || 'yerel-sunucu'}\``,
          `• **Sahip ID:** \`${sahipId}\``,
          `• **Üye Sayısı:** ${uyeSayisi}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'kullanici' || komut === 'kullanıcı' || komut === 'kim') {
      const etiketli =
        Array.isArray(olay?.etiketlenenKullanicilar) && olay.etiketlenenKullanicilar[0];
      const ad = etiketli?.username || olay?.yazarAdi || 'Bilinmeyen';
      const id = etiketli?.id || olay?.yazarId || 'Bilinmiyor';
      const yetki = olay?.yoneticiMi ? '🛡️ Yönetici / Yetkili' : '💬 Üye';

      await olay.yanitla(
        [
          `🪪 **KULLANICI PROFİL KARTI**`,
          ayirici(),
          `• **Kullanıcı Adı:** **${ad}**`,
          `• **Kullanıcı ID:** \`${id}\``,
          `• **Yetki Durumu:** ${yetki}`,
          `• **Kanal ID:** \`${olay?.kanalId || 'yerel-kanal'}\``
        ].join('\n')
      );
      return;
    }

    if (komut === 'gununsorusu' || komut === 'günün-sorusu') {
      const soru = GUNUN_SORULARI[Math.floor(Math.random() * GUNUN_SORULARI.length)];
      await olay.yanitla(
        [
          `❓ **GÜNÜN TARTIŞMA SORUSU**`,
          ayirici(),
          `**${soru}**`,
          ayirici(),
          `💬 *Görüşünü yaz, sohbeti hareketlendirelim!*`
        ].join('\n')
      );
      return;
    }

    if (komut === 'gundem' || komut === 'gündem') {
      const tumGundem = gundemOku();
      const sunucuAnahtari = olay?.sunucuId || 'genel';
      const liste = Array.isArray(tumGundem[sunucuAnahtari]) ? tumGundem[sunucuAnahtari] : [];
      const alt = (argumanlar[0] || '').toLowerCase();

      if (alt === 'ekle') {
        const baslik = argumanlar.slice(1).join(' ').trim();
        if (!baslik) {
          await olay.yanitla(
            `⚠️ **Başlık Eksik:** \`${prefix}${komut} ekle Akşam maç kadrosu belirlenecek\``
          );
          return;
        }
        liste.push({
          baslik,
          ekleyen: olay?.yazarAdi || 'Üye',
          tarih: new Date().toLocaleDateString('tr-TR')
        });
        tumGundem[sunucuAnahtari] = liste;
        gundemKaydet(tumGundem);

        await olay.yanitla(
          [
            `🗞️ **GÜNDEME YENİ MADDE EKLENDİ**`,
            ayirici(),
            `• **Sıra:** #${liste.length}`,
            `• **Başlık:** **${baslik}**`,
            `• **Ekleyen:** ${olay?.yazarAdi || 'Üye'}`
          ].join('\n')
        );
        return;
      }

      if (alt === 'sil') {
        if (liste.length === 0) {
          await olay.yanitla(`ℹ️ Silinecek gündem maddesi bulunmuyor.`);
          return;
        }
        const sira = /^\d+$/.test(argumanlar[1] || '') ? parseInt(argumanlar[1], 10) : NaN;
        if (!sira || sira < 1 || sira > liste.length) {
          await olay.yanitla(
            `⚠️ **Geçersiz Numara:** \`1\` ile \`${liste.length}\` arasında bir sıra numarası gir.`
          );
          return;
        }
        const silinen = liste.splice(sira - 1, 1)[0];
        tumGundem[sunucuAnahtari] = liste;
        gundemKaydet(tumGundem);

        await olay.yanitla(`🗑️ **Gündemden Silindi (#${sira}):** ${silinen.baslik}`);
        return;
      }

      if (alt === 'temizle') {
        if (!olay.yoneticiMi) {
          await olay.yanitla(`🚫 Gündem panosunu tamamen temizlemek için yönetici olmalısın.`);
          return;
        }
        tumGundem[sunucuAnahtari] = [];
        gundemKaydet(tumGundem);
        await olay.yanitla(`🧹 **Gündem Panosu Sıfırlandı.**`);
        return;
      }

      if (liste.length === 0) {
        await olay.yanitla(
          [
            `🗞️ **SUNUCU GÜNDEM PANOSU**`,
            ayirici(),
            `Henüz kayıtlı gündem maddesi yok.`,
            `• **Ekle:** \`${prefix}${komut} ekle [başlık]\``
          ].join('\n')
        );
        return;
      }

      const satirlar = liste
        .map(
          (madde, idx) =>
            `**${idx + 1}.** ${madde.baslik} — *${madde.ekleyen}* (${madde.tarih || 'bugün'})`
        )
        .join('\n');

      await olay.yanitla(
        [
          `🗞️ **SUNUCU GÜNDEM PANOSU (${liste.length} Madde)**`,
          ayirici(),
          satirlar,
          ayirici(),
          `• **Ekle:** \`${prefix}${komut} ekle [metin]\` • **Sil:** \`${prefix}${komut} sil [no]\` • **Sıfırla:** \`${prefix}${komut} temizle\``
        ].join('\n')
      );
    }
  }
};
