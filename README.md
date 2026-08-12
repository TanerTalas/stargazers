# Stargazers

Bir yamacın ucunda oturan iki çocuk. Önce birbirlerine bakıyorlar, sonra
başlarını yavaşça kaldırıp gökyüzünü izliyorlar; kamera da onlarla birlikte
yukarı dönüyor. Yıldızlar, samanyolu ve yavaşça geçen meteorlar.

Etrafında bir site var: kullanıcı kendi yazısını giriyor, paylaşılabilir bir
link alıyor. Linki açan kişi önce sahneyi izliyor, sonra yazı gökyüzünün
üstünde kelime kelime beliriyor.

**Canlı:** https://stargazers-rust.vercel.app

Depo iki ayrı şey barındırıyor:

| | |
|---|---|
| Repo kökü | three.js sahnesi — tek başına çalışır, bağımlılığı yok |
| `web/` | Next.js sitesi — sahneyi bir iframe'de kullanır |

---

## Çalıştırma

**Yalnızca sahne** (bağımlılık gerekmez):

```bash
python serve.py          # http://localhost:8742
```

ES modülleri `file://` üzerinden yüklenmediği için `index.html`'i çift
tıklayarak açamazsın. `serve.py`'nin tek farkı **no-cache** başlığı
göndermesi; standart `python -m http.server` modülleri önbelleğe alıp
değişiklikleri gizliyor.

**Site:**

```bash
cd web
cp .env.example .env.local   # sonra değerleri doldur
npm install
npm run dev                  # http://localhost:3000
```

> `npm run build`'i dev sunucusu açıkken çalıştırma. İkisi de `.next/`'e
> yazıyor ve dev sunucusu bozulup her sayfada 500 dönmeye başlıyor.
> Kurtarmak için: dev'i durdur, `.next/` klasörünü sil, yeniden başlat.

### Sahne kontrolleri

| | |
|---|---|
| `Boşluk` | oynat / duraklat |
| `R` | baştan |
| `F` | serbest kamera (fareyle çevir, tekerlekle yakınlaş) |
| `H` | paneli gizle |
| `?t=8.5` | belirli bir saniyeye atlar ve durdurur |
| `?ui=0` | gömülü mod: panel ve imza gizli, dışarıdan postMessage ile sürülür |

`?t=` bir beat'i ayarlarken en çok işe yarayan şey.

---

## Yapı

```
index.html              sahnenin kendi arayüzü
serve.py                no-cache geliştirme sunucusu
src/                    three.js sahnesi (config, sky, meteors, terrain,
                        character, director, main)
assets/*.glb            yamaç ve karakter mesh'leri
tools/                  rigged GLB üreten Python betikleri

web/
  app/
    page.tsx            Home
    sign-in/            tek sayfada 5 görünüm
    account/            profil + animasyon linkleri
    create/             editör
    a/[slug]/           paylaşılan animasyon
    legal/[doc]/        terms | privacy | cookies
    auth/callback/      Google dönüşünü oturuma çevirir
    api/                iletişim formu, kullanıcı adı → e-posta
  proxy.ts              oturum tazeleme, korumalı rotalar, CSP nonce
  components/
    SceneStage.tsx      sahne iframe'i + üstüne binen yazı
    Turnstile, Overlay, SiteHeader, SiteFooter, SkyBackdrop, icons
  lib/
    store.ts            VERİ KATMANI — tek veri kapısı
    supabase/           tarayıcı ve sunucu istemcileri
    timing.ts, reveal.ts  yazının beliriş zamanlaması
    csp.ts, rate-limit.ts, turnstile.ts, mail.ts
    site.ts             sabitler (adres, sınırlar)
  supabase/migrations/  şema — SQL Editor'e sırayla yapıştırılır
  public/scene/         sahnenin kopyası (siteye gömülen hâli)
  public/assets/        modeller
```

Sahne iki yerde duruyor: kökte kaynak, `web/public/scene/` altında sitenin
kullandığı kopya. İkisi arasındaki tek fark `.glb` yolları.

---

## Sahne nasıl çalışıyor

**Aydınlatma arkadan.** Işık karakterlerin arkasından geliyor, kamera
önlerinde; bu yüzden siluet olarak görünüp kenarlarından ışık alıyorlar.
Sahnenin tüm görünümü bu tek karara bağlı — `moon.dir`'i değiştirirsen her
şey değişir. Ayın kendisi artık çizilmiyor (`moon.enabled: false`) ama yön
hâlâ ışığı belirliyor.

**Kamera** tam arkalarında ve ortada, yatayda hiç kaymıyor. İki hareketi
var: arkadan yavaşça yaklaşma ve çocuklar başını kaldırırken yukarı dönme.

Yukarı dönüş iki anahtar aralığına bölünmüş durumda. Bunu `track` ile
sürersen eğri her ara anahtarda hızı sıfırlıyor ve kamera ortada durup
yeniden kalkıyor — görünür bir duraksama. `smoothTrack` (monoton kübik
Hermite) ara anahtarlarda hızı kesmiyor ama bilerek sabit tutulan
aralıkları da düz bırakıyor.

**Meteorlar** ortak bir yöne düşer. Önce gökyüzünde bir hedef nokta
seçilir, meteor o noktanın yukarı akışına konur; böylece yoktan belirmek
yerine kadrajın üstünden süzülerek girer.

**Karakterler** Meshy'den geldi ve iskeletsizdiler; `tools/` altındaki
betiklerle 14 kemiklik iskelet eklendi. Sahne yalnızca `head` ve `spine`
kemiklerini döndürüyor. Oturma pozu bir kestirme: figür kalça hizasına
kadar zeminin altına gömülü. Serbest kamerayla yandan bakarsan görürsün.

**Ayarlar** `src/config.js` içinde, her değerin ne yaptığı yanına yazılı.

---

## Site nasıl çalışıyor

### Sahne ile sayfa arasındaki konuşma

Sahne bir iframe'de duruyor ve olduğu gibi kullanılıyor — React Three
Fiber'e çevrilmedi. İletişim `postMessage` ile:

```
sahne → sayfa : { type: 'ready' | 'time', t, duration, playing }
sayfa → sahne : { cmd: 'play' | 'pause' | 'seek' | 'restart' }
```

Sahne kendi zamanını saniyede yalnızca 20 kez yolluyor, oysa ekran 60 Hz.
Bu değerle doğrudan çizince yazı basamaklı akıyordu; `SceneStage` kendi
saatini tutuyor ve sahneden geleni yalnızca sapmayı düzeltmek için
kullanıyor.

Kelime animasyonları Web Animations API'ye veriliyor, kare başına JS
çalışmıyor. Bulanıklık ayrı bir animasyonda ve `fill: 'none'` ile:
`filter: none` ile bitirmek işe yaramıyor, tarayıcı bunu `blur(0px)`'e
çeviriyor ve `fill: both` onu kalıcı kılıyor — netleşen kelime filtre
katmanı olmayı sürdürüyordu.

### Veri

Ekranların hiçbiri Supabase'i bilmiyor; hepsi `lib/store.ts`'teki
fonksiyonları çağırıyor. Sorgular tarayıcıdan gidiyor ama güvenlik arayüze
bırakılmadı:

- Hangi satırı kimin göreceğini **RLS** belirliyor
- Kullanıcı başına iki animasyon sınırı bir **trigger**
- Metin uzunlukları **CHECK** kısıtı
- `anon` rolünün tabloya erişimi **yok**; paylaşılan linki yalnızca slug'ı
  bilinen tek satırı döndüren bir `security definer` fonksiyon karşılıyor,
  yani tabloyu listelemek mümkün değil

Slug'lar 56 karakterlik alfabeden 10 hane. Artan sayı kullanılmıyor —
sırayla gezip başkasının mesajını okumak mümkün olurdu.

### Güvenlik

- **CSP nonce tabanlı**, `script-src`'te `unsafe-inline` yok. Bunun bedeli
  sayfaların istek anında render edilmesi: build sırasında üretilen bir
  HTML'deki nonce, o isteğin nonce'uyla eşleşemiyor.
- Sahne statik bir dosya olduğu için ona nonce enjekte edilemiyor; ayrı bir
  CSP alıyor ve içindeki importmap SHA-256 özetiyle onaylanıyor.
- **Hız sayacı Postgres'te**, yani bütün sunucu örnekleri aynı sayacı
  artırıyor. Bellekteki sayaç yalnızca yedek.
- **Turnstile** iletişim formunda (jetonu biz doğruluyoruz) ve auth
  akışlarında (Supabase'in yerleşik captcha'sı doğruluyor).
- `Referrer-Policy` paylaşılan linkteki slug'ın dışarı sızmasını
  engelliyor: onsuz, animasyon sayfasından dış bağlantıya tıklayanın
  referrer'ında tam adres karşı tarafa gidiyordu.

### Ortam değişkenleri

`web/.env.example` hepsini ne işe yaradıklarıyla birlikte listeliyor.
Özetle: Supabase (URL, anon, service role), Turnstile (site + secret),
SMTP (host, port, user, parola), site adresi.

`SUPABASE_SERVICE_ROLE_KEY` RLS'i tamamen atlar — yalnızca sunucuda
kullanılır, asla `NEXT_PUBLIC_` ile başlayan bir isme konmaz.

Site adresi elle tanımlanmazsa Vercel'in verdiği üretim adresine düşüyor.

---

## Dağıtım

Vercel, `main` dalından, **root directory `web`**. Alan adı değişirse dört
yerin birden güncellenmesi gerekiyor, biri eksik kalırsa sessizce kırılıyor:

1. Vercel → Environment Variables
2. Supabase → Authentication → URL Configuration (Site URL + `/auth/callback`)
3. Cloudflare → Turnstile → widget → Hostnames
4. Google Cloud → OAuth client → Authorized origins

`NEXT_PUBLIC_*` değişkenleri derleme anında gömülüyor: değiştirdikten sonra
yeniden deploy şart ve **build önbelleğini kapatmak** gerekiyor, yoksa eski
değer gömülü kalıyor.

Veritabanı şeması `web/supabase/migrations/` altında, sırayla Supabase'in
SQL Editor'üne yapıştırılıyor. Uygulanmış bir migration düzenlenmez;
değişiklik yeni bir dosyadır.

---

## Lisans

MIT — ayrıntı için [`LICENSE`](LICENSE).
