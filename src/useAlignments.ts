import { useEffect, useRef, useState } from 'react';
import { alignmentKey, availableAlignments, type AlignmentTargets } from './monitorAlignment';
import type { Setup } from './setup';

// Start after a committed edit, independently of opening or closing the menu.
// Reuse an idle worker, but cancel an unfinished sweep when the geometry changes.
export function useAlignments(setup: Setup, index: number, enabled: boolean) {
  const key = enabled ? alignmentKey(setup, index) : undefined;
  const worker = useRef<Worker | null>(null);
  const [result, setResult] = useState<{ key: string; targets: AlignmentTargets }>();

  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (!key) return;
    let active = true;
    let busy = true;
    let fallback: number | undefined;
    function stop() {
      worker.current?.terminate();
      worker.current = null;
    }
    const finish = (targets: AlignmentTargets) => {
      if (!active) return;
      busy = false;
      setResult({ key, targets });
    };
    function useFallback() {
      if (!active) return;
      stop();
      // Keep alignment usable if browser policy blocks module workers.
      fallback = window.setTimeout(() => finish(availableAlignments(setup, index)), 0);
    }
    try {
      worker.current ??= new Worker(new URL('./alignment.worker.ts', import.meta.url), { type: 'module' });
      worker.current.onmessage = event => finish(event.data);
      worker.current.onerror = useFallback;
      worker.current.postMessage({ setup, index });
    } catch {
      useFallback();
    }
    return () => {
      active = false;
      window.clearTimeout(fallback);
      if (busy) stop();
    };
  }, [key]);

  return result?.key === key ? result?.targets : undefined;
}
