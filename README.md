# Hastane Bilgi Yönetim Sistemi (HBYS)

> [!NOTE]
> **Eğitim ve Portföy Amaçlı Frontend Demosu:** Bu proje Angular 20 ve Angular Material 20 ile geliştirilmiş, **tamamen sentetik/mock verilerle** tarayıcı içinde çalışan bir frontend uygulamasıdır. Gerçek bir sunucu tarafı kimlik doğrulama, veritabanı, SGK, MEDULA veya hastane bilgi sistemi entegrasyonu **içermez**.

**Canlı Demo (GitHub Pages):** https://ahmetkanyilmaz.github.io/Hastane-Bilgi-Otomasyon/

Kurumsal lacivert ve turkuaz tasarım diline sahip, **12 yerleşik rol** + dinamik özel rol desteği, işlem bazlı yetkilendirme (RBAC), modüller arası klinik/mali veri akışı ve rol tabanlı dinamik raporlama sunan modern Hastane Bilgi Yönetim Sistemi arayüzü.

---

## Modern Doktor Paneli

![Modern Doktor Paneli](docs/screenshots/doktor-ekrani.png)

*60/40 masaüstü bölünmüş görünüm: sol tarafta arama ve durum filtreli günlük hasta sırası + randevu zaman çizelgesi, sağ tarafta Özet, Muayene, Tetkikler ve Geçmiş sekmeleri (maskelenmiş TC kimlik gösterimi ile).*

---

## Temel Özellikler

- **Rol Bazlı Yetkilendirme (RBAC):** `authGuard` ve `roleGuard` ile korunan tüm rotalar, canlı rol/izin matrisine göre dinamik filtrelenen sidebar menüsü ve işlem bazlı izin kontrolleri.
- **12 Yerleşik Rol + Dinamik Özel Rol:** `admin`, `hastane_yoneticisi`, `doktor`, `hemsire`, `laborant`, `radyoloji_teknisyeni`, `mali_personel`, `ik_personeli`, `depo_sorumlusu`, `sekreter`, `eczaci`, `hasta` ve çoklu rol atama desteği.
- **En Az Yetki İlkesi:** `admin` rolü sistem, finans, İK, stok ve operasyonel raporlarla sınırlandırılmıştır; gereksiz klinik muayene/sonuç onaylama izinlerine sahip değildir.
- **Modüller Arası Klinik & Mali Veri Akışı:** Doktor muayene istemleri otomatik olarak Laboratuvar ve Radyoloji kuyruklarına aktarılır; onaylanan sonuçlar doktor ekranına yansır ve faturalanabilir işlemler mükerrer önleme korumasıyla muhasebeye iletilir.
- **Dinamik Raporlama & Apache ECharts:** Tüm istatistikler aktif servislerden dinamik hesaplanır; tarih/departman filtreleri, çizgi/sütun grafikleri ve yetki kontrollü CSV dışa aktarma sunar.
- **Türkçe Yerelleştirme & Responsive Tasarım:** `tr-TR` tarih, saat ve `TRY (₺)` para birimi formatları; `390px`–`1920px` arası taşmasız responsive yerleşim.

---

## Kullanıcı Rolleri ve Yetki Matrisi

| Rol | Ana Erişim Alanları | Temel İzinler |
| --- | --- | --- |
| `admin` | Admin Paneli, Mali İşler, İK, Stok, Raporlama (Mali/İK/Stok) | `admin:manage`, `fatura:manage`, `stok:manage`, `ik:manage`, `rapor:view`, `rapor:export` |
| `hastane_yoneticisi` | Yönetimsel Özet, Mali İşler, İK, Stok, Raporlama (Mali/İK/Stok) | `fatura:manage`, `stok:manage`, `ik:manage`, `rapor:view`, `rapor:export` |
| `doktor` | Doktor Paneli, Hastalar, Poliklinik, Lab, Radyoloji, Klinik Raporlar | `hasta:read`, `hasta:write`, `randevu:manage`, `muayene:write`, `istem:create`, `rapor:view`, `rapor:export` |
| `hemsire` | Hastalar, Poliklinik, Randevular, Lab | `hasta:read`, `randevu:manage`, `istem:create` |
| `laborant` | Laborant Ekranı, Laboratuvar, Radyoloji | `lab:process`, `lab:approve` |
| `radyoloji_teknisyeni` | Radyoloji Ekranı | `radyoloji:process`, `radyoloji:approve` |
| `mali_personel` | Mali İşler, Muhasebe, Stok, Mali/Stok Raporlar | `fatura:manage`, `stok:manage`, `rapor:view`, `rapor:export` |
| `ik_personeli` | İnsan Kaynakları | `ik:manage` |
| `depo_sorumlusu` | Stok Yönetimi | `stok:manage` |
| `sekreter` | Hasta Kabul, Poliklinik, Randevular, Doktor Randevu | `hasta:read`, `hasta:write`, `randevu:manage` |
| `eczaci` | Stok Yönetimi | `stok:manage` |
| `hasta` | Randevularım, Doktor Randevu | `randevu:manage` |

---

## Admin Yönetim Paneli

![Admin Yönetim Paneli](docs/screenshots/dashboard-admin.png)

- Kullanıcı ekleme, güncelleme, departman ve **çoklu rol** atama.
- Aktif/pasif hesap yönetimi (pasif hesapların oturum açması engellenir; son aktif `admin` pasifleştirilemez).
- Dinamik rol oluşturma/düzenleme ve `ALL_PERMISSIONS` işlem bazlı izin matrisi (değişiklikler menülere ve rota guard'larına anında yansır).
- Kullanıcı ve rol değişiklikleri için demo işlem geçmişi.

---

## Klinik ve İdari Modüller

| Giriş Ekranı | Hasta İşlemleri |
| --- | --- |
| ![Giriş Ekranı](docs/screenshots/login.png) | ![Hasta İşlemleri](docs/screenshots/hastalar.png) |

| Poliklinik Yönetimi | Randevu Takip |
| --- | --- |
| ![Poliklinik](docs/screenshots/poliklinik.png) | ![Randevu Takip](docs/screenshots/randevular.png) |

| Doktor Randevu | Laboratuvar |
| --- | --- |
| ![Doktor Randevu](docs/screenshots/doktor-randevu.png) | ![Laboratuvar](docs/screenshots/laboratuvar.png) |

| Radyoloji | Mali İşler |
| --- | --- |
| ![Radyoloji](docs/screenshots/radyoloji.png) | ![Mali İşler](docs/screenshots/mali-isler.png) |

| İnsan Kaynakları | Stok Yönetimi |
| --- | --- |
| ![İnsan Kaynakları](docs/screenshots/insan-kaynaklari.png) | ![Stok Yönetimi](docs/screenshots/stok-yonetimi.png) |

| Dinamik Raporlama (ECharts) | Tablet Görünümü (768×1024) |
| --- | --- |
| ![Raporlama](docs/screenshots/raporlama.png) | ![Tablet Responsive](docs/screenshots/insan-kaynaklari-tablet.png) |

---

## Modüller Arası İş Akışı Diyagramı

```mermaid
flowchart LR
  A["Hasta Kaydı & Randevu"] --> B["Doktor Muayenesi"]
  B --> C["Tetkik İstemi (Lab / Radyoloji)"]
  C --> D["Laboratuvar / Radyoloji Kuyruğu"]
  D --> E["Sonuç Girişi & Yetkili Onayı"]
  E --> F["Doktor Sonuç Kontrolü"]
  E --> G["Faturalandırma (Mükerrer Korumalı)"]
  G --> H["Muhasebe & Tahsilat"]
  A -.-> R["Rol Tabanlı Dinamik Raporlama & CSV"]
  E -.-> R
  H -.-> R
```

---

## Kullanılan Teknolojiler

- **Framework:** Angular `20.1` (`provideZonelessChangeDetection()`, standalone bileşenler, lazy-loaded rotalar)
- **UI Kütüphanesi:** Angular Material `20.1` (Material 3 `mat.theme()`)
- **Grafikler:** Apache ECharts `echarts/core` (tree-shaken `LineChart`, `BarChart`, `CanvasRenderer`)
- **Dil & Reaktif Yapı:** TypeScript `5.8`, RxJS `7.8`, Angular Signals
- **Test:** Karma `6.4` & Jasmine `5.8` (`ChromeHeadless`)

---

## Proje Mimarisi

```text
src/app/
├── core/auth/          # RBAC yapılandırması, izinler ve authGuard / roleGuard
├── components/
│   ├── auth/           # Login ve Unauthorized ekranları
│   └── layout/         # Lacivert/turkuaz uygulama kabuğu, navbar ve dinamik sidebar
├── features/           # Lazy-loaded modüller (doktor-ekrani, hasta, poliklinik, lab, radyoloji, mali, ik, stok, raporlama, dashboard)
├── models/             # TypeScript veri modelleri
└── services/           # AuthService, PoliklinikService, RadyolojiService, StokService, InsanKaynaklariService, RaporlamaService
```

---

## Demo Hesapları (Sentetik Veri)

Tüm demo hesaplar için ortak şifre: `123456`

| Rol | E-posta |
| --- | --- |
| Sistem Yöneticisi (`admin`) | `admin@hastane.com` |
| Hastane Yöneticisi (`hastane_yoneticisi`) | `selim.karahan@hastane.com` |
| Doktor (`doktor`) | `dr.ahmet@hastane.com` |
| Hemşire (`hemsire`) | `zeynep.arslan@hastane.com` |
| Laborant (`laborant`) | `ayse.kaya@hastane.com` |
| Radyoloji Teknisyeni (`radyoloji_teknisyeni`) | `caner.yildiz@hastane.com` |
| Mali Personel (`mali_personel`) | `mehmet.demir@hastane.com` |
| İK Personeli (`ik_personeli`) | `gamze.celik@hastane.com` |
| Depo Sorumlusu (`depo_sorumlusu`) | `burak.koc@hastane.com` |
| Hasta Kabul / Sekreter (`sekreter`) | `elif.sahin@hastane.com` |
| Eczacı (`eczaci`) | `murat.aydin@hastane.com` |
| Hasta (`hasta`) | `deniz.ozturk@hastane.com` |

---

## Kurulum ve Çalıştırma

```bash
npm ci
npm start
```

Tarayıcıda `http://localhost:4200` adresini açın.

```bash
# Production build
npm run build

# Birim ve entegrasyon testleri
npx ng test --watch=false --browsers=ChromeHeadless
```

---

## Test Sonuçları ve Performans Karşılaştırması

| Metrik | Başlangıç (`main` @ `4f62051`) | Release Candidate (`feature/rbac-ui-redesign`) |
| --- | --- | --- |
| **Initial Bundle (Raw)** | `636.38 kB` | `368.97 kB` (`-42%`) |
| **Initial Bundle (Transfer)** | `156.69 kB` | `102.00 kB` |
| **Bütçe Uyarıları** | `5` uyarı | `0` uyarı |
| **Otomatik Testler** | `2 FAILED / 0 SUCCESS` | `41 SUCCESS / 0 FAILED` |
| **Korunan Rotalar & Roller** | `0` korunan rota, `4` mock kullanıcı | `14` korunan rota, `12` yerleşik rol + özel rol |
