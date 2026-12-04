const fs = require('fs');
const path = require('path');

const veriKlasoru = process.env.DATA_DIR || path.join(__dirname, '..');
const uyariDosyasi = path.join(veriKlasoru, 'uyarilar.json');
const notDosyasi = path.join(veriKlasoru, 'mod_notlar.json');

function jsonOku(dosyaYolu) {
  try {
    if (!fs.existsSync(dosyaYolu)) return {};
    return JSON.parse(fs.readFileSync(dosyaYolu, 'utf8'));
  } catch {
    return {};
  }
}

function jsonKaydet(dosyaYolu, veri) {
  const gecici = `${dosyaYolu}.tmp`;
  fs.writeFileSync(gecici, JSON.stringify(veri, null, 2), 'utf8');
  fs.renameSync(gecici, dosyaYolu);
}

function ayirici() {
  return '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
}

function tarihSaat() {
  return new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });
}

function hedefKullaniciCoz(olay, arguman) {
  if (Array.isArray(olay?.etiketlenenKullanicilar) && olay.etiketlenenKullanicilar.length > 0) {
    const ilk = olay.etiketlenenKullanicilar[0];
    if (ilk?.id) return String(ilk.id);
  }
  const idEslesme = String(arguman || '').match(/\d{5,}/);
  if (idEslesme) return idEslesme[0];
  return arguman ? String(arguman).trim() : null;
}

function hedefEtiket(hedef) {
  return /^\d{5,}$/.test(String(hedef)) ? `<@${hedef}>` : String(hedef);
}

module.exports = {
  isimler: [
    'uyar',
    'at',
    'yasakla',
    'temizle',
    'uyarilar',
    'uyarılar',
    'uyarisil',
    'uyarısil',
    'uyaritemizle',
    'yavasmod',
    'yavaşmod',
    'slowmode',
    'kilit',
    'lock',
    'duyuru',
    'notekle',
    'notlar',
    'sicil'
  ],
  async calistir({ olay, argumanlar, prefix = '!', botAdi = 'Nexora', client }) {
    if (!olay.yoneticiMi) {
      await olay.yanitla(
        [
          `🚫 **Yetki Yetersiz**`,
          ayirici(),
          `Bu moderasyon komutunu kullanmak için **Yönetici** yetkisine sahip olmalısın.`
        ].join('\n')
      );
      return;
    }

    const komut = olay.icerik
      .trim()
      .split(/\s+/)[0]
      .slice(prefix.length)
      .toLowerCase();

    const kayitlar = jsonOku(uyariDosyasi);
    const notKayitlari = jsonOku(notDosyasi);
    const sunucuAnahtari = olay.sunucuId || 'genel';
    kayitlar[sunucuAnahtari] = kayitlar[sunucuAnahtari] || {};
    notKayitlari[sunucuAnahtari] = notKayitlari[sunucuAnahtari] || {};

    if (komut === 'temizle') {
      const adet = /^\d+$/.test(argumanlar[0] || '') ? parseInt(argumanlar[0], 10) : NaN;
      if (!adet || adet < 1 || adet > 100) {
        await olay.yanitla(
          [
            `⚠️ **Geçersiz Mesaj Sayısı**`,
            ayirici(),
            `• **Geçerli Aralık:** \`1\` ile \`100\` arası`,
            `• **Örnek Kullanım:** \`${prefix}temizle 20\``
          ].join('\n')
        );
        return;
      }

      if (typeof olay.mesajSil !== 'function') {
        await olay.yanitla(`⚠️ Mesaj silme aksiyonu bağlı değil.`);
        return;
      }

      try {
        await olay.mesajSil(adet);
      } catch (hata) {
        await olay.yanitla(`❌ **Mesajlar Silinemedi:** ${hata?.message || 'Bilinmeyen hata'}`);
        return;
      }

      await olay.yanitla(
        [
          `🧹 **SOHBET TEMİZLENDİ**`,
          ayirici(),
          `• **Silinen Mesaj:** **${adet}** adet`,
          `• **Kanal:** <#${olay.kanalId || 'aktif-kanal'}>`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
          `• **Zaman:** ${tarihSaat()}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'yavasmod' || komut === 'yavaşmod' || komut === 'slowmode') {
      const saniye = /^\d+$/.test(argumanlar[0] || '') ? parseInt(argumanlar[0], 10) : NaN;
      if (Number.isNaN(saniye) || saniye < 0 || saniye > 21600) {
        await olay.yanitla(
          [
            `⚠️ **Geçersiz Yavaş Mod Süresi**`,
            ayirici(),
            `• **Geçerli Aralık:** \`0\` (kapalı) ile \`21600\` saniye (6 saat)`,
            `• **Örnek Kullanım:** \`${prefix}yavasmod 15\``
          ].join('\n')
        );
        return;
      }

      try {
        if (typeof olay.yavasModAyarla === 'function') {
          await olay.yavasModAyarla(saniye);
        } else if (
          client &&
          typeof client.istek === 'function' &&
          olay.kanalId &&
          olay.kanalId !== 'yerel-kanal'
        ) {
          await client.istek(`/channels/${olay.kanalId}`, {
            method: 'PATCH',
            body: JSON.stringify({ rate_limit_per_user: saniye })
          });
        } else {
          await olay.yanitla(`⚠️ Yavaş mod aksiyonu bu ortamda desteklenmiyor.`);
          return;
        }
      } catch (hata) {
        await olay.yanitla(`❌ **Yavaş Mod Güncellenemedi:** ${hata?.message || 'Hata'}`);
        return;
      }

      await olay.yanitla(
        [
          `🐢 **KANAL YAVAŞ MODU GÜNCELLENDİ**`,
          ayirici(),
          `• **Yeni Süre:** ${saniye === 0 ? '🔴 Kapalı (0 sn)' : `🟢 Aktif (${saniye} saniye)`}`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
          `• **Zaman:** ${tarihSaat()}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'kilit' || komut === 'lock') {
      const alt = (argumanlar[0] || '').toLowerCase();
      const acModu = alt === 'ac' || alt === 'aç' || alt === 'unlock';

      if (typeof olay.kanalKilitle !== 'function') {
        await olay.yanitla(`⚠️ Kanal kilitleme aksiyonu bağlı değil.`);
        return;
      }

      try {
        await olay.kanalKilitle(!acModu);
      } catch (hata) {
        await olay.yanitla(`❌ **Kanal Kilidi Değiştirilemedi:** ${hata?.message || 'Hata'}`);
        return;
      }

      await olay.yanitla(
        acModu
          ? [
              `🔓 **KANAL KİLİDİ AÇILDI**`,
              ayirici(),
              `• **Durum:** Üyeler tekrar mesaj gönderebilir`,
              `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
              `• **Zaman:** ${tarihSaat()}`
            ].join('\n')
          : [
              `🔒 **KANAL KİLİTLENDİ**`,
              ayirici(),
              `• **Durum:** Mesaj gönderimi kilitlendi`,
              `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
              `• **Açma Komutu:** \`${prefix}${komut} aç\``
            ].join('\n')
      );
      return;
    }

    if (komut === 'duyuru') {
      const metin = argumanlar.join(' ').trim();
      if (!metin) {
        await olay.yanitla(
          [
            `⚠️ **Duyuru Metni Eksik**`,
            ayirici(),
            `• **Örnek Kullanım:** \`${prefix}duyuru Akşam 21.00'de turnuva lobisi açılıyor!\``
          ].join('\n')
        );
        return;
      }

      await olay.yanitla(
        [
          `📢 **${botAdi.toUpperCase()} RESMİ DUYURU**`,
          ayirici(),
          metin,
          ayirici(),
          `• **Yayınlayan:** **${olay.yazarAdi || 'Yönetim'}**`,
          `• **Tarih:** ${tarihSaat()}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'notekle') {
      const hedef = hedefKullaniciCoz(olay, argumanlar[0]);
      const notMetni = argumanlar.slice(1).join(' ').trim();

      if (!hedef || !notMetni) {
        await olay.yanitla(
          [
            `⚠️ **Eksik Bilgi**`,
            ayirici(),
            `• **Kullanım:** \`${prefix}notekle @kişi [not içeriği]\``,
            `• **Örnek:** \`${prefix}notekle @kisi Etkinliklerde çok aktif\``
          ].join('\n')
        );
        return;
      }

      notKayitlari[sunucuAnahtari][hedef] = notKayitlari[sunucuAnahtari][hedef] || [];
      notKayitlari[sunucuAnahtari][hedef].push({
        not: notMetni,
        ekleyen: olay.yazarAdi || 'Yetkili',
        tarih: tarihSaat()
      });
      jsonKaydet(notDosyasi, notKayitlari);

      await olay.yanitla(
        [
          `📝 **YETKİLİ NOTU KAYDEDİLDİ**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
          `• **Not:** ${notMetni}`,
          `• **Ekleyen:** ${olay.yazarAdi || 'Yetkili'}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'notlar') {
      const hedef = hedefKullaniciCoz(olay, argumanlar[0]);
      if (!hedef) {
        await olay.yanitla(`⚠️ **Kullanıcı Belirt:** \`${prefix}notlar @kişi\``);
        return;
      }

      const liste = notKayitlari[sunucuAnahtari][hedef] || [];
      if (liste.length === 0) {
        await olay.yanitla(`ℹ️ ${hedefEtiket(hedef)} için kayıtlı yetkili notu bulunmuyor.`);
        return;
      }

      const satirlar = liste
        .slice(-5)
        .map((n, i) => `**${i + 1}.** ${n.not} *(${n.ekleyen} • ${n.tarih})*`)
        .join('\n');

      await olay.yanitla(
        [
          `🗂️ **KULLANICI NOTLARI (${hedefEtiket(hedef)})**`,
          ayirici(),
          satirlar
        ].join('\n')
      );
      return;
    }

    if (komut === 'sicil') {
      const hedef = hedefKullaniciCoz(olay, argumanlar[0]);
      if (!hedef) {
        await olay.yanitla(`⚠️ **Kullanıcı Belirt:** \`${prefix}sicil @kişi\``);
        return;
      }

      const uyariBilgi = kayitlar[sunucuAnahtari][hedef] || { sayi: 0, sebepler: [] };
      const notBilgi = notKayitlari[sunucuAnahtari][hedef] || [];

      await olay.yanitla(
        [
          `📁 **MODERASYON SİCİL RAPORU**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
          `• **Toplam Uyarı:** **${uyariBilgi.sayi}**`,
          `• **Kayıtlı Yetkili Notu:** **${notBilgi.length}**`,
          `• **Son Uyarı Sebepleri:** ${
            uyariBilgi.sebepler.length ? uyariBilgi.sebepler.slice(-3).join(' • ') : 'Yok'
          }`
        ].join('\n')
      );
      return;
    }

    if (komut === 'uyarilar' || komut === 'uyarılar') {
      const hedef = hedefKullaniciCoz(olay, argumanlar[0]);
      if (!hedef) {
        await olay.yanitla(`⚠️ **Kullanıcı Belirt:** \`${prefix}${komut} @kişi\``);
        return;
      }

      const kisiVerisi = kayitlar[sunucuAnahtari][hedef] || { sayi: 0, sebepler: [] };
      const detay = kisiVerisi.sebepler.length
        ? kisiVerisi.sebepler.map((s, i) => `  ${i + 1}. ${s}`).join('\n')
        : '  • Kayıtlı uyarı sebebi yok.';

      await olay.yanitla(
        [
          `📋 **UYARI GEÇMİŞİ**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
          `• **Toplam Uyarı:** **${kisiVerisi.sayi}**`,
          `• **Sebepler:**`,
          detay
        ].join('\n')
      );
      return;
    }

    if (komut === 'uyarisil' || komut === 'uyarısil' || komut === 'uyaritemizle') {
      const hedef = hedefKullaniciCoz(olay, argumanlar[0]);
      if (!hedef) {
        await olay.yanitla(`⚠️ **Kullanıcı Belirt:** \`${prefix}${komut} @kişi [hepsi]\``);
        return;
      }

      const mevcut = kayitlar[sunucuAnahtari][hedef];
      if (!mevcut || mevcut.sayi === 0) {
        await olay.yanitla(`ℹ️ ${hedefEtiket(hedef)} kullanıcısının zaten uyarısı bulunmuyor.`);
        return;
      }

      const mod = (argumanlar[1] || '').toLowerCase();
      if (mod === 'hepsi' || mod === 'tumu' || mod === 'tümü' || mevcut.sayi === 1) {
        delete kayitlar[sunucuAnahtari][hedef];
        jsonKaydet(uyariDosyasi, kayitlar);
        await olay.yanitla(
          [
            `🗑️ **TÜM UYARILAR TEMİZLENDİ**`,
            ayirici(),
            `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
            `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`
          ].join('\n')
        );
      } else {
        mevcut.sayi -= 1;
        mevcut.sebepler.pop();
        kayitlar[sunucuAnahtari][hedef] = mevcut;
        jsonKaydet(uyariDosyasi, kayitlar);
        await olay.yanitla(
          [
            `➖ **SON UYARI KALDIRILDI**`,
            ayirici(),
            `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
            `• **Kalan Uyarı:** **${mevcut.sayi}**`,
            `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`
          ].join('\n')
        );
      }
      return;
    }

    const hedef = hedefKullaniciCoz(olay, argumanlar[0]);
    const sebep = argumanlar.slice(1).join(' ').trim() || 'Sebep belirtilmedi';

    if (!hedef) {
      await olay.yanitla(
        [
          `⚠️ **Hedef Kullanıcı Eksik**`,
          ayirici(),
          `• **Kullanım:** \`${prefix}${komut} @kişi [sebep]\``
        ].join('\n')
      );
      return;
    }

    if (komut === 'uyar') {
      const mevcut = kayitlar[sunucuAnahtari][hedef] || { sayi: 0, sebepler: [] };
      mevcut.sayi += 1;
      mevcut.sebepler.push(sebep);
      kayitlar[sunucuAnahtari][hedef] = mevcut;
      jsonKaydet(uyariDosyasi, kayitlar);

      await olay.yanitla(
        [
          `⚠️ **KULLANICI UYARILDI**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
          `• **Toplam Uyarı:** **${mevcut.sayi}**`,
          `• **Sebep:** ${sebep}`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
          `• **Zaman:** ${tarihSaat()}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'at') {
      try {
        if (typeof olay.kullaniciAt === 'function') {
          await olay.kullaniciAt(hedef, sebep);
        } else if (
          client &&
          typeof client.uyeAt === 'function' &&
          /^\d{5,}$/.test(hedef) &&
          olay.sunucuId &&
          olay.sunucuId !== 'yerel-sunucu'
        ) {
          await client.uyeAt(olay.sunucuId, hedef, sebep);
        } else {
          await olay.yanitla(`⚠️ Kullanıcı atma aksiyonu bu ortamda desteklenmiyor.`);
          return;
        }
      } catch (hata) {
        await olay.yanitla(`❌ **Kullanıcı Atılamadı:** ${hata?.message || 'Hata'}`);
        return;
      }

      await olay.yanitla(
        [
          `👢 **KULLANICI SUNUCUDAN ATILDI**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
          `• **Sebep:** ${sebep}`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
          `• **Zaman:** ${tarihSaat()}`
        ].join('\n')
      );
      return;
    }

    if (komut === 'yasakla') {
      try {
        if (typeof olay.kullaniciYasakla === 'function') {
          await olay.kullaniciYasakla(hedef, sebep);
        } else if (
          client &&
          typeof client.uyeYasakla === 'function' &&
          /^\d{5,}$/.test(hedef) &&
          olay.sunucuId &&
          olay.sunucuId !== 'yerel-sunucu'
        ) {
          await client.uyeYasakla(olay.sunucuId, hedef, { reason: sebep });
        } else {
          await olay.yanitla(`⚠️ Yasaklama aksiyonu bu ortamda desteklenmiyor.`);
          return;
        }
      } catch (hata) {
        await olay.yanitla(`❌ **Kullanıcı Yasaklanamadı:** ${hata?.message || 'Hata'}`);
        return;
      }

      await olay.yanitla(
        [
          `🔨 **KULLANICI SUNUCUDAN YASAKLANDI**`,
          ayirici(),
          `• **Kullanıcı:** ${hedefEtiket(hedef)}`,
          `• **Sebep:** ${sebep}`,
          `• **Yetkili:** ${olay.yazarAdi || 'Yetkili'}`,
          `• **Zaman:** ${tarihSaat()}`
        ].join('\n')
      );
    }
  }
};
