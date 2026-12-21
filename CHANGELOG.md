# Changelog

Tüm önemli değişiklikler bu dosyada belgelenmektedir.

## [2.0.0-rc.1] — 2026-12-21

### Added
- **Yerel Backend & SQLite Kalıcılığı (`server/`):** Express 5, TypeScript ve yerleşik `node:sqlite` ile 26 tablolu veritabanı şeması, migration, transaction, yabancı anahtar ve indeksler.
- **Çift Modlu Çalışma Mimarisi:** Demo Modu (`DemoRepositoryService` + uyarı bandı + veri sıfırlama) ile Server Modu (`ApiClientService`, yapılandırılabilir API URL'si, sessiz demo düşüşü engeli) kesin olarak ayrıştırıldı.
- **Sunucu Güvenliği & Kayıt Bazlı Erişim Kontrolü:** `scrypt` parola hash, `HttpOnly`/`SameSite`/`Secure` oturum çerezleri, `X-CSRF-Token`, CORS allowlist, rate limiting, pasif kullanıcı oturum iptali, canlı rol yansıması ve hasta/doktor/mali/lab/radyoloji/admin kayıt izolasyonu.
- **Türkçe Sayı Biçimlendirme:** `TrNumberInputDirective` ve `TrCurrencyPipe` (`25.000`, `25.000,50`, `₺25.000,50`) canlı yazım ve yapıştırma desteği.
- **18 Regresyon Senaryosu & GitHub Actions CI:** `.github/workflows/ci.yml`, `server/tests/api-security-and-domain.test.ts` (8 entegrasyon testi) ve `src/app/services/regression-scenarios.spec.ts` (+12 test, toplam 53 Karma testi).

### Changed
- **Hasta, Randevu ve Klinik İş Akışı:** Merkezi hasta/randevu deposu, deterministik çalışma saati slot hesabı (`Math.random()` kaldırıldı), geçmiş tarih/çift randevu engeli, kontrollü lab/radyoloji durum makinesi ve raporsuz onay engeli.
- **Faturalama, Stok, İK ve Dinamik Raporlama:** Kuruş tam sayı matematiği, kalıcı `referenceId` idempotency, kısmi/tam tahsilat geçmişi, negatif stok engeli, İK sicil/izin/vardiya doğrulamaları, dinamik `DashboardService` ve CSV formül enjeksiyonu nötralizasyonu.
- **Frontend Refactoring:** `hasta-islemleri`, `randevu-takip`, `muhasebe-ekrani`, `laborant-ekrani` ve `mali-isler` bileşenlerinin inline template ve stilleri ayrı `.html`/`.scss` dosyalarına ayrıştırıldı; konsol stub butonları gerçek işlemlere bağlandı.
- **Bağımlılık Güvenliği:** Angular `20.3.36`, `@angular/ssr` `20.3.43` ve `@angular/material` `20.2.14` uyumlu güncellemeleri ile `npm audit --omit=dev` **0 açık** seviyesine indirildi (`--force` kullanılmadı).

## [1.0.0-rc.1] — 2026-12-15

### Added
- **RBAC & Güvenlik Mimarisi (Frontend Demo):** `authGuard`, `roleGuard`, 12 yerleşik rol, çoklu rol atama, dinamik özel rol oluşturma ve işlem bazlı izin matrisi (`ALL_PERMISSIONS`).
- **Modern Uygulama Kabuğu:** Lacivert/turkuaz tam boy sidebar, kompakt üst navigasyon ve yenilenen giriş/yetkisiz erişim ekranları.
- **Doktor Paneli:** 60/40 bölünmüş hasta sırası ve detay sekmeleri (`Özet`, `Muayene`, `Tetkikler`, `Geçmiş`), günlük randevu zaman çizelgesi ve maskelenmiş TC gösterimi.
- **Admin Yönetim Paneli:** Kullanıcı CRUD, aktif/pasif durumu, son aktif yönetici koruması, departman atama, arama/filtreleme, izin matrisi ve demo işlem geçmişi.
- **Modüller Arası Entegrasyon:** Poliklinik -> Laboratuvar/Radyoloji istem akışı, ayrı sonuç onay izinleri (`lab:approve`, `radyoloji:approve`), muayene bazlı mükerrer önleme ve faturalandırma aktarımı.
- **Dinamik Raporlama Modülü:** 6 rapor alanı için mevcut servislerden canlı hesaplama, Apache ECharts (`echarts/core`) grafikleri, tarih/departman filtreleri ve yetki kontrollü CSV dışa aktarma.
- **GitHub Pages Hazırlığı:** `.github/workflows/deploy-gh-pages.yml` ve SPA `404.html` yönlendirme desteği.

### Changed
- Hasta İşlemleri, İnsan Kaynakları, Doktor Randevu, Poliklinik, Randevu Takip ve Laboratuvar ekranları ortak `.hbys-module-header` ve `.hbys-kpi-strip` tasarım standardına geçirildi.
- Tekrarlayan servisler birleştirildi; initial bundle boyutu `636.38 kB`'tan `368.97 kB`'a düşürüldü ve tüm bütçe uyarıları giderildi.

### Fixed
- `app.spec.ts` eksik router sağlayıcısı düzeltildi ve toplam test kapsamı 41 başarılı teste çıkarıldı.
