// Writes each page's Content-Security-Policy, and index.html's HashBin client ID, from scripts/csp.json and fragment-kit.config.json.
// A fork changes its hosts in the config, then runs this. --check only reports a page that is out of date.
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createConfig } from '../vendor/fragment-kit-v0.12.1/src/core/config.js';

const CLIENT = /(<meta name="hashbin-client-id" content=")[^"]*(">)/;
const META = /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)/;

/** One policy, with {service}, {content}, {ai}, {run} (the client's own sandbox origin) and {<config key>} replaced by the config's values. */
export function policy(directives, input) {
  const config = createConfig(input, { document: null }), origin = base => new URL(base).origin;
  const hosts = {
    service: origin(config.hashbin.serviceBase), content: origin(config.hashbin.contentBase),
    ai: [...new Set(Object.values(input.ai?.deployments ?? {}).flatMap(deployment => deployment.host ? [origin(deployment.host)] : []))].join(' '),
  };
  if (input.hashbinClientId) {
    // The origin the HashBin SDK gives hosted runs (createSandbox's clientId and runDomain).
    if (!/^app_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(input.hashbinClientId)) throw new Error('hashbinClientId is not a HashBin client ID.');
    if (!/^[a-z0-9]+([.-][a-z0-9]+)*$/.test(input.runDomain ?? '')) throw new Error('runDomain is not a domain.');
    hosts.run = `https://a${input.hashbinClientId.slice(4).replaceAll('-', '')}.${input.runDomain}`;
  } else hosts.run = '';
  const fill = (_, name) => {
    const value = Object.hasOwn(hosts, name) ? hosts[name] : input[name];
    if (typeof value !== 'string' || /[;,"\r\n]/.test(value)) throw new Error(`The policy has no usable value for {${name}}.`);
    return value;
  };
  return Object.entries(directives).map(([name, sources]) => `${name} ${sources.replace(/\{(\w+)\}/g, fill)}`.replace(/ +/g, ' ').trimEnd()).join('; ');
}

/** The page with its policy replaced. */
export function withPolicy(html, text) {
  if (!META.test(html)) throw new Error('The page has no Content-Security-Policy to replace.');
  return html.replace(META, (_, before, after) => before + text + after);
}

/** The page with its HashBin client ID replaced. An empty one turns publishing and hosted runs off. */
export const withClient = (html, id = '') => html.replace(CLIENT, (_, before, after) => before + id + after);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = new URL('../', import.meta.url), read = file => fs.readFile(new URL(file, root), 'utf8');
  const config = JSON.parse(await read('fragment-kit.config.json'));
  for (const [page, directives] of Object.entries(JSON.parse(await read('scripts/csp.json')))) {
    const html = await read(page), next = withClient(withPolicy(html, policy(directives, config)), config.hashbinClientId);
    if (next === html) continue;
    if (process.argv.includes('--check')) throw new Error(`${page}'s security policy or client ID is out of date. Run node scripts/csp.mjs.`);
    await fs.writeFile(new URL(page, root), next);
    console.log(`Updated ${page}.`);
  }
}
