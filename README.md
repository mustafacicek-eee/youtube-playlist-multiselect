# Playlist Multiselect for YouTube

**English** · [Türkçe](#türkçe)

A Chrome extension (Manifest V3) that lets you select multiple videos in a YouTube playlist and act on them in bulk: copy, move, remove, sort, and find duplicates or deleted/private videos. The interface is available in 31 languages and follows YouTube's language.

**Author:** Mustafa Çiçek · [LinkedIn](https://www.linkedin.com/in/mustafacicek-eee/) · [GitHub](https://github.com/mustafacicek-eee)

<p align="center"><img src="docs/screenshot.png" alt="Playlist Multiselect panel on a YouTube playlist" width="520"></p>

## Screenshots
| | |
|---|---|
| ![The ☑ Multiselect button on a playlist page](docs/1-launcher-tr.png) | ![The panel with the TR / EN toggle](docs/2-panel-en.png) |
| **The Multiselect button** opens the panel on any playlist page | **The panel**, with the TR / EN language toggle |
| ![Sort playlist menu](docs/3-sort-menu-en.png) | ![Select by duration menu](docs/4-duration-menu-en.png) |
| **Sort playlist** by title, channel, duration, reverse or shuffle | **Select by duration**, including a custom range |

## Installation
1. Download the latest **`youtube-playlist-multiselect-vX.Y.Z.zip`** from the [Releases page](https://github.com/mustafacicek-eee/youtube-playlist-multiselect/releases/latest) and unzip it (double-click on macOS; right-click → *Extract All* on Windows).
2. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder (the one that contains `manifest.json`).
4. Open a YouTube playlist (`/playlist?list=…`). A **Multiselect** button appears in the bottom left. It is shown only on playlist pages, not while watching a video. Drag it by its handle (⋮⋮) to put it anywhere on the page; its position is remembered, also after updates. Its **×** hides it until you reload the page.

**Updating:** download the new zip from Releases, replace the old folder with the new one, then click **↻** on the extension's card in `chrome://extensions`.

Developers can also clone the repository and load it the same way: `git clone https://github.com/mustafacicek-eee/youtube-playlist-multiselect.git`

## Features
- Click to select, **Shift+click** for a range, `⌘/Ctrl+A` for all; navigate with ↑/↓ and Space; `Delete` (or delete on a Mac) removes the selection after confirmation
- Search titles/channels and **Select matches** (click again to deselect them); **Invert**; **Select duplicates** (all but the first; shown only when the playlist has duplicates)
- **Select by channel:** a dropdown lists channels by video count (most first); right-click → "Select all from this channel"
- **Select by duration:** under 1 min, 1–10 min, 10–30 min, 30–60 min, 1 hour and over, unknown duration (live/upcoming), or a **custom range** in minutes (comma or dot for decimals; empty upper bound = no limit). Ranges include the lower bound and exclude the upper bound; presets do not overlap.
- Channel and duration selections **add to** the current selection and apply only to visible (search-matching) videos.
- **Find deleted/private videos:** scans videos YouTube hides. A video is removable only if it passes both checks: it has no title in the playlist **and** YouTube's oEmbed service returns 404 (deleted) or 403 (private). 401 is deliberately treated as "unverified", because healthy videos with embedding disabled can also return 401. Videos that are still public but blocked in your region, and anything unverified, are never removed; region-blocked videos are listed by title. It also works in **Watch later**, where YouTube offers no "Show unavailable videos" option. The dialog explains why YouTube's video count is higher than the visible list and shows where each hidden video sits, using YouTube's own numbering. After removal the playlist is re-scanned and the result is reported. The note "N unavailable videos hidden by YouTube" at the top of the panel opens this dialog.
- **Copy… / Move…** to one of your playlists, to any playlist by URL/ID, or to a new (private/unlisted/public) playlist. Videos already in the target are skipped. The order is kept, also when the target playlist adds new videos to the top (the order is checked on the server and corrected).
- **To top / To bottom / Move to position…:** moves the selection while keeping its order (with the fewest possible moves). With **Move to position…**, click above or below any video to move the whole selection there; right-clicking a video that is not selected does the same.
- **Sort playlist:** by title, channel, duration, reverse, shuffle. The result is re-read from the server and verified afterwards.
- **Remove** (with confirmation) and **Re-add** (re-added videos go to the end)
- The footer shows how many videos are selected and their total duration next to the playlist's total duration
- At most **1,000 changes per action** (videos added, removed or moved), so large jobs are not cut off halfway; the action does not start if it would need more
- Context menu, light/dark theme
- Panel footer: an optional **Support me** link (GitHub Sponsors), a **Rate** link to the store page and a **Report a bug** link (the Chrome Web Store support page on Chrome, GitHub issues on Firefox). After 5 successful bulk actions a rating request is shown once, and never again.
- Interface in 31 languages: Catalan, Chinese (Simplified and Traditional), Czech, Danish, Dutch, English, Estonian, Finnish, French, German, Hindi, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Norwegian, Polish, Portuguese (Brazil and Portugal), Russian, Slovak, Slovenian, Spanish (Spain and Latin America), Swedish, Turkish, Ukrainian and Vietnamese. Switch with the language menu in the panel header (your choice is remembered; by default it follows YouTube's language). English and Turkish are written by the developer; the other translations have not been reviewed by native speakers, so corrections are welcome via [issues](https://github.com/mustafacicek-eee/youtube-playlist-multiselect/issues).

## Privacy and security
Full privacy policy: [PRIVACY.md](PRIVACY.md)

- The `permissions` field is empty: the extension requests no Chrome permissions and runs only on `https://www.youtube.com/*`.
- All requests go to the `youtube.com/youtubei/v1/...` endpoints that YouTube's own web client uses, with your existing session. No data is sent to third parties and there is no analytics.
- Your language choice, the search mode, the one-time rating prompt counter and the position of the Multiselect button are stored only in the browser's `youtube.com` localStorage (`msx.lang.v1`, `msx.regex.v1`, `msx.rate.v1`, `msx.launcherPos.v1`). Clipboard data saved by versions before 1.3.3 (`msx.clipboard.v1`) is deleted automatically.

## Verification status
**1.3.5, tested live on 2026-12-13 (signed-in account, temporary private test playlists, Chromium):**
- Copying 120 videos to a new playlist, 110 to an existing playlist, and 120 to a playlist that adds new videos to the top (3 batches each): the order was identical to the source every time, checked on the server
- Moving 60 scattered videos below a video (59 moves), To top / To bottom with 25 random videos, and Move to position… by clicking: the result matched the expected order exactly
- Find deleted/private videos in Watch later with the YouTube location set to Turkey, the Netherlands and the US: the deleted video and the region-blocked videos were classified correctly, and the positions matched YouTube's numbering
- Dragging the button (fast and slow, by the handle and by the label, over video thumbnails), clicks, × and the position after a reload
- In addition, a simulation of YouTube's playlist behaviour (108 tests, up to 5,000 videos) runs the extension's own copy and move code

**Not verified in 1.3.5:** the 1,000-change limit on a real playlist (no test list was large enough; the logic is unit-tested), and the Firefox build (the code is the same as the Chrome build).

**Earlier tests (2026-09-24), live on a signed-in account, using temporary private test playlists:**
- Reading playlists (signed in), fetching your playlists (`get_add_to_playlist`), SAPISIDHASH authorization
- Creating playlists, adding, removing, re-adding, copying (skipping duplicates), moving
- Sorting: move before/after, batches of 20; a 236-video title sort from the UI (210 moves, ~15 s) was verified on the server
- UI: panel, Shift range selection, channel/duration selection (counts matched exactly), move to bottom, Delete to remove + Re-add, Copy… dialog, detecting YouTube's in-app navigation, Trusted Types (0 violations)
- Hidden video detection in both formats: someone else's playlist (982 videos: 8 deleted, 2 private, 35 region-restricted) and your own playlist (a region-restricted video was correctly kept)

**Not verified:**
- Removing a **truly deleted** row from your own playlist: YouTube does not allow adding deleted videos to a playlist (it silently skips them, both one by one and in playlist imports), so a test row could not be created. The removal method (`ACTION_REMOVE_VIDEO` with the row's own `setVideoId`) was verified live separately, and the post-removal re-scan reports the result honestly.
- YouTube shortcuts (e.g. `k`, Space) not firing while the panel is open: keys pressed in the panel were measured not to reach the page's normal listeners, but a side-by-side test was not possible because YouTube shortcuts did not work at all in the test browser.
- YouTube may change its internal APIs without notice; the extension then shows an error message. Moving and sorting never delete videos.

## Limitations
- Unavailable videos that YouTube hides do not appear in the main list; use **Find deleted/private videos** to scan them.
- Auto-generated mixes (`RD…`) cannot be edited, only copied.
- One action can make at most 1,000 changes; larger jobs have to be done in parts.
- **Liked videos** is not a regular playlist. There, **Remove** and **Move…** remove your like from the video (the same as clicking YouTube's own like button again). Sorting, To top / To bottom, Move to position…, Re-add and Find deleted/private videos are turned off in this list.
- The extension **never likes videos** and never changes any view, like or subscriber counts on your behalf. It only performs the action you clicked, with your own account.
- After a change, YouTube's own page may still show the old state; use **Refresh page** in the panel.

## Feedback and support
The extension is free and open source. Bug reports and ideas are the most useful contribution: [open an issue](https://github.com/mustafacicek-eee/youtube-playlist-multiselect/issues). For those who ask, there is also a [GitHub Sponsors](https://github.com/sponsors/mustafacicek-eee) page; it is entirely optional.

## License
[MIT](LICENSE) © 2026 Mustafa Çiçek. You may use, change and share this code; the copyright notice must be kept.

This project is not affiliated with or endorsed by YouTube or Google.

**Disclaimer:** This extension uses YouTube's internal web API (the same endpoints youtube.com itself uses). Use it at your own risk; complying with the [YouTube Terms of Service](https://www.youtube.com/static?template=terms) is the user's responsibility.

---

## Türkçe

YouTube oynatma listelerinde birden fazla videoyu seçip toplu işlem yapmanızı sağlayan Chrome eklentisi (Manifest V3): kopyala, taşı, kaldır, sırala, tekrarları ve silinmiş/özel videoları bul. Arayüz 31 dilde kullanılabilir; YouTube'un diline göre seçilir.

**Geliştirici:** Mustafa Çiçek · [LinkedIn](https://www.linkedin.com/in/mustafacicek-eee/) · [GitHub](https://github.com/mustafacicek-eee)

### Ekran görüntüleri
Ekran görüntüleri yukarıdaki [Screenshots](#screenshots) bölümünde: oynatma listesi sayfasındaki **Çoklu seçim** düğmesi, TR / EN dil düğmeli panel, **Listeyi sırala** ve **Süreye göre seç** menüleri.

### Kurulum
1. [Releases sayfasından](https://github.com/mustafacicek-eee/youtube-playlist-multiselect/releases/latest) en güncel **`youtube-playlist-multiselect-vX.Y.Z.zip`** dosyasını indirin ve açın (macOS'ta çift tıklayın; Windows'ta sağ tık → *Tümünü Ayıkla*).
2. Chrome'da `chrome://extensions` adresine gidin, sağ üstten **Geliştirici modu**nu açın.
3. **Paketlenmemiş öğe yükle** → açtığınız klasörü seçin (içinde `manifest.json` olan klasör).
4. YouTube'da bir oynatma listesi açın (`/playlist?list=…`). Sol altta **Çoklu seçim** düğmesi çıkar. Düğme yalnızca oynatma listesi sayfalarında görünür, video izlerken görünmez. Tutamacından (⋮⋮) sürükleyerek sayfada istediğiniz yere taşıyabilirsiniz; konumu güncellemelerden sonra da hatırlanır. **×** ile sayfa yenilenene kadar gizlenebilir.

**Güncelleme:** Releases sayfasından yeni zip'i indirin, eski klasörü yenisiyle değiştirin, sonra `chrome://extensions` sayfasında eklentinin kartındaki **↻** simgesine basın.

Geliştiriciler repoyu klonlayıp aynı şekilde yükleyebilir: `git clone https://github.com/mustafacicek-eee/youtube-playlist-multiselect.git`

### Özellikler
- Tık ile seçin, **Shift+tık** ile aralık seçin, `⌘/Ctrl+A` ile tümünü seçin, ↑/↓ ve boşluk ile klavyeden gezinin; `Delete` (Mac'te delete) seçilenleri onay sonrası kaldırır
- Başlık/kanal araması ve **Eşleşenleri seç** (tekrar tıklayınca seçimleri kaldırılır); **Ters çevir**; **Tekrarları seç** (ilki hariç; yalnızca listede tekrar eden video varsa görünür)
- **Kanala göre seç:** açılır listede kanallar video sayısıyla (çoktan aza); sağ tıkta "Bu kanaldan tümünü seç"
- **Süreye göre seç:** 1 dk'dan kısa, 1–10 dk, 10–30 dk, 30–60 dk, 1 saat ve üzeri, süresi belirsiz (canlı/yaklaşan) ya da **özel aralık** (dakika; ondalık için virgül/nokta; üst sınır boşsa sınırsız). Aralıklar alt sınırı dahil, üst sınırı hariç tutar; hazır aralıklar çakışmaz.
- Kanal/süre seçimleri mevcut seçime **ekler** ve yalnızca görünen (aramaya uyan) videolara uygulanır.
- **Silinmiş/özel videoları bul:** YouTube'un gizlediği videoları tarar. Bir video yalnızca iki kontrolden de geçerse kaldırılabilir: listede başlığı yoktur **ve** YouTube oEmbed servisi 404 (silinmiş) ya da 403 (özel) döndürür (401 bilerek 'doğrulanamadı' sayılır: gömmesi kapalı sağlam videolar da 401 dönebilir). Hâlâ yayında olup bölgenizde izlenemeyen videolar ve doğrulanamayanlar hiçbir zaman kaldırılmaz; bölge kısıtlı videolar başlıklarıyla listelenir. YouTube'un "Kullanılamayan videoları göster" seçeneği sunmadığı **Daha sonra izle** listesinde de çalışır. Pencere, YouTube'un gösterdiği video sayısının neden görünen listeden fazla olduğunu açıklar ve her gizli videonun yerini YouTube'un kendi numaralarıyla gösterir. Kaldırmadan sonra liste yeniden taranır ve sonuç raporlanır. Panelin üstündeki "N erişilemeyen video YouTube tarafından gizli" notu da bu pencereyi açar.
- **Kopyala…** / **Taşı…**: kendi listelerinizden birine, URL/ID ile herhangi bir listeye ya da yeni (özel/liste dışı/herkese açık) listeye. Hedefte zaten olan videolar atlanır. Sıra korunur; hedef liste yeni videoları en üste ekliyorsa da (sıra sunucuda kontrol edilip düzeltilir).
- **Başa al / Sona al / Şuraya taşı…**: seçilenleri kendi sıralarını koruyarak taşır (en az sayıda taşıma ile). **Şuraya taşı…** ile herhangi bir videonun üstüne ya da altına tıklayarak tüm seçimi oraya taşıyabilirsiniz; seçili olmayan bir videoya sağ tıklamak da aynı işi yapar.
- **Listeyi sırala**: başlık, kanal, süre, ters çevir, karıştır. İşlemden sonra sonuç sunucudan yeniden okunup doğrulanır.
- **Kaldır** (onaylı) ve **Geri ekle** (geri eklenenler liste sonuna gider)
- Panelin altında seçili video sayısı ve toplam süresi, listenin toplam süresiyle birlikte gösterilir
- **Tek işlemde en fazla 1.000 değişiklik** (eklenen, kaldırılan ya da taşınan video) yapılır; büyük işlemler yarıda kesilmesin diye, daha fazlası gerekiyorsa işlem hiç başlamaz
- Sağ tık menüsü, açık/koyu tema
- Panel altı: isteğe bağlı **Destek ol** bağlantısı (GitHub Sponsors), mağaza sayfasına giden **Değerlendir** bağlantısı ve **Hata bildir** bağlantısı (Chrome'da Chrome Web Mağazası destek sayfası, Firefox'ta GitHub issues). 5 başarılı toplu işlemden sonra değerlendirme isteği bir kez gösterilir, bir daha gösterilmez.
- 31 dilde arayüz: Almanca, Çekçe, Çince (Basitleştirilmiş ve Geleneksel), Danca, Endonezce, Estonca, Felemenkçe, Fince, Fransızca, Hintçe, İngilizce, İspanyolca (İspanya ve Latin Amerika), İsveççe, İtalyanca, Japonca, Katalanca, Korece, Lehçe, Letonca, Litvanca, Norveççe, Portekizce (Brezilya ve Portekiz), Rusça, Slovakça, Slovence, Türkçe, Ukraynaca ve Vietnamca. Panel başlığındaki dil menüsünden değiştirilir (seçim hatırlanır; seçim yapılmamışsa YouTube'un dili kullanılır). Türkçe ve İngilizce geliştirici tarafından yazıldı; diğer çeviriler anadili konuşanlarca gözden geçirilmedi, düzeltmeler için [issue](https://github.com/mustafacicek-eee/youtube-playlist-multiselect/issues) açabilirsiniz.

### Gizlilik ve güvenlik
Gizlilik politikasının tamamı: [PRIVACY.md](PRIVACY.md)

- `permissions` alanı boş: eklenti hiçbir Chrome izni istemez, yalnızca `https://www.youtube.com/*` sayfalarında çalışır.
- Tüm istekler YouTube'un kendi web istemcisinin kullandığı `youtube.com/youtubei/v1/...` uç noktalarına, sizin oturumunuzla gider. Üçüncü tarafa veri gönderilmez, analitik yoktur.
- Dil seçiminiz, arama modu, tek seferlik değerlendirme isteği sayacı ve Çoklu seçim düğmesinin konumu yalnızca tarayıcının `youtube.com` localStorage'ında (`msx.lang.v1`, `msx.regex.v1`, `msx.rate.v1`, `msx.launcherPos.v1`) tutulur. 1.3.3'ten önceki sürümlerin kaydettiği pano verisi (`msx.clipboard.v1`) otomatik olarak silinir.

### Doğrulama durumu
**1.3.5, 2026-12-13'te canlı doğrulandı (oturum açık hesap, geçici özel test listeleri, Chromium):**
- Yeni listeye 120, var olan listeye 110 ve yeni videoları en üste ekleyen listeye 120 video kopyalama (her biri 3 parti): sıra her seferinde kaynakla birebir aynıydı, sunucuda kontrol edildi
- 60 dağınık videoyu bir videonun altına taşıma (59 taşıma), 25 rastgele videoyla Başa al / Sona al ve tıklayarak Şuraya taşı…: sonuç beklenen sırayla birebir aynıydı
- Daha sonra izle'de Silinmiş/özel videoları bul, YouTube konumu Türkiye, Hollanda ve ABD iken: silinmiş video ve bölge kısıtlı videolar doğru sınıflandı, konumlar YouTube'un numaralarıyla tuttu
- Düğmeyi sürükleme (hızlı ve yavaş, tutamaçtan ve yazıdan, video küçük resimlerinin üzerinden), tıklamalar, × ve sayfa yenilendikten sonra konum
- Ayrıca YouTube'un liste davranışını taklit eden bir simülasyon (108 test, 5.000 videoya kadar) eklentinin kendi kopyalama ve taşıma kodunu çalıştırır

**1.3.5'te doğrulanamayanlar:** gerçek bir listede 1.000 değişiklik sınırı (yeterince büyük test listesi yoktu; mantığı birim testleriyle doğrulandı) ve Firefox sürümü (kod Chrome sürümüyle aynı).

**Önceki testler (2026-09-24), oturum açık gerçek hesapta, geçici özel test listelerinde canlı doğrulandı:**
- Liste okuma (oturumlu), listelerinizi getirme (`get_add_to_playlist`), SAPISIDHASH yetkilendirmesi
- Liste oluşturma, ekleme, kaldırma, geri ekleme, kopyalama (tekrar atlama), taşıma
- Sıralama: önüne/arkasına taşıma, 20'lik toplu gönderim; arayüzden 236 videoluk başlık sıralaması (210 taşıma, ~15 sn) sunucuda doğrulandı
- Arayüz: panel, shift aralık seçimi, kanal/süre seçimi (beklenen sayılarla birebir), sona alma, Delete ile kaldırma + Geri ekle, Kopyala… penceresi, YouTube içi sayfa geçişini algılama, Trusted Types (0 ihlal)
- Gizli video tespiti iki biçimde de: başkasının listesi (982 videoda 8 silinmiş, 2 özel, 35 bölge kısıtlı) ve kendi listeniz (bölge kısıtlı video doğru korundu)

**Doğrulanamayanlar:**
- Kendi listenizde **gerçekten silinmiş** bir satırın kaldırılması: YouTube silinmiş videoların listeye eklenmesine izin vermiyor (hem tek tek hem liste aktarmada sessizce atlıyor), bu yüzden test satırı oluşturulamadı. Kaldırma yöntemi (satırın kendi `setVideoId`'si ile `ACTION_REMOVE_VIDEO`) ayrıca canlı doğrulandı; işlem sonrası yeniden tarama sonucu dürüstçe raporlar.
- Panel açıkken YouTube kısayollarının (ör. `k`, boşluk) tetiklenmemesi: panelde basılan tuşlar sayfanın normal dinleyicilerine ulaşmıyor (ölçüldü), ancak test tarayıcısında YouTube kısayolları hiç çalışmadığı için karşılaştırmalı test yapılamadı.
- YouTube iç API'lerini habersiz değiştirebilir; o durumda eklenti hata mesajı gösterir. Taşıma ve sıralama video silmez.

### Sınırlamalar
- YouTube'un gizlediği erişilemeyen videolar ana listede görünmez; **Silinmiş/özel videoları bul** ile ayrıca taranır.
- Otomatik karışık listeler (`RD…`) düzenlenemez, yalnızca kopyalanabilir.
- Tek işlemde en fazla 1.000 değişiklik yapılabilir; daha büyük işler parçalara bölünmelidir.
- **Beğenilen videolar** normal bir liste değildir. Bu listede **Kaldır** ve **Taşı…** videodaki beğeninizi geri alır (YouTube'un kendi beğen düğmesine tekrar basmakla aynı). Sıralama, Başa al / Sona al, Şuraya taşı…, Geri ekle ve Silinmiş/özel videoları bul bu listede kapalıdır.
- Eklenti **hiçbir zaman video beğenmez**; sizin adınıza izlenme, beğeni ya da abone sayılarını değiştirmez. Yalnızca sizin tıkladığınız işlemi, kendi hesabınızla yapar.
- Değişiklikten sonra YouTube'un kendi sayfası eski hâli gösterebilir; paneldeki **Sayfayı yenile** ile güncelleyin.

### Geri bildirim ve destek
Eklenti ücretsiz ve açık kaynaklıdır. En değerli katkı hata bildirimi ve fikirlerdir: [bir issue açın](https://github.com/mustafacicek-eee/youtube-playlist-multiselect/issues). Soranlar için bir [GitHub Sponsors](https://github.com/sponsors/mustafacicek-eee) sayfası da var; tamamen isteğe bağlıdır.

### Lisans
[MIT](LICENSE) © 2026 Mustafa Çiçek. Kodu kullanabilir, değiştirebilir ve paylaşabilirsiniz; telif satırının korunması gerekir.

Bu proje YouTube veya Google ile bağlantılı değildir ve onlar tarafından onaylanmamıştır.

**Sorumluluk reddi:** Bu eklenti YouTube'un iç web API'sini (youtube.com'un kendisinin kullandığı uç noktaları) kullanır. Kullanım riski kullanıcıya aittir; [YouTube Kullanım Şartları](https://www.youtube.com/static?template=terms)'na uymak kullanıcının sorumluluğundadır.
