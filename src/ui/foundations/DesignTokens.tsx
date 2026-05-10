import { memo } from 'react';

const SPACING = [
  { token: '--jim-space-0', cls: 'jim-tok-space-0' },
  { token: '--jim-space-1', cls: 'jim-tok-space-1' },
  { token: '--jim-space-2', cls: 'jim-tok-space-2' },
  { token: '--jim-space-3', cls: 'jim-tok-space-3' },
  { token: '--jim-space-4', cls: 'jim-tok-space-4' },
  { token: '--jim-space-5', cls: 'jim-tok-space-5' },
  { token: '--jim-space-6', cls: 'jim-tok-space-6' },
] as const;

const RADII = [
  { token: '--jim-radius-sm', cls: 'jim-tok-radius-sm' },
  { token: '--jim-radius-md', cls: 'jim-tok-radius-md' },
  { token: '--jim-radius-lg', cls: 'jim-tok-radius-lg' },
  { token: '--jim-radius-pill', cls: 'jim-tok-radius-pill' },
] as const;

const TYPE = [
  { token: '--jim-font-xs', cls: 'jim-tok-font-xs', label: 'xs / 11' },
  { token: '--jim-font-sm', cls: 'jim-tok-font-sm', label: 'sm / 12' },
  { token: '--jim-font-md', cls: 'jim-tok-font-md', label: 'md / 13' },
  { token: '--jim-font-body', cls: 'jim-tok-font-body', label: 'body / 14' },
  { token: '--jim-font-lg', cls: 'jim-tok-font-lg', label: 'lg / 16' },
  { token: '--jim-font-2xl', cls: 'jim-tok-font-2xl', label: '2xl / 24' },
] as const;

const SEMANTIC = [
  '--jim-color-success',
  '--jim-color-warning',
  '--jim-color-danger',
  '--jim-color-orphan',
  '--jim-color-paired',
  '--jim-color-info',
  '--jim-color-muted-surface',
] as const;

const SOFTS = [
  '--jim-color-success-soft',
  '--jim-color-warning-soft',
  '--jim-color-danger-soft',
  '--jim-color-orphan-soft',
  '--jim-color-paired-soft',
] as const;

const MOTION = [
  { token: '--jim-duration-fast', cls: 'jim-tok-motion-fast' },
  { token: '--jim-duration-base', cls: 'jim-tok-motion-base' },
  { token: '--jim-duration-slow', cls: 'jim-tok-motion-slow' },
] as const;

const SHADOWS = [
  { token: '--jim-shadow-sm', cls: 'jim-tok-shadow-sm' },
  { token: '--jim-shadow-md', cls: 'jim-tok-shadow-md' },
] as const;

export interface DesignTokensProps {
  readonly highlight?: 'spacing' | 'colors' | 'type' | 'motion' | 'none';
}

function DesignTokensImpl({ highlight = 'none' }: DesignTokensProps) {
  return (
    <div className="jim-tokens-page">
      <h2>Design tokens</h2>
      <p className="jim-tokens-intro">
        Foundation tokens scoped to <code>.jim-root</code>. Every later component consumes these.
      </p>

      <Section title="Spacing" emphasised={highlight === 'spacing'}>
        <div className="jim-tokens-row">
          {SPACING.map((s) => (
            <div key={s.token} className="jim-token-cell">
              <div className={`jim-token-swatch jim-token-swatch--spacing ${s.cls}`} aria-hidden />
              <code>{s.token}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Radius">
        <div className="jim-tokens-row">
          {RADII.map((r) => (
            <div key={r.token} className="jim-token-cell">
              <div className={`jim-token-swatch jim-token-swatch--radius ${r.cls}`} aria-hidden />
              <code>{r.token}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type ramp" emphasised={highlight === 'type'}>
        <ul className="jim-tokens-stack">
          {TYPE.map((t) => (
            <li key={t.token} className={`jim-token-type-row ${t.cls}`}>
              <span>{t.label}</span>
              <code>{t.token}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Semantic colors" emphasised={highlight === 'colors'}>
        <div className="jim-tokens-row">
          {SEMANTIC.map((token) => (
            <div key={token} className="jim-token-cell">
              <div
                className={`jim-token-swatch jim-token-swatch--color jim-tok-color-${slug(token)}`}
                aria-hidden
              />
              <code>{token}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Soft tints">
        <div className="jim-tokens-row">
          {SOFTS.map((token) => (
            <div key={token} className="jim-token-cell">
              <div
                className={`jim-token-swatch jim-token-swatch--color jim-tok-color-${slug(token)}`}
                aria-hidden
              />
              <code>{token}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Motion" emphasised={highlight === 'motion'}>
        <ul className="jim-tokens-stack">
          {MOTION.map((m) => (
            <li key={m.token} className="jim-token-type-row">
              <span className={`jim-token-motion-bar ${m.cls}`} />
              <code>{m.token}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Elevation">
        <div className="jim-tokens-row">
          {SHADOWS.map((s) => (
            <div key={s.token} className="jim-token-cell">
              <div className={`jim-token-swatch jim-token-swatch--shadow ${s.cls}`} aria-hidden />
              <code>{s.token}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Focus ring">
        <div className="jim-tokens-row">
          <button type="button">Default</button>
          <button type="button" className="jim-primary">
            Primary
          </button>
          <button type="button" className="jim-tertiary">
            Tertiary
          </button>
        </div>
        <p className="jim-tokens-hint">Tab to a button to see the focus-visible ring.</p>
      </Section>

      <Section title="Skeleton">
        <div className="jim-tokens-row jim-tokens-row--column">
          <span className="jim-skeleton jim-skeleton--w-160 jim-skeleton--h-14" />
          <span className="jim-skeleton jim-skeleton--w-220 jim-skeleton--h-14" />
          <span className="jim-skeleton jim-skeleton--w-90 jim-skeleton--h-14" />
        </div>
        <p className="jim-tokens-hint">
          Honors <code>prefers-reduced-motion</code> and the <code>.jim-rm</code> toggle.
        </p>
      </Section>
    </div>
  );
}

function slug(token: string): string {
  return token.replace(/^--jim-color-/, '');
}

interface SectionProps {
  readonly title: string;
  readonly emphasised?: boolean;
  readonly children: React.ReactNode;
}

function Section({ title, emphasised, children }: SectionProps) {
  return (
    <section className={`jim-tokens-section${emphasised ? ' jim-tokens-section--emphasised' : ''}`}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export const DesignTokens = memo(DesignTokensImpl);
