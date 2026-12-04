// komutlar/yardim.js
module.exports = {
  isimler: ['yardim', 'yardım', 'help', 'komutlar'],
  async calistir({ olay, prefix = '!', botAdi = 'Nexora', komutlar }) {
    const baslik = botAdi.toUpperCase();
    const gonderen = olay?.yazarAdi ? ` • İsteyen: ${olay.yazarAdi}` : '';
    const komutSayisi =
      komutlar && typeof komutlar.size === 'number' ? ` • ${komutlar.size} Takma Ad` : '';

    const metin = [
      `╔════════════════════════════════════════════════╗`,
      `║   ⚡ ${baslik} TAM KOMUT REHBERİ (Önek: ${prefix})`,
      `╚════════════════════════════════════════════════╝`,
      '',
      `🛠️ **SUNUCU KURULUMU**`,
      `• \`${prefix}kur\` — 12 renkli rol, 6 kategori ve 23 kanallık tam şablon kurar (yalnızca sunucu sahibi)`,
      '',
      `🛡️ **MODERASYON & KAYIT**`,
      `• \`${prefix}uyar @kişi [sebep]\` — Kullanıcıyı uyarır ve kayda işler`,
      `• \`${prefix}uyarilar @kişi\` — Uyarı sayısını ve sebeplerini listeler`,
      `• \`${prefix}uyarisil @kişi [hepsi]\` — Son veya tüm uyarıları siler`,
      `• \`${prefix}notekle @kişi [not]\` / \`${prefix}notlar @kişi\` — Yetkili notu ekler veya okur`,
      `• \`${prefix}sicil @kişi\` — Uyarı ve yetkili notu özetini çıkarır`,
      `• \`${prefix}at @kişi [sebep]\` / \`${prefix}yasakla @kişi [sebep]\` — Atma ve yasaklama`,
      `• \`${prefix}temizle [1-100]\` — Belirtilen sayıda mesajı temizler`,
      `• \`${prefix}yavasmod [0-21600]\` — Kanal yavaş modunu ayarlar veya kapatır`,
      `• \`${prefix}kilit [aç]\` — Kanalı kilitler veya kilidi kaldırır`,
      `• \`${prefix}duyuru [metin]\` — Biçimli duyuru kartı yayınlar`,
      '',
      `🚨 **SUNUCU GÜVENLİĞİ**`,
      `• \`${prefix}koruma [link|spam] [ac|kapat]\` — Link ve spam korumasını yönetir`,
      `• \`${prefix}savunmamod [ac|kapat]\` — Acil savunma modunu açar veya kapatır`,
      `• \`${prefix}guvenlikdurum\` — Güvenlik durum raporunu gösterir`,
      `• \`${prefix}karantina @kişi [sebep]\` / \`${prefix}karantinacikar @kişi\` — Karantina yönetimi`,
      `• \`${prefix}karantinaliste\` — Karantinadaki kullanıcıları listeler`,
      '',
      `🗞️ **GÜNDEM, SUNUCU & BİLGİ**`,
      `• \`${prefix}gundem [ekle|sil|temizle] [metin/no]\` — Sunucu gündem panosu`,
      `• \`${prefix}gununsorusu\` — Sohbet başlatan günün sorusu`,
      `• \`${prefix}sunucu\` / \`${prefix}botbilgi\` — Sunucu ve bot bilgi kartları`,
      `• \`${prefix}kullanici [@kişi]\` — Kullanıcı profil kartı`,
      `• \`${prefix}ping\` / \`${prefix}durum\` — Gecikme, bellek ve çalışma süresi`,
      '',
      `💰 **EKONOMİ & PUAN SİSTEMİ**`,
      `• \`${prefix}bakiye [@kişi]\` — Mevcut NP bakiyesini gösterir`,
      `• \`${prefix}günlük\` — 24 saatte bir günlük NP ödülü verir`,
      `• \`${prefix}çalış\` — Kısa aralıklarla çalışarak NP kazandırır`,
      `• \`${prefix}gönder @kişi [miktar]\` — Başka kullanıcıya NP transfer eder`,
      `• \`${prefix}bahis [miktar]\` — Şans bahsine girer`,
      `• \`${prefix}sıralama\` — Sunucudaki en yüksek NP bakiyelerini sıralar`,
      `• \`${prefix}bakiyever [@kişi] [miktar]\` / \`${prefix}bakiyesil\` / \`${prefix}bakiyeayarla\` — Bakiye ekler, düşer veya ayarlar (yalnızca sunucu sahibi)`,
      '',
      `🎮 **EĞLENCE, MİNİ OYUN & TAKIM**`,
      `• \`${prefix}zar\` • \`${prefix}yazitura\` • \`${prefix}sayi [min] [max]\` • \`${prefix}kura [a|b|c]\``,
      `• \`${prefix}espri\` • \`${prefix}söz\` • \`${prefix}takıl [@kişi]\` • \`${prefix}ship [@kişi1] [@kişi2]\``,
      `• \`${prefix}şans [konu]\` • \`${prefix}anket [soru | şık1 | şık2]\` • \`${prefix}sec [a | b | c]\``,
      `• \`${prefix}kadro [k1 | k2 ...]\` • \`${prefix}8top [soru]\` • \`${prefix}ters [metin]\` • \`${prefix}karıştır [metin]\``,
      '',
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `💡 *Önek:* \`${prefix}\`${komutSayisi}${gonderen}`
    ].join('\n');

    await olay.yanitla(metin);
  }
};
