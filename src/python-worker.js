/* Python executes only here: a worker inside HashBin's isolated sandbox (src/python-sandbox.js).
   It runs after src/python-core.js and the SDK prelude, which provides hashbinSandbox. */
const send = self.postMessage.bind(self);
let core, startupError;
const persistent = typeof PYTHON_PERSISTENT_HOME !== 'undefined' && PYTHON_PERSISTENT_HOME === true && hashbinSandbox.origin !== 'null';
const ready = (async () => {
  const start = performance.now();
  send({ type: 'status', text: 'Loading Python… (~12 MB on first visit)' });
  // Runtime bytes come through the editor's verified offline cache, not this sandbox's own fetches.
  const [{ loadPyodide }, asm] = await Promise.all(['pyodide.mjs', 'pyodide.asm.mjs'].map(file => hashbinSandbox.import(PYODIDE_URL + file)));
  const modules = ['runtime', 'turtle', 't256'];
  const [pyodide, ...sources] = await Promise.all([
    loadPyodide({ indexURL: PYODIDE_URL, createPyodideModule: asm.default }),
    ...modules.map(name => fetch(`py/${name}.py`).then(response => { if (!response.ok) throw Error(`${name}.py download failed`); return response.text(); }))
  ]);
  let home = null;
  if (persistent) {
    send({ type: 'storage', state: 'loading', text: 'Opening saved files…' });
    home = new PythonHome(pyodide);
    try { await home.restore(); }
    catch (error) {
      send({ type: 'storage', state: 'error', text: `Saved files could not be opened: ${error.message || error}` });
      throw error;
    }
  }
  core = new PythonCore(pyodide, send, { home });
  core.install(Object.fromEntries(modules.map((name, index) => [name, sources[index]])), { servers: typeof T256_SERVERS === 'undefined' ? [] : T256_SERVERS });
  harden(self, { persistent });
  send({ type: 'ready', ms: performance.now() - start });
})().catch(error => {
  // Report startup failure through the protocol. A rethrow here also produces
  // an unhandled rejection when an unused warm worker loses network access.
  startupError = error;
  send({ type: 'fatal', error: String(error) });
});
self.onmessage = async ({ data }) => {
  try { await ready; if (startupError) throw startupError; await core.run(data); }
  catch (error) { send({ type: 'fatal', error: String(error), id: data.id }); }
};
