# Hisse Takip

Dip / şu an / ATH takibi. API key gerekmez — arka planda küçük bir Express
sunucusu Yahoo Finance'in public chart endpoint'ini proxy'liyor (server-side
fetch olduğu için CORS derdi yok), React arayüzü bu sunucudan veri çekiyor.

## Kurulum (lokal geliştirme)

```bash
npm run install:all
```

## Çalıştırma (lokal geliştirme)

```bash
npm run dev
```

- API sunucusu: http://localhost:3001
- Arayüz: http://localhost:5173

İkisi birden `concurrently` ile ayağa kalkıyor. Vite dev server `/api`
isteklerini otomatik olarak 3001'e proxy'liyor (`client/vite.config.js`).

## Render'a deploy

Bu repo `render.yaml` ile geliyor, Render'ın "Blueprint" özelliğiyle tek
serviste (Express hem API'yi hem build edilmiş React'i servis ediyor) otomatik
deploy edilebiliyor.

1. Bu klasörü bir GitHub reposuna push'la (`git init && git add . && git commit -m "init" && git remote add origin <repo-url> && git push -u origin main`).
2. [render.com](https://render.com) üzerinde ücretsiz hesap aç, GitHub'ı bağla.
3. Dashboard'da **New +** → **Blueprint** → reponu seç. Render `render.yaml`'ı otomatik okuyup ayarları uygular:
   - Build: `npm run install:all && npm run build`
   - Start: `npm start`
4. Deploy tamamlanınca sana `https://hisse-takip.onrender.com` gibi bir URL verir.

Blueprint kullanmak istemezsen manuel de yapabilirsin: **New +** → **Web
Service** → repo seç → Build Command ve Start Command'ı yukarıdaki gibi elle gir.

Not: Render'ın ücretsiz planı 15 dakika trafik yoksa servisi uyutuyor, ilk
istek biraz (~30sn) gecikebilir — bu normal, ücretsiz plan sınırı.

## Notlar

- Yahoo Finance'in resmi/dokümante bir API'si yok; bu endpoint yaygın
  kullanılan ama gayri resmi bir public endpoint. Ara sıra formatı
  değişebilir veya rate-limit yiyebilir — böyle bir durumda `server/index.js`
  içindeki `fetch` çağrısını güncellemek yeterli.
- Ayarlar panelinden "dip aralığı" (varsayılan Temmuz 2026) değiştirilebilir.
- ATH hesaplaması son 2 yıllık günlük barların en yükseği üzerinden yapılıyor
  (`server/index.js` içinde `range=2y`, istersen `1y`/`5y` yapabilirsin).
- Liste ve ayarlar tarayıcı `localStorage`'da tutuluyor.
- Production'a çıkaracaksan `client` için `npm run build` alıp Express'ten
  static olarak servis etmen gerekir; şu an sadece dev proxy kurulu.
