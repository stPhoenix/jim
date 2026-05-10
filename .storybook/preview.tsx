import type { Preview } from '@storybook/react-vite';
import './obsidian-theme.css';
import '../src/styles.css';

const preview: Preview = {
  parameters: {
    layout: 'padded',
    backgrounds: {
      options: {
        'obsidian-dark': { name: 'obsidian-dark', value: '#202020' },
        'obsidian-light': { name: 'obsidian-light', value: '#fafafa' },
      },
    },
    controls: { expanded: true },
  },

  decorators: [
    (Story) => (
      <div className="jim-root jim-finance-root" style={{ padding: 16, minWidth: 320 }}>
        <Story />
      </div>
    ),
  ],

  initialGlobals: {
    backgrounds: {
      value: 'obsidian-dark',
    },
  },
};

export default preview;
