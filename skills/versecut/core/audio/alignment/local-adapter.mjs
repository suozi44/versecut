import { invariant, jsonText } from '../../utils/io.mjs';
import { run } from '../../utils/media.mjs';

// Explicit trusted executable and argv, no shell, installation, model discovery or fallback.
// The caller configures the external tool and passes its local audio/model paths in args.
export async function runLocalAdapter({ command, args = [], timeout = 180000 }) {
  invariant(
    typeof command === 'string' &&
      command.trim() &&
      Array.isArray(args) &&
      args.every((a) => typeof a === 'string'),
    'Expected explicit local adapter executable and argv',
  );
  const { stdout } = await run(command, args, { timeout, maxBytes: 16 * 1024 ** 2 });
  let data;
  try {
    data = jsonText(stdout.toString('utf8'));
  } catch {
    throw new Error('Local adapter produced malformed JSON');
  }
  invariant(
    [data?.segments, data?.transcription, data?.words, data?.lines].some((a) => Array.isArray(a) && a.length),
    'Local adapter produced no timings',
  );
  return data;
}
