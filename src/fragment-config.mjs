import * as kit from '../vendor/fragment-kit-v0.12.1/src/index.js';
import appConfig from '../fragment-kit.config.json' with { type: 'json' };
// index.html's hashbin-client-id tag carries the client ID. scripts/csp.mjs writes it from the config.
const {hashbinClientId:_,...settings}=appConfig;
export const config = kit.createConfig(settings);
export const type = { type:'python',settingsKeys:[],fileName:'program.json',contentType:'application/json',
  normalize(value) {
    if(typeof value?.src!=='string'||(value.python?.stdin!=null&&typeof value.python.stdin!=='string'))throw Error('Source and program input must be text.');
    return {src:value.src,python:{stdin:value.python?.stdin??'',autorun:value.python?.autorun!==false}};
  },isDefault:doc=>!doc.python.stdin&&doc.python.autorun
};
// Where the engine reads 256t content, in order: the HashBin instance's content host, then the declared fallbacks.
// Every read is checked against its CID, so the order decides speed and availability, never what is trusted.
export function contentServers({hashbin,contentFallbacks=[]}){
 if(!Array.isArray(contentFallbacks))throw Error('contentFallbacks must be a list of HTTPS addresses.');
 return [...new Set([hashbin.contentBase,...contentFallbacks.map(value=>{const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!url.pathname.endsWith('/'))throw Error('Invalid contentFallbacks address: '+value);return url.href;})])];
}
export const urlState=kit.createUrlState({config,type});
export const HashBinDocuments={...urlState.documents,MAX_BYTES:config.maxBytes,link:urlState.link,
  ...Object.fromEntries(['bytes','encode64','decode64','isCID','cidLength','verify'].map(key=>[key,kit[key]])),cid:value=>kit.cid(value,config.allowedHosts)};
// Read pre-kit Publish returns only for this public client; write every new transaction under the app prefix.
export function publishTransactions(storage,clientId=config.hashbinClientId){
 if(!storage)return undefined;
 const current=kit.createStorage({prefix:config.storagePrefix,storage}),owned=key=>key.startsWith('hashbin:publish:'+clientId+':');
 return {getItem(key){const value=current.getItem(key);if(value!=null||!owned(key))return value;try{return storage.getItem(key);}catch{return null;}},setItem:(key,value)=>current.setItem(key,value),removeItem(key){current.removeItem(key);if(owned(key))try{storage.removeItem(key);}catch{}}};
}
export class HashBinStore extends kit.HashBinStore {constructor(options={}){let storage;try{storage=globalThis.sessionStorage;}catch{}super({config,type,transactionStorage:publishTransactions(storage,options.clientId??config.hashbinClientId),...options});}}
export const ShareLinks={build:({url,run,view,...doc})=>urlState.build(doc,{url,run,view}),parse:href=>{const intent=urlState.parse(href);return intent.kind==='none'?null:{...intent,...intent.doc};}};
export const LZString={compressToEncodedURIComponent:kit.compress,decompressFromEncodedURIComponent:kit.decompress};
export {ShareClient} from '../vendor/fragment-kit-v0.12.1/src/index.js';
// Publish uses the kit's default SDK (v0.6.0). Execution keeps the immutable v0.4.0 sandbox,
// whose opaque bootstrap hash is in the CSP; isolation remains app-owned.
export const loadExecutionSDK=()=>import('../vendor/fragment-kit-v0.12.1/vendor/hashbin-sdk-v0.4.0.mjs?execution');
