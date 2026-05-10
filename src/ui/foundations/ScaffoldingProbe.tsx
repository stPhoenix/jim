import { useEffect, useState } from 'react';

export interface ScaffoldingProbeProps {
  readonly label?: string;
}

export function ScaffoldingProbe({ label = 'Scaffolding probe' }: ScaffoldingProbeProps) {
  const [observed, setObserved] = useState<ProbeObservation>(() => observeRoot());

  useEffect(() => {
    setObserved(observeRoot());
    const observer = new MutationObserver(() => setObserved(observeRoot()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-jim-theme', 'class'],
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-jim-theme', 'class'],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <section className="jim-probe-card">
      <h3>{label}</h3>
      <dl className="jim-probe-grid">
        <dt>data-jim-theme</dt>
        <dd>
          <code>{observed.theme ?? '(unset)'}</code>
        </dd>
        <dt>.jim-density-compact</dt>
        <dd>
          <code>{observed.compact ? 'active' : 'off'}</code>
        </dd>
        <dt>.jim-rm</dt>
        <dd>
          <code>{observed.rm ? 'active' : 'off'}</code>
        </dd>
        <dt>animation transition baseline</dt>
        <dd>
          <span className="jim-probe-motion-dot" aria-hidden />
        </dd>
      </dl>
      <p className="jim-probe-hint">Flip toolbar globals — values update live.</p>
    </section>
  );
}

interface ProbeObservation {
  readonly theme: string | null;
  readonly compact: boolean;
  readonly rm: boolean;
}

function observeRoot(): ProbeObservation {
  if (typeof document === 'undefined') {
    return { theme: null, compact: false, rm: false };
  }
  const html = document.documentElement;
  const body = document.body;
  const candidates = [html, body];
  const themeSource = candidates.find((el) => el.dataset.jimTheme);
  return {
    theme: themeSource?.dataset.jimTheme ?? null,
    compact: candidates.some((el) => el.classList.contains('jim-density-compact')),
    rm: candidates.some((el) => el.classList.contains('jim-rm')),
  };
}
