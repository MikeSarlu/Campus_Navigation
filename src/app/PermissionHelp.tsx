import { useState } from 'react';
import type { MessageKey } from '../core/i18n/i18n';
import { ClearIcon } from './icons';
import styles from './permissionHelp.module.css';
import { locateMe, toggleOrientation } from './sensors';
import { useApp, useT, type PermissionHelpKind } from './store';
import { useFocusOnMount } from './useFocusOnMount';

type Platform = 'ios' | 'android';

/** iPhone o iPad (los iPad recientes se presentan como Mac con pantalla táctil); si no, Android. */
function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return ios ? 'ios' : 'android';
}

const STEP_COUNT: Record<PermissionHelpKind, Record<Platform, number>> = {
  location: { ios: 4, android: 4 },
  compass: { ios: 3, android: 3 },
};

/**
 * Pasos para activar la ubicación o la brújula cuando el navegador los bloquea (sin volver a
 * preguntar). Se abre desde el botón "Ayuda" del aviso y queda encima de cualquier vista.
 */
export function PermissionHelp() {
  const t = useT();
  const kind = useApp((s) => s.permissionHelp);
  const close = useApp((s) => s.setPermissionHelp);
  const [platform, setPlatform] = useState<Platform>(detectPlatform);
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  if (!kind) return null;

  const steps = Array.from({ length: STEP_COUNT[kind][platform] }, (_, i) => `help.${kind}.${platform}.${i + 1}` as MessageKey);
  const retry = () => {
    close(null);
    if (kind === 'location') locateMe();
    // Si el mapa ya gira con la brújula no hay nada que reintentar; si no, se vuelve a pedir el permiso.
    else if (useApp.getState().orientation !== 'heading') void toggleOrientation();
  };

  return (
    <div className={styles.backdrop}>
      <section className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className={styles.header}>
          <h2 id="help-title" ref={titleRef} tabIndex={-1}>{t(`help.title.${kind}`)}</h2>
          <button type="button" className={styles.iconButton} onClick={() => close(null)} aria-label={t('help.close')}>
            <ClearIcon />
          </button>
        </div>
        <p>{t(`help.intro.${kind}`)}</p>
        <div className={styles.platforms} role="group" aria-label={t('help.platform')}>
          {(['ios', 'android'] as const).map((p) => (
            <button key={p} type="button" className={styles.platform} aria-pressed={platform === p} onClick={() => setPlatform(p)}>
              {t(`help.${p}`)}
            </button>
          ))}
        </div>
        <ol className={styles.steps}>
          {steps.map((key) => <li key={key}>{t(key)}</li>)}
        </ol>
        <p className={styles.note}>{t(`help.without.${kind}`)}</p>
        <button type="button" className={styles.retry} onClick={retry}>{t('help.retry')}</button>
      </section>
    </div>
  );
}
