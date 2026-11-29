require('dotenv').config();
const fs = require('fs');
const path = require('path');
const http = require('http');
const readline = require('readline');
const WebSocket = require('ws');
const { TebhosClient } = require('./tebhosClient');

const botAdi = process.env.BOT_NAME || 'Nexora';
const prefix = process.env.PREFIX || '!';
const token = process.env.BOT_TOKEN;
const baseUrl = (process.env.TEBHOS_BASE_URL || '').trim();
// Botlar icin ayrilmis adresler (Cloudflare dogrulamasindan gecer, bulut hostinglerde calisir)
const apiUrl = (process.env.TEBHOS_API_URL || '').trim();
const gatewayUrlAyari = (process.env.TEBHOS_GATEWAY_URL || '').trim();
const port = Number(process.env.PORT || 0);
// Sunucuya yeni giren uyelere otomatik verilecek rol ID'si ve hos geldin kanali ID'si
const otoRolId = (process.env.AUTO_ROLE_ID || '1576647311407185922').trim();
const hosGeldinKanalId = (process.env.WELCOME_CHANNEL_ID || '1576647337684500484').trim();
const adminIdListesi = new Set(
  (process.env.ADMIN_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
);

const sunucuSahibiCache = new Map();
const sunucuRolCache = new Map();
const aktifKurulumSunuculari = new Set();

const VIEW_CHANNEL = 1n << 10n; // 1024
const SEND_MESSAGES = 1n << 11n; // 2048
const ADMINISTRATOR = 1n << 3n; // 8

if (!token) {
  console.error(`[${botAdi}] Hata: ortam degiskenlerinde BOT_TOKEN bos.`);
  process.exit(1);
}

// Beklenmeyen bir hata botu sessizce dusurmesin
process.on('unhandledRejection', (sebep) => {
  console.error(`[${botAdi}] Yakalanmayan promise hatasi:`, sebep);
});
process.on('uncaughtException', (hata) => {
  console.error(`[${botAdi}] Yakalanmayan hata:`, hata);
});

// Kalici veri klasoru (hostingde disk baglarsan DATA_DIR ile goster)
const veriKlasoru = process.env.DATA_DIR || __dirname;
try {
  fs.mkdirSync(veriKlasoru, { recursive: true });
} catch (hata) {
  console.error(`[${botAdi}] Veri klasoru olusturulamadi (${veriKlasoru}):`, hata.message);
}

const client = new TebhosClient({ baseUrl, apiUrl, token, botAdi });
const komutlar = new Map();
const komutKlasoru = path.join(__dirname, 'komutlar');
const komutDosyalari = fs.readdirSync(komutKlasoru).filter((f) => f.endsWith('.js'));

for (const dosya of komutDosyalari) {
  const komut = require(path.join(komutKlasoru, dosya));
  for (const ad of komut.isimler) {
    komutlar.set(ad, komut);
  }
}

function bekle(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function guvenliApiIstegi(yol, secenekler = {}, denemeSayisi = 0) {
  try {
    return await client.istek(yol, secenekler);
  } catch (hata) {
    const mesaj = String(hata?.message || '');
    const eslesme = mesaj.match(/"retry_after"\s*:\s*([0-9.]+)/);
    const isRateLimited = mesaj.includes('429') || mesaj.includes('RATE_LIMITED');

    if (isRateLimited && denemeSayisi < 6) {
      const beklemeSn = eslesme ? parseFloat(eslesme[1]) : 3;
      const beklemeMs = Math.ceil((beklemeSn + 0.3) * 1000);
      console.log(
        `[${botAdi}] Rate limit (429) algilandi -> ${yol} icin ${beklemeMs}ms beklenip tekrar denenecek...`
      );
      await bekle(beklemeMs);
      return guvenliApiIstegi(yol, secenekler, denemeSayisi + 1);
    }

    throw hata;
  }
}

async function uyeyeRolVer(guildId, userId, roleId) {
  if (!guildId || !userId || !roleId || !client.apiRoot) return false;
  try {
    if (typeof client.uyeRolEkle === 'function') {
      await client.uyeRolEkle(guildId, userId, roleId);
    } else if (typeof client.rolVer === 'function') {
      await client.rolVer(guildId, userId, roleId);
    } else {
      await guvenliApiIstegi(`/guilds/${guildId}/members/${userId}/roles/${roleId}`, {
        method: 'PUT'
      });
    }
    console.log(`[${botAdi}] Oto rol verildi -> Sunucu: ${guildId}, Uye: ${userId}, Rol: ${roleId}`);
    return true;
  } catch (hata) {
    console.error(
      `[${botAdi}] Oto rol verilemedi (Sunucu: ${guildId}, Uye: ${userId}, Rol: ${roleId}):`,
      hata?.message || hata
    );
    return false;
  }
}

async function hosGeldinMesajiGonder(userId, kullaniciVerisi = {}) {
  if (!hosGeldinKanalId || !userId || !client.apiRoot) return;
  const etiket = `<@${userId}>`;
  const mesajMetni = `Hoş geldin ${etiket}! 🎉 Sunucumuza katıldığın için mutluyuz, keyifli sohbetler!`;

  try {
    await client.mesajGonder(hosGeldinKanalId, { content: mesajMetni });
    console.log(`[${botAdi}] Hos geldin mesaji gonderildi -> Uye: ${userId}`);
  } catch (hata) {
    console.error(`[${botAdi}] Hos geldin mesaji gonderilemedi:`, hata?.message || hata);
  }
}

async function yeniUyeGirisiniIsle(veri, donusen = {}) {
  const uyeVerisi = donusen?.uye || donusen?.member || veri?.member || veri || {};
  const kullaniciVerisi = uyeVerisi?.user || veri?.user || donusen?.user || {};
  const guildId = String(
    donusen?.sunucuId || donusen?.guildId || veri?.guild_id || uyeVerisi?.guild_id || ''
  ).trim();
  const userId = String(
    donusen?.kullaniciId || donusen?.userId || kullaniciVerisi?.id || uyeVerisi?.user_id || veri?.user_id || ''
  ).trim();

  if (!guildId || !userId) return;
  if (kullaniciVerisi?.bot === true || uyeVerisi?.bot === true) return;

  await bekle(400);

  if (otoRolId) {
    await uyeyeRolVer(guildId, userId, otoRolId);
  }

  if (hosGeldinKanalId) {
    await hosGeldinMesajiGonder(userId, kullaniciVerisi);
  }
}

function gatewayUrlHazirla(hamUrl) {
  try {
    const url = new URL(hamUrl);
    if (!url.searchParams.get('v')) {
      url.searchParams.set('v', '1');
    }
    return url.toString();
  } catch {
    const ayirici = hamUrl.includes('?') ? '&' : '?';
    return `${hamUrl}${ayirici}v=1`;
  }
}

function renkHexToInt(hex) {
  if (!hex || typeof hex !== 'string') return 0;
  const temiz = hex.replace('#', '').trim();
  const sayi = parseInt(temiz, 16);
  return Number.isNaN(sayi) ? 0 : sayi;
}

function kanalIzinOverwriteleriOlustur(guildId, olusanRoller, secenekler = {}) {
  const overwrites = [];
  const everyoneId = String(guildId);

  if (secenekler.ozelKanal) {
    overwrites.push({
      id: everyoneId,
      type: 0,
      allow: '0',
      deny: String(VIEW_CHANNEL | SEND_MESSAGES)
    });

    for (const r of olusanRoller) {
      if (r.yonetici || r.yetkili) {
        overwrites.push({
          id: String(r.id),
          type: 0,
          allow: String(VIEW_CHANNEL | SEND_MESSAGES),
          deny: '0'
        });
      }
    }
  } else if (secenekler.sadeceYoneticiYazar) {
    overwrites.push({
      id: everyoneId,
      type: 0,
      allow: String(VIEW_CHANNEL),
      deny: String(SEND_MESSAGES)
    });

    for (const r of olusanRoller) {
      if (r.yonetici) {
        overwrites.push({
          id: String(r.id),
          type: 0,
          allow: String(VIEW_CHANNEL | SEND_MESSAGES),
          deny: '0'
        });
      }
    }
  }

  return overwrites;
}

async function kanalIzinleriniUygula(channelId, overwrites) {
  if (!channelId || !Array.isArray(overwrites) || overwrites.length === 0) return false;
  let uygulandi = false;

  for (const ow of overwrites) {
    try {
      await guvenliApiIstegi(`/channels/${channelId}/permissions/${ow.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          id: ow.id,
          type: ow.type,
          allow: ow.allow,
          deny: ow.deny
        })
      });
      uygulandi = true;
      await bekle(250);
    } catch {
      // Tebhos'ta izin overwrite endpoint'i farkliysa sessizce gec
    }
  }

  return uygulandi;
}

function izinBayragiYoneticiMi(deger) {
  if (!deger) return false;
  if (typeof deger === 'boolean') return deger;

  try {
    const bayrak = BigInt(deger);
    const MANAGE_GUILD = 1n << 5n;
    const MANAGE_CHANNELS = 1n << 4n;
    const BAN_MEMBERS = 1n << 2n;
    const KICK_MEMBERS = 1n << 1n;
    const MANAGE_MESSAGES = 1n << 13n;
    const yetkiMaskesi =
      ADMINISTRATOR |
      MANAGE_GUILD |
      MANAGE_CHANNELS |
      BAN_MEMBERS |
      KICK_MEMBERS |
      MANAGE_MESSAGES;
    return (bayrak & yetkiMaskesi) !== 0n;
  } catch {
    const metin = String(deger).toLowerCase();
    return (
      metin.includes('administrator') ||
      metin.includes('manage_guild') ||
      metin.includes('manage_messages') ||
      metin.includes('ban_members') ||
      metin.includes('kick_members')
    );
  }
}

async function yoneticiMiHesapla(veri) {
  const yazarId = veri?.author?.id ? String(veri.author.id) : null;
  if (!yazarId) return false;

  if (adminIdListesi.has(yazarId)) {
    return true;
  }

  const uye = veri?.member || {};
  if (
    izinBayragiYoneticiMi(uye.permissions) ||
    izinBayragiYoneticiMi(veri?.permissions)
  ) {
    return true;
  }

  const sunucuId = veri?.guild_id ? String(veri.guild_id) : null;
  if (!sunucuId || !client.apiRoot) {
    return false;
  }

  try {
    let sahipId = sunucuSahibiCache.get(sunucuId);
    if (!sahipId) {
      const sunucu = await client.sunucuGetir(sunucuId);
      if (sunucu?.owner_id) {
        sahipId = String(sunucu.owner_id);
        sunucuSahibiCache.set(sunucuId, sahipId);
      }
      if (Array.isArray(sunucu?.roles)) {
        sunucuRolCache.set(sunucuId, sunucu.roles);
      }
    }

    if (sahipId && sahipId === yazarId) {
      return true;
    }

    const uyeRolleri = Array.isArray(uye.roles) ? uye.roles.map(String) : [];
    if (uyeRolleri.length > 0) {
      let roller = sunucuRolCache.get(sunucuId);
      if (!roller && typeof client.istek === 'function') {
        try {
          roller = await guvenliApiIstegi(`/guilds/${sunucuId}/roles`);
          if (Array.isArray(roller)) {
            sunucuRolCache.set(sunucuId, roller);
          }
        } catch {
          // Rol listesi alinamazsa sessizce devam et
        }
      }

      if (Array.isArray(roller)) {
        const eslesenRoller = roller.filter((r) => uyeRolleri.includes(String(r?.id)));
        if (eslesenRoller.some((r) => izinBayragiYoneticiMi(r?.permissions))) {
          return true;
        }
      }
    }
  } catch {
    // API sorgusu basarisiz olursa false dondur
  }

  return false;
}

// Yikici komutlar (!kur gibi) icin: yalnizca ADMIN_IDS listesi veya sunucu sahibi
async function sahipMiHesapla(veri) {
  const yazarId = veri?.author?.id ? String(veri.author.id) : null;
  if (!yazarId) return false;
  if (adminIdListesi.has(yazarId)) return true;

  const sunucuId = veri?.guild_id ? String(veri.guild_id) : null;
  if (!sunucuId || !client.apiRoot) return false;

  try {
    let sahipId = sunucuSahibiCache.get(sunucuId);
    if (!sahipId) {
      const sunucu = await client.sunucuGetir(sunucuId);
      if (sunucu?.owner_id) {
        sahipId = String(sunucu.owner_id);
        sunucuSahibiCache.set(sunucuId, sahipId);
      }
    }
    return Boolean(sahipId && sahipId === yazarId);
  } catch {
    return false;
  }
}

function tebhosAksiyonlariOlustur(rawMessage) {
  const channelId = rawMessage?.channel_id;
  const guildId = rawMessage?.guild_id;
  if (!channelId || !client.apiRoot) return {};

  return {
    yanitla: async (yanitMetni) => {
      return client.mesajGonder(channelId, {
        content: yanitMetni,
        message_reference: rawMessage?.id
          ? {
              message_id: rawMessage.id,
              channel_id: channelId,
              guild_id: guildId,
              type: 0
            }
          : undefined
      });
    },
    mesajSil: async (adet) => {
      const mesajlar = await client.mesajlariListele(channelId, { limit: adet });
      if (!Array.isArray(mesajlar)) return;
      for (const m of mesajlar) {
        if (m?.id) {
          await client.mesajSil(channelId, m.id);
          await bekle(250);
        }
      }
    },
    kullaniciAt: async (hedef, sebep) => {
      const id = String(hedef || '').match(/\d{5,}/)?.[0];
      if (!guildId || !id) return;
      await client.uyeAt(guildId, id, sebep);
    },
    kullaniciYasakla: async (hedef, sebep) => {
      const id = String(hedef || '').match(/\d{5,}/)?.[0];
      if (!guildId || !id) return;
      await client.uyeYasakla(guildId, id, { reason: sebep });
    },
    sunucuKur: async (sablon) => {
      const rapor = {
        silinenKanal: 0,
        silinenRol: 0,
        olusanRol: 0,
        olusanKategori: 0,
        olusanKanal: 0,
        izinAyarlanan: 0
      };

      if (!guildId || !sablon) return rapor;
      if (aktifKurulumSunuculari.has(String(guildId))) {
        console.log(`[${botAdi}] ${guildId} sunucusunda kurulum zaten devam ediyor.`);
        return rapor;
      }

      aktifKurulumSunuculari.add(String(guildId));

      try {
        if (sablon.eskiyiTemizle !== false && typeof client.istek === 'function') {
          try {
            const mevcutKanallar = await guvenliApiIstegi(`/guilds/${guildId}/channels`);
            console.log(
              `[${botAdi}] Mevcut kanal sayisi: ${Array.isArray(mevcutKanallar) ? mevcutKanallar.length : 0}`
            );
            if (Array.isArray(mevcutKanallar)) {
              for (const kanal of mevcutKanallar) {
                if (!kanal?.id) continue;
                try {
                  await guvenliApiIstegi(`/channels/${kanal.id}`, { method: 'DELETE' });
                  rapor.silinenKanal += 1;
                  await bekle(500);
                } catch (hata) {
                  console.error(
                    `[${botAdi}] Eski kanal silinemedi (${kanal.name || kanal.id}):`,
                    hata.message
                  );
                }
              }
            }
          } catch (hata) {
            console.error(`[${botAdi}] Mevcut kanallar listelenemedi:`, hata.message);
          }

          try {
            let mevcutRoller = null;
            try {
              mevcutRoller = await guvenliApiIstegi(`/guilds/${guildId}/roles`);
            } catch {
              const sunucuBilgi = await client.sunucuGetir(guildId);
              mevcutRoller = sunucuBilgi?.roles || null;
            }

            console.log(
              `[${botAdi}] Mevcut rol sayisi: ${Array.isArray(mevcutRoller) ? mevcutRoller.length : 0}`
            );
            if (Array.isArray(mevcutRoller)) {
              for (const rol of mevcutRoller) {
                if (!rol?.id) continue;
                const rolAdi = String(rol.name || '').toLowerCase();
                if (
                  String(rol.id) === String(guildId) ||
                  rolAdi === '@everyone' ||
                  rolAdi === botAdi.toLowerCase() ||
                  rol.managed === true
                ) {
                  continue;
                }

                try {
                  await guvenliApiIstegi(`/guilds/${guildId}/roles/${rol.id}`, {
                    method: 'DELETE'
                  });
                  rapor.silinenRol += 1;
                  await bekle(500);
                } catch (hata) {
                  console.error(
                    `[${botAdi}] Eski rol silinemedi (${rol.name || rol.id}):`,
                    hata.message
                  );
                }
              }
            }
          } catch (hata) {
            console.error(`[${botAdi}] Mevcut roller listelenemedi:`, hata.message);
          }
        }

        const olusanRoller = [];
        const roller = Array.isArray(sablon.roller) ? sablon.roller : [];
        for (const rol of roller) {
          try {
            const olusanRol = await guvenliApiIstegi(`/guilds/${guildId}/roles`, {
              method: 'POST',
              body: JSON.stringify({
                name: rol.ad,
                color: renkHexToInt(rol.renk),
                permissions: rol.yonetici ? String(ADMINISTRATOR) : undefined
              })
            });
            rapor.olusanRol += 1;
            if (olusanRol?.id) {
              olusanRoller.push({
                id: olusanRol.id,
                ad: rol.ad,
                yonetici: Boolean(rol.yonetici),
                yetkili: Boolean(rol.yetkili)
              });
            }
            await bekle(500);
          } catch (hata) {
            console.error(`[${botAdi}] Rol olusturma hatasi (${rol.ad}):`, hata.message);
          }
        }

        const kategoriler = Array.isArray(sablon.kategoriler) ? sablon.kategoriler : [];
        for (const kategori of kategoriler) {
          let kategoriId = null;
          const kategoriOverwrites = kanalIzinOverwriteleriOlustur(guildId, olusanRoller, {
            ozelKanal: Boolean(kategori.ozelKanal)
          });

          try {
            const olusanKategori = await guvenliApiIstegi(`/guilds/${guildId}/channels`, {
              method: 'POST',
              body: JSON.stringify({
                name: kategori.ad,
                type: 4,
                permission_overwrites:
                  kategoriOverwrites.length > 0 ? kategoriOverwrites : undefined
              })
            });
            kategoriId = olusanKategori?.id || null;
            if (olusanKategori) {
              rapor.olusanKategori += 1;
              if (kategoriId && kategoriOverwrites.length > 0) {
                await kanalIzinleriniUygula(kategoriId, kategoriOverwrites);
              }
            }
            await bekle(500);
          } catch (hata) {
            console.error(`[${botAdi}] Kategori olusturma hatasi (${kategori.ad}):`, hata.message);
          }

          const kanallar = Array.isArray(kategori.kanallar) ? kategori.kanallar : [];
          for (const kanalItem of kanallar) {
            const isObj = typeof kanalItem === 'object' && kanalItem !== null;
            const kanalAdi = isObj ? kanalItem.ad : kanalItem;
            const kanalTipi = isObj ? Number(kanalItem.tip ?? kanalItem.type ?? 0) : 0;
            const ozelKanal = isObj
              ? Boolean(kanalItem.ozelKanal ?? kategori.ozelKanal)
              : Boolean(kategori.ozelKanal);
            const sadeceYoneticiYazar = isObj
              ? Boolean(kanalItem.sadeceYoneticiYazar)
              : false;

            if (!kanalAdi) continue;

            const kanalOverwrites = kanalIzinOverwriteleriOlustur(guildId, olusanRoller, {
              ozelKanal,
              sadeceYoneticiYazar
            });

            try {
              const olusanKanal = await guvenliApiIstegi(`/guilds/${guildId}/channels`, {
                method: 'POST',
                body: JSON.stringify({
                  name: kanalAdi,
                  type: kanalTipi,
                  parent_id: kategoriId || undefined,
                  permission_overwrites:
                    kanalOverwrites.length > 0 ? kanalOverwrites : undefined
                })
              });
              if (olusanKanal) {
                rapor.olusanKanal += 1;
                if (olusanKanal.id && kanalOverwrites.length > 0) {
                  const ok = await kanalIzinleriniUygula(olusanKanal.id, kanalOverwrites);
                  if (ok || Array.isArray(olusanKanal.permission_overwrites)) {
                    rapor.izinAyarlanan += 1;
                  }
                }
              }
              await bekle(500);
            } catch (hata) {
              console.error(`[${botAdi}] Kanal olusturma hatasi (${kanalAdi}):`, hata.message);
            }
          }
        }
      } finally {
        aktifKurulumSunuculari.delete(String(guildId));
      }

      return rapor;
    }
  };
}

async function mesajIsle(olay) {
  if (!olay || !olay.icerik) return;
  if (olay.botMu) {
    console.log(`[${botAdi}] Bot mesajina tepki verilmedi: "${olay.icerik}"`);
    return;
  }
  if (!olay.icerik.startsWith(prefix)) return;

  const parcalar = olay.icerik.slice(prefix.length).trim().split(/\s+/);
  const komutAdi = (parcalar.shift() || '').toLowerCase();
  const argumanlar = parcalar;

  console.log(`[${botAdi}] Komut algilandi -> ${prefix}${komutAdi} (Kanal: ${olay.kanalId})`);

  const komut = komutlar.get(komutAdi);
  if (!komut) {
    if (typeof olay.yanitla === 'function') {
      await olay.yanitla(`Bilinmeyen komut: ${prefix}${komutAdi}. Yardim icin ${prefix}yardim yaz.`);
    }
    return;
  }

  try {
    await komut.calistir({ olay, argumanlar, prefix, botAdi, client, komutlar });
  } catch (hata) {
    console.error(`[${botAdi}] Komut hatasi (${komutAdi}):`, hata);
  }
}

async function gatewayOlayIsle(paket, aksiyonlar = {}) {
  const veri = paket?.d || {};
  const birlesikAksiyonlar =
    paket?.t === 'MESSAGE_CREATE'
      ? { ...tebhosAksiyonlariOlustur(veri), ...aksiyonlar }
      : aksiyonlar;

  const yoneticiMi =
    paket?.t === 'MESSAGE_CREATE'
      ? typeof aksiyonlar.yoneticiMi === 'boolean'
        ? aksiyonlar.yoneticiMi
        : await yoneticiMiHesapla(veri)
      : false;

  const sahipMi =
    paket?.t === 'MESSAGE_CREATE'
      ? typeof aksiyonlar.sahipMi === 'boolean'
        ? aksiyonlar.sahipMi
        : await sahipMiHesapla(veri)
      : false;

  const donusen = client.gatewayOlayiCevir(paket, {
    yoneticiMi,
    sahipMi,
    ...birlesikAksiyonlar
  });
  if (!donusen) return;

  if (donusen.tur === 'READY') {
    if (donusen.veri?.user?.id) {
      client.botKullaniciId = donusen.veri.user.id;
    }
    console.log(
      `[${botAdi}] Gateway READY alindi. Session: ${donusen.sessionId || 'yok'}, Bot ID: ${client.botKullaniciId || 'belirsiz'}`
    );
    return;
  }

  if (donusen.tur === 'RESUMED') {
    console.log(`[${botAdi}] Gateway RESUMED alindi. Seq: ${donusen.seq ?? 0}`);
    return;
  }

  if (paket?.t === 'GUILD_MEMBER_ADD' || donusen.tur === 'GUILD_MEMBER_ADD') {
    await yeniUyeGirisiniIsle(veri, donusen);
    return;
  }

  if (donusen.tur === 'MESSAGE_CREATE') {
    await mesajIsle(donusen.mesaj);
    return;
  }

  if (donusen.tur === 'MESSAGE_DELETE') {
    console.log(`[${botAdi}] Mesaj silindi -> Kanal: ${donusen.kanalId}, Mesaj ID: ${donusen.mesajId}`);
    return;
  }

  if (donusen.tur === 'MESSAGE_DELETE_BULK') {
    console.log(
      `[${botAdi}] Toplu mesaj silindi -> Kanal: ${donusen.kanalId}, Adet: ${donusen.mesajIdler.length}`
    );
  }
}

function canliGatewayBaslat(wsUrl) {
  const baglantiAdresi = gatewayUrlHazirla(wsUrl);
  let kalpAtisi = null;
  let yenidenDenemeSayisi = 0;

  const baglan = () => {
    console.log(`[${botAdi}] Gateway WebSocket baglaniyor: ${baglantiAdresi}`);
    const ws = new WebSocket(baglantiAdresi);

    ws.on('open', () => {
      yenidenDenemeSayisi = 0;
      console.log(`[${botAdi}] WebSocket acildi. Identify paketi gonderiliyor...`);
      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token,
            properties: {
              os: process.platform,
              browser: botAdi,
              device: botAdi
            }
          }
        })
      );
    });

    ws.on('message', async (hamVeri) => {
      try {
        const paket = JSON.parse(hamVeri.toString());

        if (paket.op === 10 && paket.d?.heartbeat_interval) {
          if (kalpAtisi) clearInterval(kalpAtisi);
          kalpAtisi = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ op: 1, d: client.seq }));
            }
          }, paket.d.heartbeat_interval);
        }

        if (paket.op === 0) {
          await gatewayOlayIsle(paket);
        }
      } catch (hata) {
        console.error(`[${botAdi}] Gateway paket hatasi:`, hata);
      }
    });

    ws.on('close', (kod, sebep) => {
      if (kalpAtisi) clearInterval(kalpAtisi);
      const sebepMetni = sebep ? sebep.toString() : '';
      console.log(
        `[${botAdi}] Gateway baglantisi kapandi (Kod: ${kod}${sebepMetni ? `, Sebep: ${sebepMetni}` : ''}).`
      );
      if (kod === 4004 || kod === 4010 || kod === 4012) {
        console.log(`[${botAdi}] Kritik kapanma kodu (${kod}); yeniden baglanma durduruldu.`);
        return;
      }
      yenidenDenemeSayisi += 1;
      const beklemeMs = Math.min(60000, 5000 * yenidenDenemeSayisi);
      console.log(`[${botAdi}] ${Math.round(beklemeMs / 1000)} saniye sonra tekrar deneniyor...`);
      setTimeout(baglan, beklemeMs);
    });

    ws.on('unexpected-response', (istek, yanit) => {
      let govde = '';
      yanit.on('data', (parca) => {
        if (govde.length < 2000) govde += parca.toString();
      });
      yanit.on('end', () => {
        const cfMi =
          /just a moment|cloudflare|cf-chl|attention required/i.test(govde) ||
          String(yanit.headers?.server || '').toLowerCase().includes('cloudflare');
        console.error(
          `[${botAdi}] Gateway el sikismasi reddedildi: HTTP ${yanit.statusCode}${
            cfMi ? ' (CLOUDFLARE_ENGELI: bu hosting IP si engelleniyor olabilir)' : ''
          }`
        );
        // 'unexpected-response' dinlenirken ws el sikismayi kendisi iptal etmez
        ws.terminate();
      });
      yanit.on('error', () => ws.terminate());
    });

    ws.on('error', (hata) => {
      console.error(`[${botAdi}] Gateway soket hatasi:`, hata.message);
    });
  };

  baglan();
}

function saglikSunucusunuBaslat() {
  if (!port || Number.isNaN(port)) return;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        status: 'ok',
        bot: botAdi,
        uptimeSec: Math.floor(process.uptime())
      })
    );
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`[${botAdi}] Saglik/durum sunucusu ${port} portunda dinliyor.`);
  });
}

function konsolModunuBaslat() {
  console.log(`[${botAdi}] Yerel konsol aktif. Komut yazip Enter'a bas (cikis: cikis).`);
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const sor = () => {
    rl.question('> ', async (satir) => {
      const metin = satir.trim();
      if (!metin) return sor();
      if (metin.toLowerCase() === 'cikis' || metin.toLowerCase() === 'exit') {
        rl.close();
        process.exit(0);
      }

      const icerik = metin.startsWith(prefix) ? metin : `${prefix}${metin}`;
      await gatewayOlayIsle(
        {
          op: 0,
          t: 'MESSAGE_CREATE',
          s: (client.seq || 0) + 1,
          d: {
            id: String(Date.now()),
            channel_id: 'yerel-kanal',
            guild_id: 'yerel-sunucu',
            author: { id: '1000', username: 'Hamza', bot: false },
            content: icerik,
            mentions: [],
            mention_roles: []
          }
        },
        {
          yoneticiMi: true,
          sahipMi: true,
          yanitla: async (yanitMetni) => {
            console.log(`\n[${botAdi}]\n${yanitMetni}\n`);
          },
          sunucuKur: async (sablon) => {
            console.log(
              `[SIMULASYON] ${sablon.roller.length} rol ve ${sablon.kategoriler.length} kategori sablonu hazirlandi.`
            );
            return {
              silinenKanal: 0,
              silinenRol: 0,
              olusanRol: sablon.roller.length,
              olusanKategori: sablon.kategoriler.length,
              olusanKanal: sablon.kategoriler.reduce((t, k) => t + k.kanallar.length, 0),
              izinAyarlanan: 5
            };
          },
          mesajSil: async (adet) => {
            console.log(`[SIMULASYON] ${adet} mesaj silme istegi islendi.`);
          },
          kullaniciAt: async (hedef, sebep) => {
            console.log(`[SIMULASYON] Atma islemi -> Hedef: ${hedef}, Sebep: ${sebep}`);
          },
          kullaniciYasakla: async (hedef, sebep) => {
            console.log(`[SIMULASYON] Yasaklama islemi -> Hedef: ${hedef}, Sebep: ${sebep}`);
          }
        }
      );

      sor();
    });
  };

  sor();
}

(async () => {
  console.log(`${botAdi} cekirdegi hazir. ${komutlar.size} komut adi yuklendi.`);
  saglikSunucusunuBaslat();

  if (baseUrl || apiUrl) {
    // Basarili olana kadar tekrar dener; surec sessizce kapanmaz
    for (let deneme = 1; ; deneme++) {
      try {
        await client.kesfet();
        console.log(`[${botAdi}] API kok adresi: ${client.apiRoot}`);
        const gwBilgi = await client.gatewayBilgiGetir();
        console.log(`[${botAdi}] Gateway bilgisi:`, gwBilgi);
        const wsHedef = gatewayUrlAyari || gwBilgi?.url || client.gatewayUrl;
        if (!wsHedef) throw new Error('Gateway URL donmedi.');
        canliGatewayBaslat(wsHedef);
        break;
      } catch (hata) {
        const beklemeMs = Math.min(60000, 5000 * deneme);
        console.error(
          `[${botAdi}] Canli baglanti hatasi (deneme ${deneme}): ${hata.message}\n` +
            `[${botAdi}] ${Math.round(beklemeMs / 1000)} saniye sonra tekrar denenecek...`
        );
        await bekle(beklemeMs);
      }
    }
  } else {
    console.log(`[${botAdi}] TEBHOS_BASE_URL bos; yerel konsol modunda baslatiliyor.`);
  }

  const konsolKapali =
    process.env.DISABLE_CONSOLE === 'true' || process.env.NODE_ENV === 'production';

  if (!konsolKapali && process.stdin.isTTY) {
    konsolModunuBaslat();
  } else {
    console.log(`[${botAdi}] Bulut/hosting modu aktif (konsol dinleme devre disi).`);
  }
})();

module.exports = { mesajIsle, gatewayOlayIsle, komutlar, botAdi, client };
