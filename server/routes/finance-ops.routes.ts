import { Router } from 'express';
import { HbysDatabase, generateId } from '../db/database.js';
import { AuthContext, recordAudit, requireAuth, requirePermission } from '../middleware/security.js';
import {
  calculateInsuranceSplit,
  isIsoDateValid,
  maskTcKimlik,
  sanitizeCsvCell,
  timeToMinutes,
  todayIstanbulIso,
} from '../utils/domain-helpers.js';
import { addBillableInvoiceItemTx } from './clinical.routes.js';

function getAuthorizedReportDomains(auth: AuthContext): Array<'klinik' | 'mali' | 'ik' | 'stok'> {
  if (!auth.permissions.includes('rapor:view')) return [];
  const domains: Array<'klinik' | 'mali' | 'ik' | 'stok'> = [];
  if (
    auth.permissions.includes('hasta:read') ||
    auth.permissions.includes('muayene:write') ||
    auth.permissions.includes('istem:create') ||
    auth.permissions.includes('lab:process') ||
    auth.permissions.includes('radyoloji:process')
  ) {
    domains.push('klinik');
  }
  if (auth.permissions.includes('fatura:manage')) domains.push('mali');
  if (auth.permissions.includes('ik:manage')) domains.push('ik');
  if (auth.permissions.includes('stok:manage')) domains.push('stok');
  return domains;
}

export function createFinanceOpsRouter(hbysDb: HbysDatabase): Router {
  const router = Router();

  // =========================================================================
  // BILLING & ACCOUNTING (Integer Kuruş Math + Idempotency)
  // =========================================================================

  router.get('/service-catalog', requirePermission('fatura:manage', 'muayene:write'), (_req, res) => {
    const rows = hbysDb.db.prepare('SELECT * FROM service_catalog WHERE aktif = 1 ORDER BY code ASC').all();
    res.json(
      rows.map((r) => ({
        kod: String(r['code']),
        ad: String(r['name']),
        kategori: String(r['category']),
        birimFiyatKurus: Number(r['unit_price_kurus']),
        birimFiyat: Number(r['unit_price_kurus']) / 100,
      }))
    );
  });

  router.get('/invoices', requirePermission('fatura:manage'), (_req, res) => {
    const invoices = hbysDb.db
      .prepare(
        `SELECT i.*, p.first_name, p.last_name, p.tc_kimlik
         FROM invoices i JOIN patients p ON p.id = i.patient_id
         ORDER BY i.issued_at DESC`
      )
      .all();
    const items = hbysDb.db.prepare('SELECT * FROM invoice_items ORDER BY created_at ASC').all();
    const payments = hbysDb.db.prepare('SELECT * FROM payments ORDER BY paid_at DESC').all();

    const itemMap = new Map<string, Record<string, unknown>[]>();
    for (const it of items) {
      const iid = String(it['invoice_id']);
      const list = itemMap.get(iid) ?? [];
      list.push(it);
      itemMap.set(iid, list);
    }

    const payMap = new Map<string, Record<string, unknown>[]>();
    for (const py of payments) {
      const iid = String(py['invoice_id']);
      const list = payMap.get(iid) ?? [];
      list.push(py);
      payMap.set(iid, list);
    }

    res.json(
      invoices.map((inv) => {
        const id = String(inv['id']);
        return {
          id,
          faturaNo: String(inv['invoice_no']),
          hastaId: String(inv['patient_id']),
          hasta: {
            ad: String(inv['first_name']),
            soyad: String(inv['last_name']),
            tcKimlikMasked: maskTcKimlik(String(inv['tc_kimlik'])),
          },
          tarih: String(inv['issued_at']),
          durum: String(inv['status']),
          toplamKurus: Number(inv['total_kurus']),
          sigortaTipi: String(inv['insurance_type']),
          sigortaOrani: Number(inv['insurance_rate']),
          sigortaPayiKurus: Number(inv['insurance_share_kurus']),
          hastaPayiKurus: Number(inv['patient_share_kurus']),
          odenenKurus: Number(inv['paid_kurus']),
          kalanKurus: Number(inv['remaining_kurus']),
          items: (itemMap.get(id) ?? []).map((it) => ({
            id: String(it['id']),
            referenceId: it['reference_id'] ? String(it['reference_id']) : null,
            kod: String(it['service_code']),
            ad: String(it['description']),
            kategori: String(it['category']),
            miktar: Number(it['quantity']),
            birimFiyatKurus: Number(it['unit_price_kurus']),
            toplamKurus: Number(it['total_kurus']),
          })),
          odemeler: (payMap.get(id) ?? []).map((py) => ({
            id: String(py['id']),
            tutarKurus: Number(py['amount_kurus']),
            yontem: String(py['method']),
            tarih: String(py['paid_at']),
            kullanici: String(py['created_by_name']),
          })),
        };
      })
    );
  });

  router.post('/invoices', requirePermission('fatura:manage'), (req, res) => {
    const auth = req.auth!;
    const patientId = String(req.body?.hastaId || '').trim();
    const rawInsuranceType = String(req.body?.sigortaTipi || 'Yok').trim();
    const insuranceType: 'SGK' | 'Özel' | 'Yok' =
      rawInsuranceType === 'SGK'
        ? 'SGK'
        : rawInsuranceType === 'Özel' || rawInsuranceType === 'Özel Sigorta'
          ? 'Özel'
          : rawInsuranceType === 'Yok'
            ? 'Yok'
            : ('' as 'Yok');
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!patientId) {
      res.status(400).json({ error: 'hastaId zorunludur.' });
      return;
    }
    if (!['SGK', 'Özel', 'Yok'].includes(insuranceType)) {
      res.status(400).json({ error: 'Geçersiz sigorta tipi.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'En az bir fatura kalemi girilmelidir.' });
      return;
    }

    const patient = hbysDb.db.prepare('SELECT id, first_name, last_name, tc_kimlik FROM patients WHERE id = ?').get(patientId);
    if (!patient) {
      res.status(404).json({ error: 'Hasta bulunamadı.' });
      return;
    }

    const parsedItems: Array<{
      kod: string;
      ad: string;
      kategori: string;
      miktar: number;
      birimFiyatKurus: number;
      toplamKurus: number;
      referenceId: string | null;
    }> = [];

    for (const it of rawItems) {
      const ad = String(it?.ad || '').trim();
      const kod = String(it?.kod || 'HZM001').trim();
      const kategori = String(it?.kategori || 'Diğer').trim();
      const miktar = Number(it?.miktar ?? 1);
      const birimFiyatKurus = Number(it?.birimFiyatKurus);
      if (!ad || !Number.isInteger(miktar) || miktar <= 0 || !Number.isInteger(birimFiyatKurus) || birimFiyatKurus < 0) {
        res.status(400).json({ error: 'Tüm kalemlerde geçerli ad, pozitif tam sayı miktar ve kuruş birim fiyat olmalıdır.' });
        return;
      }
      parsedItems.push({
        kod,
        ad,
        kategori,
        miktar,
        birimFiyatKurus,
        toplamKurus: miktar * birimFiyatKurus,
        referenceId: it?.referenceId ? String(it.referenceId).trim() : null,
      });
    }

    try {
      const created = hbysDb.withTransaction(() => {
        const totalKurus = parsedItems.reduce((sum, x) => sum + x.toplamKurus, 0);
        const split = calculateInsuranceSplit(totalKurus, insuranceType);
        const now = new Date().toISOString();
        const invoiceId = generateId('inv');
        const invoiceNo = `FTR-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

        hbysDb.db
          .prepare(
            `INSERT INTO invoices
               (id, invoice_no, patient_id, issued_at, status, total_kurus, insurance_type, insurance_rate, insurance_share_kurus, patient_share_kurus, paid_kurus, remaining_kurus, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'Beklemede', ?, ?, ?, ?, ?, 0, ?, ?, ?)`
          )
          .run(
            invoiceId,
            invoiceNo,
            patientId,
            now,
            totalKurus,
            insuranceType,
            split.rate,
            split.insuranceShareKurus,
            split.patientShareKurus,
            split.patientShareKurus,
            now,
            now
          );

        const insertedItems = parsedItems.map((it) => {
          const itemId = generateId('iit');
          hbysDb.db
            .prepare(
              `INSERT INTO invoice_items (id, invoice_id, reference_id, service_code, description, category, quantity, unit_price_kurus, total_kurus, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(itemId, invoiceId, it.referenceId, it.kod, it.ad, it.kategori, it.miktar, it.birimFiyatKurus, it.toplamKurus, now);
          return { id: itemId, ...it };
        });

        recordAudit(hbysDb, {
          actorUserId: auth.userId,
          actorName: auth.name,
          action: 'INVOICE_CREATED',
          entityType: 'invoice',
          entityId: invoiceId,
          status: 'Başarılı',
          details: { invoiceNo, totalKurus, insuranceType },
        });

        return {
          id: invoiceId,
          faturaNo: invoiceNo,
          hastaId: patientId,
          hasta: {
            ad: String(patient['first_name']),
            soyad: String(patient['last_name']),
            tcKimlikMasked: maskTcKimlik(String(patient['tc_kimlik'])),
          },
          tarih: now,
          durum: 'Beklemede',
          toplamKurus: totalKurus,
          sigortaTipi: insuranceType,
          sigortaOrani: split.rate,
          sigortaPayiKurus: split.insuranceShareKurus,
          hastaPayiKurus: split.patientShareKurus,
          odenenKurus: 0,
          kalanKurus: split.patientShareKurus,
          items: insertedItems,
          odemeler: [],
        };
      });
      res.status(201).json(created);
    } catch (err: unknown) {
      const msg = (err as Error).message || '';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: 'Aynı klinik işlem referansı birden fazla faturalandırılamaz.' });
        return;
      }
      res.status(500).json({ error: msg || 'Fatura oluşturulamadı.' });
    }
  });

  router.post('/invoices/billable-action', requirePermission('fatura:manage'), (req, res) => {
    const referenceId = String(req.body?.referenceId || '').trim();
    const patientId = String(req.body?.hastaId || '').trim();
    const serviceCode = String(req.body?.serviceCode || 'MUY001').trim();
    const description = String(req.body?.hizmetAdi || '').trim();
    const category = (req.body?.kategori || 'Diğer') as 'Muayene' | 'Test' | 'İlaç' | 'Ameliyat' | 'Diğer';
    const unitPriceKurus = Number(req.body?.unitPriceKurus);

    if (!referenceId || !patientId || !description || !Number.isInteger(unitPriceKurus) || unitPriceKurus < 0) {
      res.status(400).json({ error: 'Geçerli referenceId, hastaId, hizmetAdi ve kuruş cinsinden tam sayı tutar zorunludur.' });
      return;
    }

    try {
      const result = hbysDb.withTransaction(() =>
        addBillableInvoiceItemTx(hbysDb, {
          referenceId,
          patientId,
          serviceCode,
          description,
          category,
          unitPriceKurus,
        })
      );
      if (!result.created) {
        res.status(409).json({ error: 'Bu klinik işlem referansı zaten faturalandırılmış.', invoiceId: result.invoiceId });
        return;
      }
      res.status(201).json(result);
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode || 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.post('/invoices/:id/payments', requirePermission('fatura:manage'), (req, res) => {
    const auth = req.auth!;
    const invoiceId = String(req.params['id']);
    const amountKurus = Number(req.body?.amountKurus);
    const method = String(req.body?.yontem || 'Nakit').trim();

    if (!Number.isInteger(amountKurus) || amountKurus <= 0) {
      res.status(400).json({ error: 'Tahsilat tutarı pozitif kuruş tam sayısı olmalıdır.' });
      return;
    }
    if (!['Nakit', 'Kredi Kartı', 'Banka Transferi', 'Sigorta'].includes(method)) {
      res.status(400).json({ error: 'Geçersiz ödeme yöntemi.' });
      return;
    }

    try {
      const result = hbysDb.withTransaction(() => {
        const inv = hbysDb.db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
        if (!inv) {
          throw Object.assign(new Error('Fatura bulunamadı.'), { statusCode: 404 });
        }
        if (String(inv['status']) === 'İptal') {
          throw Object.assign(new Error('İptal edilmiş faturaya tahsilat yapılamaz.'), { statusCode: 409 });
        }

        const remainingKurus = Number(inv['remaining_kurus']);
        if (remainingKurus <= 0 || String(inv['status']) === 'Ödendi') {
          throw Object.assign(new Error('Bu faturanın kalan bakiyesi bulunmamaktadır.'), { statusCode: 409 });
        }
        if (amountKurus > remainingKurus) {
          throw Object.assign(new Error('Tahsilat tutarı kalan bakiyeden yüksek olamaz.'), { statusCode: 400 });
        }

        const newPaid = Number(inv['paid_kurus']) + amountKurus;
        const newRemaining = Number(inv['patient_share_kurus']) - newPaid;
        const nextStatus = newRemaining === 0 ? 'Ödendi' : 'Kısmen Ödendi';
        const now = new Date().toISOString();
        const paymentId = generateId('pay');

        hbysDb.db
          .prepare(
            `INSERT INTO payments (id, invoice_id, amount_kurus, method, note, created_by_user_id, created_by_name, paid_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(paymentId, invoiceId, amountKurus, method, req.body?.not ? String(req.body.not) : null, auth.userId, auth.name, now);

        hbysDb.db
          .prepare('UPDATE invoices SET paid_kurus = ?, remaining_kurus = ?, status = ?, updated_at = ? WHERE id = ?')
          .run(newPaid, newRemaining, nextStatus, now, invoiceId);

        recordAudit(hbysDb, {
          actorUserId: auth.userId,
          actorName: auth.name,
          action: 'PAYMENT_RECORDED',
          entityType: 'invoice',
          entityId: invoiceId,
          status: 'Başarılı',
          details: { amountKurus, method, nextStatus },
        });

        return { paymentId, invoiceId, odenenKurus: newPaid, kalanKurus: newRemaining, durum: nextStatus };
      });

      res.status(201).json(result);
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode || 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.post('/invoices/:id/cancel', requirePermission('fatura:manage'), (req, res) => {
    const auth = req.auth!;
    const invoiceId = String(req.params['id']);
    const inv = hbysDb.db.prepare('SELECT id, paid_kurus, status FROM invoices WHERE id = ?').get(invoiceId);
    if (!inv) {
      res.status(404).json({ error: 'Fatura bulunamadı.' });
      return;
    }
    if (Number(inv['paid_kurus']) > 0) {
      res.status(409).json({ error: 'Tahsilat yapılmış fatura doğrudan iptal edilemez.' });
      return;
    }
    hbysDb.db
      .prepare("UPDATE invoices SET status = 'İptal', remaining_kurus = 0, updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), invoiceId);

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'INVOICE_CANCELLED',
      entityType: 'invoice',
      entityId: invoiceId,
      status: 'Başarılı',
    });

    res.json({ ok: true, id: invoiceId, durum: 'İptal' });
  });

  // =========================================================================
  // STOCK MANAGEMENT (Transactional Movements + Negative Stock Prevention)
  // =========================================================================

  router.get('/stock/items', requirePermission('stok:manage'), (_req, res) => {
    const rows = hbysDb.db.prepare('SELECT * FROM stock_items ORDER BY name ASC').all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        kod: String(r['code']),
        ad: String(r['name']),
        kategori: String(r['category']),
        marka: String(r['brand'] || ''),
        model: String(r['model'] || ''),
        birim: String(r['unit']),
        stokMiktari: Number(r['quantity']),
        minStokSeviyesi: Number(r['min_level']),
        maxStokSeviyesi: Number(r['max_level']),
        birimFiyatKurus: Number(r['unit_price_kurus']),
        toplamDegerKurus: Number(r['quantity']) * Number(r['unit_price_kurus']),
        tedarikci: String(r['supplier_name'] || ''),
        rafNo: String(r['shelf_no'] || ''),
        durum: String(r['status']),
        kayitTarihi: String(r['created_at']),
      }))
    );
  });

  router.post('/stock/items', requirePermission('stok:manage'), (req, res) => {
    const auth = req.auth!;
    const kod = String(req.body?.kod || '').trim().toUpperCase();
    const ad = String(req.body?.ad || '').trim();
    const kategori = String(req.body?.kategori || 'Genel').trim();
    const birim = String(req.body?.birim || 'Adet').trim();
    const quantity = Math.round(Number(req.body?.stokMiktari ?? 0));
    const minLevel = Math.round(Number(req.body?.minStokSeviyesi ?? 0));
    const maxLevel = Math.round(Number(req.body?.maxStokSeviyesi ?? 100));
    const unitPriceKurus = Math.round(Number(req.body?.birimFiyatKurus ?? 0));

    if (!kod || !ad || quantity < 0 || minLevel < 0 || unitPriceKurus < 0) {
      res.status(400).json({ error: 'Geçerli kod, ad ve negatif olmayan miktar/fiyat zorunludur.' });
      return;
    }

    const id = generateId('stk');
    const now = new Date().toISOString();
    const status = quantity <= minLevel ? 'Kritik' : 'Aktif';

    try {
      hbysDb.db
        .prepare(
          `INSERT INTO stock_items (id, code, name, category, brand, model, unit, quantity, min_level, max_level, unit_price_kurus, supplier_name, shelf_no, description, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id, kod, ad, kategori, String(req.body?.marka || ''), String(req.body?.model || ''), birim,
          quantity, minLevel, maxLevel, unitPriceKurus, String(req.body?.tedarikci || ''), String(req.body?.rafNo || ''),
          String(req.body?.aciklama || ''), status, now, now
        );
    } catch (err: unknown) {
      if (String((err as Error).message).includes('UNIQUE')) {
        res.status(409).json({ error: 'Bu stok kodu zaten kayıtlı.' });
        return;
      }
      throw err;
    }

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'STOCK_ITEM_CREATED',
      entityType: 'stock_item',
      entityId: id,
      status: 'Başarılı',
    });

    res.status(201).json({ id, kod, ad, stokMiktari: quantity, durum: status });
  });

  router.patch('/stock/items/:id', requirePermission('stok:manage'), (req, res) => {
    const auth = req.auth!;
    const id = String(req.params['id']);
    const existing = hbysDb.db.prepare('SELECT * FROM stock_items WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Stok kalemi bulunamadı.' });
      return;
    }

    const ad = req.body?.ad ? String(req.body.ad).trim() : String(existing['name']);
    const minLevel = req.body?.minStokSeviyesi !== undefined ? Math.max(0, Math.round(Number(req.body.minStokSeviyesi))) : Number(existing['min_level']);
    const maxLevel = req.body?.maxStokSeviyesi !== undefined ? Math.max(0, Math.round(Number(req.body.maxStokSeviyesi))) : Number(existing['max_level']);
    const unitPriceKurus = req.body?.birimFiyatKurus !== undefined ? Math.max(0, Math.round(Number(req.body.birimFiyatKurus))) : Number(existing['unit_price_kurus']);
    const qty = Number(existing['quantity']);
    const status = qty <= minLevel ? 'Kritik' : 'Aktif';
    const now = new Date().toISOString();

    hbysDb.db
      .prepare('UPDATE stock_items SET name = ?, min_level = ?, max_level = ?, unit_price_kurus = ?, status = ?, updated_at = ? WHERE id = ?')
      .run(ad, minLevel, maxLevel, unitPriceKurus, status, now, id);

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'STOCK_ITEM_UPDATED',
      entityType: 'stock_item',
      entityId: id,
      status: 'Başarılı',
    });

    res.json({ id, ad, stokMiktari: qty, minStokSeviyesi: minLevel, durum: status });
  });

  router.post('/stock/movements', requirePermission('stok:manage'), (req, res) => {
    const auth = req.auth!;
    const stockItemId = String(req.body?.stokKalemiId || '').trim();
    const movementType = String(req.body?.hareketTipi || '').trim();
    const quantity = Math.round(Number(req.body?.miktar));
    const idempotencyKey = req.headers['x-idempotency-key']
      ? String(req.headers['x-idempotency-key']).trim()
      : req.body?.idempotencyKey
        ? String(req.body.idempotencyKey).trim()
        : null;

    if (!stockItemId || !['Giriş', 'Çıkış', 'Transfer', 'Sayım'].includes(movementType) || !Number.isInteger(quantity) || quantity <= 0) {
      res.status(400).json({ error: 'Geçerli stok kalemi, hareket tipi ve pozitif tam sayı miktar zorunludur.' });
      return;
    }

    try {
      const result = hbysDb.withTransaction(() => {
        if (idempotencyKey) {
          const dup = hbysDb.db.prepare('SELECT id FROM stock_movements WHERE idempotency_key = ?').get(idempotencyKey);
          if (dup) {
            throw Object.assign(new Error('Bu stok hareketi daha önce işlenmiştir (mükerrer gönderim engellendi).'), { statusCode: 409 });
          }
        }

        const item = hbysDb.db.prepare('SELECT * FROM stock_items WHERE id = ?').get(stockItemId);
        if (!item) {
          throw Object.assign(new Error('Stok kalemi bulunamadı.'), { statusCode: 404 });
        }

        const prevQty = Number(item['quantity']);
        let nextQty = prevQty;
        if (movementType === 'Giriş') nextQty = prevQty + quantity;
        else if (movementType === 'Çıkış' || movementType === 'Transfer') nextQty = prevQty - quantity;
        else if (movementType === 'Sayım') nextQty = quantity;

        if (nextQty < 0) {
          throw Object.assign(new Error('Yetersiz stok: negatif stok oluşamaz.'), { statusCode: 409 });
        }

        const unitPriceKurus = Number(item['unit_price_kurus']);
        const totalKurus = quantity * unitPriceKurus;
        const nextStatus = nextQty <= Number(item['min_level']) ? 'Kritik' : 'Aktif';
        const now = new Date().toISOString();
        const movId = generateId('stkm');

        hbysDb.db
          .prepare('UPDATE stock_items SET quantity = ?, status = ?, updated_at = ? WHERE id = ?')
          .run(nextQty, nextStatus, now, stockItemId);

        hbysDb.db
          .prepare(
            `INSERT INTO stock_movements (id, stock_item_id, movement_type, quantity, previous_quantity, new_quantity, unit_price_kurus, total_kurus, user_id, user_name, description, document_no, idempotency_key, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            movId, stockItemId, movementType, quantity, prevQty, nextQty, unitPriceKurus, totalKurus,
            auth.userId, auth.name, String(req.body?.aciklama || ''), req.body?.belgeNo ? String(req.body.belgeNo) : null,
            idempotencyKey, now
          );

        recordAudit(hbysDb, {
          actorUserId: auth.userId,
          actorName: auth.name,
          action: 'STOCK_MOVEMENT',
          entityType: 'stock_item',
          entityId: stockItemId,
          status: 'Başarılı',
          details: { movementType, quantity, prevQty, nextQty },
        });

        return { id: movId, oncekiMiktar: prevQty, yeniMiktar: nextQty, durum: nextStatus };
      });

      res.status(201).json(result);
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode || 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.get('/stock/movements', requirePermission('stok:manage'), (_req, res) => {
    const rows = hbysDb.db
      .prepare(
        `SELECT m.*, s.name as item_name FROM stock_movements m
         JOIN stock_items s ON s.id = m.stock_item_id
         ORDER BY m.created_at DESC LIMIT 200`
      )
      .all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        stokKalemiId: String(r['stock_item_id']),
        stokKalemiAdi: String(r['item_name']),
        hareketTipi: String(r['movement_type']),
        miktar: Number(r['quantity']),
        oncekiMiktar: Number(r['previous_quantity']),
        yeniMiktar: Number(r['new_quantity']),
        birimFiyatKurus: Number(r['unit_price_kurus']),
        toplamTutarKurus: Number(r['total_kurus']),
        kullanici: String(r['user_name']),
        aciklama: String(r['description'] || ''),
        belgeNo: r['document_no'] ? String(r['document_no']) : undefined,
        tarih: String(r['created_at']),
      }))
    );
  });

  router.get('/stock/suppliers', requirePermission('stok:manage'), (_req, res) => {
    const rows = hbysDb.db.prepare('SELECT * FROM suppliers ORDER BY name ASC').all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        kod: String(r['code']),
        unvan: String(r['name']),
        yetkiliKisi: String(r['contact_person']),
        telefon: String(r['phone']),
        email: String(r['email'] || ''),
        adres: String(r['address'] || ''),
        vergiNo: String(r['tax_no'] || ''),
        durum: String(r['status']),
      }))
    );
  });

  router.post('/stock/suppliers', requirePermission('stok:manage'), (req, res) => {
    const kod = String(req.body?.kod || '').trim().toUpperCase();
    const unvan = String(req.body?.unvan || '').trim();
    if (!kod || !unvan) {
      res.status(400).json({ error: 'Tedarikçi kodu ve ünvanı zorunludur.' });
      return;
    }
    const id = generateId('sup');
    try {
      hbysDb.db
        .prepare(
          `INSERT INTO suppliers (id, code, name, contact_person, phone, email, address, tax_no, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif', ?)`
        )
        .run(
          id, kod, unvan, String(req.body?.yetkiliKisi || ''), String(req.body?.telefon || ''),
          String(req.body?.email || ''), String(req.body?.adres || ''), String(req.body?.vergiNo || ''),
          new Date().toISOString()
        );
      res.status(201).json({ id, kod, unvan, durum: 'Aktif' });
    } catch (err: unknown) {
      if (String((err as Error).message).includes('UNIQUE')) {
        res.status(409).json({ error: 'Bu tedarikçi kodu zaten kayıtlı.' });
        return;
      }
      throw err;
    }
  });

  router.get('/stock/requests', requirePermission('stok:manage'), (_req, res) => {
    const rows = hbysDb.db.prepare('SELECT * FROM stock_requests ORDER BY created_at DESC').all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        departman: String(r['department']),
        talepEden: String(r['requester_name']),
        talepTarihi: String(r['created_at']),
        aciklama: String(r['description'] || ''),
        durum: String(r['status']),
        onaylayanKisi: r['approved_by_name'] ? String(r['approved_by_name']) : undefined,
        onayTarihi: r['approved_at'] ? String(r['approved_at']) : undefined,
        kalemleri: JSON.parse(String(r['items_json'] || '[]')),
      }))
    );
  });

  router.post('/stock/requests', requirePermission('stok:manage'), (req, res) => {
    const departman = String(req.body?.departman || '').trim();
    const kalemleri = Array.isArray(req.body?.kalemleri) ? req.body.kalemleri : [];
    if (!departman || kalemleri.length === 0) {
      res.status(400).json({ error: 'Departman ve en az bir talep kalemi zorunludur.' });
      return;
    }
    const id = generateId('sreq');
    const now = new Date().toISOString();
    hbysDb.db
      .prepare(
        `INSERT INTO stock_requests (id, department, requester_name, description, status, items_json, created_at)
         VALUES (?, ?, ?, ?, 'Bekliyor', ?, ?)`
      )
      .run(id, departman, req.auth!.name, String(req.body?.aciklama || ''), JSON.stringify(kalemleri), now);
    res.status(201).json({ id, departman, talepEden: req.auth!.name, durum: 'Bekliyor', talepTarihi: now, kalemleri });
  });

  router.patch('/stock/requests/:id', requirePermission('stok:manage'), (req, res) => {
    const id = String(req.params['id']);
    const durum = String(req.body?.durum || '').trim();
    if (!['Onaylandı', 'Reddedildi', 'Tamamlandı'].includes(durum)) {
      res.status(400).json({ error: 'Geçersiz talep durumu.' });
      return;
    }
    const existing = hbysDb.db.prepare('SELECT id FROM stock_requests WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Stok talebi bulunamadı.' });
      return;
    }
    hbysDb.db
      .prepare('UPDATE stock_requests SET status = ?, approved_by_name = ?, approved_at = ? WHERE id = ?')
      .run(durum, req.auth!.name, new Date().toISOString(), id);
    res.json({ ok: true, id, durum });
  });

  // =========================================================================
  // HUMAN RESOURCES (Unique Sicil No + Date/Shift Validation)
  // =========================================================================

  router.get('/hr/employees', requirePermission('ik:manage'), (_req, res) => {
    const rows = hbysDb.db.prepare('SELECT * FROM employees ORDER BY created_at DESC').all();
    res.json(
      rows.map((e) => ({
        id: String(e['id']),
        sicilNo: String(e['sicil_no']),
        ad: String(e['first_name']),
        soyad: String(e['last_name']),
        telefon: String(e['phone']),
        email: String(e['email']),
        pozisyon: String(e['position']),
        departman: String(e['department']),
        unvan: String(e['title'] || ''),
        maasKurus: Number(e['salary_kurus']),
        iseBaslamaTarihi: String(e['hire_date']),
        durum: String(e['status']),
      }))
    );
  });

  router.post('/hr/employees', requirePermission('ik:manage'), (req, res) => {
    const auth = req.auth!;
    const sicilNo = String(req.body?.sicilNo || '').trim().toUpperCase();
    const ad = String(req.body?.ad || '').trim();
    const soyad = String(req.body?.soyad || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const telefon = String(req.body?.telefon || '').trim();
    const pozisyon = String(req.body?.pozisyon || '').trim();
    const departman = String(req.body?.departman || '').trim();
    const maasKurus = Math.round(Number(req.body?.maasKurus ?? 0));

    if (!sicilNo || !ad || !soyad || !email || !pozisyon || !departman || maasKurus < 0) {
      res.status(400).json({ error: 'Sicil no, ad, soyad, e-posta, pozisyon ve departman zorunludur.' });
      return;
    }

    const id = generateId('emp');
    const now = new Date().toISOString();
    try {
      hbysDb.db
        .prepare(
          `INSERT INTO employees (id, sicil_no, first_name, last_name, phone, email, position, department, title, salary_kurus, hire_date, experience_years, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Aktif', ?, ?)`
        )
        .run(
          id, sicilNo, ad, soyad, telefon, email, pozisyon, departman,
          String(req.body?.unvan || ''), maasKurus, String(req.body?.iseBaslamaTarihi || todayIstanbulIso()),
          Math.max(0, Math.round(Number(req.body?.deneyimYili ?? 0))), now, now
        );
    } catch (err: unknown) {
      if (String((err as Error).message).includes('UNIQUE')) {
        res.status(409).json({ error: 'Bu sicil numarası veya e-posta adresi zaten kayıtlı.' });
        return;
      }
      throw err;
    }

    recordAudit(hbysDb, {
      actorUserId: auth.userId,
      actorName: auth.name,
      action: 'EMPLOYEE_CREATED',
      entityType: 'employee',
      entityId: id,
      status: 'Başarılı',
    });

    res.status(201).json({ id, sicilNo, ad, soyad, departman, durum: 'Aktif' });
  });

  router.patch('/hr/employees/:id', requirePermission('ik:manage'), (req, res) => {
    const id = String(req.params['id']);
    const existing = hbysDb.db.prepare('SELECT * FROM employees WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Personel bulunamadı.' });
      return;
    }
    const ad = req.body?.ad ? String(req.body.ad).trim() : String(existing['first_name']);
    const soyad = req.body?.soyad ? String(req.body.soyad).trim() : String(existing['last_name']);
    const telefon = req.body?.telefon ? String(req.body.telefon).trim() : String(existing['phone']);
    const pozisyon = req.body?.pozisyon ? String(req.body.pozisyon).trim() : String(existing['position']);
    const departman = req.body?.departman ? String(req.body.departman).trim() : String(existing['department']);
    const maasKurus = req.body?.maasKurus !== undefined ? Math.max(0, Math.round(Number(req.body.maasKurus))) : Number(existing['salary_kurus']);
    const durum = req.body?.durum ? String(req.body.durum) : String(existing['status']);
    hbysDb.db
      .prepare('UPDATE employees SET first_name = ?, last_name = ?, phone = ?, position = ?, department = ?, salary_kurus = ?, status = ?, updated_at = ? WHERE id = ?')
      .run(ad, soyad, telefon, pozisyon, departman, maasKurus, durum, new Date().toISOString(), id);
    res.json({ id, ad, soyad, departman, pozisyon, maasKurus, durum });
  });

  router.get('/hr/leaves', requirePermission('ik:manage'), (_req, res) => {
    const rows = hbysDb.db
      .prepare(
        `SELECT l.*, e.first_name, e.last_name FROM leave_requests l
         JOIN employees e ON e.id = l.employee_id ORDER BY l.created_at DESC`
      )
      .all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        personelId: String(r['employee_id']),
        personelAdi: `${String(r['first_name'])} ${String(r['last_name'])}`,
        izinTipi: String(r['leave_type']),
        baslangicTarihi: String(r['start_date']),
        bitisTarihi: String(r['end_date']),
        gun: Number(r['days']),
        aciklama: String(r['reason'] || ''),
        durum: String(r['status']),
        talepTarihi: String(r['created_at']),
      }))
    );
  });

  router.patch('/hr/leaves/:id/reject', requirePermission('ik:manage'), (req, res) => {
    const id = String(req.params['id']);
    const existing = hbysDb.db.prepare('SELECT id FROM leave_requests WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'İzin talebi bulunamadı.' });
      return;
    }
    hbysDb.db.prepare("UPDATE leave_requests SET status = 'Reddedildi', updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    res.json({ ok: true, id, durum: 'Reddedildi' });
  });

  router.get('/hr/shifts', requirePermission('ik:manage'), (_req, res) => {
    const rows = hbysDb.db
      .prepare(
        `SELECT s.*, e.first_name, e.last_name FROM shift_schedules s
         JOIN employees e ON e.id = s.employee_id ORDER BY s.shift_date DESC`
      )
      .all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        personelId: String(r['employee_id']),
        personelAdi: `${String(r['first_name'])} ${String(r['last_name'])}`,
        tarih: String(r['shift_date']),
        vardiya: String(r['shift_type']),
        baslangicSaati: String(r['start_time']),
        bitisSaati: String(r['end_time']),
      }))
    );
  });

  router.post('/hr/leaves', requirePermission('ik:manage'), (req, res) => {
    const employeeId = String(req.body?.personelId || '').trim();
    const leaveType = String(req.body?.izinTipi || 'Yıllık İzin').trim();
    const startDate = String(req.body?.baslangicTarihi || '').slice(0, 10);
    const endDate = String(req.body?.bitisTarihi || '').slice(0, 10);

    if (!employeeId || !isIsoDateValid(startDate) || !isIsoDateValid(endDate)) {
      res.status(400).json({ error: 'Personel ve geçerli başlangıç/bitiş tarihleri zorunludur.' });
      return;
    }
    if (endDate < startDate) {
      res.status(400).json({ error: 'İzin bitiş tarihi başlangıç tarihinden önce olamaz.' });
      return;
    }
    if (!hbysDb.db.prepare('SELECT id FROM employees WHERE id = ?').get(employeeId)) {
      res.status(404).json({ error: 'Personel bulunamadı.' });
      return;
    }

    const days = Math.floor((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1;
    const id = generateId('lv');
    const now = new Date().toISOString();
    hbysDb.db
      .prepare(
        `INSERT INTO leave_requests (id, employee_id, leave_type, start_date, end_date, days, reason, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Bekliyor', ?, ?)`
      )
      .run(id, employeeId, leaveType, startDate, endDate, days, String(req.body?.aciklama || ''), now, now);

    res.status(201).json({ id, personelId: employeeId, baslangicTarihi: startDate, bitisTarihi: endDate, gun: days, durum: 'Bekliyor' });
  });

  router.patch('/hr/leaves/:id/approve', requirePermission('ik:manage'), (req, res) => {
    const id = String(req.params['id']);
    const leave = hbysDb.db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(id);
    if (!leave) {
      res.status(404).json({ error: 'İzin talebi bulunamadı.' });
      return;
    }
    const now = new Date().toISOString();
    hbysDb.withTransaction(() => {
      hbysDb.db.prepare("UPDATE leave_requests SET status = 'Onaylandı', updated_at = ? WHERE id = ?").run(now, id);
      hbysDb.db.prepare("UPDATE employees SET status = 'İzinli', updated_at = ? WHERE id = ?").run(now, String(leave['employee_id']));
    });
    res.json({ ok: true, id, durum: 'Onaylandı' });
  });

  router.post('/hr/shifts', requirePermission('ik:manage'), (req, res) => {
    const employeeId = String(req.body?.personelId || '').trim();
    const shiftDate = String(req.body?.tarih || '').slice(0, 10);
    const shiftType = String(req.body?.vardiya || 'Gündüz').trim();
    const startTime = String(req.body?.baslangicSaati || '').trim();
    const endTime = String(req.body?.bitisSaati || '').trim();

    if (!employeeId || !isIsoDateValid(shiftDate) || !['Gündüz', 'Gece', 'Nöbet'].includes(shiftType)) {
      res.status(400).json({ error: 'Geçerli personel, tarih ve vardiya tipi zorunludur.' });
      return;
    }
    const sMin = timeToMinutes(startTime);
    const eMin = timeToMinutes(endTime);
    if (sMin < 0 || eMin < 0 || sMin === eMin) {
      res.status(400).json({ error: 'Geçersiz vardiya saat aralığı.' });
      return;
    }
    if (shiftType === 'Gündüz' && eMin <= sMin) {
      res.status(400).json({ error: 'Gündüz vardiyasında bitiş saati başlangıç saatinden sonra olmalıdır.' });
      return;
    }

    const existingShifts = hbysDb.db
      .prepare('SELECT start_time, end_time FROM shift_schedules WHERE employee_id = ? AND shift_date = ?')
      .all(employeeId, shiftDate);

    const normalizeRange = (s: number, e: number): [number, number] => (e <= s ? [s, e + 1440] : [s, e]);
    const [newStart, newEnd] = normalizeRange(sMin, eMin);

    for (const sh of existingShifts) {
      const [exStart, exEnd] = normalizeRange(timeToMinutes(String(sh['start_time'])), timeToMinutes(String(sh['end_time'])));
      if (newStart < exEnd && exStart < newEnd) {
        res.status(409).json({ error: 'Bu personel için belirtilen tarihte çakışan bir vardiya mevcuttur.' });
        return;
      }
    }

    const id = generateId('shf');
    hbysDb.db
      .prepare(
        `INSERT INTO shift_schedules (id, employee_id, shift_date, shift_type, start_time, end_time, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, employeeId, shiftDate, shiftType, startTime, endTime, new Date().toISOString());

    res.status(201).json({ id, personelId: employeeId, tarih: shiftDate, vardiya: shiftType, baslangicSaati: startTime, bitisSaati: endTime });
  });

  // =========================================================================
  // DYNAMIC DASHBOARD & SCOPED REPORTING + SAFE CSV EXPORT
  // =========================================================================

  router.get('/dashboard/summary', requireAuth, (req, res) => {
    const auth = req.auth!;
    if (auth.roles.length === 1 && auth.roles[0] === 'hasta') {
      res.status(403).json({ error: 'Yönetim paneli yalnızca hastane personeline açıktır.' });
      return;
    }
    const today = todayIstanbulIso();
    const canKlinik = auth.permissions.includes('hasta:read') || auth.permissions.includes('muayene:write');
    const canMali = auth.permissions.includes('fatura:manage');
    const canStok = auth.permissions.includes('stok:manage');
    const canIk = auth.permissions.includes('ik:manage');

    const payload: Record<string, unknown> = { tarih: today };

    if (canKlinik) {
      payload['klinik'] = {
        toplamHasta: Number(hbysDb.db.prepare('SELECT COUNT(*) as c FROM patients WHERE aktif = 1').get()?.['c'] ?? 0),
        bugunkuRandevu: Number(hbysDb.db.prepare("SELECT COUNT(*) as c FROM appointments WHERE appointment_date = ? AND status != 'İptal'").get(today)?.['c'] ?? 0),
        bekleyenRandevu: Number(hbysDb.db.prepare("SELECT COUNT(*) as c FROM appointments WHERE status IN ('Bekliyor', 'Geldi', 'Devam Ediyor')").get()?.['c'] ?? 0),
        aktifTetkik: Number(hbysDb.db.prepare("SELECT COUNT(*) as c FROM clinical_orders WHERE status NOT IN ('Onaylandı', 'Rapor Tamamlandı', 'Teslim Edildi', 'İptal')").get()?.['c'] ?? 0),
      };
    }
    if (canMali) {
      const m = hbysDb.db
        .prepare("SELECT COALESCE(SUM(total_kurus),0) as tot, COALESCE(SUM(paid_kurus),0) as paid, COALESCE(SUM(remaining_kurus),0) as rem FROM invoices WHERE status != 'İptal'")
        .get();
      payload['mali'] = {
        toplamFaturaKurus: Number(m?.['tot'] ?? 0),
        tahsilEdilenKurus: Number(m?.['paid'] ?? 0),
        kalanBakiyeKurus: Number(m?.['rem'] ?? 0),
      };
    }
    if (canStok) {
      payload['stok'] = {
        toplamKalem: Number(hbysDb.db.prepare('SELECT COUNT(*) as c FROM stock_items').get()?.['c'] ?? 0),
        kritikKalem: Number(hbysDb.db.prepare("SELECT COUNT(*) as c FROM stock_items WHERE quantity <= min_level OR status = 'Kritik'").get()?.['c'] ?? 0),
      };
    }
    if (canIk) {
      payload['ik'] = {
        toplamPersonel: Number(hbysDb.db.prepare('SELECT COUNT(*) as c FROM employees').get()?.['c'] ?? 0),
        izinliPersonel: Number(hbysDb.db.prepare("SELECT COUNT(*) as c FROM employees WHERE status = 'İzinli'").get()?.['c'] ?? 0),
      };
    }

    res.json(payload);
  });

  router.get('/reports/snapshot', requirePermission('rapor:view'), (req, res) => {
    const auth = req.auth!;
    const startDate = req.query['startDate'] ? String(req.query['startDate']).slice(0, 10) : null;
    const endDate = req.query['endDate'] ? String(req.query['endDate']).slice(0, 10) : null;

    if ((startDate && !isIsoDateValid(startDate)) || (endDate && !isIsoDateValid(endDate))) {
      res.status(400).json({ error: 'Geçersiz tarih filtresi (YYYY-MM-DD bekleniyor).' });
      return;
    }

    const authorizedDomains = getAuthorizedReportDomains(auth);
    const deptSet = new Set<string>();
    const response: Record<string, unknown> = {
      authorizedDomains,
      availableDepartments: [] as string[],
      klinik: null,
      mali: null,
      ik: null,
      stok: null,
    };

    if (authorizedDomains.includes('klinik')) {
      const appts = hbysDb.db
        .prepare(
          `SELECT a.id, a.appointment_date, a.status, dep.name as dept_name
           FROM appointments a JOIN departments dep ON dep.id = a.department_id`
        )
        .all()
        .filter((a) => {
          const d = String(a['appointment_date']);
          return (!startDate || d >= startDate) && (!endDate || d <= endDate);
        });
      appts.forEach((a) => deptSet.add(String(a['dept_name'])));
      response['klinik'] = {
        toplamRandevu: appts.length,
        tamamlananRandevu: appts.filter((a) => String(a['status']) === 'Tamamlandı').length,
        bekleyenRandevu: appts.filter((a) => ['Bekliyor', 'Geldi', 'Devam Ediyor'].includes(String(a['status']))).length,
      };
    }

    if (authorizedDomains.includes('mali')) {
      const invs = hbysDb.db
        .prepare("SELECT invoice_no, status, total_kurus, paid_kurus, remaining_kurus, issued_at FROM invoices WHERE status != 'İptal'")
        .all()
        .filter((i) => {
          const d = String(i['issued_at']).slice(0, 10);
          return (!startDate || d >= startDate) && (!endDate || d <= endDate);
        });
      response['mali'] = {
        faturaSayisi: invs.length,
        toplamKurus: invs.reduce((s, i) => s + Number(i['total_kurus']), 0),
        tahsilEdilenKurus: invs.reduce((s, i) => s + Number(i['paid_kurus']), 0),
        bekleyenKurus: invs.reduce((s, i) => s + Number(i['remaining_kurus']), 0),
      };
    }

    if (authorizedDomains.includes('ik')) {
      const emps = hbysDb.db.prepare('SELECT department, status FROM employees').all();
      emps.forEach((e) => deptSet.add(String(e['department'])));
      response['ik'] = {
        toplamPersonel: emps.length,
        aktifPersonel: emps.filter((e) => String(e['status']) === 'Aktif').length,
        izinliPersonel: emps.filter((e) => String(e['status']) === 'İzinli').length,
      };
    }

    if (authorizedDomains.includes('stok')) {
      const items = hbysDb.db.prepare('SELECT quantity, min_level, unit_price_kurus, status FROM stock_items').all();
      response['stok'] = {
        toplamKalem: items.length,
        kritikKalem: items.filter((i) => Number(i['quantity']) <= Number(i['min_level']) || String(i['status']) === 'Kritik').length,
        toplamDegerKurus: items.reduce((s, i) => s + Number(i['quantity']) * Number(i['unit_price_kurus']), 0),
      };
    }

    response['availableDepartments'] = Array.from(deptSet).sort((a, b) => a.localeCompare(b, 'tr'));
    res.json(response);
  });

  router.get('/reports/export.csv', requirePermission('rapor:export'), (req, res) => {
    const auth = req.auth!;
    const domain = String(req.query['domain'] || '').trim() as 'klinik' | 'mali' | 'ik' | 'stok';
    const authorized = getAuthorizedReportDomains(auth);
    if (!authorized.includes(domain)) {
      res.status(403).json({ error: 'Bu rapor alanını dışa aktarma yetkiniz yok.' });
      return;
    }

    const lines: string[] = [];
    if (domain === 'mali') {
      lines.push('Fatura No;Durum;Toplam (TRY);Odenen (TRY);Kalan (TRY)');
      const rows = hbysDb.db.prepare('SELECT invoice_no, status, total_kurus, paid_kurus, remaining_kurus FROM invoices').all();
      for (const r of rows) {
        lines.push(
          [
            r['invoice_no'],
            r['status'],
            (Number(r['total_kurus']) / 100).toFixed(2),
            (Number(r['paid_kurus']) / 100).toFixed(2),
            (Number(r['remaining_kurus']) / 100).toFixed(2),
          ]
            .map(sanitizeCsvCell)
            .join(';')
        );
      }
    } else if (domain === 'ik') {
      lines.push('Sicil No;Ad Soyad;Departman;Pozisyon;Durum');
      const rows = hbysDb.db.prepare('SELECT sicil_no, first_name, last_name, department, position, status FROM employees').all();
      for (const r of rows) {
        lines.push(
          [r['sicil_no'], `${String(r['first_name'])} ${String(r['last_name'])}`, r['department'], r['position'], r['status']]
            .map(sanitizeCsvCell)
            .join(';')
        );
      }
    } else if (domain === 'stok') {
      lines.push('Kod;Urun;Kategori;Miktar;Durum');
      const rows = hbysDb.db.prepare('SELECT code, name, category, quantity, status FROM stock_items').all();
      for (const r of rows) {
        lines.push([r['code'], r['name'], r['category'], r['quantity'], r['status']].map(sanitizeCsvCell).join(';'));
      }
    } else {
      lines.push('Randevu ID;Tarih;Saat;Durum');
      const rows = hbysDb.db.prepare('SELECT id, appointment_date, appointment_time, status FROM appointments').all();
      for (const r of rows) {
        lines.push([r['id'], r['appointment_date'], r['appointment_time'], r['status']].map(sanitizeCsvCell).join(';'));
      }
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hbys-${domain}.csv"`);
    res.send(`\uFEFF${lines.join('\r\n')}`);
  });

  return router;
}
