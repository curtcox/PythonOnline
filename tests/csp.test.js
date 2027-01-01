const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const config = JSON.parse(read('fragment-kit.config.json')), pages = JSON.parse(read('scripts/csp.json'));
test('a fork changes its hosts in the config, and every security policy follows', async () => {
  const { policy, withPolicy } = await import('../scripts/csp.mjs');
  const deployments = { [config.canonicalOrigin]: { connection: 'host', host: 'https://ai.fork.example/v1/' } };
  const fork = { ...config, hashbin: { serviceBase: 'https://hash.fork.example/', contentBase: 'https://cid.fork.example/' }, ai: { ...config.ai, deployments } };
  for (const [page, directives] of Object.entries(pages)) {
    assert.equal(withPolicy(read(page), policy(directives, config)), read(page), page + ' is current');
    const text = policy(directives, fork);
    assert.doesNotMatch(text, /hashbin\.(org|page)|256t\.us|[{}]/, page);
    assert.match(text, /frame-src [^;]*https:\/\/ai\.fork\.example(?= |;)/);
  }
  assert.match(policy({ 'frame-src': "'self' {ai}" }, { ...config, ai: { ...config.ai, deployments: { [config.canonicalOrigin]: { connection: 'direct' } } } }), /^frame-src 'self'$/);
  assert.throws(() => policy({ 'img-src': '{missing}' }, config), /no usable value/);
  assert.throws(() => policy({ 'img-src': '{slug}' }, { ...config, slug: 'a; script-src *' }));
  assert.throws(() => withPolicy('<html>', 'x'), /no Content-Security-Policy/);
});
test('the client ID and the address hosted runs use come from the config', async () => {
  const { policy, withClient } = await import('../scripts/csp.mjs'), page = read('index.html');
  assert.equal(withClient(page, config.hashbinClientId), page, 'index.html is current');
  const fork = { ...config, hashbinClientId: 'app_01234567-89ab-cdef-0123-456789abcdef', runDomain: 'run.fork.example' };
  assert.match(withClient(page, fork.hashbinClientId), /name="hashbin-client-id" content="app_01234567-89ab-cdef-0123-456789abcdef"/);
  assert.match(policy(pages['index.html'], fork), /frame-src 'self' https:\/\/a0123456789abcdef0123456789abcdef\.run\.fork\.example /);
  const none = { ...config, hashbinClientId: undefined };
  assert.match(withClient(page, none.hashbinClientId), /name="hashbin-client-id" content=""/);
  assert.doesNotMatch(policy(pages['index.html'], none), /hashbin\.app/);
  assert.throws(() => policy(pages['index.html'], { ...config, runDomain: 'x; script-src *' }), /runDomain/);
  assert.throws(() => policy(pages['index.html'], { ...config, hashbinClientId: 'app_x' }), /client ID/);
});
test('the engine reads the configured 256t servers in order, and a fork can change them', async () => {
  const { config: app, contentServers } = await import('../src/fragment-config.mjs');
  assert.deepEqual(contentServers(app), ['https://256t.us/', 'https://256t.org/']);
  const hashbin = { contentBase: 'https://cid.fork.example/' };
  assert.deepEqual(contentServers({ hashbin }), ['https://cid.fork.example/']);
  assert.deepEqual(contentServers({ hashbin, contentFallbacks: ['https://cid.fork.example/', 'https://two.example/256t/'] }), ['https://cid.fork.example/', 'https://two.example/256t/']);
  for (const bad of ['http://plain.example/', 'https://two.example/256t', 'https://a:b@two.example/', 'https://two.example/?x/']) assert.throws(() => contentServers({ hashbin, contentFallbacks: [bad] }));
  assert.throws(() => contentServers({ hashbin, contentFallbacks: 'https://two.example/' }));
});
