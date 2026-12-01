import { createInterface } from 'node:readline';
import { trackResource } from './process-registry.mjs';
// Never accept external addresses or commands; only validated registrations on stdin.
if (process.env.VERSECUT_REAPER === '1') {
  for await (const line of createInterface({ input: process.stdin })) {
    try {
      const { kind, value, add } = JSON.parse(line);
      trackResource(kind, value, add, false);
    } catch {}
  }
  // The process registry's synchronous exit handler reaps the remaining resources.
}
