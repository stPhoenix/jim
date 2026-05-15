import { useEffect, useRef, useState } from 'react';
import { Notice } from 'obsidian';
import {
  SUGGESTION_WINDOW_MAX,
  SUGGESTION_WINDOW_MIN,
  suggestionWindowSchema,
} from '@/state/suggestionSettingsStore';

export const SUGGESTION_WINDOW_LABEL = 'Transfer suggestion window (days)';
export const SUGGESTION_WINDOW_HELPER =
  'Maximum days between two CSV rows for them to be suggested as a transfer pair. Set to 0 to disable suggestions.';
export const SUGGESTION_WINDOW_INVALID_NOTICE = `Window must be an integer between ${SUGGESTION_WINDOW_MIN} and ${SUGGESTION_WINDOW_MAX}.`;

export interface SuggestionWindowFieldProps {
  readonly value: number;
  readonly onChange: (days: number) => void;
  readonly notify?: (message: string) => void;
}

export function SuggestionWindowField(props: SuggestionWindowFieldProps) {
  const { value, onChange } = props;
  const [draft, setDraft] = useState<string>(String(value));
  const lastValid = useRef<number>(value);

  useEffect(() => {
    lastValid.current = value;
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = suggestionWindowSchema.safeParse(draft.trim());
    if (parsed.success) {
      lastValid.current = parsed.data;
      setDraft(String(parsed.data));
      if (parsed.data !== value) onChange(parsed.data);
      return;
    }
    setDraft(String(lastValid.current));
    const notifyFn = props.notify ?? ((m: string) => new Notice(m));
    notifyFn(SUGGESTION_WINDOW_INVALID_NOTICE);
  };

  return (
    <label className="jim-settings-inline" data-jim-field="suggestion-window">
      <span>{SUGGESTION_WINDOW_LABEL}</span>
      <input
        type="number"
        inputMode="numeric"
        min={SUGGESTION_WINDOW_MIN}
        max={SUGGESTION_WINDOW_MAX}
        step={1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
        aria-label={SUGGESTION_WINDOW_LABEL}
      />
    </label>
  );
}
