const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

const DEFAULT_CONFIG = {
  token: '',
  streamTitle: 'discord.gg/sunucun',
  streamUrl: 'https://www.twitch.tv/discord',
  widget: {
    title: '🟣 Sunucumuza Katıl!',
    description: 'Sohbet, etkinlikler ve daha fazlası için hemen sunucuya katıl!',
    color: '#9146FF',
    imageUrl: '',
    thumbnailUrl: '',
    buttonText: 'Sunucuya Katıl',
    buttonUrl: 'https://discord.gg/',
    footerText: 'Yayında Bot',
    channelId: ''
  },
  voice: {
    enabled: false,
    channelId: '',
    selfMute: true,
    selfDeaf: true
  }
};

function loadConfig() {
  let fileConfig = {};
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    } catch {
      fileConfig = {};
    }
  }

  const merged = {
    ...DEFAULT_CONFIG,
    ...fileConfig,
    widget: {
      ...DEFAULT_CONFIG.widget,
      ...(fileConfig.widget || {})
    },
    voice: {
      ...DEFAULT_CONFIG.voice,
      ...(fileConfig.voice || {})
    }
  };

  if (!merged.token && process.env.DISCORD_TOKEN) {
    merged.token = process.env.DISCORD_TOKEN;
  }
  if (!fileConfig.streamTitle && process.env.STREAM_TITLE) {
    merged.streamTitle = process.env.STREAM_TITLE;
  }
  if (!fileConfig.streamUrl && process.env.STREAM_URL) {
    merged.streamUrl = process.env.STREAM_URL;
  }
  if (!fileConfig.voice?.channelId && process.env.VOICE_CHANNEL_ID) {
    merged.voice.channelId = process.env.VOICE_CHANNEL_ID;
    if (process.env.VOICE_ENABLED !== 'false') {
      merged.voice.enabled = true;
    }
  }

  return merged;
}

function saveConfig(partial) {
  const current = loadConfig();
  const next = {
    ...current,
    ...partial,
    widget: {
      ...current.widget,
      ...(partial.widget || {})
    },
    voice: {
      ...current.voice,
      ...(partial.voice || {})
    }
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

module.exports = {
  loadConfig,
  saveConfig,
  DEFAULT_CONFIG
};
