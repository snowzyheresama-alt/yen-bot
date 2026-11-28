const $ = (id) => document.getElementById(id);

function showToast(msg, type = 'success') {
  const el = $('toast');
  el.textContent = msg;
  el.className = `toast ${type}`;
  setTimeout(() => el.classList.add('hidden'), 5000);
}

async function apiJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || 'İşlem başarısız');
  return data;
}

function updateEmbedPreview() {
  const title = $('widgetTitle').value || '🔴 Canlı Yayın Başladı!';
  const desc = $('widgetDesc').value || '';
  const color = $('widgetColor').value || '#9146FF';
  const footer = $('widgetFooter').value || '';
  const btnText = $('widgetBtnText').value || '';
  const thumbUrl = $('widgetThumbUrl').value.trim();
  const imgFile = $('widgetImageFile').files[0];
  const imgUrl = $('widgetImageUrl').value.trim();

  $('embedPreview').style.borderLeftColor = color;
  $('epTitle').textContent = title;
  $('epDesc').textContent = desc;
  $('epFooter').textContent = footer;

  if (thumbUrl) {
    $('epThumb').src = thumbUrl;
    $('epThumb').classList.remove('hidden');
  } else {
    $('epThumb').classList.add('hidden');
  }

  if (imgFile) {
    $('epImage').src = URL.createObjectURL(imgFile);
    $('epImage').classList.remove('hidden');
  } else if (imgUrl) {
    $('epImage').src = imgUrl;
    $('epImage').classList.remove('hidden');
  } else {
    $('epImage').classList.add('hidden');
  }

  if (btnText.trim()) {
    $('epButton').textContent = `${btnText.trim()} ↗`;
    $('epButtonWrap').classList.remove('hidden');
  } else {
    $('epButtonWrap').classList.add('hidden');
  }
}

async function refreshStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    const { bot, config } = data;

    const badge = $('connectionBadge');
    if (bot.connected) {
      badge.textContent = `Bağlı: ${bot.tag}`;
      badge.className = 'badge online';
      $('previewName').textContent = bot.tag;
      if (bot.avatarUrl) $('previewAvatar').src = bot.avatarUrl;
      if (bot.bannerUrl) {
        $('previewBanner').style.backgroundImage = `url('${bot.bannerUrl}')`;
      }
    } else {
      badge.textContent = 'Bağlı Değil';
      badge.className = 'badge offline';
      $('previewName').textContent = 'Bot Bağlanmadı';
    }

    $('tokenHint').textContent = config.hasToken
      ? 'Token kayıtlı. Değiştirmek isterseniz yenisini girin.'
      : 'Henüz token kaydedilmedi.';

    $('streamTitle').value = config.streamTitle || '';
    $('streamUrl').value = config.streamUrl || '';
    $('previewStreamTitle').textContent = config.streamTitle || 'Yayındayım! 🔥';
    $('previewStreamUrl').textContent = config.streamUrl || '';
    $('previewStreamUrl').href = config.streamUrl || '#';

    // Widget fields
    const w = config.widget || {};
    $('widgetTitle').value = w.title || '';
    $('widgetDesc').value = w.description || '';
    $('widgetColor').value = w.color || '#9146FF';
    $('widgetImageUrl').value = w.imageUrl || '';
    $('widgetThumbUrl').value = w.thumbnailUrl || '';
    $('widgetBtnText').value = w.buttonText || '';
    $('widgetBtnUrl').value = w.buttonUrl || '';
    $('widgetFooter').value = w.footerText || '';

    // Channels dropdown
    const select = $('widgetChannel');
    select.innerHTML = '';
    if (!bot.connected || bot.channels.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = bot.connected ? 'Metin kanalı bulunamadı' : 'Önce botu bağlayın...';
      select.appendChild(opt);
    } else {
      bot.channels.forEach((ch) => {
        const opt = document.createElement('option');
        opt.value = ch.id;
        opt.textContent = `${ch.guildName} / #${ch.name}`;
        if (w.channelId === ch.id) opt.selected = true;
        select.appendChild(opt);
      });
    }

    // Voice channels & status
    const v = config.voice || {};
    const voiceSelect = $('voiceChannel');
    voiceSelect.innerHTML = '';
    if (!bot.connected || !bot.voiceChannels || bot.voiceChannels.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = bot.connected ? 'Ses kanalı bulunamadı' : 'Önce botu bağlayın...';
      voiceSelect.appendChild(opt);
    } else {
      bot.voiceChannels.forEach((ch) => {
        const opt = document.createElement('option');
        opt.value = ch.id;
        opt.textContent = `${ch.guildName} / 🔊 ${ch.name}`;
        if (v.channelId === ch.id) opt.selected = true;
        voiceSelect.appendChild(opt);
      });
    }

    $('voiceMute').checked = v.selfMute !== false;
    $('voiceDeaf').checked = v.selfDeaf !== false;

    const voiceBadge = $('voiceStatusBadge');
    if (bot.voiceConnected) {
      voiceBadge.textContent = `Seste: ${bot.voiceChannelName}`;
      voiceBadge.className = 'badge online';
    } else {
      voiceBadge.textContent = 'Seste Değil';
      voiceBadge.className = 'badge offline';
    }

    updateEmbedPreview();
  } catch (err) {
    showToast('Durum alınamadı: ' + err.message, 'error');
  }
}

$('btnConnect').addEventListener('click', async () => {
  try {
    const token = $('botToken').value.trim();
    await apiJson('/api/connect', { token });
    $('botToken').value = '';
    showToast('🟣 Bot başarıyla Discord\'a bağlandı ve mor yayında modu açıldı!');
    await refreshStatus();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('btnSaveStream').addEventListener('click', async () => {
  try {
    const streamTitle = $('streamTitle').value.trim();
    const streamUrl = $('streamUrl').value.trim();
    const res = await apiJson('/api/streaming', { streamTitle, streamUrl });
    $('previewStreamTitle').textContent = res.streamTitle;
    $('previewStreamUrl').textContent = res.streamUrl;
    $('previewStreamUrl').href = res.streamUrl;
    showToast('🟣 Mor yayında durumu güncellendi!');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function uploadImage(endpoint, fileInputId, urlInputId, successMsg) {
  const file = $(fileInputId).files[0];
  const imageUrl = $(urlInputId).value.trim();

  let res;
  if (file) {
    const fd = new FormData();
    fd.append('photo', file);
    res = await fetch(endpoint, { method: 'POST', body: fd });
  } else {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl })
    });
  }

  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || 'Yükleme başarısız');
  showToast(successMsg);
  await refreshStatus();
}

$('btnUpdateAvatar').addEventListener('click', async () => {
  try {
    await uploadImage('/api/avatar', 'avatarFile', 'avatarUrl', '🖼️ Profil fotoğrafı güncellendi!');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('btnUpdateBanner').addEventListener('click', async () => {
  try {
    await uploadImage('/api/banner', 'bannerFile', 'bannerUrl', '🎨 Profil banner\'ı güncellendi!');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

function collectWidgetData() {
  return {
    channelId: $('widgetChannel').value,
    title: $('widgetTitle').value,
    description: $('widgetDesc').value,
    color: $('widgetColor').value,
    imageUrl: $('widgetImageUrl').value.trim(),
    thumbnailUrl: $('widgetThumbUrl').value.trim(),
    buttonText: $('widgetBtnText').value.trim(),
    buttonUrl: $('widgetBtnUrl').value.trim(),
    footerText: $('widgetFooter').value.trim()
  };
}

$('btnSaveWidget').addEventListener('click', async () => {
  try {
    await apiJson('/api/widget/save', collectWidgetData());
    showToast('💾 Widget ayarları kaydedildi!');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('btnSendWidget').addEventListener('click', async () => {
  try {
    const data = collectWidgetData();
    const fd = new FormData();
    Object.entries(data).forEach(([k, v]) => fd.append(k, v));
    const file = $('widgetImageFile').files[0];
    if (file) fd.append('image', file);

    const res = await fetch('/api/widget/send', { method: 'POST', body: fd });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error || 'Gönderilemedi');
    showToast(`🚀 Widget #${json.channelName} kanalına gönderildi!`);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('btnJoinVoice').addEventListener('click', async () => {
  try {
    const channelId = $('voiceChannel').value;
    const selfMute = $('voiceMute').checked;
    const selfDeaf = $('voiceDeaf').checked;
    const res = await apiJson('/api/voice/join', { channelId, selfMute, selfDeaf });
    showToast(`🔊 Bot 7/24 ses kanalına girdi: ${res.channelName}`);
    await refreshStatus();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('btnLeaveVoice').addEventListener('click', async () => {
  try {
    await apiJson('/api/voice/leave', {});
    showToast('🔇 Bot ses kanalından çıktı.');
    await refreshStatus();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

['widgetTitle', 'widgetDesc', 'widgetColor', 'widgetFooter', 'widgetBtnText', 'widgetThumbUrl', 'widgetImageUrl', 'widgetImageFile']
  .forEach((id) => {
    $(id).addEventListener('input', updateEmbedPreview);
    $(id).addEventListener('change', updateEmbedPreview);
  });

refreshStatus();
