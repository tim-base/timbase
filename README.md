# TİM Ekip Merkezi

Yaklaşık 50 kişilik TİM ekibinin duyuruları, ekip profilleri ve günlük iş akışları için Türkçe, mobil uyumlu ekip merkezi taslağı.

`assets/` klasöründe paylaştığınız beş logo dosyası bulunuyor. Koyu menüde beyaz yatay kullanım için `TİM-05 (1).png` kullanılıyor; diğer varyasyonlar da klasörde tutuluyor. Marlin Yapı bannerında Instagram profilindeki bordo, antrasit ve altın tonları kullanılıyor; Yalı Kartal tanıtım videosunun web için optimize edilmiş kopyası `assets/marlin-yali-kartal.mp4` dosyasında.

## Portal içeriği

Bu taslakta toplantı rezervasyonu, belge iletimi, satış/kiralama sonrası raporu, kıymetli evrak talebi ve özlük dosyası gönderimi hazır. Ekip kartları CB TİM'in resmi ofis sayfasından her gün otomatik alınır; ofis ekibi ile gayrimenkul danışmanları ayrı sayılır ve danışman sayısı gösterilir. Hilal Durmaz'ın portal unvanı “Ofis Direktörü” olarak korunur; resmi ekip sayfasında görünmese de Elif Oymak manuel ofis ekibi kaydı olarak korunur. Yeni katılan kişiler, resmi sayfada göründükleri sonraki senkronizasyonda eklenir. Kişiye özel unvan veya gizleme kuralları `team-overrides.json` dosyasında tutulur.

Ekip ve ofis ilanı senkronizasyonu GitHub Actions ile her gün ve elle tetiklendiğinde çalışır; kaynak sayfalarda beklenmeyen veya eksik bir yanıt alınırsa mevcut veriler korunur. `team-overrides.json` içinde `overrides` anahtarları resmi profil URL'sinin son parçası, `hidden` gizlenecek profil kimlikleri, `manualPeople` ise resmi liste dışında portala sabit eklenecek kişilerdir. Ekip kartları `team-data.json`, ofis portföy kartları `office-listings.json` verisini kullanır. İlan sayfası kendi kart tasarımı, tür filtresi, araması ve sayfalamasıyla görünür; her kartta danışman adı yer alır ve kart resmi ilan detayına gider. Duyuruların güncellenmesi hâlâ HTML dosyası düzenlemesi gerektirir. Belge gönderim ekranı e-posta taslağı hazırlar; dosya açılan e-postaya kullanıcı tarafından eklenir. İşlem kapama ve diğer dış süreç bağlantıları ilgili Google/Jotform sayfalarında yürür.

Instagram sayfası, herkese açık ve gömmeye izin veren `@coldwellbanker.tim` profilini Instagram'ın kendi profil gömmesiyle gösterir. Gönderiler kopyalanmaz; görüntüleme Instagram tarafından sağlanır.
