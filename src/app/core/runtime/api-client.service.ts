import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { AppModeService } from './app-mode.service';

@Injectable({
  providedIn: 'root',
})
export class ApiClientService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly appMode = inject(AppModeService);
  private readonly csrfTokenSignal = signal<string>('');

  public setCsrfToken(token: string): void {
    this.csrfTokenSignal.set(token);
  }

  public clearCsrfToken(): void {
    this.csrfTokenSignal.set('');
  }

  public get<T>(path: string): Observable<T> {
    if (!this.http) {
      return throwError(() => new Error('HttpClient yapılandırılmamış.'));
    }
    return this.http
      .get<T>(`${this.appMode.apiBaseUrl()}${path}`, { withCredentials: true })
      .pipe(catchError((err) => this.handleError(err)));
  }

  public post<T>(path: string, body: unknown, extraHeaders?: Record<string, string>): Observable<T> {
    if (!this.http) {
      return throwError(() => new Error('HttpClient yapılandırılmamış.'));
    }
    return this.http
      .post<T>(`${this.appMode.apiBaseUrl()}${path}`, body, {
        withCredentials: true,
        headers: this.buildHeaders(extraHeaders),
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  public patch<T>(path: string, body: unknown, extraHeaders?: Record<string, string>): Observable<T> {
    if (!this.http) {
      return throwError(() => new Error('HttpClient yapılandırılmamış.'));
    }
    return this.http
      .patch<T>(`${this.appMode.apiBaseUrl()}${path}`, body, {
        withCredentials: true,
        headers: this.buildHeaders(extraHeaders),
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  private buildHeaders(extra?: Record<string, string>): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json', ...(extra ?? {}) });
    const csrf = this.csrfTokenSignal();
    if (csrf) {
      headers = headers.set('X-CSRF-Token', csrf);
    }
    return headers;
  }

  private handleError(err: HttpErrorResponse): Observable<never> {
    if (err.status === 0) {
      this.appMode.reportServerConnectionError();
      return throwError(
        () =>
          new Error(
            'Sunucu bağlantısı kurulamadı. Güvenlik gereği Demo moduna otomatik geçiş yapılmadı.'
          )
      );
    }
    const msg =
      (err.error && typeof err.error === 'object' && 'error' in err.error
        ? String((err.error as { error: unknown }).error)
        : null) || err.message || 'Sunucu isteği başarısız oldu.';
    return throwError(() => new Error(msg));
  }
}
