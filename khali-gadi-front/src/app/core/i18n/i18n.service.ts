import { Injectable, signal, computed } from '@angular/core';
import { EN } from './en';
import { HI } from './hi';

export type Lang = 'en' | 'hi';
const DICTS: Record<Lang, Record<string, string>> = { en: EN, hi: HI };
const STORAGE_KEY = 'kg_lang';
type Params = Record<string, string | number | null | undefined>;

/** Lightweight runtime i18n (no extra builds, instant switch). */
@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(this.initialLang());
  readonly locale = computed(() => (this.lang() === 'hi' ? 'hi-IN' : 'en-IN'));

  constructor() {
    this.apply(this.lang());
  }

  setLang(lang: Lang): void {
    if (lang === this.lang()) return;
    this.lang.set(lang);
    this.apply(lang);
  }

  t(key: string, params?: Params): string {
    let s = DICTS[this.lang()][key] ?? EN[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v ?? ''));
    return s;
  }

  /** City display name in the current language. */
  city(p?: { name: string; nameHi?: string } | null): string {
    if (!p) return '';
    return this.lang() === 'hi' && p.nameHi ? p.nameHi : p.name;
  }

  /** 'YYYY-MM-DD' → "Mon, 18 Dec" (calendar date, no timezone shift). */
  date(iso?: string | null, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(this.locale(), opts);
  }

  /** Any ISO timestamp → "Dec 2026" style. */
  monthYear(iso?: string | null): string {
    return iso ? new Date(iso).toLocaleDateString(this.locale(), { month: 'short', year: 'numeric' }) : '';
  }

  money(n?: number | null): string {
    return n == null ? this.t('common.priceOnCall') : `₹${Math.round(n).toLocaleString('en-IN')}`;
  }

  private initialLang(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'hi') return saved;
      return navigator.language?.toLowerCase().startsWith('hi') ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  }

  private apply(lang: Lang): void {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      /* not in a browser */
    }
  }
}
