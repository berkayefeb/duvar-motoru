# Duvar Motoru

Mac için canlı ASCII duvar kağıtları. Masaüstünün arkasında çalışan 83 animasyonlu sahne: yılbaşı ağacı, kraken, Tokyo, Satürn, sakura treni ve daha fazlası.

*Live ASCII wallpapers for macOS. 83 animated scenes that run behind your desktop icons. English below.*

**Tarayıcıda dene / Try it in the browser:** https://orbixai27.github.io/duvar-motoru/

**İndir / Download:** [DuvarMotoru.dmg](https://github.com/orbixai27/duvar-motoru/releases/latest)

---

## Türkçe

### Ne yapar
- Masaüstü simgelerinin arkasında canlı bir ASCII animasyonu gösterir. Birden fazla ekran varsa hepsinde çalışır.
- 83 hazır sahne, 8 kategori: Yılbaşı, Deniz, Japonya, Fırtına, Uzay, Doğa, Şehir, Fantastik.
- Galeri penceresinde canlı önizleme ve yazım hatasını tolere eden arama var ("kraken", "çam ağacı", "satrn" yazsan da bulur).
- Kendi resimlerini ASCII duvar kağıdına çevirir: resmi `~/Pictures/Duvar Motoru Karakterler/<Ad>/` klasörüne at, uygulama dönüştürsün.
- Bilgisayar açılınca kendiliğinden başlar.

### Kurulum
1. [Son sürümden](https://github.com/orbixai27/duvar-motoru/releases/latest) `DuvarMotoru.dmg` dosyasını indir ve aç.
2. "Duvar Motoru" simgesini Applications klasörüne sürükle.
3. İlk açılışta uygulamaya **sağ tık → Aç → Aç** de. Uygulama Apple'dan imzalı olmadığı için macOS bir kere sorar. Açılmazsa: Sistem Ayarları → Gizlilik ve Güvenlik → "Yine de Aç".
4. Galeriden bir sahne seç, "Uygula"ya bas.

Galeriyi tekrar açmak için Spotlight'ta (Cmd + Boşluk) "Duvar Motoru" yaz.

### Bilinmesi gerekenler
- Uygulamanın arayüzü şimdilik yalnızca Türkçe.
- Galeri açıkken bütün önizlemeler canlı çalışır, bu yüzden ekran kartını ve belleği kullanır. Galeriyi kapatınca bırakır; duvar kağıdının kendisi hafiftir (20 kare/saniye ile sınırlı).
- macOS'ta denendi. Sahneler tek başına çalışan HTML sayfaları olduğu için Windows'ta [Lively Wallpaper](https://www.rocksdanister.com/lively/) ile de açılabilir, ama bu yol gerçek bir Windows bilgisayarda henüz denenmedi.

### Kaynaktan derleme
Xcode gerekmez; macOS'un kendi araçları ve `jq` yeter.

```bash
./build.sh
```

Çıktı: `dist/Duvar Motoru.app`

### Nasıl çalışıyor
- Uygulama JavaScript for Automation (JXA) ile yazıldı: `host.js`, `osacompile` ile derleniyor.
- Her ekran için masaüstü seviyesinde bir pencere açılıyor ve içinde seçilen sahnenin HTML sayfası çalışıyor.
- Her sahne `wallpapers/<id>/` altında tek başına çalışan bir canvas animasyonu (`index.html`) ve bir `meta.json` dosyasından oluşuyor.

### Yeni sahne eklemek
`wallpapers/<yeni-id>/` klasörüne `index.html` ve `meta.json` koy, `tools/SCENE_BRIEF.md` içindeki kurallara uy, sonra `./build.sh` çalıştır.

---

## English

### What it does
- Shows a live ASCII animation behind your desktop icons, on every connected display.
- 83 scenes in 8 categories: New Year, Sea, Japan, Storm, Space, Nature, City, Fantasy.
- A gallery window with live previews and typo-tolerant search.
- Turns your own pictures into ASCII wallpapers: drop an image into `~/Pictures/Duvar Motoru Karakterler/<Name>/` and the app converts it.
- Starts at login.

### Install
1. Download `DuvarMotoru.dmg` from the [latest release](https://github.com/orbixai27/duvar-motoru/releases/latest) and open it.
2. Drag "Duvar Motoru" onto the Applications folder.
3. On first launch **right-click the app → Open → Open**. The app is not signed with an Apple developer certificate, so macOS asks once. If it still refuses: System Settings → Privacy & Security → "Open Anyway".
4. Pick a scene in the gallery and press "Uygula" (Apply).

### Good to know
- The app's interface is Turkish only for now.
- While the gallery is open every preview is animated, which uses GPU and memory. Closing the gallery frees it; the wallpaper itself is light (capped at 20 fps).
- Tested on macOS. The scenes are standalone HTML pages, so they can also be loaded into [Lively Wallpaper](https://www.rocksdanister.com/lively/) on Windows, but that path has not been tested on a real Windows machine yet.

### Build from source
No Xcode needed, only the tools that ship with macOS plus `jq`.

```bash
./build.sh
```

Output: `dist/Duvar Motoru.app`

### How it works
- The app is written in JavaScript for Automation (JXA): `host.js`, compiled with `osacompile`.
- For each display it opens a desktop-level window that runs the selected scene's HTML page.
- Each scene lives in `wallpapers/<id>/` as a standalone canvas animation (`index.html`) plus a `meta.json`.
