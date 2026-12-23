const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createT256Seeds}=require('../src/t256-seeds.mjs');
const {config}=require('../src/fragment-config.mjs');
const {isCID,cidLength}=require('../vendor/fragment-kit-v0.12.0/src/index.js');
const root=path.join(__dirname,'..'),listed=JSON.parse(fs.readFileSync(path.join(root,'256t/index.json'),'utf8')).cids;
const examples=fs.readFileSync(path.join(root,'src/examples.js'),'utf8');

function server(){
  const seen=[];
  const fetchSource=async url=>{
    seen.push(url);const {pathname}=new URL(url,'https://python.test/');
    if(url.startsWith('https://256t.'))return new Response('',{status:503});
    const file=path.join(root,pathname.replace(/^\//,''));
    return fs.existsSync(file)?new Response(fs.readFileSync(file)):new Response('',{status:404});
  };
  return {seen,fetchSource};
}

test('the app hosts every 256t text its gallery names',()=>{
  const named=[...new Set(examples.match(/(?<![\w-])[\w-]{94}(?![\w-])/g))].filter(cid=>isCID(cid)&&cidLength(cid)>64);
  assert.equal(named.length,13);assert.deepEqual([...listed].sort(),named.sort());
});
test('seeds come from the app copies, never from 256t servers, and follow named texts',async()=>{
  const {seen,fetchSource}=server(),local={...config,selfHosted:{baseUrl:'https://python.test/256t/',cids:listed}};
  const seeds=createT256Seeds({config:local,fetchSource});
  const pybot=listed.filter(cid=>examples.includes(cid)&&cid.startsWith('AAAAD0JA'));
  const result=await seeds(`import t256\nPARTS = ${JSON.stringify(pybot)}`);
  assert.deepEqual(Object.keys(result).sort(),[...pybot].sort());
  for(const cid of pybot)assert.deepEqual(Buffer.from(result[cid]),fs.readFileSync(path.join(root,'256t',cid)));
  assert.ok(seen.every(url=>url.startsWith('https://python.test/256t/')));
  assert.equal(await seeds('print("no 256t strings here")'),null);
  assert.equal(await createT256Seeds({config:{...config,selfHosted:undefined},fetchSource})('x'),null);
});
