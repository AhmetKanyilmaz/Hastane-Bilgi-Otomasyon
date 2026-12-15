# Changelog

Tüm önemli değişiklikler bu dosyada belgelenmektedir.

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
