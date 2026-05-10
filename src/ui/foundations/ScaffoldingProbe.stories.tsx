import type { Meta, StoryObj } from '@storybook/react-vite';
import { ScaffoldingProbe } from './ScaffoldingProbe';

const meta: Meta<typeof ScaffoldingProbe> = {
  title: 'Foundations / Scaffolding probe',
  component: ScaffoldingProbe,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Reads the live values of `data-jim-theme`, `.jim-density-compact`, and `.jim-rm` so reviewers can confirm the toolbar globals propagate.',
      },
    },
  },
  args: { label: 'Scaffolding probe' },
};

export default meta;

type Story = StoryObj<typeof ScaffoldingProbe>;

export const DarkDefault: Story = {
  name: 'probe:dark-default',
  globals: {
    jimTheme: 'dark',
    jimDensity: 'default',
    jimReducedMotion: 'off',
  },
};

export const LightDefault: Story = {
  name: 'probe:light-default',
  globals: {
    jimTheme: 'light',
    jimDensity: 'default',
    jimReducedMotion: 'off',
  },
};

export const DarkCompact: Story = {
  name: 'probe:dark-compact',
  globals: {
    jimTheme: 'dark',
    jimDensity: 'compact',
    jimReducedMotion: 'off',
  },
};

export const LightReducedMotion: Story = {
  name: 'probe:light-rm',
  globals: {
    jimTheme: 'light',
    jimDensity: 'default',
    jimReducedMotion: 'on',
  },
};
