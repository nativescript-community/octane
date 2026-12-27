import type { Plugin } from 'vite';

/**
 * Drops the full reload `@octanejs/vite-plugin` sends for a file that has any
 * module node without an accept handler, leaving the update to Vite's own
 * propagation.
 *
 * On a device a full reload restarts the app, and the entry boundary already
 * covers an edit nothing accepts. Such a node also exists for every component
 * file Tailwind scans, since the stylesheet depends on it.
 */
export function withoutFullReload(plugins: Plugin[]): Plugin[] {
  return plugins.map((plugin) => {
    const hook = plugin.hotUpdate;
    if (!hook) return plugin;
    const original = typeof hook === 'function' ? hook : hook.handler;
    const handler: typeof original = async function (options) {
      let reloaded = false;
      const { environment } = this;
      const hot = Object.create(environment.hot, {
        send: {
          value: (...args: unknown[]) => {
            if ((args[0] as { type?: string })?.type === 'full-reload') {
              reloaded = true;
              return;
            }
            (environment.hot.send as (...args: unknown[]) => void)(...args);
          },
        },
      });
      const context = Object.create(this, {
        environment: {
          value: Object.create(environment, { hot: { value: hot } }),
        },
      });
      const result = await original.call(context, options);
      return reloaded ? undefined : result;
    };
    return {
      ...plugin,
      hotUpdate: typeof hook === 'function' ? handler : { ...hook, handler },
    };
  });
}
