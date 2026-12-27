# @nativescript-community/vite-octane

The [Octane](https://octanejs.dev) flavor for [`@nativescript/vite`](https://www.npmjs.com/package/@nativescript/vite): a config helper that runs `@octanejs/vite-plugin` inside a NativeScript Vite build, where Octane component edits apply to a running app without a restart.

Octane renders NativeScript views through `@nativescript-community/octane`, a universal host driver that applies Octane's host commands to `@nativescript/core` views. This package wires that renderer into the build.

## Install

```bash
npm i -D @nativescript-community/vite-octane @nativescript/vite @octanejs/vite-plugin
npm i @nativescript-community/octane octane
```

`vite.config.mts`:

```ts
import { defineConfig } from 'vite';
import { octaneConfig } from '@nativescript-community/vite-octane';

export default defineConfig(({ mode }) => octaneConfig({ mode }));
```

A NativeScript renderer is not one of Octane's built-ins, so `octaneConfig` hands `@octanejs/vite-plugin` the registry from `@nativescript-community/octane/config`, scoped to `src/**/*.{tsx,tsrx}`. Pass `octane.renderers` yourself to change the scope:

```ts
import { nativeScriptRenderers } from '@nativescript-community/octane/config';

octaneConfig(
  { mode },
  { octane: { renderers: nativeScriptRenderers({ include: 'app/**/*.tsx' }) } },
);
```

Then:

```bash
ns debug ios
ns debug android
```

`npx nativescript-vite init` recognises the package and generates the config above.

Options besides `octane`: `typeCheck` and `baseConfig`, the options every `@nativescript/vite` flavor takes (such as `offlineFallback`).

## What a save does

Octane's compiler wraps every exported component in `hmrUniversalComponent` and emits standard `import.meta.hot` code while the dev server is serving. `@nativescript/vite` runs Vite's own HMR protocol on the device, so this package only keeps `@octanejs/vite-plugin` from asking for full reloads, which would restart the app:

| You edit                                                     | What happens                                                                                             |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| a `.tsx` or `.tsrx` component                                | the live wrapper receives the new render function; its owners re-render in place; hook state survives    |
| a plain module a component imports                           | the nearest importers that accept updates re-evaluate                                                    |
| a module that accepts itself (a registry kept in `hot.data`) | re-evaluates in place                                                                                    |
| something nothing accepts (the entry, the driver)            | the app reboots in process: the entry re-evaluates and its `Application.run` call replaces the root view |

A reboot doesn't unmount the roots the previous evaluation of the entry created. Do that in the entry:

```ts
import.meta.hot?.dispose(() => root.unmount());
```

## Peer versions

- `@octanejs/vite-plugin` declares the `octane` range it compiles for (0.1.52 pairs with octane 0.2.x); install a pair that satisfies it.
- Octane declares TypeScript `^5.9` as an optional peer.
