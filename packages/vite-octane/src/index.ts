import { octane, type OctanePluginOptions } from '@octanejs/vite-plugin';
import { mergeConfig, type Plugin, type UserConfig } from 'vite';
import {
  applyDependencyConfigs,
  baseConfig,
  getTypeCheckPlugins,
  registerFrameworkFlavor,
  type BaseConfigOptions,
  type TypeCheckControlOptions,
} from '@nativescript/vite/framework';
import { nativeScriptRenderers } from '@nativescript-community/octane/config';
import { withoutFullReload } from './hot-update.js';

registerFrameworkFlavor({
  flavor: 'octane',
  server: {
    flavor: 'octane',
    // An Octane app starts through `Application.run`, like a plain TypeScript one.
    entryBoundary: {
      module: '@nativescript/vite/hmr/frameworks/core/client/reboot.js',
      dispose: 'prepareHmrReboot',
      settled: 'whenHmrRebootSettled',
    },
  },
});

export interface OctaneConfigOptions extends TypeCheckControlOptions {
  /** Options every `@nativescript/vite` flavor config takes, such as `offlineFallback`. */
  baseConfig?: BaseConfigOptions;
  /**
   * Options for `@octanejs/vite-plugin`. A NativeScript renderer is not one
   * of Octane's built-ins, so `renderers` defaults to the registry of
   * `@nativescript-community/octane`, which compiles `src/**\/*.{tsx,tsrx}`
   * for its NativeScript driver; pass your own to change the scope or the
   * renderer.
   */
  octane?: OctanePluginOptions;
}

/**
 * Vite config for Octane apps rendered by `@nativescript-community/octane`.
 * Octane's compiler emits the self-accepting `import.meta.hot` wiring that
 * updates components in place.
 */
export const octaneConfig = (
  { mode }: { mode: string },
  options: OctaneConfigOptions = {},
): UserConfig => {
  const octaneOptions: OctanePluginOptions = {
    renderers: nativeScriptRenderers(),
    ...options.octane,
  };
  const config = mergeConfig(
    baseConfig({
      ...options.baseConfig,
      mode,
      flavor: 'octane',
      dependencyConfigs: 'last',
    }),
    {
      plugins: [
        ...getTypeCheckPlugins('typescript', options.typeCheck),
        ...withoutFullReload(octane(octaneOptions) as Plugin[]),
      ],
    },
  );
  return applyDependencyConfigs(config, {
    mode,
    flavor: 'octane',
    dependencyConfigs: options.baseConfig?.dependencyConfigs,
  });
};
