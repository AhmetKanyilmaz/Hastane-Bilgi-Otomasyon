import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

export interface DashboardIstatistik {
  gunlukHasta: number;
  bekleyenRandevu: number;
  aktifTetkik: number;
  tamamlananIslem: number;
  gelirToplami: number;
}

export interface DashboardAktivite {
  id: number;
  tip: string;
  aciklama: string;
  hasta: string;
  zaman: string;
  icon: string;
}

export interface BolumPerformans {
  bolum: string;
  gunlukHedef: number;
  gerceklesen: number;
  yuzde: number;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  getIstatistikler(): Observable<DashboardIstatistik> {
    return of({
      gunlukHasta: 145,
      bekleyenRandevu: 28,
      aktifTetkik: 15,
      tamamlananIslem: 89,
      gelirToplami: 45780,
    });
  }

  getSonAktiviteler(): Observable<DashboardAktivite[]> {
    return of([
      { id: 1, tip: 'Radyoloji', aciklama: 'Yeni BT tarama isteği oluşturuldu', hasta: 'Ali Yılmaz', zaman: '2 dakika önce', icon: 'radiology' },
      { id: 2, tip: 'Randevu', aciklama: 'Kardiyoloji randevusu onaylandı', hasta: 'Fatma Demir', zaman: '5 dakika önce', icon: 'event' },
      { id: 3, tip: 'Hasta', aciklama: 'Yeni hasta kaydı tamamlandı', hasta: 'Mehmet Özkan', zaman: '10 dakika önce', icon: 'person_add' },
      { id: 4, tip: 'Rapor', aciklama: 'MR raporu onaylandı', hasta: 'Ayşe Kaya', zaman: '15 dakika önce', icon: 'description' },
    ]);
  }

  getBolumPerformansi(): Observable<BolumPerformans[]> {
    return of([
      { bolum: 'Radyoloji', gunlukHedef: 50, gerceklesen: 42, yuzde: 84 },
      { bolum: 'Kardiyoloji', gunlukHedef: 30, gerceklesen: 28, yuzde: 93 },
      { bolum: 'Nöroloji', gunlukHedef: 25, gerceklesen: 20, yuzde: 80 },
      { bolum: 'Ortopedi', gunlukHedef: 35, gerceklesen: 31, yuzde: 89 },
    ]);
  }
}
