// RFC 6455 text transport for a private loopback DevTools target. No npm module,
// global WebSocket, or assumptions about Node's bundled undici version.
import http from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { invariant } from '../utils/io.mjs';
const MAX = 128 * 1024 ** 2;
function packet(op, payload) {
  const b = Buffer.from(payload),
    size = b.length,
    extra = size < 126 ? 0 : size < 65536 ? 2 : 8,
    head = Buffer.alloc(2 + extra + 4),
    mask = randomBytes(4);
  head[0] = 0x80 | op;
  head[1] = 0x80 | (extra === 0 ? size : extra === 2 ? 126 : 127);
  if (extra === 2) head.writeUInt16BE(size, 2);
  if (extra === 8) head.writeBigUInt64BE(BigInt(size), 2);
  mask.copy(head, 2 + extra);
  for (let i = 0; i < size; i++) b[i] ^= mask[i % 4];
  return Buffer.concat([head, b]);
}
export async function connectCdp(url) {
  const u = new URL(url);
  invariant(
    u.protocol === 'ws:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname),
    'CDP must be a local WebSocket',
  );
  const key = randomBytes(16).toString('base64'),
    accept = createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');
  const { socket, head } = await new Promise((resolve, reject) => {
    const req = http.get(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        headers: {
          Connection: 'Upgrade',
          Upgrade: 'websocket',
          'Sec-WebSocket-Version': '13',
          'Sec-WebSocket-Key': key,
        },
      },
      (res) => {
        res.resume();
        reject(new Error(`CDP upgrade: HTTP ${res.statusCode}`));
      },
    );
    req.setTimeout(10000, () => req.destroy(new Error('CDP handshake timeout')));
    req.on('error', reject);
    req.on('upgrade', (res, socket, head) => {
      if (res.headers['sec-websocket-accept'] !== accept) {
        socket.destroy();
        reject(new Error('Invalid CDP handshake'));
      } else resolve({ socket, head });
    });
  });
  let id = 0,
    dead = false,
    queue = [],
    cursor = 0,
    available = 0,
    frags = [],
    fragmentBytes = 0,
    frame = null;
  const diagnostics = [];
  const pending = new Map();
  const take = (n) => {
    if (!n) return Buffer.alloc(0);
    const first = queue[0].length - cursor;
    let result;
    if (first >= n) {
      result = queue[0].subarray(cursor, cursor + n);
      cursor += n;
      if (cursor === queue[0].length) {
        queue.shift();
        cursor = 0;
      }
    } else {
      result = Buffer.allocUnsafe(n);
      let pos = 0;
      while (pos < n) {
        const count = Math.min(n - pos, queue[0].length - cursor);
        queue[0].copy(result, pos, cursor, cursor + count);
        pos += count;
        cursor += count;
        if (cursor === queue[0].length) {
          queue.shift();
          cursor = 0;
        }
      }
    }
    available -= n;
    return result;
  };
  function close(reason = new Error('CDP connection closed'), reply) {
    if (dead) return;
    dead = true;
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.reject(reason);
    }
    pending.clear();
    if (reply) socket.end(packet(8, reply));
    else socket.destroy();
  }
  function ingest(chunk) {
    if (!chunk.length || dead) return;
    queue.push(chunk);
    available += chunk.length;
    try {
      while (true) {
        if (!frame) {
          if (available < 2) return;
          const h = take(2);
          invariant(!(h[0] & 112) && !(h[1] & 128), 'Unexpected WebSocket extensions/mask');
          frame = { fin: !!(h[0] & 128), op: h[0] & 15, n: h[1] & 127, ext: false };
        }
        if (!frame.ext) {
          if (frame.n >= 126) {
            const bytes = frame.n === 126 ? 2 : 8;
            if (available < bytes) return;
            const ext = take(bytes);
            frame.n = bytes === 2 ? ext.readUInt16BE() : Number(ext.readBigUInt64BE());
          }
          frame.ext = true;
          invariant(frame.n <= MAX, 'CDP packet too large');
        }
        if (available < frame.n) return;
        const { fin, op, n } = frame,
          b = take(n);
        frame = null;
        if (op >= 8) invariant(fin && n <= 125, 'Invalid WebSocket control frame');
        if (op === 8) {
          close(undefined, b);
          return;
        }
        if (op === 9) {
          socket.write(packet(10, b));
          continue;
        }
        if (op === 10) continue;
        invariant(op === 0 || op === 1, 'Unexpected CDP opcode');
        invariant(op === 0 ? frags.length > 0 : frags.length === 0, 'Invalid CDP fragment sequence');
        frags.push(b);
        fragmentBytes += n;
        invariant(fragmentBytes <= MAX, 'CDP message too large');
        if (!fin) continue;
        const msg = JSON.parse((frags.length === 1 ? frags[0] : Buffer.concat(frags)).toString('utf8'));
        frags = [];
        fragmentBytes = 0;
        if (msg.method === 'Runtime.exceptionThrown' || msg.method === 'Log.entryAdded') {
          diagnostics.push(
            String(
              msg.params?.exceptionDetails?.exception?.description ??
                msg.params?.exceptionDetails?.text ??
                msg.params?.entry?.text ??
                msg.method,
            ).slice(-400),
          );
          if (diagnostics.length > 5) diagnostics.shift();
        }
        const waiter = pending.get(msg.id);
        if (!waiter) continue;
        pending.delete(msg.id);
        clearTimeout(waiter.timer);
        if (msg.error) waiter.reject(new Error(`CDP ${waiter.method}: ${msg.error.message}`));
        else waiter.resolve(msg.result);
      }
    } catch (e) {
      close(e);
    }
  }
  socket.on('data', ingest);
  socket.on('error', close);
  socket.on('close', () => close());
  ingest(head);
  return {
    close,
    diagnostics,
    send(method, params = {}, timeout = 45000) {
      return new Promise((resolve, reject) => {
        if (dead) {
          reject(new Error('CDP is closed'));
          return;
        }
        const seq = ++id;
        const timer = setTimeout(() => {
          pending.delete(seq);
          reject(new Error(`CDP ${method} timed out`));
        }, timeout);
        pending.set(seq, { resolve, reject, timer, method });
        socket.write(packet(1, JSON.stringify({ id: seq, method, params })));
      });
    },
  };
}
