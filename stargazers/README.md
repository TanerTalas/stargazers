# Yıldızlara Bakanlar

Bir yamacın ucunda oturan iki çocuk. Önce birbirlerine bakıyorlar, sonra
başlarını yavaşça kaldırıp gökyüzünü izliyorlar; kamera da onlarla birlikte
yukarı dönüyor. Yıldızlar, samanyolu, ay ve yavaşça geçen meteorlar.

Three.js. Karakterler dışında hiçbir dış varlık yok — gökyüzü, yamaç, çim ve
meteorlar tamamen kodla üretiliyor.

## Çalıştırma

```bash
python serve.py          # http://localhost:8742
```

ES modülleri `file://` üzerinden yüklenmediği için `index.html`'i çift
tıklayarak açamazsın. `serve.py` no-cache başlığı gönderir; standart
`python -m http.server` modülleri önbelleğe alıp değişikliklerini gizliyor.

## Kontroller

| | |
|---|---|
| `Boşluk` | oynat / duraklat |
| `R` | baştan |
| `F` | serbest kamera (fareyle çevir, tekerlekle yakınlaş) |
| `H` | paneli gizle |
| `?t=8.5` | belirli bir saniyeye atlar ve durdurur |

`?t=` sahneyi tek tek anlarına bölüp incelemek için — bir beat'i ayarlarken
en çok işe yarayan şey bu.

## Ayarlar

Neredeyse her şey **`src/config.js`** içinde, her değerin ne yaptığı yanına
yazılı. Dosyayı kaydet, sayfayı yenile.

- `beats` — zaman çizelgesi, sahnenin ritmi
- `camera.keys` — kamera duruşları (`y` değerleri zemine görecelidir)
- `sky` / `stars` — renkler, yıldız sayısı, samanyolunun eğimi
- `meteors` — hız, sıklık, düşüş yönü, doğdukları bölge
- `grass.count` — makine zorlanırsa ilk buradan kıs, ya da `enabled: false`
- `post.bloom` — kapatırsan belirgin performans kazancı

## Yapı

```
index.html          arayüz
serve.py            no-cache geliştirme sunucusu
src/
  config.js         tüm ayarlar
  util.js           gürültü, easing, zaman çizelgesi
  sky.js            gökyüzü kubbesi, yıldızlar, samanyolu, ay
  meteors.js        meteor havuzu
  terrain.js        yamaç, çim
  character.js      GLB yükleme + kemik erişimi
  director.js       kamera ve karakter duruşlarının zaman çizelgesi
  main.js           sahne kurulumu, ışıklar, post-processing, döngü
assets/
  *_rigged.glb      iskelet eklenmiş karakterler
  source/           ham modeller
tools/              rigged GLB üreten Python betikleri
```

## Nasıl çalışıyor

**Aydınlatma arkadan.** Ay karakterlerin arkasında, kamera önlerinde; bu yüzden
siluet olarak görünüp kenarlarından ışık alıyorlar. Sahnenin tüm görünümü bu
tek karara bağlı — `moon.dir`'i değiştirirsen her şey değişir.

**Kamera** tam arkalarında ve ortada. İki hareketi var: arkadan yavaşça
yaklaşma ve çocuklar başını kaldırırken yukarı dönme. Yatayda hiç kaymıyor.

**Meteorlar** ortak bir yöne düşer. Önce gökyüzünde bir hedef nokta seçilir,
meteor o noktanın yukarı akışına konur; böylece yoktan belirmek yerine kadrajın
üstünden süzülerek girer. Ardışık meteorlar arasında en az bir açı farkı
zorunlu tutulur.

**Karakterler** Meshy'den geliyor ve iskeletsizdiler; `tools/` altındaki
betiklerle 14 kemiklik iskelet eklendi. Sahne yalnızca `head` ve `spine`
kemiklerini döndürüyor. Ayrıntılar ve dikkat edilmesi gerekenler için
üst dizindeki `CLAUDE.md`'ye bak.
