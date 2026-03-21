import { useEffect, useState } from 'react';
import type { TabInfo, UploadProgress } from '@/types';

const C = {
  bg: '#0d1117',
  surface: '#161b22',
  border: '#30363d',
  text: '#c9d1d9',
  muted: '#8b949e',
  blue: '#58a6ff',
  green: '#3fb950',
  greenDim: '#0b2a0f',
  greenBorder: '#238636',
} as const;

const HR = () => (
  <div style={{ borderTop: `1px solid ${C.border}`, margin: '12px 0' }} />
);

const IconLeaf = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3fb950" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
);

const IconCheck = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconShield = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const IconSpinner = () => (
  <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M12 2a10 10 0 0 1 10 10" />
  </svg>
);

const STEPS = [
  'Go to your repo → Settings → Secrets and variables → Actions',
  'Click the Bulk Upload .env button',
  'Drop your .env file or paste the contents',
  'Review the preview, then click Upload All',
];

export default function App() {
  const [tabInfo, setTabInfo] = useState<TabInfo | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [info, prog] = await Promise.all([
        chrome.runtime.sendMessage({ type: 'GET_TAB_INFO' }) as Promise<TabInfo>,
        chrome.runtime.sendMessage({ type: 'GET_PROGRESS' }) as Promise<UploadProgress | null>,
      ]);
      setTabInfo(info);
      setProgress(prog);
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div style={{
      background: C.bg,
      color: C.text,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      fontSize: 13,
      minHeight: '100%',
    }}>
      {/* Header */}
      <div style={{ padding: '14px 16px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
        <IconLeaf />
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.3 }}>SecretDrop</div>
          <div style={{ color: C.muted, fontSize: 11, lineHeight: 1.3 }}>GitHub Secrets Uploader</div>
        </div>
      </div>

      <HR />

      {/* Current Tab */}
      <div style={{ padding: '0 16px' }}>
        <div style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
          Current Tab
        </div>
        {loading ? (
          <div style={{ color: C.muted, fontSize: 12 }}>Loading…</div>
        ) : tabInfo?.isSecretPage ? (
          <div>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: C.greenDim, border: `1px solid ${C.greenBorder}`,
              borderRadius: 20, padding: '3px 10px',
              color: C.green, fontSize: 12, fontWeight: 500,
            }}>
              <IconCheck /> GitHub Secrets page
            </span>
            <div style={{ color: C.muted, fontSize: 11, fontFamily: 'monospace', marginTop: 5 }}>
              {tabInfo.repo}
            </div>
          </div>
        ) : (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 5,
            background: C.surface, border: `1px solid ${C.border}`,
            borderRadius: 20, padding: '3px 10px',
            color: C.muted, fontSize: 12,
          }}>
            Not on a secrets page
          </span>
        )}
      </div>

      {/* Upload in progress */}
      {progress?.status === 'running' && (
        <>
          <HR />
          <div style={{ padding: '0 16px' }}>
            <div style={{
              background: C.surface, border: '1px solid #1f6feb',
              borderRadius: 6, padding: '10px 12px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: C.blue, fontSize: 12, fontWeight: 500 }}>
                <IconSpinner /> Upload in progress…
              </div>
              <div style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>
                {progress.succeeded} / {progress.total} secrets uploaded
              </div>
            </div>
          </div>
        </>
      )}

      <HR />

      {/* How to use */}
      <div style={{ padding: '0 16px' }}>
        <div style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
          How to use
        </div>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
          {STEPS.map((step, i) => (
            <li key={i} style={{ display: 'flex', gap: 8, fontSize: 12, color: '#adbac7' }}>
              <span style={{ color: C.blue, fontFamily: 'monospace', flexShrink: 0 }}>{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <HR />

      {/* Footer */}
      <div style={{ padding: '0 16px 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, color: C.muted, fontSize: 11 }}>
        <IconShield /> 100% local — no data leaves your browser
      </div>
    </div>
  );
}
