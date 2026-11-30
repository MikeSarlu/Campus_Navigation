import { useEffect } from 'react';
import type { MessageKey } from '../core/i18n/i18n';
import styles from './app.module.css';
import { useApp, useT, type PermissionHelpKind } from './store';

const DURATION_MS = 5_000;
/** Los avisos con "Ayuda" duran más: hay que leerlos y decidir si se abre la ayuda. */
const HELP_DURATION_MS = 12_000;

/** Avisos de permisos que ofrecen el botón "Ayuda" y qué ayuda abren. */
const HELP_FOR: Partial<Record<MessageKey, PermissionHelpKind>> = {
  'location.denied': 'location',
  'location.unavailable': 'location',
  'heading.denied': 'compass',
  'heading.unavailable': 'compass',
};

export function Toast() {
  const t = useT();
  const toast = useApp((s) => s.toast);
  const hide = useApp((s) => s.hideToast);
  const setPermissionHelp = useApp((s) => s.setPermissionHelp);
  const help = toast ? HELP_FOR[toast.message] : undefined;

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(hide, help ? HELP_DURATION_MS : DURATION_MS);
    return () => clearTimeout(id);
  }, [toast, hide, help]);

  return (
    <div className={styles.toastRegion} role="status" aria-live="polite">
      {toast && !help && (
        <button type="button" key={toast.id} className={styles.toast} onClick={hide}>
          {t(toast.message, toast.params)}
        </button>
      )}
      {toast && help && (
        <div key={toast.id} className={`${styles.toast} ${styles.toastWithAction}`}>
          <span>{t(toast.message, toast.params)}</span>
          <button type="button" className={styles.toastAction} onClick={() => setPermissionHelp(help)}>
            {t('help.button')}
          </button>
        </div>
      )}
    </div>
  );
}
