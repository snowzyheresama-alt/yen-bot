const {
  Client,
  GatewayIntentBits,
  ActivityType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  REST,
  Routes,
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits
} = require('discord.js');
const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');
const { loadConfig, saveConfig } = require('./config');

let client = null;
let lastError = null;
let currentVoiceChannelName = null;

function isValidStreamUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /^https?:\/\/(www\.)?(twitch\.tv|youtube\.com|youtu\.be|kick\.com)\/.+/i.test(url.trim());
}

function normalizeHexColor(color) {
  if (!color || typeof color !== 'string') return '#9146FF';
  const cleaned = color.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(cleaned) ? cleaned : '#9146FF';
}

function applyStreamingPresence(streamTitle, streamUrl) {
  if (!client || !client.user) {
    throw new Error('Bot şu anda Discord\'a bağlı değil.');
  }
  const title = (streamTitle || 'Yayındayım!').slice(0, 128);
  const url = isValidStreamUrl(streamUrl) ? streamUrl.trim() : 'https://www.twitch.tv/discord';

  client.user.setPresence({
    activities: [
      {
        name: title,
        type: ActivityType.Streaming,
        url
      }
    ],
    status: 'online'
  });

  return { title, url };
}

async function registerSlashCommands(token, clientId) {
  const commands = [
    new SlashCommandBuilder()
      .setName('yayin')
      .setDescription('Mor yayında durumunu ve linkini günceller')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addStringOption((opt) =>
        opt.setName('baslik').setDescription('Profilde görünecek yayın yazısı').setRequired(true)
      )
      .addStringOption((opt) =>
        opt.setName('link').setDescription('Twitch veya YouTube yayın linki').setRequired(false)
      ),
    new SlashCommandBuilder()
      .setName('foto')
      .setDescription('Botun profil fotoğrafını günceller')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addAttachmentOption((opt) =>
        opt.setName('resim').setDescription('Yeni profil fotoğrafı').setRequired(true)
      ),
    new SlashCommandBuilder()
      .setName('widget')
      .setDescription('Ayarlı yayın widget kartını bu kanala gönderir')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addStringOption((opt) =>
        opt.setName('baslik').setDescription('Widget başlığı (isteğe bağlı)').setRequired(false)
      )
      .addStringOption((opt) =>
        opt.setName('aciklama').setDescription('Widget açıklaması (isteğe bağlı)').setRequired(false)
      )
      .addAttachmentOption((opt) =>
        opt.setName('foto').setDescription('Widget içine eklenecek fotoğraf (isteğe bağlı)').setRequired(false)
      )
  ].map((cmd) => cmd.toJSON());

  const rest = new REST({ version: '10' }).setToken(token);
  await rest.put(Routes.applicationCommands(clientId), { body: commands });
}

function buildWidgetPayload(widgetConfig, uploadedImageBuffer, uploadedImageName) {
  const files = [];
  const embed = new EmbedBuilder()
    .setColor(normalizeHexColor(widgetConfig.color))
    .setTitle(widgetConfig.title || '🔴 Canlı Yayın Başladı!')
    .setTimestamp();

  if (widgetConfig.description) {
    embed.setDescription(widgetConfig.description);
  }

  if (uploadedImageBuffer) {
    const safeName = (uploadedImageName || 'widget-image.png').replace(/[^a-zA-Z0-9._-]/g, '_');
    files.push(new AttachmentBuilder(uploadedImageBuffer, { name: safeName }));
    embed.setImage(`attachment://${safeName}`);
  } else if (widgetConfig.imageUrl) {
    embed.setImage(widgetConfig.imageUrl);
  }

  if (widgetConfig.thumbnailUrl) {
    embed.setThumbnail(widgetConfig.thumbnailUrl);
  }

  if (widgetConfig.footerText) {
    embed.setFooter({
      text: widgetConfig.footerText,
      iconURL: client?.user?.displayAvatarURL() || undefined
    });
  }

  const components = [];
  if (widgetConfig.buttonText && /^https?:\/\//i.test(widgetConfig.buttonUrl || '')) {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel(widgetConfig.buttonText.slice(0, 80))
        .setStyle(ButtonStyle.Link)
        .setURL(widgetConfig.buttonUrl.trim())
    );
    components.push(row);
  }

  return { embeds: [embed], components, files };
}

async function handleInteraction(interaction) {
  if (!interaction.isChatInputCommand()) return;

  try {
    if (interaction.commandName === 'yayin') {
      const baslik = interaction.options.getString('baslik', true);
      const link = interaction.options.getString('link') || loadConfig().streamUrl;
      const applied = applyStreamingPresence(baslik, link);
      saveConfig({ streamTitle: applied.title, streamUrl: applied.url });
      await interaction.reply({
        content: `🟣 Mor yayında durumu güncellendi: **${applied.title}** (${applied.url})`,
        ephemeral: true
      });
    } else if (interaction.commandName === 'foto') {
      const attachment = interaction.options.getAttachment('resim', true);
      await interaction.deferReply({ ephemeral: true });
      await updateAvatar(attachment.url);
      await interaction.editReply('🖼️ Botun profil fotoğrafı güncellendi!');
    } else if (interaction.commandName === 'widget') {
      const cfg = loadConfig();
      const baslik = interaction.options.getString('baslik');
      const aciklama = interaction.options.getString('aciklama');
      const foto = interaction.options.getAttachment('foto');

      const widgetCfg = {
        ...cfg.widget,
        title: baslik || cfg.widget.title,
        description: aciklama || cfg.widget.description,
        imageUrl: foto ? foto.url : cfg.widget.imageUrl
      };

      const payload = buildWidgetPayload(widgetCfg);
      await interaction.channel.send(payload);
      await interaction.reply({ content: '✅ Yayın widget kartı kanala gönderildi!', ephemeral: true });
    }
  } catch (err) {
    const msg = `❌ Hata: ${err.message}`;
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(msg).catch(() => {});
    } else {
      await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
    }
  }
}

async function startBot(token) {
  if (!token || !token.trim()) {
    lastError = 'Bot token girilmedi.';
    return { ok: false, error: lastError };
  }

  if (client) {
    try {
      await client.destroy();
    } catch {
      // ignore destroy errors
    }
    client = null;
  }

  lastError = null;
  const newClient = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates]
  });

  newClient.on('interactionCreate', handleInteraction);
  newClient.on('error', (err) => {
    lastError = err.message;
    console.error('[Discord Error]', err.message);
  });

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      lastError = 'Discord bağlantısı zaman aşımına uğradı.';
      resolve({ ok: false, error: lastError });
    }, 15000);

    newClient.once('clientReady', async () => {
      clearTimeout(timeout);
      client = newClient;
      const cfg = loadConfig();
      try {
        applyStreamingPresence(cfg.streamTitle, cfg.streamUrl);
      } catch (e) {
        console.error('[Presence Error]', e.message);
      }
      if (cfg.voice?.enabled && cfg.voice?.channelId) {
        try {
          await joinVoice247(cfg.voice.channelId, cfg.voice.selfMute, cfg.voice.selfDeaf);
        } catch (e) {
          console.error('[Voice Auto-Join Error]', e.message);
        }
      }
      try {
        await registerSlashCommands(token.trim(), newClient.user.id);
      } catch (e) {
        console.error('[Slash Command Error]', e.message);
      }
      console.log(`🟣 Bot aktif: ${newClient.user.tag} (Mor Yayında modu açık)`);
      resolve({ ok: true, tag: newClient.user.tag });
    });

    newClient.login(token.trim()).catch((err) => {
      clearTimeout(timeout);
      lastError = err.message;
      resolve({ ok: false, error: err.message });
    });
  });
}

async function updateAvatar(source) {
  if (!client || !client.user) {
    throw new Error('Bot şu anda Discord\'a bağlı değil.');
  }
  await client.user.setAvatar(source);
  return client.user.displayAvatarURL({ size: 256 });
}

async function updateBanner(source) {
  if (!client || !client.user) {
    throw new Error('Bot şu anda Discord\'a bağlı değil.');
  }
  await client.user.setBanner(source);
  return client.user.bannerURL({ size: 512 });
}

async function sendWidget(channelId, widgetConfig, uploadedImageBuffer, uploadedImageName) {
  if (!client || !client.user) {
    throw new Error('Bot şu anda Discord\'a bağlı değil.');
  }
  if (!channelId) {
    throw new Error('Lütfen bir hedef kanal seçin.');
  }

  const channel = await client.channels.fetch(channelId);
  if (!channel || !channel.isTextBased()) {
    throw new Error('Seçilen kanal bulunamadı veya metin kanalı değil.');
  }

  const payload = buildWidgetPayload(widgetConfig, uploadedImageBuffer, uploadedImageName);
  const message = await channel.send(payload);
  return { messageId: message.id, channelName: channel.name };
}

async function joinVoice247(channelId, selfMute = true, selfDeaf = true) {
  if (!client || !client.user) {
    throw new Error('Bot şu anda Discord\'a bağlı değil.');
  }
  if (!channelId) {
    throw new Error('Lütfen bir ses kanalı seçin.');
  }

  const channel = await client.channels.fetch(channelId);
  if (!channel || !channel.isVoiceBased()) {
    throw new Error('Seçilen kanal bulunamadı veya ses kanalı değil.');
  }

  const existing = getVoiceConnection(channel.guild.id);
  if (existing) {
    existing.destroy();
  }

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfMute: Boolean(selfMute),
    selfDeaf: Boolean(selfDeaf)
  });

  currentVoiceChannelName = `${channel.guild.name} / 🔊 ${channel.name}`;

  connection.on('error', (err) => {
    console.warn('[Voice Error]', err.message);
    currentVoiceChannelName = null;
  });

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5000)
      ]);
    } catch {
      connection.destroy();
      const cfg = loadConfig();
      if (cfg.voice?.enabled && cfg.voice?.channelId === channel.id) {
        setTimeout(() => {
          joinVoice247(cfg.voice.channelId, cfg.voice.selfMute, cfg.voice.selfDeaf).catch(() => {});
        }, 3000);
      } else {
        currentVoiceChannelName = null;
      }
    }
  });

  return { channelId: channel.id, channelName: currentVoiceChannelName };
}

function leaveVoice247() {
  if (client) {
    for (const guild of client.guilds.cache.values()) {
      const conn = getVoiceConnection(guild.id);
      if (conn) conn.destroy();
    }
  }
  currentVoiceChannelName = null;
}

function getBotStatus() {
  const connected = Boolean(client && client.isReady());
  const channels = [];
  const voiceChannels = [];

  if (connected) {
    for (const guild of client.guilds.cache.values()) {
      for (const ch of guild.channels.cache.values()) {
        if (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) {
          channels.push({
            id: ch.id,
            name: ch.name,
            guildName: guild.name
          });
        } else if (ch.type === ChannelType.GuildVoice || ch.type === ChannelType.GuildStageVoice) {
          voiceChannels.push({
            id: ch.id,
            name: ch.name,
            guildName: guild.name
          });
        }
      }
    }
  }

  return {
    connected,
    username: connected ? client.user.username : null,
    tag: connected ? client.user.tag : null,
    avatarUrl: connected ? client.user.displayAvatarURL({ size: 256 }) : null,
    bannerUrl: connected ? client.user.bannerURL({ size: 512 }) : null,
    guildCount: connected ? client.guilds.cache.size : 0,
    channels,
    voiceChannels,
    voiceConnected: Boolean(currentVoiceChannelName),
    voiceChannelName: currentVoiceChannelName,
    lastError
  };
}

module.exports = {
  startBot,
  applyStreamingPresence,
  updateAvatar,
  updateBanner,
  sendWidget,
  joinVoice247,
  leaveVoice247,
  getBotStatus,
  isValidStreamUrl
};
