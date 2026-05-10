import type { Preview } from '@storybook/react-vite';
import { useEffect } from 'react';
import './obsidian-theme.css';
import '../src/styles.css';

const VIEWPORT_PRESETS = {
  sidebar: { name: 'Sidebar (320)', styles: { width: '320px', height: '720px' } },
  narrow: { name: 'Narrow (480)', styles: { width: '480px', height: '720px' } },
  wide: { name: 'Wide (960)', styles: { width: '960px', height: '720px' } },
  full: { name: 'Full', styles: { width: '100%', height: '100%' } },
} as const;

type ViewportKey = keyof typeof VIEWPORT_PRESETS;

const preview: Preview = {
  parameters: {
    layout: 'padded',
    controls: {
      expanded: true,
      sort: 'requiredFirst',
    },
    backgrounds: {
      options: {
        'obsidian-dark': { name: 'obsidian-dark', value: '#202020' },
        'obsidian-light': { name: 'obsidian-light', value: '#fafafa' },
      },
    },
    viewport: {
      viewports: VIEWPORT_PRESETS,
      defaultViewport: 'full',
    },
  },

  initialGlobals: {
    backgrounds: { value: 'obsidian-dark' },
    jimTheme: 'dark',
    jimDensity: 'default',
    jimReducedMotion: 'off',
    jimViewport: 'full',
  },

  globalTypes: {
    jimTheme: {
      name: 'Theme',
      description: 'Obsidian theme (dark / light)',
      defaultValue: 'dark',
      toolbar: {
        icon: 'mirror',
        items: [
          { value: 'dark', title: 'Dark' },
          { value: 'light', title: 'Light' },
        ],
        dynamicTitle: true,
      },
    },
    jimDensity: {
      name: 'Density',
      description: 'Compact density toggle (.jim-density-compact)',
      defaultValue: 'default',
      toolbar: {
        icon: 'component',
        items: [
          { value: 'default', title: 'Default' },
          { value: 'compact', title: 'Compact' },
        ],
        dynamicTitle: true,
      },
    },
    jimReducedMotion: {
      name: 'Reduced motion',
      description: 'Toggle .jim-rm to flatline transitions / animations',
      defaultValue: 'off',
      toolbar: {
        icon: 'lightning',
        items: [
          { value: 'off', title: 'Motion: on' },
          { value: 'on', title: 'Motion: reduced' },
        ],
        dynamicTitle: true,
      },
    },
    jimViewport: {
      name: 'Viewport',
      description: 'Plugin viewport preset (sidebar / narrow / wide / full)',
      defaultValue: 'full',
      toolbar: {
        icon: 'grow',
        items: [
          { value: 'full', title: 'Full' },
          { value: 'sidebar', title: 'Sidebar (320)' },
          { value: 'narrow', title: 'Narrow (480)' },
          { value: 'wide', title: 'Wide (960)' },
        ],
        dynamicTitle: true,
      },
    },
  },

  decorators: [
    (Story, context) => {
      const theme = (context.globals.jimTheme as string) === 'light' ? 'light' : 'dark';
      const density = (context.globals.jimDensity as string) === 'compact' ? 'compact' : 'default';
      const reducedMotion = context.globals.jimReducedMotion === 'on';
      const viewport = (context.globals.jimViewport as ViewportKey) ?? 'full';

      useEffect(() => {
        document.documentElement.dataset.jimTheme = theme;
        document.body.dataset.jimTheme = theme;
        return () => {
          delete document.documentElement.dataset.jimTheme;
          delete document.body.dataset.jimTheme;
        };
      }, [theme]);

      const widthStyle = VIEWPORT_PRESETS[viewport]?.styles.width ?? '100%';

      const rootClass = [
        'jim-root',
        'jim-finance-root',
        density === 'compact' ? 'jim-density-compact' : '',
        reducedMotion ? 'jim-rm' : '',
      ]
        .filter(Boolean)
        .join(' ');

      return (
        <div
          data-jim-theme={theme}
          style={{
            width: widthStyle,
            maxWidth: '100%',
            margin: viewport === 'full' ? '0' : '0 auto',
            transition: 'width 160ms ease-out',
          }}
        >
          <div className={rootClass} style={{ padding: 16, minWidth: 280 }}>
            <Story />
          </div>
        </div>
      );
    },
  ],
};

export default preview;
