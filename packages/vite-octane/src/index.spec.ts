import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { octane } from '@octanejs/vite-plugin';
import { createServer } from 'vite';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@nativescript/vite/framework', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@nativescript/vite/framework')>()),
  // baseConfig resolves @nativescript/core from disk; only the flavor's own layer is under test
  baseConfig: vi.fn(() => ({})),
  applyDependencyConfigs: (config: unknown) => config,
}));

import { baseConfig, getFrameworkFlavor } from '@nativescript/vite/framework';
import { nativeScriptRenderers } from '@nativescript-community/octane/config';
import { octaneConfig } from './index.js';

describe('octaneConfig', () => {
  it('passes its baseConfig option on to baseConfig, applying the dependency configs itself', () => {
    octaneConfig(
      { mode: 'development' },
      {
        baseConfig: {
          offlineFallback: 'build',
          dependencyConfigs: { exclude: ['some-plugin'] },
        },
      },
    );
    expect(baseConfig).toHaveBeenCalledWith({
      mode: 'development',
      flavor: 'octane',
      offlineFallback: 'build',
      dependencyConfigs: 'last',
    });
  });

  it('reboots through an entry boundary module @nativescript/vite exports', () => {
    const module = getFrameworkFlavor('octane')?.server?.entryBoundary?.module;
    expect(() => import.meta.resolve(module!)).not.toThrow();
  });
});

// Component updates on the device rely on this output.
it.each(['tsx', 'tsrx'])(
  "Octane keeps a .%s module's live component across Vite updates",
  async (extension) => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'vite-octane-'));
    const server = await createServer({
      root,
      configFile: false,
      logLevel: 'error',
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
      plugins: [...octane({ renderers: nativeScriptRenderers() })],
    });
    try {
      const source =
        extension === 'tsx'
          ? 'export function App() { return <label text="hi" />; }\n'
          : 'export function App() @{ <label text="hi" /> }\n';
      const plugin = server.config.plugins.find((p) => p.name === 'octane')!;
      const transform = plugin.transform as any;
      const result = await (transform.handler ?? transform).call(
        { environment: server.environments.client, addWatchFile() {} },
        source,
        path.join(root, `src/App.${extension}`),
      );
      expect(result.code).toContain('import.meta.hot.accept(');
      expect(result.code).toContain('import.meta.hot.data');
      expect(result.code).toContain('@nativescript-community/octane');
    } finally {
      await server.close();
      rmSync(root, { recursive: true, force: true });
    }
  },
);
