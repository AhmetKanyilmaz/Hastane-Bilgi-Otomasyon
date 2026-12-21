import { Inject, Injectable, PLATFORM_ID, computed, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type AppRuntimeMode = 'demo' | 'server';

const MODE_STORAGE_KEY = 'hbys_runtime_mode';
const API_URL_STORAGE_KEY = 'hbys_api_base_url';
const DEFAULT_API_BASE_URL = 'http://localhost:3001/api';

declare global {
  interface Window {
    __HBYS_CONFIG__?: {
      mode?: AppRuntimeMode;
      apiBaseUrl?: string;
    };
  }
}

@Injectable({
  providedIn: 'root',
})
export class AppModeService {
  private readonly modeSignal = signal<AppRuntimeMode>('demo');
  private readonly apiBaseUrlSignal = signal<string>(DEFAULT_API_BASE_URL);
  private readonly serverErrorSignal = signal<string | null>(null);

  public readonly mode = this.modeSignal.asReadonly();
  public readonly apiBaseUrl = this.apiBaseUrlSignal.asReadonly();
  public readonly serverError = this.serverErrorSignal.asReadonly();
  public readonly isDemoMode = computed(() => this.modeSignal() === 'demo');
  public readonly isServerMode = computed(() => this.modeSignal() === 'server');

  constructor(@Inject(PLATFORM_ID) private readonly platformId: object) {
    this.loadInitialConfig();
  }

  private loadInitialConfig(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const runtimeCfg = window.__HBYS_CONFIG__;
    const savedMode = localStorage.getItem(MODE_STORAGE_KEY) as AppRuntimeMode | null;
    const savedUrl = localStorage.getItem(API_URL_STORAGE_KEY);

    if (runtimeCfg?.apiBaseUrl) {
      this.apiBaseUrlSignal.set(this.normalizeUrl(runtimeCfg.apiBaseUrl));
    } else if (savedUrl) {
      this.apiBaseUrlSignal.set(this.normalizeUrl(savedUrl));
    }

    const isGithubPages = window.location.hostname.endsWith('.github.io');
    if (runtimeCfg?.mode === 'server' || runtimeCfg?.mode === 'demo') {
      this.modeSignal.set(runtimeCfg.mode);
    } else if (!isGithubPages && (savedMode === 'server' || savedMode === 'demo')) {
      this.modeSignal.set(savedMode);
    } else {
      this.modeSignal.set('demo');
    }
  }

  public setMode(mode: AppRuntimeMode): void {
    this.modeSignal.set(mode);
    this.serverErrorSignal.set(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    }
  }

  public setApiBaseUrl(url: string): void {
    const normalized = this.normalizeUrl(url);
    this.apiBaseUrlSignal.set(normalized);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(API_URL_STORAGE_KEY, normalized);
    }
  }

  public reportServerConnectionError(message?: string): void {
    // Never silently fall back to demo mode when server mode fails
    this.serverErrorSignal.set(
      message ||
        'Sunucu bağlantısı kurulamadı. Güvenlik gereği Demo moduna otomatik geçiş yapılmadı. API sunucusunu kontrol edin.'
    );
  }

  public clearServerError(): void {
    this.serverErrorSignal.set(null);
  }

  private normalizeUrl(url: string): string {
    const trimmed = url.trim().replace(/\/+$/, '');
    return trimmed || DEFAULT_API_BASE_URL;
  }
}
