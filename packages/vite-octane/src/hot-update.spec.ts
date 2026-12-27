import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { octane } from '@octanejs/vite-plugin';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nativeScriptRenderers } from '@nativescript-community/octane/config';
import { withoutFullReload } from './hot-update.js';

describe('withoutFullReload', () => {
  let root: string;
  let server: ViteDevServer | undefined;

  beforeEach(() => {
    root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'vite-octane-')));
    mkdirSync(path.join(root, 'src'));
  });
  afterEach(async () => {
    await server?.close();
    rmSync(root, { recursive: true, force: true });
  });

  /** Runs the plugin's hook for an edit of a file only a stylesheet depends on. */
  async function edit(wrap: (plugins: Plugin[]) => Plugin[]) {
    const file = path.join(root, 'src/App.tsx');
    writeFileSync(file, 'export const size = 1;\n');
    server = await createServer({
      root,
      configFile: false,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
      plugins: wrap(octane({ renderers: nativeScriptRenderers() }) as Plugin[]),
    });
    const environment = server.environments.client;
    const send = vi.spyOn(environment.hot, 'send').mockImplementation(() => {});
    const hook = server.config.plugins.find(
      (p) => p.hotUpdate && p.name.includes('octane'),
    )!.hotUpdate as { order?: string; handler: (...args: any[]) => unknown };
    const result = await hook.handler.call(
      { environment },
      {
        type: 'update',
        file,
        timestamp: Date.now(),
        modules: [environment.moduleGraph.createFileOnlyEntry(file)],
        read: () => '',
        server,
      },
    );
    return { result, order: hook.order, sent: send.mock.calls.map(([p]) => p) };
  }

  it('leaves the edit to Vite where the plugin alone would reload', async () => {
    const alone = await edit((plugins) => plugins);
    expect(alone.sent).toEqual([{ type: 'full-reload' }]);
    await server!.close();

    const wrapped = await edit(withoutFullReload);
    expect(wrapped.sent).toEqual([]);
    expect(wrapped.result).toBeUndefined();
    expect(wrapped.order).toBe(alone.order);
  });
});
