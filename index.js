function cloudflareEngeliMi(durum, govde) {
  const metin = String(govde || '').toLowerCase();
  return (
    (durum === 403 || durum === 429 || durum === 503) &&
    (metin.includes('just a moment') ||
      metin.includes('cloudflare') ||
      metin.includes('cf-chl') ||
      metin.includes('error 1015') ||
      metin.includes('attention required'))
  );
}

class TebhosClient {
  constructor({ baseUrl, apiUrl, token, botAdi = 'Nexora', botKullaniciId = null }) {
    this.baseUrl = (baseUrl || '').replace(/\/+$/, '');
    // Botlar icin ayrilmis, Cloudflare dogrulamasindan gecen API adresi (or. https://api.tebhos.com/v1)
    this.apiUrlAyari = (apiUrl || '').trim().replace(/\/+$/, '');
    this.token = token;
    this.botAdi = botAdi;
    this.botKullaniciId = botKullaniciId;
    this.apiRoot = null;
    this.gatewayUrl = null;
    this.gatewayBilgi = null;
    this.sessionId = null;
    this.seq = null;
  }

  varsayilanBasliklar(ekstra = {}) {
    const kokOrigin = this.baseUrl || 'https://tebhos.com';
    return {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      Origin: kokOrigin,
      Referer: `${kokOrigin}/`,
      ...ekstra
    };
  }

  async kesfet() {
    // API adresi acikca verildiyse kesif yapma, dogrudan onu kullan
    if (this.apiUrlAyari) {
      this.apiRoot = this.apiUrlAyari.endsWith('/v1')
        ? this.apiUrlAyari
        : `${this.apiUrlAyari}/v1`;
      return null;
    }

    if (!this.baseUrl) {
      return null;
    }

    try {
      const yanit = await fetch(`${this.baseUrl}/.well-known/tebhos`, {
        headers: this.varsayilanBasliklar()
      });
      if (yanit.ok) {
        const veri = await yanit.json();
        const hamKok = veri.endpoints?.api_public || `${this.baseUrl}/api/v1`;
        this.apiRoot = hamKok.endsWith('/v1') ? hamKok : `${hamKok.replace(/\/+$/, '')}/v1`;
        this.gatewayUrl = veri.endpoints?.gateway || null;
        return veri;
      }
      const govde = await yanit.text();
      if (cloudflareEngeliMi(yanit.status, govde)) {
        console.error(
          `[${this.botAdi}] Kesif istegi Cloudflare tarafindan engellendi (HTTP ${yanit.status}).`
        );
      } else {
        console.error(`[${this.botAdi}] Kesif istegi basarisiz: HTTP ${yanit.status}`);
      }
    } catch (hata) {
      console.error(`[${this.botAdi}] Kesif endpointine ulasilamadi: ${hata.message}`);
    }

    const varsayilanKok = this.baseUrl.endsWith('/api')
      ? `${this.baseUrl}/v1`
      : `${this.baseUrl}/api/v1`;
    this.apiRoot = varsayilanKok;
    return null;
  }

  async istek(yol, secenekler = {}) {
    if (!this.apiRoot) {
      await this.kesfet();
    }

    const temizKok = this.apiRoot.replace(/\/+$/, '');
    const temizYol = yol.startsWith('/') ? yol : `/${yol}`;

    const yanit = await fetch(`${temizKok}${temizYol}`, {
      ...secenekler,
      headers: this.varsayilanBasliklar({
        Authorization: `Bot ${this.token}`,
        'Content-Type': 'application/json',
        ...(secenekler.headers || {})
      })
    });

    if (!yanit.ok) {
      const govde = await yanit.text();
      if (cloudflareEngeliMi(yanit.status, govde)) {
        throw new Error(
          `CLOUDFLARE_ENGELI (HTTP ${yanit.status}, ${temizYol}): Bu hosting IP adresi Tebhos/Cloudflare tarafindan engelleniyor.`
        );
      }
      throw new Error(`HTTP ${yanit.status} (${temizYol}): ${govde.slice(0, 500)}`);
    }

    if (yanit.status === 204) return null;
    return yanit.json();
  }

  async gatewayBilgiGetir() {
    const bilgi = await this.istek('/gateway/bot');
    this.gatewayBilgi = bilgi;
    if (bilgi?.url) {
      this.gatewayUrl = bilgi.url;
    }
    return bilgi;
  }

  async sunuculariListele({ limit = 200, before, after, withCounts = false } = {}) {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (before) params.set('before', String(before));
    if (after) params.set('after', String(after));
    if (withCounts) params.set('with_counts', 'true');
    const sorgu = params.toString() ? `?${params.toString()}` : '';
    return this.istek(`/users/@me/guilds${sorgu}`);
  }

  async sunucuGetir(guildId) {
    return this.istek(`/guilds/${guildId}`);
  }

  async sunucuGuncelle(guildId, govde = {}) {
    return this.istek(`/guilds/${guildId}`, {
      method: 'PATCH',
      body: JSON.stringify(govde)
    });
  }

  async sablonlaSunucuOlustur({ name, template, icon, emptyFeatures = false }) {
    return this.istek('/guilds', {
      method: 'POST',
      body: JSON.stringify({
        name,
        icon,
        empty_features: emptyFeatures,
        template
      })
    });
  }

  async kanallariListele(guildId) {
    return this.istek(`/guilds/${guildId}/channels`);
  }

  async kanalOlustur(guildId, govde = {}, sebep = null) {
    const headers = sebep ? { 'X-Audit-Log-Reason': encodeURIComponent(sebep) } : {};
    return this.istek(`/guilds/${guildId}/channels`, {
      method: 'POST',
      headers,
      body: JSON.stringify(govde)
    });
  }

  async kanalPozisyonlariniGuncelle(guildId, pozisyonlar = []) {
    return this.istek(`/guilds/${guildId}/channels`, {
      method: 'PATCH',
      body: JSON.stringify(pozisyonlar)
    });
  }

  async uyeleriListele(guildId, { limit = 50, after } = {}) {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (after) params.set('after', String(after));
    const sorgu = params.toString() ? `?${params.toString()}` : '';
    return this.istek(`/guilds/${guildId}/members${sorgu}`);
  }

  async uyeGetir(guildId, userId) {
    return this.istek(`/guilds/${guildId}/members/${userId}`);
  }

  async uyeGuncelle(guildId, userId, govde = {}) {
    return this.istek(`/guilds/${guildId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(govde)
    });
  }

  async uyeAt(guildId, userId, sebep = null) {
    const headers = sebep ? { 'X-Audit-Log-Reason': encodeURIComponent(sebep) } : {};
    return this.istek(`/guilds/${guildId}/members/${userId}`, {
      method: 'DELETE',
      headers
    });
  }

  async uyeRolEkle(guildId, userId, roleId, sebep = null) {
    const headers = sebep ? { 'X-Audit-Log-Reason': encodeURIComponent(sebep) } : {};
    return this.istek(`/guilds/${guildId}/members/${userId}/roles/${roleId}`, {
      method: 'PUT',
      headers
    });
  }

  async uyeRolKaldir(guildId, userId, roleId, sebep = null) {
    const headers = sebep ? { 'X-Audit-Log-Reason': encodeURIComponent(sebep) } : {};
    return this.istek(`/guilds/${guildId}/members/${userId}/roles/${roleId}`, {
      method: 'DELETE',
      headers
    });
  }

  async yasaklariListele(guildId) {
    return this.istek(`/guilds/${guildId}/bans`);
  }

  async uyeYasakla(
    guildId,
    userId,
    { reason = null, deleteMessageSeconds = null, banDurationSeconds = null } = {}
  ) {
    const headers = reason ? { 'X-Audit-Log-Reason': encodeURIComponent(reason) } : {};
    const govde = {};
    if (reason !== null) govde.reason = reason;
    if (typeof deleteMessageSeconds === 'number') {
      govde.delete_message_seconds = deleteMessageSeconds;
    }
    if (typeof banDurationSeconds === 'number') {
      govde.ban_duration_seconds = banDurationSeconds;
    }

    return this.istek(`/guilds/${guildId}/bans/${userId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(govde)
    });
  }

  async uyeYasaginiKaldir(guildId, userId, sebep = null) {
    const headers = sebep ? { 'X-Audit-Log-Reason': encodeURIComponent(sebep) } : {};
    return this.istek(`/guilds/${guildId}/bans/${userId}`, {
      method: 'DELETE',
      headers
    });
  }

  async kanalGetir(channelId) {
    return this.istek(`/channels/${channelId}`);
  }

  async kanalYavasModGetir(channelId) {
    return this.istek(`/channels/${channelId}/slowmode`);
  }

  async mesajlariListele(channelId, { limit = 50, before, after, around } = {}) {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (before) params.set('before', String(before));
    if (after) params.set('after', String(after));
    if (around) params.set('around', String(around));
    const sorgu = params.toString() ? `?${params.toString()}` : '';
    return this.istek(`/channels/${channelId}/messages${sorgu}`);
  }

  async mesajGetir(channelId, messageId) {
    return this.istek(`/channels/${channelId}/messages/${messageId}`);
  }

  async mesajGonder(channelId, govde = {}) {
    const payload = typeof govde === 'string' ? { content: govde } : govde;
    return this.istek(`/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async mesajDuzenle(channelId, messageId, govde = {}) {
    const payload = typeof govde === 'string' ? { content: govde } : govde;
    return this.istek(`/channels/${channelId}/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async mesajSil(channelId, messageId) {
    return this.istek(`/channels/${channelId}/messages/${messageId}`, {
      method: 'DELETE'
    });
  }

  mesajNesnesiniCevir(rawMessage, { sunucuId = null, yoneticiMi = false, aksiyonlar = {} } = {}) {
    const yazarId = rawMessage?.author?.id || null;
    const botMu =
      Boolean(rawMessage?.author?.bot) ||
      (this.botKullaniciId && yazarId === this.botKullaniciId);

    return {
      id: rawMessage?.id,
      kanalId: rawMessage?.channel_id,
      sunucuId: sunucuId || rawMessage?.guild_id || null,
      yazarId,
      yazarAdi: rawMessage?.author?.username || 'Bilinmeyen',
      icerik: rawMessage?.content || '',
      botMu,
      yoneticiMi,
      etiketlenenKullanicilar: Array.isArray(rawMessage?.mentions) ? rawMessage.mentions : [],
      etiketlenenRoller: Array.isArray(rawMessage?.mention_roles) ? rawMessage.mention_roles : [],
      ...aksiyonlar
    };
  }

  gatewayOlayiCevir(paket, aksiyonlar = {}) {
    if (!paket || paket.op !== 0) return null;

    if (typeof paket.s === 'number') {
      this.seq = paket.s;
    }

    const olayAdi = paket.t;
    const veri = paket.d || {};

    if (olayAdi === 'READY') {
      this.sessionId = veri.session_id || this.sessionId;
      return { tur: 'READY', sessionId: this.sessionId, veri };
    }

    if (olayAdi === 'RESUMED') {
      return { tur: 'RESUMED', seq: this.seq, veri };
    }

    if (olayAdi === 'MESSAGE_CREATE') {
      return {
        tur: 'MESSAGE_CREATE',
        mesaj: this.mesajNesnesiniCevir(veri, {
          sunucuId: veri.guild_id || null,
          aksiyonlar
        })
      };
    }

    if (olayAdi === 'MESSAGE_DELETE') {
      return {
        tur: 'MESSAGE_DELETE',
        mesajId: veri.id,
        kanalId: veri.channel_id,
        sunucuId: veri.guild_id || null
      };
    }

    if (olayAdi === 'MESSAGE_DELETE_BULK') {
      return {
        tur: 'MESSAGE_DELETE_BULK',
        mesajIdler: Array.isArray(veri.ids) ? veri.ids : [],
        kanalId: veri.channel_id,
        sunucuId: veri.guild_id || null
      };
    }

    return { tur: olayAdi || 'UNKNOWN', veri };
  }
}

module.exports = { TebhosClient };
