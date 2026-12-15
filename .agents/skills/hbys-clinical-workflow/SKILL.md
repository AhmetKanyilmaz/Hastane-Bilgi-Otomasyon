---
name: hbys-clinical-workflow
description: >-
  Domain workflows across HBYS clinical and administrative modules (Hasta,
  Poliklinik, Doktor Ekranı, Randevu, Laboratuvar, Radyoloji, Mali İşler, İK,
  Stok, Raporlama). Use when modifying clinical screens or cross-module flows.
metadata:
  author: HBYS Project
  version: "1.0.0"
---

# HBYS Clinical & Administrative Workflows

Preserves end-to-end hospital workflows while upgrading UI and service layers.

## Module Map & Role Ownership
- **Hasta İşlemleri (`/hastalar`):** Registration, search, admission (`admin`, `doktor`).
- **Poliklinik & Muayene (`/poliklinik`, `/doktor-ekrani`, `/randevular`, `/doktor-randevu`):** Appointment queue, patient selection, examination notes, prescription & test requests (`admin`, `doktor`, plus `hasta` on appointment booking/tracking).
- **Laboratuvar (`/laboratuvar`, `/laborant-ekrani`):** Pending sample queue, parameter entry, result publishing (`admin`, `doktor`, `laborant`).
- **Radyoloji (`/radyoloji`):** Imaging requests, device/personnel tracking, reporting (`admin`, `doktor`, `laborant`).
- **Mali İşler & Stok (`/mali-isler`, `/muhasebe-ekrani`, `/stok-yonetimi`):** Billing, SGK notifications, inventory (`admin`, `mali_personel`).
- **İK & Raporlama (`/insan-kaynaklari`, `/raporlama`):** Staff management (`admin`) and analytics (`admin`, `doktor`, `mali_personel`).

## Preservation Rules
- Never remove existing module capabilities (tabs, filters, patient/test forms, invoice creation) without explicit user approval.
- Keep synthetic/mock Turkish clinical data clearly non-real (no real TC Kimlik No or real patient PII).
