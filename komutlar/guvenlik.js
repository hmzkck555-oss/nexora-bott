const fs = require('fs');
const path = require('path');

const veriKlasoru = process.env.DATA_DIR || path.join(__dirname, '..');
const guvenlikDosyasi = path.join(veriKlasoru, 'guvenlik.json');

function guvenlikOku() {
  try {
    if (!fs.existsSync(guvenlikDosyasi)) return {};
    return JSON.parse(fs.readFileSync(guvenlikDosyasi, 'utf8'));
  } catch {
    return {};
  }
}

function guvenlikKaydet(veri) {
  const gecici = `${guvenlikDosyasi}.tmp`;
  fs.writeFileSync(gecici, JSON.stringify(veri, null, 2), 'utf8');
  fs.renameSync(gecici, guvenlikDosyasi);
}

function sunucuKaydiGetir(veri, sunucuId) {
  const anahtar = sunucuId || 'genel';
  if (!veri[anahtar]) {
    veri[anahtar] = {
      antiLink: true,
      antiSpam: true,
      acilSavunma: false,
      karantina: []
    };
  }
  if (typeof veri[anahtar].acilSavunma !== 'boolean') {
    veri[anahtar].acilSavunma = false;
  }
  if (!Array.isArray(veri[anahtar].karantina)) {
    veri[anahtar].karantina = [];
  }
  return veri[anahtar];
}

function ayirici() {
  return '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
}

function hedefCoz(olay, arg) {
  if (Array.isArray(olay?.etiketlenenKullanicilar) && olay.etiketlenenKullanicilar.length > 0) {
    const ilk = olay.etiketlenenKullanicilar[0];
    return ilk?.id ? String(ilk.id) : ilk?.username || arg;
  }
  const idEslesme = String(arg || '').match(/\d{5,}/);
  return idEslesme ? idEslesme[0] : arg || null;
}

function hedefEtiket(hedef) {
  return /^\d{5,}$/.test(String(hedef)) ? `<@${hedef}>` : String(hedef);
}

module.exports = {
  isimler: [
    'koruma',
    'guvenlik',
    'güvenlik',
    'karantina',
    'karantinacikar',
    'karantinaçıkar',
    'karantinaliste',
    'guvenlikdurum',
    'güvenlikdurum',
    'savunmamod'
  ],
  async calistir({ olay, argumanlar, prefix = '!' }) {
    if (!olay.yoneticiMi) {
      await olay.yanitla(
        [
          `🚫 **Yetki Yetersiz**`,
          ayirici(),
          `Güvenlik komutlarını yalnızca **Yönetici** yetkisine sahip kişiler kullanabilir.`
        ].join('\n')
      );
      return;
    }

    const komut = olay.icerik
      .trim()
      .split(/\s+/)[0]
      .slice(prefix.length)
      .toLowerCase();

    const tumVeri = guvenlikOku();
    const ayar = sunucuKaydiGetir(tumVeri, olay.sunucuId);

    if (komut === 'guvenlikdurum' || komut === 'güvenlikdurum') {
      await olay.yanitla(
        [
          `🛡️ **SUNUCU GÜVENLİK VE SAVUNMA RAPORU**`,
          ayirici(),
          `• **Link Koruması:** ${ayar.antiLink ? '🟢 Aktif' : '🔴 Kapalı'}`,
          `• **Spam Koruması:** ${ayar.antiSpam ? '🟢 Aktif' : '🔴 Kapalı'}`,
          `• **Acil Savunma Modu:** ${ayar.acilSavunma ? '🚨 AKTİF' : '⚪ Kapalı'}`,
          `• **Karantinadaki Kişi:** **${ayar.karantina.length}** kişi`,
          ayirici(),
          `• *Komutlar:* \`${prefix}koruma\`, \`${prefix}savunmamod\`, \`${prefix}karantina\`, \`${prefix}karantinaliste\``
        ].join('\n')
      );
      return;
    }

    if (komut === 'savunmamod') {
      const secim = (argumanlar[0] || '').toLowerCase();
      if (secim === 'ac' || secim === 'aç' || secim === 'on') {
        ayar.acilSavunma = true;
        ayar.antiLink = true;
        ayar.antiSpam = true;
        guvenlikKaydet(tumVeri);
        await olay.yanitla(
          [
            `🚨 **ACİL SAVUNMA MODU AKTİFLEŞTİRİLDİ**`,
            ayirici(),
            `• **Link Koruması:** 🟢 Zorunlu Aktif`,
            `• **Spam Koruması:** 🟢 Zorunlu Aktif`,
            `• **Durum:** Sunucu yüksek güvenlik seviyesine alındı.`
          ].join('\n')
        );
        return;
      }

      if (secim === 'kapat' || secim === 'off') {
        ayar.acilSavunma = false;
        guvenlikKaydet(tumVeri);
        await olay.yanitla(
          [
            `⚪ **ACİL SAVUNMA MODU KAPATILDI**`,
            ayirici(),
            `• **Durum:** Normal güvenlik moduna dönüldü.`
          ].join('\n')
        );
        return;
      }

      await olay.yanitla(
        `⚠️ **Kullanım:** \`${prefix}savunmamod ac\` veya \`${prefix}savunmamod kapat\``
      );
      return;
    }

    if (komut === 'koruma' || komut === 'guvenlik' || komut === 'güvenlik') {
      const hedefMod = (argumanlar[0] || '').toLowerCase();
      const durumSecimi = (argumanlar[1] || '').toLowerCase();

      if (!hedefMod || hedefMod === 'durum') {
        await olay.yanitla(
          [
            `🛡️ **KORUMA SİSTEMİ AYARLARI**`,
            ayirici(),
            `• **Link Koruması (\`link\`):** ${ayar.antiLink ? '🟢 Açık' : '🔴 Kapalı'}`,
            `• **Spam Koruması (\`spam\`):** ${ayar.antiSpam ? '🟢 Açık' : '🔴 Kapalı'}`,
            `• **Acil Savunma:** ${ayar.acilSavunma ? '🚨 Açık' : '⚪ Kapalı'}`,
            ayirici(),
            `• **Açma:** \`${prefix}koruma link ac\` / \`${prefix}koruma spam ac\``,
            `• **Kapatma:** \`${prefix}koruma link kapat\` / \`${prefix}koruma spam kapat\``
          ].join('\n')
        );
        return;
      }

      const acikMi =
        durumSecimi === 'ac' ||
        durumSecimi === 'aç' ||
        durumSecimi === 'on' ||
        durumSecimi === 'aktif';
      const kapaliMi =
        durumSecimi === 'kapat' ||
        durumSecimi === 'off' ||
        durumSecimi === 'pasif';

      if (!acikMi && !kapaliMi) {
        await olay.yanitla(
          `⚠️ **Geçersiz Durum:** \`ac\` veya \`kapat\` yazmalısın. (*Örnek:* \`${prefix}koruma link ac\`)`
        );
        return;
      }

      if (hedefMod === 'link') {
        ayar.antiLink = acikMi;
        guvenlikKaydet(tumVeri);
        await olay.yanitla(
          `🔗 **Link Koruması** ${acikMi ? '🟢 **Aktif** hale getirildi.' : '🔴 **Kapatıldı**.'}`
        );
        return;
      }

      if (hedefMod === 'spam') {
        ayar.antiSpam = acikMi;
        guvenlikKaydet(tumVeri);
        await olay.yanitla(
          `⚡ **Spam Koruması** ${acikMi ? '🟢 **Aktif** hale getirildi.' : '🔴 **Kapatıldı**.'}`
        );
        return;
      }

      await olay.yanitla(`⚠️ **Geçersiz Koruma Türü:** \`link\` veya \`spam\` kullanabilirsin.`);
      return;
    }

    if (komut === 'karantinaliste') {
      if (ayar.karantina.length === 0) {
        await olay.yanitla(`ℹ️ Karantinada bekleyen kullanıcı bulunmuyor.`);
        return;
      }

      const satirlar = ayar.karantina
        .map(
          (k, i) =>
            `**${i + 1}.** ${hedefEtiket(k.kisi)} — *Sebep:* ${k.sebep} *(${k.tarih})*`
        )
        .join('\n');

      await olay.yanitla(
        [
          `🚨 **KARANTİNA LİSTESİ (${ayar.karantina.length} Kişi)**`,
          ayirici(),
          satirlar
        ].join('\n')
      );
      return;
    }

    if (komut === 'karantina') {
      const kisi = hedefCoz(olay, argumanlar[0]);
      const sebep = argumanlar.slice(1).join(' ').trim() || 'Güvenlik gerekçesi';

      if (!kisi) {
        await olay.yanitla(
          `⚠️ **Kullanıcı Eksik:** \`${prefix}karantina @kişi [sebep]\``
        );
        return;
      }

      if (!ayar.karantina.some((k) => String(k.kisi) === String(kisi))) {
        ayar.karantina.push({
          kisi: String(kisi),
          sebep,
          tarih: new Date().toISOString().slice(0, 10)
        });
        guvenlikKaydet(tumVeri);
      }

      await olay.yanitla(
        [
          `🚨 **KULLANICI KARANTİNAYA ALINDI**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(kisi)}`,
          `• **Sebep:** ${sebep}`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yönetim'}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'karantinacikar' || komut === 'karantinaçıkar') {
      const kisi = hedefCoz(olay, argumanlar[0]);
      if (!kisi) {
        await olay.yanitla(`⚠️ **Kullanıcı Eksik:** \`${prefix}${komut} @kişi\``);
        return;
      }

      const onceki = ayar.karantina.length;
      ayar.karantina = ayar.karantina.filter((k) => String(k.kisi) !== String(kisi));
      guvenlikKaydet(tumVeri);

      if (ayar.karantina.length === onceki) {
        await olay.yanitla(`ℹ️ ${hedefEtiket(kisi)} zaten karantina listesinde görünmüyor.`);
        return;
      }

      await olay.yanitla(
        [
          `✅ **KARANTİNA KAYDI KALDIRILDI**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(kisi)}`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yönetim'}`
        ].join('\n')
      );
    }
  }
};
