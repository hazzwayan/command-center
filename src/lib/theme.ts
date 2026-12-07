export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'command_center_theme';
export const HIGH_CONTRAST_STORAGE_KEY = 'command_center_high_contrast';

/**
 * Mendapatkan tema aktif dari localStorage atau default 'dark'
 */
export function getSavedTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch (e) {
    console.error('Gagal membaca tema dari localStorage:', e);
  }
  return 'dark';
}

/**
 * Mendapatkan status High Contrast Mode dari localStorage atau default false
 */
export function getSavedHighContrast(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY);
    return saved === 'true';
  } catch (e) {
    console.error('Gagal membaca high contrast dari localStorage:', e);
  }
  return false;
}

/**
 * Menerapkan High Contrast Mode ke documentElement dan localStorage
 */
export function applyHighContrast(enabled: boolean): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  if (enabled) {
    root.classList.add('high-contrast');
    root.setAttribute('data-high-contrast', 'true');
  } else {
    root.classList.remove('high-contrast');
    root.removeAttribute('data-high-contrast');
  }

  try {
    localStorage.setItem(HIGH_CONTRAST_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch (e) {
    console.error('Gagal menyimpan high contrast ke localStorage:', e);
  }

  // Dispatch custom event for reactive subscribers
  try {
    window.dispatchEvent(new CustomEvent('high_contrast_change', { detail: { enabled } }));
  } catch (e) {}
}

/**
 * Menerapkan tema ke DOM (documentElement) dan menyimpan ke localStorage
 */
export function applyTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  
  if (theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  } else {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (e) {
    console.error('Gagal menyimpan tema ke localStorage:', e);
  }

  // Update meta theme-color for browser address bar & PWA status bar
  try {
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', theme === 'dark' ? '#0B0C0E' : '#F8FAFC');
    }
  } catch (e) {
    // Ignore error
  }
}

