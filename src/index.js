require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const { loadConfig, saveConfig } = require('./config');
const {
  startBot,
  applyStreamingPresence,
  updateAvatar,
  updateBanner,
  sendWidget,
  joinVoice247,
  leaveVoice247,
  getBotStatus,
  isValidStreamUrl
} = require('./bot');

const app = express();
const PORT = process.env.PORT || 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Sadece resim dosyaları (PNG, JPG, GIF, WEBP) yüklenebilir.'));
    }
  }
});

app.use(express.json());

// Uptime botları ve Render health check için şifresiz ana sayfa ve /health
app.get('/', (req, res) => {
  res.status(200).send('Bot 7/24 çalışıyor!');
});

app.get('/health', (req, res) => {
  const status = getBotStatus();
  res.status(200).json({ ok: true, connected: status.connected });
});

// Render gibi ortamlarda PANEL_PASSWORD tanımlıysa paneli ve API'yi şifreyle koru
function panelAuth(req, res, next) {
  const panelPass = process.env.PANEL_PASSWORD;
  if (!panelPass) return next();

  const auth = req.headers.authorization || '';
  if (auth.startsWith('Basic ')) {
    const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
    const sepIndex = decoded.indexOf(':');
    const pass = sepIndex >= 0 ? decoded.slice(sepIndex + 1) : '';
    if (pass === panelPass) return next();
  }

  res.setHeader('WWW-Authenticate', 'Basic realm="Yayinda Bot Kontrol Paneli"');
  return res.status(401).send('Kontrol paneline erişim için şifre gerekiyor.');
}

app.use('/api', panelAuth);
app.use('/panel', panelAuth, express.static(path.join(__dirname, '..', 'public')));

app.get('/api/status', (req, res) => {
  const cfg = loadConfig();
  const status = getBotStatus();
  res.json({
    bot: status,
    config: {
      hasToken: Boolean(cfg.token),
      streamTitle: cfg.streamTitle,
      streamUrl: cfg.streamUrl,
      widget: cfg.widget,
      voice: cfg.voice
    }
  });
});

app.post('/api/connect', async (req, res) => {
  try {
    const { token } = req.body || {};
    const cfg = loadConfig();
    const targetToken = token && token.trim() ? token.trim() : cfg.token;

    if (!targetToken) {
      return res.status(400).json({ ok: false, error: 'Lütfen geçerli bir Discord Bot Token girin.' });
    }

    saveConfig({ token: targetToken });
    const result = await startBot(targetToken);
    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.json({ ok: true, bot: getBotStatus() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/streaming', (req, res) => {
  try {
    const { streamTitle, streamUrl } = req.body || {};
    if (streamUrl && !isValidStreamUrl(streamUrl)) {
      return res.status(400).json({
        ok: false,
        error: 'Mor yayında simgesi için geçerli bir Twitch, YouTube veya Kick linki girmelisiniz.'
      });
    }

    const updated = saveConfig({
      streamTitle: streamTitle || 'Yayındayım! 🔥',
      streamUrl: streamUrl || 'https://www.twitch.tv/discord'
    });

    const status = getBotStatus();
    if (status.connected) {
      applyStreamingPresence(updated.streamTitle, updated.streamUrl);
    }

    res.json({ ok: true, streamTitle: updated.streamTitle, streamUrl: updated.streamUrl });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/avatar', upload.single('photo'), async (req, res) => {
  try {
    const source = req.file ? req.file.buffer : req.body?.imageUrl;
    if (!source) {
      return res.status(400).json({ ok: false, error: 'Lütfen bir fotoğraf yükleyin veya resim URL\'si girin.' });
    }
    const avatarUrl = await updateAvatar(source);
    res.json({ ok: true, avatarUrl });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/banner', upload.single('photo'), async (req, res) => {
  try {
    const source = req.file ? req.file.buffer : req.body?.imageUrl;
    if (!source) {
      return res.status(400).json({ ok: false, error: 'Lütfen bir banner fotoğrafı yükleyin veya URL girin.' });
    }
    const bannerUrl = await updateBanner(source);
    res.json({ ok: true, bannerUrl });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/widget/save', (req, res) => {
  try {
    const widget = req.body || {};
    const updated = saveConfig({ widget });
    res.json({ ok: true, widget: updated.widget });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/widget/send', upload.single('image'), async (req, res) => {
  try {
    const body = req.body || {};
    const widgetConfig = {
      title: body.title || '🔴 Canlı Yayın Başladı!',
      description: body.description || '',
      color: body.color || '#9146FF',
      imageUrl: body.imageUrl || '',
      thumbnailUrl: body.thumbnailUrl || '',
      buttonText: body.buttonText || '',
      buttonUrl: body.buttonUrl || '',
      footerText: body.footerText || '',
      channelId: body.channelId || ''
    };

    saveConfig({ widget: widgetConfig });

    const result = await sendWidget(
      widgetConfig.channelId,
      widgetConfig,
      req.file ? req.file.buffer : null,
      req.file ? req.file.originalname : null
    );

    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/voice/join', async (req, res) => {
  try {
    const { channelId, selfMute = true, selfDeaf = true } = req.body || {};
    if (!channelId) {
      return res.status(400).json({ ok: false, error: 'Lütfen bir ses kanalı seçin.' });
    }
    saveConfig({
      voice: {
        enabled: true,
        channelId,
        selfMute: Boolean(selfMute),
        selfDeaf: Boolean(selfDeaf)
      }
    });
    const result = await joinVoice247(channelId, selfMute, selfDeaf);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/voice/leave', (req, res) => {
  try {
    saveConfig({ voice: { enabled: false } });
    leaveVoice247();
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.use((err, req, res, next) => {
  res.status(400).json({ ok: false, error: err.message || 'Beklenmeyen bir hata oluştu.' });
});

process.on('unhandledRejection', (err) => {
  console.error('[UnhandledRejection]', err?.message || err);
});

app.listen(PORT, async () => {
  console.log(`🌐 Kontrol Paneli çalışıyor: http://localhost:${PORT}/panel`);
  const cfg = loadConfig();
  if (cfg.token) {
    const res = await startBot(cfg.token);
    if (!res.ok) {
      console.warn('⚠️ Otomatik bot bağlantısı başarısız:', res.error);
    }
  } else {
    console.log('ℹ️ Henüz bot token girilmedi. Panelden token girerek botu başlatabilirsiniz.');
  }
});
