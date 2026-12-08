// DEV ONLY: "Demo data / Worst case / One" switch. Never rendered in production builds.
import type { CSSProperties } from 'react';
import { devData, type DevData } from './fixtures';

const OPTIONS: { value: DevData; label: string }[] = [
  { value: 'demo', label: 'Demo data' },
  { value: 'worst', label: 'Worst case' },
  { value: 'one', label: 'One' },
];

const track: CSSProperties = {
  position: 'fixed',
  left: '50%',
  bottom: 8,
  transform: 'translateX(-50%)',
  zIndex: 2147483647,
  display: 'flex',
  gap: 2,
  padding: 3,
  borderRadius: 999,
  background: '#e5e5e5',
  boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
  font: '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
};

export function DataToggle() {
  if (!import.meta.env.DEV) return null;
  const pick = (v: DevData) => {
    const url = new URL(location.href);
    if (v === 'demo') url.searchParams.delete('data');
    else url.searchParams.set('data', v);
    location.href = url.href; // reload: fixtures are read once at the data boundary
  };
  return (
    <div style={track} role="group" aria-label="Dev data set">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          onClick={() => pick(o.value)}
          aria-pressed={devData === o.value}
          style={{
            border: 0,
            borderRadius: 999,
            padding: '5px 10px',
            font: 'inherit',
            color: '#222',
            background: devData === o.value ? '#fff' : 'transparent',
            boxShadow: devData === o.value ? '0 1px 2px rgba(0,0,0,0.15)' : 'none',
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
