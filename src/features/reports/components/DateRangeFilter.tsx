'use client';
import { PRESET_LABELS, presetLabel, presetRange, rangeError, type DateRangeValue, type RangePreset } from '../dateRange';

/**
 * Preset select plus from/to date inputs. Picking a preset fills in both
 * dates; editing a date switches to "Custom".
 */
export default function DateRangeFilter({ value, onChange }: {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
}) {
  const error = rangeError(value);

  return (
    <div className="report-range-filter">
      <select
        className="form-select report-select"
        aria-label="Period"
        value={value.preset}
        onChange={e => {
          const preset = e.target.value as RangePreset;
          onChange(preset === 'custom' ? { ...value, preset } : { preset, ...presetRange(preset) });
        }}
      >
        {(Object.keys(PRESET_LABELS) as RangePreset[]).map(p => (
          <option key={p} value={p}>{presetLabel(p)}</option>
        ))}
      </select>
      <input
        type="date"
        className="form-input report-date"
        aria-label="From date"
        value={value.from}
        max={value.to || undefined}
        onChange={e => onChange({ ...value, preset: 'custom', from: e.target.value })}
      />
      <span className="text-muted" aria-hidden>→</span>
      <input
        type="date"
        className="form-input report-date"
        aria-label="To date"
        value={value.to}
        min={value.from || undefined}
        onChange={e => onChange({ ...value, preset: 'custom', to: e.target.value })}
      />
      {error && <span className="report-range-error" role="alert">{error}</span>}
    </div>
  );
}
