import fs from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { callTool, tools } from './tools.mjs';
import { safeError } from '../../skills/versecut/core/utils/io.mjs';
const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const reply = (id, fields) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...fields }) + '\n');
const error = (id, code, message) => reply(id, { error: { code, message } });
try {
  const { values } = parseArgs({ options: { workspace: { type: 'string' } } });
  const root = await fs.realpath(values.workspace ?? process.cwd());
  if (!(await fs.stat(root)).isDirectory()) throw new Error('Workspace must be a directory');
  let phase = 'new';
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    let request;
    try {
      request = JSON.parse(line);
    } catch {
      error(null, -32700, 'Parse error');
      continue;
    }
    const { jsonrpc, id, method, params = {} } = request ?? {};
    if (
      jsonrpc !== '2.0' ||
      typeof method !== 'string' ||
      (id !== undefined && typeof id !== 'string' && !Number.isSafeInteger(id))
    ) {
      error(null, -32600, 'Invalid request');
      continue;
    }
    if (id === undefined) {
      if (method === 'notifications/initialized' && phase === 'initializing') phase = 'ready';
      continue;
    }
    if (method === 'initialize' && phase === 'new') {
      if (typeof params?.protocolVersion !== 'string') {
        error(id, -32602, 'Missing protocolVersion');
        continue;
      }
      phase = 'initializing';
      reply(id, {
        result: {
          protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'versecut', version: '3.0.0' },
        },
      });
    } else if (method === 'ping') reply(id, { result: {} });
    else if (phase !== 'ready') error(id, -32600, 'Complete initialization first');
    else if (method === 'tools/list') reply(id, { result: { tools } });
    else if (method === 'tools/call') {
      if (!tools.some((t) => t.name === params?.name)) {
        error(id, -32602, 'Unknown tool');
        continue;
      }
      try {
        reply(id, { result: await callTool(root, params.name, params.arguments ?? {}) });
      } catch (e) {
        reply(id, {
          result: {
            isError: true,
            content: [{ type: 'text', text: JSON.stringify({ error: safeError(e, root) }) }],
          },
        });
      }
    } else error(id, -32601, 'Method not found');
  }
} catch (e) {
  process.stderr.write(`versecut MCP: ${safeError(e)}\n`);
  process.exitCode = 1;
}
