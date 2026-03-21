import { useEffect, useState } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  Chip,
  Divider,
  Spinner,
} from '@heroui/react';
import type { TabInfo, UploadProgress } from '@/types';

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
    <div className="dark bg-background text-foreground p-3 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <span className="text-xl">🌱</span>
        <div>
          <p className="text-sm font-semibold leading-tight">EnvSeeder</p>
          <p className="text-xs text-default-400 leading-tight">GitHub Secrets Uploader</p>
        </div>
      </div>

      <Divider />

      {loading ? (
        <div className="flex justify-center py-4">
          <Spinner size="sm" />
        </div>
      ) : (
        <>
          {/* Tab status */}
          <Card shadow="none" className="border border-default-100 bg-default-50">
            <CardHeader className="pb-1 pt-3 px-3">
              <p className="text-xs font-medium text-default-500 uppercase tracking-wider">
                Current Tab
              </p>
            </CardHeader>
            <CardBody className="pt-1 pb-3 px-3 gap-2">
              {tabInfo?.isSecretPage ? (
                <>
                  <Chip color="success" variant="flat" size="sm" startContent="✓">
                    GitHub Secrets page
                  </Chip>
                  <p className="text-xs text-default-500 font-mono">{tabInfo.repo}</p>
                </>
              ) : (
                <Chip color="default" variant="flat" size="sm">
                  Not on a secrets page
                </Chip>
              )}
            </CardBody>
          </Card>

          {/* Active upload progress */}
          {progress && progress.status === 'running' && (
            <Card shadow="none" className="border border-primary-200 bg-primary-50">
              <CardBody className="px-3 py-3 gap-1">
                <div className="flex items-center gap-2">
                  <Spinner size="sm" color="primary" />
                  <p className="text-xs font-medium text-primary">Upload in progress…</p>
                </div>
                <p className="text-xs text-default-500">
                  {progress.succeeded} / {progress.total} uploaded
                </p>
              </CardBody>
            </Card>
          )}

          <Divider />

          {/* How to use */}
          <div>
            <p className="text-xs font-medium text-default-500 uppercase tracking-wider mb-2">
              How to use
            </p>
            <ol className="text-xs text-default-600 flex flex-col gap-1 list-none pl-0">
              {[
                'Go to your repo → Settings → Secrets and variables → Actions',
                'Click the 📤 Bulk Upload .env button',
                'Drop your .env file or paste the contents',
                'Review the preview, then click Upload All',
              ].map((step, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-primary font-mono shrink-0">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}

      <Divider />

      <p className="text-center text-xs text-default-300">
        100% local — no data leaves your browser
      </p>
    </div>
  );
}
