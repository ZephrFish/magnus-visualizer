import { useNotice } from '../useNotice';
import { type RefObject } from 'react';
import type { Group } from 'three';
import type { Setup } from '../setup';
import { shareHash } from './links';
import { ModelDownloads } from './ModelDownloads';

type Props = { active: Setup; modelRef: RefObject<Group | null> };

export function SharePanel({ active, modelRef }: Props) {
  const [notice, setNotice] = useNotice(2500);
  const shareURL = location.origin + location.pathname + shareHash(active);

  return (
    <>
      <p className="secondary">This link includes your current desk and camera position.</p>
      <input aria-label="Setup link" readOnly value={shareURL} onFocus={(e) => e.target.select()} />
      <button
        className="button primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(shareURL);
            setNotice('Link copied');
          } catch {
            setNotice('Select and copy the link above.');
          }
        }}
      >
        {notice || 'Copy link'}
      </button>
      <ModelDownloads root={modelRef} filename={active.deskId + '-' + active.finish} />
    </>
  );
}
