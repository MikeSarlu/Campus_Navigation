import { create } from 'zustand';
import type { CampusData, CategoryId } from '../core/data/types';
import { detectLanguage, translate, type Lang, type MessageKey } from '../core/i18n/i18n';
import type { SearchResult } from '../core/search';
import type { LocationFix, LocationStatus } from '../core/sensors/location';

export type Orientation = 'north' | 'heading';
export type View = 'home' | 'search' | 'detail' | 'navigate' | 'report';
/** Ayuda para activar un permiso del navegador (se abre desde el aviso). */
export type PermissionHelpKind = 'location' | 'compass';

const LANG_KEY = 'campus.lang';

// El almacenamiento puede no estar disponible (modo privado); la app funciona igual sin él.
function readStoredLang(): Lang | null {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === 'es' || v === 'en' ? v : null;
  } catch {
    return null;
  }
}

function storeLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* sin almacenamiento */
  }
}

type DataState =
  | { status: 'loading' }
  | { status: 'ready'; data: CampusData }
  | { status: 'error'; message: string };

interface AppState {
  lang: Lang;
  orientation: Orientation;
  campus: DataState;
  /** true cuando la app muestra el borrador del editor (?datos=editor). */
  previewingDraft: boolean;

  view: View;
  /** Entradas que la app agregó al historial (para volver al inicio de un salto). */
  pushed: number;
  query: string;
  category: CategoryId | null;
  destination: SearchResult | null;

  location: { status: LocationStatus; fix?: LocationFix };
  /** El mapa sigue al usuario hasta que este lo mueve con el dedo. */
  following: boolean;
  heading: number | null;
  toast: { message: MessageKey; id: number; params?: Record<string, string | number> } | null;
  /** Ventana de ayuda de permisos abierta encima de cualquier vista (no interrumpe la navegación). */
  permissionHelp: PermissionHelpKind | null;
  online: boolean;
  /** Cuándo se descargó la app para usarse sin conexión (ISO), si ya se hizo. */
  downloadedAt: string | null;
  /** Código con que se abre el formulario de reporte (lo que el usuario buscó). */
  reportCode: string;

  setLang: (lang: Lang) => void;
  setOrientation: (o: Orientation) => void;
  setCampus: (campus: DataState, previewingDraft?: boolean) => void;
  setQuery: (query: string) => void;
  openSearch: (category?: CategoryId) => void;
  openDetail: (result: SearchResult) => void;
  openNavigate: () => void;
  openReport: (code?: string) => void;
  /** Cierra todo y vuelve al mapa inicial (p. ej. después de llegar). */
  goHome: () => void;
  /** Vuelve a la vista anterior usando el historial, igual que el botón Atrás del teléfono. */
  back: () => void;
  syncView: (view: View) => void;
  setLocation: (location: AppState['location']) => void;
  setFollowing: (following: boolean) => void;
  setHeading: (heading: number | null) => void;
  showToast: (message: MessageKey, params?: Record<string, string | number>) => void;
  setOnline: (online: boolean) => void;
  setDownloadedAt: (downloadedAt: string) => void;
  hideToast: () => void;
  setPermissionHelp: (kind: PermissionHelpKind | null) => void;
}

const DEPTH: Record<View, number> = { home: 0, search: 1, detail: 2, report: 2, navigate: 3 };

/** Cada vista abierta es una entrada del historial, para que el botón Atrás la cierre. */
function pushView(view: View) {
  history.pushState({ view }, '');
}

export const useApp = create<AppState>((set, get) => ({
  lang: readStoredLang() ?? detectLanguage(navigator.languages ?? [navigator.language]),
  orientation: 'north',
  campus: { status: 'loading' },
  previewingDraft: false,
  view: 'home',
  pushed: 0,
  query: '',
  category: null,
  destination: null,
  location: { status: 'off' },
  following: false,
  heading: null,
  toast: null,
  permissionHelp: null,
  online: true,
  downloadedAt: null,
  reportCode: '',

  setLang: (lang) => {
    storeLang(lang);
    document.documentElement.lang = lang;
    set({ lang });
  },
  setOrientation: (orientation) => set({ orientation, heading: orientation === 'north' ? null : get().heading }),
  setCampus: (campus, previewingDraft = false) => set({ campus, previewingDraft }),
  setQuery: (query) => set({ query, category: null }),

  openSearch: (category) => {
    // Desde el detalle, la búsqueda ya está en el historial: se vuelve a ella.
    if (get().view === 'detail') {
      history.back();
      return;
    }
    if (get().view !== 'search') {
      pushView('search');
      set({ pushed: get().pushed + 1 });
    }
    set({ view: 'search', category: category ?? null, query: category ? '' : get().query });
  },
  openDetail: (destination) => {
    pushView('detail');
    set({ view: 'detail', destination, pushed: get().pushed + 1 });
  },
  openNavigate: () => {
    if (get().view === 'navigate') return;
    pushView('navigate');
    set({ view: 'navigate', pushed: get().pushed + 1 });
  },
  openReport: (code = '') => {
    pushView('report');
    set({ view: 'report', reportCode: code, pushed: get().pushed + 1 });
  },
  goHome: () => {
    if (get().pushed > 0) history.go(-get().pushed);
  },
  back: () => {
    if (get().view === 'home') return;
    history.back();
  },
  syncView: (view) => {
    const current = get().view;
    if (DEPTH[view] >= DEPTH[current]) return;
    const pushed = view === 'home' ? 0 : Math.max(0, get().pushed - 1);
    // Al volver al inicio se limpia todo; a los resultados, se suelta el destino; al detalle
    // (desde la navegación), el destino se conserva para poder volver a caminar con un toque.
    if (view === 'home') set({ view, pushed, query: '', category: null, destination: null });
    else if (view === 'search') set({ view, pushed, destination: null });
    else set({ view, pushed });
  },

  setLocation: (location) => set({ location }),
  setFollowing: (following) => set({ following }),
  setHeading: (heading) => set({ heading }),
  showToast: (message, params) => set({ toast: { message, params, id: Date.now() } }),
  setOnline: (online) => set({ online }),
  setDownloadedAt: (downloadedAt) => set({ downloadedAt }),
  hideToast: () => set({ toast: null }),
  setPermissionHelp: (permissionHelp) => set({ permissionHelp, toast: null }),
}));

export function useT() {
  const lang = useApp((s) => s.lang);
  return (key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params);
}
