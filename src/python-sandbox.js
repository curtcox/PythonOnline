/* Opaque by default; an explicit local preference enables the app's hosted origin. */
(() => {
const PythonSandbox = {
  // Fetched through the service worker, which serves only hash-verified bytes.
  source(fetchText = url => fetch(url).then(response => { if (!response.ok) throw Error('Python runtime download failed. Check your connection and retry.'); return response.text(); })) {
    this.text ||= Promise.all(['src/python-core.js?v=5', 'src/python-home.js?v=1', 'src/python-worker.js?v=4'].map(fetchText)).then(parts => parts.join('\n;\n'));
    this.text.catch(() => { this.text = null; });
    return this.text;
  },
  factory(sdk, { base = new URL('src/', location.href).href, persistent = false,
    clientId = globalThis.document?.querySelector('meta[name="hashbin-client-id"]')?.content,
    runDomain, servers = [] } = {}) {
    return () => {
      const source = this.source().then(source => `const PYTHON_PERSISTENT_HOME = ${persistent === true};\nconst T256_SERVERS = ${JSON.stringify(servers)};\n${source}`);
      // The SDK awaits source after frame load; failures can arrive earlier.
      // Keep the rejected promise for its normal onerror path without creating
      // an unhandled parent-page rejection in that gap.
      source.catch(() => {});
      const controller = new AbortController();
      const worker = sdk.createSandbox({ source, origin: persistent ? 'hosted' : 'opaque', clientId, runDomain,
        base, proxy: [PYODIDE_URL, new URL('py/', base).href],
        fetch: (url, options) => fetch(url, { ...options, signal: controller.signal }) });
      // Mode changes and navigation must cancel this sandbox's pending downloads,
      // including a warm worker that has not finished importing Python yet.
      const terminate = worker.terminate.bind(worker);
      worker.terminate = () => { controller.abort(); terminate(); };
      return worker;
    };
  }
};
if (typeof module !== 'undefined') module.exports = PythonSandbox; else globalThis.PythonSandbox = PythonSandbox;
})();
