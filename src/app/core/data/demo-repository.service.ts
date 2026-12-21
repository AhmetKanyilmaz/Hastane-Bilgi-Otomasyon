import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subject } from 'rxjs';
import { AppModeService } from '../runtime/app-mode.service';

const DEMO_STORAGE_PREFIX = 'hbys_demo_v1:';

@Injectable({
  providedIn: 'root',
})
export class DemoRepositoryService {
  private readonly resetSubject = new Subject<void>();
  public readonly onReset$ = this.resetSubject.asObservable();

  constructor(
    @Inject(PLATFORM_ID) private readonly platformId: object,
    private readonly appMode: AppModeService
  ) {}

  /**
   * Reads a persisted demo collection from localStorage (isolated under hbys_demo_v1:*).
   * In Server Mode, demo storage is strictly forbidden and throws immediately to prevent
   * silent fallback to synthetic seed data.
   */
  public read<T>(collectionKey: string, fallback: () => T): T {
    if (this.appMode.isServerMode()) {
      throw new Error(
        `DemoRepositoryService.read('${collectionKey}') cannot be called in Server Mode. Use ApiClientService.`
      );
    }
    if (!isPlatformBrowser(this.platformId)) {
      return fallback();
    }
    try {
      const raw = localStorage.getItem(`${DEMO_STORAGE_PREFIX}${collectionKey}`);
      if (!raw) {
        const initial = fallback();
        this.write(collectionKey, initial);
        return initial;
      }
      return JSON.parse(raw, this.dateReviver) as T;
    } catch {
      return fallback();
    }
  }

  public write<T>(collectionKey: string, value: T): void {
    if (this.appMode.isServerMode()) {
      throw new Error(
        `DemoRepositoryService.write('${collectionKey}') cannot be called in Server Mode. Use ApiClientService.`
      );
    }
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      localStorage.setItem(`${DEMO_STORAGE_PREFIX}${collectionKey}`, JSON.stringify(value));
    } catch {
      // Ignore quota errors in restricted browser environments
    }
  }

  public remove(collectionKey: string): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    localStorage.removeItem(`${DEMO_STORAGE_PREFIX}${collectionKey}`);
  }

  /**
   * Clears all synthetic demo collections and notifies subscribed services to re-seed cleanly.
   */
  public resetAllDemoData(): void {
    if (isPlatformBrowser(this.platformId)) {
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(DEMO_STORAGE_PREFIX)) {
          keysToDelete.push(key);
        }
      }
      for (const k of keysToDelete) {
        localStorage.removeItem(k);
      }
    }
    this.resetSubject.next();
  }

  private dateReviver(_key: string, value: unknown): unknown {
    if (
      typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value)
    ) {
      const dt = new Date(value);
      if (!Number.isNaN(dt.getTime())) {
        return dt;
      }
    }
    return value;
  }
}
