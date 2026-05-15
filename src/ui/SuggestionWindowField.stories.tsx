import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SuggestionWindowField } from './SuggestionWindowField';

interface HarnessProps {
  readonly initialValue: number;
  readonly notifyImpl?: (message: string) => void;
}

function Harness({ initialValue, notifyImpl }: HarnessProps) {
  const [value, setValue] = useState(initialValue);
  const [lastNotice, setLastNotice] = useState<string | null>(null);
  const notify = (message: string) => {
    setLastNotice(message);
    notifyImpl?.(message);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 320 }}>
      <SuggestionWindowField value={value} onChange={setValue} notify={notify} />
      <p className="jim-settings-readonly">
        Current persisted value: <code>{value}</code>
      </p>
      {lastNotice && (
        <p role="alert" className="jim-settings-status">
          Notice: {lastNotice}
        </p>
      )}
    </div>
  );
}

const meta: Meta<typeof Harness> = {
  title: 'Settings/SuggestionWindowField',
  component: Harness,
  parameters: { layout: 'padded' },
  args: { notifyImpl: fn() },
};

export default meta;

type Story = StoryObj<typeof Harness>;

export const IdleDefault5: Story = {
  name: 'idle-default-5',
  args: { initialValue: 5 },
};

export const IdleZero: Story = {
  name: 'idle-zero',
  args: { initialValue: 0 },
};

export const IdleMax30: Story = {
  name: 'idle-max-30',
  args: { initialValue: 30 },
};

export const EditingFocus: Story = {
  name: 'editing-focus',
  args: { initialValue: 5 },
  parameters: {
    docs: { description: { story: 'Focus the input to simulate the Editing state.' } },
  },
};

export const ValidatingOutOfRange: Story = {
  name: 'validating-out-of-range',
  args: { initialValue: 5 },
  parameters: {
    docs: { description: { story: 'Type 31, blur — reverts to 5 with Notice.' } },
  },
};

export const ValidatingNonInteger: Story = {
  name: 'validating-non-integer',
  args: { initialValue: 5 },
  parameters: {
    docs: { description: { story: 'Type 3.5, blur — reverts to 5 with Notice.' } },
  },
};

export const PersistedAfterChange: Story = {
  name: 'persisted-after-change',
  args: { initialValue: 7 },
};

export const RevertedAfterInvalid: Story = {
  name: 'reverted-after-invalid',
  args: { initialValue: 12 },
  parameters: {
    docs: {
      description: { story: 'Demonstrates the Reverted state after invalid input.' },
    },
  },
};
