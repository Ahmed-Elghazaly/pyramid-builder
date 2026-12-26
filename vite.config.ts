import { defineConfig, type Plugin } from 'vite';

/** The preview runs inside a host frame with its own policy; ours would block the host's scripts. */
function dropOwnCsp(): Plugin {
  return {
    name: 'drop-own-csp',
    transformIndexHtml: (html) =>
      html.replace(
        /\s*<!--\s*Nothing this page loads[\s\S]*?-->\s*<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/,
        '',
      ),
  };
}

/**
 * `npm run build` makes the app in dist/.
 *
 * `npm run build:artifact` makes a copy in dist-artifact/ for hosting inside a
 * sandboxed frame (such as a Claude artifact): relative paths, readable
 * unminified code, and without the page's own Content-Security-Policy, because
 * the host frame applies its own.
 */
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  return {
    base: './',
    plugins: artifact ? [dropOwnCsp()] : [],
    // Lets the browser tests load the build into a sandboxed frame, whose origin is opaque.
    preview: { cors: true },
    build: {
      target: 'es2022',
      sourcemap: !artifact,
      minify: !artifact,
      outDir: artifact ? 'dist-artifact' : 'dist',
    },
  };
});
