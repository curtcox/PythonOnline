import { mountPythonAi } from './ai.mjs';
import { handleAiCallback } from '../vendor/fragment-kit-v0.12.1/src/ai/index.js';
let aiCallback=false, aiCallbackError;
try {aiCallback=handleAiCallback();}catch(error){aiCallbackError=error;}
import {RenderScheduler,HashBinPanel,compactShell,createShell,mountMobileTabs,createShareDialog,createQrDialog,openLibrary,createLibraryPanel,showFailure,recordStep} from '../vendor/fragment-kit-v0.12.1/src/index.js';
import { mountPhoneToolbar } from './phone-toolbar.js';
import PythonDrafts from './editor-drafts.mjs';
import { createT256Seeds } from './t256-seeds.mjs';
import {config,contentServers,type,urlState,HashBinDocuments,HashBinStore,LZString,loadExecutionSDK} from './fragment-config.mjs';
Object.assign(globalThis,{HashBinDocuments,LZString}); // t256 verification and established URL inspection surface.
/* Editor orchestration. Python and all package execution stay in the worker. */
(async () => {
if(aiCallback)return;
if(aiCallbackError){document.getElementById('status').textContent=aiCallbackError.message;return;}
let ai;
let navigationError=null;
const $ = id => document.getElementById(id), status = text => { $('status').textContent = navigationError??text; };
// For errors that may be a defect. The program's own errors go to its output and are never reported.
const fail = (error, doing) => { showFailure($('status'), error, { doing }); };
const storage = kind => { try { return window[kind]; } catch (_) { return undefined; } };
const local = storage('localStorage'), session = storage('sessionStorage');
let navigationRevision=0,qrSave=false;
const oldHeader=document.querySelector('header'),brand=oldHeader.querySelector('.brand');oldHeader.remove();
const shell=createShell({config});shell.header.querySelector('.fk-brand').replaceChildren(...brand.childNodes);shell.header.querySelector('.fk-brand').href=new URL('./',location.href).href;shell.toolbar.remove();shell.status.remove();
compactShell({header:shell.header,toolbar:document.querySelector(".toolbar"),status:document.querySelector("body > footer")});
shell.header.querySelector('.fk-more').id='more-toggle';document.querySelector('.toolbar>#more-toggle').remove();
shell.drawer.body.append($('more'));$('more').hidden=false;
for(const id of ['hashbin-save','hashbin-load','hashbin-cid','hashbin-status','hashbin-dialog','share-dialog','qr-dialog'])$(id).remove();
const drafts = new PythonDrafts(local);
const editor = ace.edit('editor');
editor.setTheme('ace/theme/chrome'); editor.session.setMode('ace/mode/python');
editor.setOptions({ enableBasicAutocompletion: true, enableLiveAutocompletion: true, showPrintMargin: false, tabSize: 4, useSoftTabs: true, fontSize: 14 });
editor.session.setUseWorker(false); editor.session.setUseWrapMode(true);
const output = new OutputView($('output'), line => { selectTab('code'); editor.gotoLine(line, 0, true); editor.focus(); });
let marker, applying = false, saved, clock, start, runSuppressed = false, aiHoldRun = false;
function snapshot() { return { src: editor.getValue(), python: { stdin: $('stdin').value, autorun: $('autorun').checked } }; }
function fingerprint() { return JSON.stringify(snapshot()); }
function persist(edit = false) { drafts.attempt(snapshot(), edit === true); }
function inputCount() {
  const count = $('stdin').value ? $('stdin').value.replace(/\n$/, '').split('\n').length : 0;
  $('input-count').textContent = count + (count === 1 ? ' line' : ' lines'); if($('mobile-input-count'))$('mobile-input-count').textContent=count||'';
}
function apply(value) {
  ai?.cancel();
  applying = true;
  editor.setValue(value.src || '', -1); $('stdin').value = value.python?.stdin || '';
  $('autorun').checked = value.python?.autorun !== false; inputCount(); applying = false; drafts.opened();
}
function clearAnnotation() {
  editor.session.clearAnnotations();
  if (marker != null) editor.session.removeGutterDecoration(marker, 'error-line'); marker = null;
}
function state(name) { document.body.dataset.state = name; }
// The local preference never comes from program/share documents.
const sdk = await loadExecutionSDK();
const homePreference = new PythonStoragePreference(local, location.href);
const hostedAvailable=PythonStoragePreference.supportsHosted(location.href,config.canonicalOrigin);
const hostedHelp='Persistent files are available on python.hashbin.page. Programs here use temporary files.';
if(!hostedAvailable){
 homePreference.guardLink();$('persistent-home').disabled=true;
 const link=document.createElement('a');link.id='persistent-home-site';link.textContent='Open this program on python.hashbin.page';link.href=config.canonicalOrigin;link.target='_blank';link.rel='noopener noreferrer';
 link.onclick=()=>{link.href=urlState.build(snapshot(),{url:config.canonicalOrigin,run:false}).href;};$('home-status').after(link);
}
$('persistent-home').checked = homePreference.enabled;
$('home-status').textContent = !hostedAvailable ? hostedHelp : homePreference.enabled ? 'Saved files will open in an isolated run origin.' : PythonStoragePreference.isProgramLink(location.href) ? 'Linked programs start without saved files. Review the code before enabling storage.' : 'Files are temporary while this is off.';
function makeClient() { return new PythonClient({ persistent: homePreference.enabled,
  createWorker: PythonSandbox.factory(sdk, { persistent: homePreference.enabled, runDomain: config.runDomain, servers: contentServers(config) }), onMessage: workerMessage }); }
function workerMessage(item) {
  if (item.type === 'queued') { clearInterval(clock); output.clear(); clearAnnotation(); status(item.text); state('running'); $('stop').disabled = false; }
  else if (item.type === 'storage') $('home-status').textContent = item.text;
  else if (item.type === 'status') status(item.text);
  else if (item.type === 'running') {
    start = performance.now(); status('Running…');
    clock = setInterval(() => status(`Running ${((performance.now() - start) / 1000).toFixed(1)} s…${performance.now() - start > 60000 ? ' Use Stop to end the program.' : ''}`), 100);
  } else if (item.type === 'done') {
    clearInterval(clock); $('stop').disabled = true; state(item.ok ? 'done' : 'error');
    const error = item.error && parseTraceback(item.error);
    if (error) { marker = error.line - 1; editor.session.setAnnotations([{ row: marker, column: error.column, text: error.message, type: 'error' }]); editor.session.addGutterDecoration(marker, 'error-line'); }
    recordStep('ran the program', { finished: Boolean(item.ok), ms: Math.round(item.ms) || 0 });
    status(item.ok ? `Finished in ${(item.ms / 1000).toFixed(2)} s` : error ? `Error on line ${error.line}` : 'Error — see output');
  } else if (item.type === 'stopped' || item.type === 'fatal') {
    clearInterval(clock); $('stop').disabled = true; state(item.type === 'fatal' ? 'error' : 'idle');
    if (item.type === 'fatal') fail(new Error(item.text || item.error), 'Running the program'); else { recordStep('stopped the program'); status(item.text); }
    if (item.type === 'stopped' && item.text !== 'Stopped') output.add({ type: 'text', stream: 'stderr', text: '\n' + item.text + '\n' });
  } else if (item.type === 'warning') status(item.text);
  else if (item.type !== 'ready') output.add(item);
}
let client = makeClient();
function changeStorage(enabled, remember = true) {
  if(!hostedAvailable){homePreference.guardLink();$('persistent-home').checked=false;$('home-status').textContent=hostedHelp;return;}
  scheduler.cancel(); clearInterval(clock); client.dispose();
  if (remember) homePreference.set(enabled); else homePreference.guardLink();
  $('persistent-home').checked = homePreference.enabled;
  $('home-status').textContent = homePreference.enabled ? 'Only completed runs save files. Keep a separate backup.' : 'Files are temporary while this is off.';
  client = makeClient();
  if (globalThis.PythonOnline) globalThis.PythonOnline.client = client;
  $('stop').disabled = true; state('idle'); status('Storage mode changed — press Run (Ctrl+Enter).');
}
function isolateIncomingProgram() {
  if (homePreference.enabled) changeStorage(false, false);
  $('home-status').textContent = hostedAvailable?'Loaded programs start without saved files. Review the code before enabling storage.':hostedHelp;
}
$('persistent-home').onchange = () => changeStorage($('persistent-home').checked);
const scheduler = new RenderScheduler({ detect: () => {}, render: () => run('auto'), renderDelay: 750 });
// Gallery samples that name 256t content get the app's own verified copies (256t/), so they run without HashBin.
const t256Seeds = createT256Seeds({ config });
let runToken = 0;
async function run(mode = 'manual') {
  navigationError=null; scheduler.cancel(); runSuppressed = false; aiHoldRun=false; persist();
  const token = ++runToken, source = editor.getValue(), stdin = $('stdin').value;
  const t256 = await t256Seeds(source).catch(() => null);
  if (token === runToken) client.run(source, stdin, mode, t256);
}
$('run').onclick = () => run(); $('stop').onclick = () => { runToken++; scheduler.cancel(); client.stop(); };
editor.commands.addCommand({ name: 'run-python', bindKey: { win: 'Ctrl-Enter', mac: 'Command-Enter|Ctrl-Enter' }, exec: () => run() });
document.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); run(); } });
document.querySelector('.mobile-tabs').remove();
const mobile=matchMedia('(max-width:767px)');let activePanel=-1;
const moveInput=()=>{(mobile.matches||activePanel!==-1?$('workspace'):$('code-pane')).append($('input-pane'));};moveInput();mobile.addEventListener('change',moveInput);
const labels=['code','output','input'];
const tabs=mountMobileTabs({desktop:true,container:document.querySelector('.toolbar'),panels:[{label:'Code',panel:$('code-pane')},{label:'Output',panel:$('output-pane')},{label:'Input',panel:$('input-pane')}],onChange:index=>{
  activePanel=index;moveInput();document.body.classList.remove('editor-hidden');$('hide-editor').textContent=index===-1||index===0?'Hide editor':'Show editor';$('workspace').dataset.tab=index===-1?'split':labels[index];if(index===2)$('input-pane').querySelector('details').open=true;editor.resize();
}});
for(const [index,button]of [...document.querySelectorAll('.fk-tabs button')].slice(0,3).entries()){button.id=labels[index]+'-tab';$(labels[index]==='code'?'code-pane':labels[index]+'-pane').setAttribute('aria-labelledby',button.id);}
function selectTab(tab){tabs.select(labels.indexOf(tab));}
if(mobile.matches)selectTab('output');
$('hide-editor').onclick = () => tabs.select(tabs.getView()==='split'||tabs.getView()===0?1:'split');
function resizeAt(clientX) { const bounds = $('workspace').getBoundingClientRect(); const ratio = Math.max(20, Math.min(80, (clientX - bounds.left) / bounds.width * 100)); document.documentElement.style.setProperty('--editor-width', ratio + '%'); $('splitter').setAttribute('aria-valuenow', Math.round(ratio)); editor.resize(); }
$('splitter').onpointerdown = event => { $('splitter').setPointerCapture(event.pointerId); $('splitter').onpointermove = move => resizeAt(move.clientX); };
$('splitter').onpointerup = () => { $('splitter').onpointermove = null; };
$('splitter').onkeydown = event => { if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); const width = Number($('splitter').getAttribute('aria-valuenow')) + (event.key === 'ArrowLeft' ? -3 : 3); const bounds = $('workspace').getBoundingClientRect(); resizeAt(bounds.left + bounds.width * width / 100); } };
window.addEventListener('resize', () => editor.resize());
$('clear-output').onclick = () => output.clear();
async function copy(text, target) { try { await navigator.clipboard.writeText(text); if (target) target.textContent = 'Copied'; } catch (_) { status('Copy unavailable here. Select and copy the text manually.'); } }
$('copy-output').onclick = () => copy(output.text);
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => $(button.dataset.close).close();
function links(){return urlState.build(snapshot(),{run:!runSuppressed});}
function shareURL(){return saved?.fingerprint===fingerprint()?saved.link:links().href;}
const openSave=()=>panel.openSave();
const share=createShareDialog({urlState,getSnapshot:snapshot,onSave:openSave});
const qr=createQrDialog({config,urlState,onLoad:async outcome=>{
  if(outcome.kind==='cid'){await panel.load(outcome.cid);return;}
  // A scanned application URL is explicit and uses the same navigation revision guard.
  const url=new URL(outcome.href);history.pushState(null,'',location.pathname+url.search+url.hash);await openURL();
},onSave:()=>{qrSave=true;qr.dialog.close();return openSave();}});
$('share-open').onclick=()=>{shell.drawer.dialog.close();share.open();};
$('qr-open').onclick=()=>{shell.drawer.dialog.close();qr.open(shareURL());};
$('download-open').onclick = () => { $('download-svg').disabled = !output.current?.svg; $('download-png').disabled = !output.current; $('download-status').textContent = ''; $('download-dialog').showModal(); };
for (const format of ['source', 'text', 'svg', 'png']) $('download-' + format).addEventListener('click', () => recordStep('downloaded', { format }));
$('download-source').onclick = () => PythonExport.download(editor.getValue(), 'main.R');
$('download-text').onclick = () => PythonExport.download(output.text, 'output.txt');
$('download-svg').onclick = () => PythonExport.download(output.current.svg, 'drawing.svg', 'image/svg+xml');
$('download-png').onclick = async () => { try { const item = output.current; const blob = item.png ? PythonExport.binary64(item.png, 'image/png') : item.svg ? await PythonExport.svgPNG(item.svg) : item.blob; PythonExport.download(blob, blob.type === 'image/jpeg' ? 'image.jpeg' : 'image.png'); } catch (error) { showFailure($('download-status'), error, { doing: 'Downloading the image' }); } };
const store=new HashBinStore({legacyStorage:session});
let libraryPanel=null;
const panel=new HashBinPanel({store,urlState,container:$('more'),getSnapshot:snapshot,getFingerprint:fingerprint,
  async onLoad(value,cid){navigationRevision++;urlState.cancel();scheduler.cancel();if(client.busy)client.stop();output.clear();clearAnnotation();state('idle');isolateIncomingProgram();apply(value);
    const link=cid?urlState.link(location.href,cid):links().href;saved=cid?{fingerprint:fingerprint(),link}:null;history.replaceState(null,'',link);
    await libraryPanel?.opened(value,cid?{kind:'cid',source:cid}:{record:false});
    if($('autorun').checked&&!runSuppressed)run('auto');else status('Ready — press Run (Ctrl+Enter)');},
  onDetached:result=>{void libraryPanel?.published(result);},
  onSaved(cid,value,link){urlState.cancel();saved={fingerprint:value,link};history.replaceState(null,'',link);$('hashbin-cid').value=cid;
    if(qrSave){qrSave=false;panel.dialog.close();qr.open(link);}}
});
panel.dialog.addEventListener('close',()=>{qrSave=false;});
const library=await openLibrary({config,type}).catch(error=>{fail(error,'Opening the library');return null;});
if(library)libraryPanel=createLibraryPanel({library,store,urlState,getSnapshot:snapshot,getFingerprint:fingerprint,container:document.querySelector('.toolbar'),drafts,
  onLoad:value=>{navigationRevision++;panel.cancelLoad();scheduler.cancel();if(client.busy)client.stop();output.clear();clearAnnotation();state('idle');isolateIncomingProgram();apply(value);history.replaceState(null,'',links().href);status('Library revision loaded — press Run (Ctrl+Enter).');}});
function edited() {
  if (applying) return;navigationError=null;
  navigationRevision++;urlState.cancel();panel.cancelLoad();libraryPanel?.cancelLoad(); persist(true); inputCount(); clearAnnotation();
  saved=null;urlState.write(snapshot(),{run:!runSuppressed});
  scheduler.cancel(); if ($('autorun').checked&&!aiHoldRun) scheduler.schedule({ detect: false });
}
editor.session.on('change', edited); $('stdin').oninput = edited;
$('autorun').onchange = () => { edited(); if ($('autorun').checked) run('auto'); };
window.addEventListener('offline-before-reload', persist);
window.addEventListener('beforeunload', persist);
// Release pending interpreter loads before a document leaves the screen. Rebuild
// the client when the browser restores this document from its back/forward cache.
window.addEventListener('pagehide',()=>{scheduler.cancel();client.dispose();ai?.cancel();ai?.ai.disconnect();});
window.addEventListener('pageshow',event=>{if(event.persisted){client=makeClient();if(globalThis.PythonOnline)PythonOnline.client=client;$('stop').disabled=true;state(navigationError?'error':'idle');status('Ready — press Run (Ctrl+Enter).');}});
drafts.mount($('more'), value => { panel.cancelLoad(); scheduler.cancel(); client.stop(); output.clear(); clearAnnotation(); isolateIncomingProgram(); saved = null; apply(value); history.replaceState(null, '', links().fallback); selectTab('code'); status('Saved work restored — press Run.'); void libraryPanel?.opened(value,{record:false}); });
$('offline-packages').onclick = async () => {
  if (!navigator.serviceWorker?.controller) { $('package-status').textContent = 'Wait for offline setup, then retry.'; return; }
  $('offline-packages').disabled = true; $('package-status').textContent = 'Preparing package list…';
  const channel = new MessageChannel(); const timeout = setTimeout(() => { $('offline-packages').disabled = false; $('package-status').textContent = 'Package setup timed out. Reconnect and retry.'; channel.port1.close(); }, 180000);
  channel.port1.onmessage = ({data}) => { $('package-status').textContent = data.text; if (data.done) { clearTimeout(timeout); $('offline-packages').disabled = false; channel.port1.close(); } };
  navigator.serviceWorker.controller.postMessage({ type: 'cache-packages' }, [channel.port2]);
};
async function openURL() {
  ai?.cancel();aiHoldRun=false;
  navigationError=null;const ownRevision=++navigationRevision;urlState.cancel();panel.cancelLoad();libraryPanel?.cancelLoad(); scheduler.cancel(); if (client.busy) client.stop(); saved = null;
  output.clear(); clearAnnotation();
  state('idle');
  try {
    if(PythonStoragePreference.isProgramLink(location.href))isolateIncomingProgram();
    const parsed = urlState.parse(location.href);
    recordStep('opened a program', { from: parsed.kind });
    runSuppressed = new URL(location.href).searchParams.get('run') === '0';
    if (parsed?.kind === 'publish') {
      // Edits made while the return was verified win over it. Detached
      // library/revision callbacks restore the snapshot and report onDetached.
      const published = await panel.published(location.hash);
      if (published && !published.kind && !published.error) $('hashbin-status').textContent = 'Saved to HashBin.';
    }
    else if (parsed.kind==='source') { apply(parsed.doc); void libraryPanel?.opened(parsed.doc,{kind:'link'}); }
    else if (parsed.kind==='example'||parsed.kind==='none') {
      const sample = parsed.kind==='example' ? PythonExamples.catalog.find(value => value.id === parsed.id) : PythonExamples.catalog[0];
      if (!sample) throw Error('Sample not found. Open the Sample gallery to choose a program.');
      const doc = { src: sample.src, python: { stdin: sample.stdin, autorun: sample.autorun !== false } };
      apply(doc); void libraryPanel?.opened(doc,{record:false});
      if(parsed.kind==='example')history.replaceState(null,'',links().href);
    }
    if (parsed?.kind === 'cid') { $('hashbin-cid').value = parsed.cid; await panel.load(parsed.cid);// The panel offers the report beside its own message; the first node is the message alone.
      const message=panel.status.firstChild?.textContent??'';
      if(ownRevision===navigationRevision&&message!=='Loaded from HashBin.'){navigationError=message;state('error');status(navigationError);} }
    else if ($('autorun').checked && !runSuppressed) run('auto');
    else status('Ready — press Run (Ctrl+Enter)');
  } catch (error) {if(ownRevision===navigationRevision){navigationError=error.message;state('error');fail(error,'Opening the link');}}finally{document.body.dataset.ready='true';}
}
store.retireLegacyTokens().catch(() => { /* Retried on the next load. */ });
// Pasting a saved fragment into the current tab uses the same URL resolution as startup.
let lastNavigation=location.href;const navigate=event=>{if(event.type==='hashchange'&&event.newURL!==location.href)return;if(location.href===lastNavigation)return;lastNavigation=location.href;void openURL();};window.addEventListener('hashchange',navigate);window.addEventListener('popstate',navigate);
ai=await mountPythonAi({config,type,urlState:{...urlState,commit:(doc,options)=>urlState.commit(doc,{...options,run:false})},sdk,getSnapshot:snapshot,getFingerprint:fingerprint,container:$('more'),status,onApply:value=>{
  scheduler.cancel();if(client.busy)client.stop();isolateIncomingProgram();runSuppressed=true;aiHoldRun=true;apply(value);edited();scheduler.cancel();status('AI change accepted — press Run (Ctrl+Enter).');void libraryPanel?.opened(value,{record:false});
}});
// The view tabs do this too, so the button waits in More and the header stays one row in wider fonts.
shell.drawer.body.querySelector('#fk-chrome-toggle').after($('hide-editor'));
mountPhoneToolbar({ header: shell.header, toolbar: document.querySelector('.toolbar'), menu: shell.drawer.body, keep: '.fk-tabs, #run, #stop' });
await openURL();
// A small public inspection surface is useful for accessibility tools and integration tests.
globalThis.PythonOnline = { editor, client, output, snapshot, run, selectTab, ai };
})();
