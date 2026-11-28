# 🟣 Yayında Bot — Mor Yayında Simgeli Discord Botu & Kontrol Paneli

Discord profilinde **mor "Yayında" (Streaming)** simgesi görünen, profil fotoğrafını/banner'ını değiştirebileceğin ve özelleştirilebilir **Yayın Widget'ı (Embed Kartı)** gönderebileceğin Türkçe Discord botu.

## Özellikler
- **🟣 Mor Yayında Simgesi (`ActivityType.Streaming`)**: Bot aktif olduğunda profilinde mor yayında simgesi ve seçtiğin yayın başlığı/linki görünür.
- **🖼️ Fotoğraf & Banner Yönetimi**: Web panelinden bilgisayardan fotoğraf yükleyerek veya URL yapıştırarak botun profil fotoğrafını ve banner'ını tek tıkla değiştirebilirsin.
- **🧩 Yayın Widget'ı (Embed Kartı)**: Başlık, açıklama, renk, büyük görsel (bilgisayardan yükleme veya URL), küçük görsel (thumbnail), buton linki ve alt bilgi ayarlayıp istediğin kanala gönderebilirsin.
- **⚡ Slash Komutları**: Discord içinden de `/yayin`, `/foto` ve `/widget` komutlarıyla kontrol edebilirsin.

## Kurulum ve Çalıştırma
1. [Discord Developer Portal](https://discord.com/developers/applications) üzerinden yeni bir uygulama oluştur ve **Bot** sekmesinden bot tokenini al.
2. **OAuth2 -> URL Generator** kısmından `bot` ve `applications.commands` izinlerini seçip botu sunucuna davet et.
3. Terminalde proje klasöründe şu komutu çalıştır:
   ```bash
   npm start
   ```
4. Tarayıcıdan `http://localhost:3000` adresini aç, bot tokenini yapıştırıp **Bağlan** butonuna bas.

## Render Üzerinden 7/24 Çalıştırma
1. Bu klasörü GitHub'a yükle (`.gitignore` sayesinde `node_modules` ve gizli ayarların yüklenmez).
2. Render'da **New -> Web Service** seçip GitHub deponu bağla:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Render'daki **Environment Variables** bölümüne şunları ekle:
   - `DISCORD_TOKEN`: Discord Bot Tokenin
   - `PANEL_PASSWORD`: Kontrol paneline başkalarının girmemesi için belirleyeceğin şifre
   - `STREAM_TITLE`: Profilde görünecek yazı (ör. `Tokyo MANJI GANG | discord.gg/sunucun`)
   - `VOICE_CHANNEL_ID`: Botun 7/24 duracağı ses kanalının ID'si
4. Render'ın verdiği ana linki (ör. `https://botun.onrender.com`) doğrudan uptime botuna verebilirsin; ana sayfada `Bot 7/24 çalışıyor!` yazar. Kontrol paneline ise `/panel` üzerinden (`https://botun.onrender.com/panel`) şifrenle girebilirsin.

