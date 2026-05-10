import type { Meta, StoryObj } from '@storybook/react-vite';
import { DesignTokens } from './DesignTokens';

const meta: Meta<typeof DesignTokens> = {
  title: 'Foundations / Design tokens',
  component: DesignTokens,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Catalogue of `.jim-root` design tokens. Every later component consumes these — see `src/styles.css` for definitions.',
      },
    },
  },
  argTypes: {
    highlight: {
      control: 'radio',
      options: ['none', 'spacing', 'colors', 'type', 'motion'],
    },
  },
  args: { highlight: 'none' },
};

export default meta;

type Story = StoryObj<typeof DesignTokens>;

export const Default: Story = {
  name: 'catalogue:default',
};

export const SpacingFocus: Story = {
  name: 'catalogue:spacing',
  args: { highlight: 'spacing' },
};

export const ColorsFocus: Story = {
  name: 'catalogue:colors',
  args: { highlight: 'colors' },
};

export const TypeFocus: Story = {
  name: 'catalogue:type',
  args: { highlight: 'type' },
};

export const MotionFocus: Story = {
  name: 'catalogue:motion',
  args: { highlight: 'motion' },
};

export const LightBackground: Story = {
  name: 'catalogue:light',
  parameters: { backgrounds: { default: 'obsidian-light' } },
  globals: { backgrounds: { value: 'obsidian-light' } },
};

export const DarkBackground: Story = {
  name: 'catalogue:dark',
  parameters: { backgrounds: { default: 'obsidian-dark' } },
  globals: { backgrounds: { value: 'obsidian-dark' } },
};
