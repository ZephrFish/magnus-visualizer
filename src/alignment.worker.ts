import { availableAlignments } from './monitorAlignment';
import type { Setup } from './setup';

self.onmessage = ({ data }: MessageEvent<{ setup: Setup; index: number }>) => {
  self.postMessage(availableAlignments(data.setup, data.index));
};
