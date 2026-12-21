# Hastane Bilgi Yönetim Sistemi (HBYS)

**Canlı Demo (GitHub Pages — Demo Modu):** https://ahmetkanyilmaz.github.io/Hastane-Bilgi-Otomasyon/

Angular `20.3`, Angular Material `20.2`, TypeScript `5.8`, RxJS, Signals, Apache ECharts ve yerel Node.js/Express/SQLite backend mimarisi üzerine kurulu, **12 yerleşik rol** + dinamik özel rol desteği, işlem ve kayıt bazlı erişim kontrolü, tutarlı klinik/mali iş kuralları ve otomatik test paketine sahip portföy HBYS uygulaması.

> [!IMPORTANT]
> **Kapsam ve Güvenlik Uyarısı:** Bu proje tamamen **sentetik verilerle** geliştirilmiş bir eğitim ve portföy uygulamasıdır. Gerçek hastane kullanımı, tıbbi karar desteği, KVKK/HIPAA uyumluluğu veya gerçek SGK/MEDULA/e-Fatura/banka entegrasyonu **sunmaz**. Uygulamaya gerçek kişisel veya sağlık verisi girmeyiniz.

---

## Demo Modu ile Server Modu Farkı

Uygulama iki açık çalışma modunu birbirinden kesin olarak ayırır:

| Özellik | Demo Modu (Varsayılan / GitHub Pages) | Server Modu (Yerel Backend + SQLite) |
| --- | --- | --- |
| **Veri Deposu** | Merkezi `DemoRepositoryService` (`localStorage` `hbys_demo_v1:*`) | Node.js + Express + SQLite (`node:sqlite`, WAL, FK, transaction) |
| **Kimlik Doğrulama** | Tarayıcı içi sentetik demo oturumu (**gerçek güvenlik sunmaz**) | `scrypt` parola hash, sunucu oturum tablosu, `HttpOnly` + `SameSite` çerez, `X-CSRF-Token` |
| **Yetki ve Kayıt İzolasyonu** | Servis ve rota seviyesinde kontrol + demo sıfırlama butonu | Her istekte canlı DB rol/aktiflik doğrulaması, kayıt bazlı izolasyon, CORS allowlist ve rate limit |
| **Bağlantı Hatası Davranışı** | Çevrimdışı statik çalışır | Sunucu erişilemezse **sessizce Demo Moduna geçmez**, açık hata gösterir |

---

## Modern Doktor Paneli

![Modern Doktor Paneli](docs/screenshots/doktor-ekrani.png)

*60/40 masaüstü bölünmüş görünüm: günlük hasta sırası, deterministik randevu zaman çizelgesi, Özet / Muayene / Tetkikler / Geçmiş sekmeleri ve maskelenmiş TC kimlik gösterimi.*

---

## Temel Özellikler

- **Çift Modlu Mimari ve Veri Bütünlüğü:** GitHub Pages statik yayını Demo Modu ile çalışmaya devam eder; yerel kurulumda Server Modu gerçek SQLite veritabanı ve Express REST API kullanır.
- **Güvenli Kimlik Doğrulama ve RBAC (Server Modu):** `scrypt` parola hash'leme, sunucu tarafı oturum tablosu, `HttpOnly`/`SameSite` çerezleri (`NODE_ENV=production` ortamında `Secure` zorunlu ve `SESSION_SECRET` ortam değişkeni şart), `X-CSRF-Token` koruması, CORS allowlist, rate limiting ve varsayılan-red (`deny-by-default`) yetkilendirme.
- **Canlı Oturum ve Kayıt Bazlı Erişim Kontrolü:** Pasifleştirilen kullanıcının mevcut oturumu anında geçersiz kılınır; rol değişiklikleri anında yansır; son aktif `admin` pasifleştirilemez. Hasta yalnızca kendi kayıtlarına, doktor atandığı hastalara erişir; mali personel klinik notlara erişemez; sistem yöneticisine otomatik klinik yetki verilmez; laboratuvar ve radyoloji onay izinleri (`lab:approve`, `radyoloji:approve`) ayrıdır.
- **Deterministik Randevu ve Merkezi Hasta Kaydı:** Rastgele slot üretimi kaldırıldı. Doktor çalışma saatleri ve mevcut aktif randevulardan gerçek müsait slot hesaplanır; geçmiş tarih, çalışma saati dışı ve çift randevu engellenir; iptal edilen slot tekrar açılır.
- **Klinik İş Akışı ve Durum Makinesi:** `Hasta Kaydı → Randevu → Muayene → Tetkik İstemi → Lab/Radyoloji → Sonuç/Rapor Girişi → Yetkili Onayı → Doktor Sonuç Görüntüleme → Fatura`. Rapor veya sonuç girilmeden onay yapılamaz; onaylı kayıtlar sessizce değiştirilemez.
- **Kuruş Bazlı Faturalandırma:** Tüm finansal tutarlar tam sayı kuruş mantığıyla hesaplanır; negatif, sıfır, NaN, kalan bakiyeyi aşan ve iptal edilmiş faturaya ödeme reddedilir; kısmi/tam tahsilat geçmişi ve kalıcı `referenceId` idempotency koruması uygulanır. Sigorta payı ve hasta payı yapılandırılabilir demo kurallarıyla ayrı gösterilir.
- **Merkezi Stok, İK ve Dinamik Raporlama:** Negatif stok ve mükerrer stok hareketi engellenir; İK modülünde mükerrer sicil, geçersiz izin tarihi ve çakışan vardiya kontrol edilir. Dashboard ve Raporlama sabit sayılar yerine canlı verilerden rol kapsamına göre hesaplanır; CSV dışa aktarma formül enjeksiyonuna (`=`, `+`, `-`, `@`) karşı korumalıdır.
- **Türkçe Sayı ve Para Biçimlendirme (`tr-TR`):** `TrNumberInputDirective` ve `TrCurrencyPipe` ile `25000 → 25.000`, `25000,50 → 25.000,50` ve `₺25.000,50` canlı yazım ve yapıştırma desteği.

---

## Mimari ve Veritabanı Yapısı

```text
├── server/
│   ├── config.ts                 # Ortam değişkeni doğrulama (prod SESSION_SECRET zorunlu)
│   ├── app.ts / index.ts         # Express 5 API sunucusu
│   ├── db/
│   │   ├── database.ts           # node:sqlite bağlantısı, WAL, FK, transaction, scrypt
│   │   ├── migrations.ts         # 26 tablo, FK, UNIQUE, CHECK ve indeksler
│   │   └── seed.ts               # Sentetik 12 rol, 12 kullanıcı ve örnek kayıtlar
│   ├── middleware/security.ts    # CORS, rate limit, session loader, CSRF, RBAC
│   ├── routes/                   # auth.routes.ts, clinical.routes.ts, finance-ops.routes.ts
│   └── tests/                    # Node.js API güvenlik ve iş kuralı entegrasyon testleri
└── src/app/
    ├── core/
    │   ├── auth/                 # RBAC matrisi ve rota guard'ları
    │   ├── runtime/              # AppModeService (Demo/Server), ApiClientService
    │   ├── data/                 # DemoRepositoryService (izole hbys_demo_v1:*)
    │   ├── directives/ & pipes/  # TrNumberInputDirective, TrCurrencyPipe
    │   └── utils/                # format-tr.util.ts (Europe/Istanbul, kuruş, maskeleme)
    ├── components/               # Login (mod seçici), Layout (demo uyarı bandı), Navbar, Sidebar
    ├── features/                 # Lazy-loaded modüller (HTML/SCSS/TS ayrıştırılmış)
    └── services/                 # Auth, Poliklinik, Randevu, Lab, Radyoloji, Fatura, Stok, İK, Dashboard, Raporlama
```

**SQLite Tabloları:** `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `sessions`, `departments`, `doctors`, `patients`, `appointments`, `examinations`, `clinical_orders`, `lab_results`, `radiology_reports`, `service_catalog`, `invoices`, `invoice_items`, `payments`, `stock_items`, `stock_movements`, `suppliers`, `stock_requests`, `employees`, `leave_requests`, `shift_schedules`, `audit_logs`, `schema_migrations`.

---

## Modüller Arası İş Akışı

```mermaid
flowchart LR
  A["Hasta Kaydı & Randevu"] --> B["Doktor Muayenesi"]
  B --> C["Tetkik İstemi (Lab / Radyoloji)"]
  C --> D["Lab / Radyoloji Kuyruğu"]
  D --> E["Sonuç / Rapor Girişi & Yetkili Onayı"]
  E --> F["Doktor Sonuç Görüntüleme"]
  E --> G["Kuruş Bazlı Fatura (Idempotent)"]
  G --> H["Kısmi / Tam Tahsilat"]
  A -.-> R["Rol Kapsamlı Dinamik Dashboard & Güvenli CSV"]
  E -.-> R
  H -.-> R
```

---

## Demo Hesapları (Sentetik Veri)

- **Demo Modu ortak şifre:** `123456`
- **Yerel Server Modu geliştirme seed:** Production ortamında demo kullanıcıları **otomatik oluşturulmaz** ve varsayılan parolalar reddedilir. Yerel geliştirmede `ENABLE_DEMO_SEED=true` ve `SEED_PASSWORD` ile sentetik demo verisi yüklenebilir; ilk production yönetici hesabı için `npm run bootstrap:admin` CLI kullanılır. `.env.example` içinde geçerli parola veya gizli anahtar bulunmaz.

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

**Gereksinimler:** Node.js `22+` (`node:sqlite` yerleşik modülü kullanılır) ve `npm`.

```bash
npm ci

# 1) Sadece Frontend (Demo Modu — http://localhost:4200)
npm start

# 2) Yerel Backend API + SQLite (Server Modu — http://localhost:3001)
npm run start:server
```

### Test, Build ve Güvenlik Komutları

```bash
npm run typecheck                                   # Angular + Backend TypeScript kontrolü
npm run lint                                        # Statik hijyen ve gizli anahtar taraması
npm run test:server                                 # Backend API güvenlik ve iş kuralı testleri
npx ng test --watch=false --browsers=ChromeHeadless # Angular Karma/Jasmine testleri
npm run build                                       # Production build (SSR + CSR)
npm run build:gh-pages                              # GitHub Pages build
npm audit --omit=dev --audit-level=high             # Production bağımlılık güvenlik denetimi
```

---

## Gerçek Test Sonuçları ve Performans Karşılaştırması

Aynı yerel ortamda ölçülen başlangıç (`main` @ `25774d4`) ve güncel (`feature/security-business-logic-improvements`) değerler:

| Metrik | Başlangıç (`main` @ `25774d4`) | Güncel Branch |
| --- | --- | --- |
| **Angular Karma/Jasmine Testleri** | `41 SUCCESS / 0 FAILED` (`6.49s`) | `58 SUCCESS / 0 FAILED` |
| **Backend API Entegrasyon Testleri** | Yok | `11 PASS / 0 FAIL` (`3.41s`) |
| **Initial Bundle (Raw / Transfer)** | `368.97 kB` / `102.12 kB` | `396.77 kB` / `109.73 kB` (`0` bütçe uyarısı) |
| **Production Build Süresi** | `33.81s` | `28.63s` (`17` prerender rota) |
| **GitHub Pages Build Süresi** | `30.76s` | `26.41s` |
| **Production Bağımlılık Denetimi (`--omit=dev`)** | `12` açık (`1` moderate, `9` high, `2` critical) | **`0` açık** (`npm audit fix --force` kullanılmadan) |
| **Tüm Bağımlılıklar (`dev` dahil)** | `60` açık (`35` high, `6` critical) | `17` dev-only açık (`@angular/build`/`karma` zinciri; breaking major gerektirdiği için `--force` uygulanmadı) |

---

## Ekran Görüntüleri

| Giriş Ekranı | Admin Paneli |
| --- | --- |
| ![Giriş Ekranı](docs/screenshots/login.png) | ![Admin Paneli](docs/screenshots/dashboard-admin.png) |

| Hasta İşlemleri | Randevu Takip |
| --- | --- |
| ![Hasta İşlemleri](docs/screenshots/hastalar.png) | ![Randevu Takip](docs/screenshots/randevular.png) |

| Mali İşler | Dinamik Raporlama (ECharts) |
| --- | --- |
| ![Mali İşler](docs/screenshots/mali-isler.png) | ![Raporlama](docs/screenshots/raporlama.png) |

---

## Bilinen Sınırlamalar

- **Klinik ve Mevzuat Sınırı:** Proje gerçek sağlık verisi işlemek üzere tasarlanmamıştır; KVKK, Sağlık Bakanlığı HBYS/e-Nabız, MEDULA, SGK, e-Fatura veya banka POS entegrasyonu içermez.
- **Dev Bağımlılıkları:** `npm audit --omit=dev` **0** açık bildirmektedir; geliştirme zincirinde (`devDependencies` — Karma/Angular CLI alt bağımlılıkları) breaking major yükseltme gerektiren 17 dev-only açık kalmıştır.
- **Demo Modu Kalıcılığı:** GitHub Pages üzerindeki Demo Modu yalnızca tarayıcı `localStorage` kullanır ve istemci taraflı olduğu için gerçek sunucu güvenliği sağlamaz.
- **Frontend Server Modu Entegrasyonu:** Server Modu kimlik doğrulama (`HttpOnly` çerez + CSRF) ve tüm 26 SQLite tablosu + REST API uçları aktiftir; bazı ikincil frontend ekranları Demo Modu repository'si ile çalışır, tam API adaptasyonu kademeli olarak genişletilebilir.

---

## Geliştirme Süreci ve Yapay Zekâ Kullanımı

Bu projenin mimari iyileştirme, güvenlik sertleştirme, backend/SQLite katmanı, iş kuralı doğrulamaları, bileşen ayrıştırma, otomatik regresyon testleri ve CI/CD yapılandırması geliştirme sürecinde **yapay zekâ destekli kodlama araçlarından** yararlanılmıştır.

- **Yapay Zekâ Araçlarının Kullanıldığı Alanlar:** Mevcut kaynak kodun denetimi, Express + SQLite backend şeması ve API rotalarının yazımı, güvenlik katmanı (`scrypt`, `HttpOnly` oturum çerezi, CSRF, RBAC/kayıt izolasyonu), kuruş bazlı faturalama ve stok/İK iş kuralları, büyük inline Angular bileşenlerinin `.html`/`.scss`/`.ts` olarak ayrıştırılması, `tr-TR` sayı biçimlendirme yönergesi, 18 regresyon senaryosu, GitHub Actions CI iş akışı ve tarayıcı QA kontrolleri.
- **Geliştirici Tarafından Belirlenen Doğrulanabilir Ürün Kararları:** Mevcut lacivert-turkuaz kurumsal tasarımın ve 12 yerleşik rol yapısının korunması; GitHub Pages statik yayınının Demo Modu ile çalışmaya devam etmesi ve Server Modu'nun ayrı bir yerel SQLite backend olarak ayrıştırılması; tüm verilerin sentetik kalması ve gerçek hastane/mevzuat uyumluluğu iddia edilmemesi; `main` dalına doğrudan müdahale edilmeden feature branch + Pull Request + CI akışıyla ilerlenmesi.
- **Üretilen Kodun Doğrulanma Yöntemi:** Her fazda gerçek komut çıktılarıyla doğrulama yapılmıştır — TypeScript `tsc --noEmit` (frontend + backend), statik hijyen ve gizli anahtar taraması, Node.js API güvenlik ve iş kuralı entegrasyon testleri (`8/8 PASS`), Angular Karma/Jasmine birim ve regresyon testleri (`53/53 SUCCESS`), production ve GitHub Pages build ölçümleri, `npm audit --omit=dev` kontrolü ve canlı tarayıcı QA (`360px`–`1920px` responsive ve Demo/Server Mode doğrulaması).
