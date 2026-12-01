import {createRequire} from 'node:module';
const {catalog}=createRequire(import.meta.url)('./src/examples.js');
export default {
  catalog:catalog.map(sample=>({id:sample.id,title:sample.label,tags:sample.tags,description:sample.description,document:{src:sample.src,python:{stdin:sample.stdin||'',autorun:sample.autorun!==false}},cover:'gallery/previews/'+sample.id+'.svg'})),
  output:'gallery/covers',dependencies:['src/examples.js','src/python-core.js','src/py/runtime.py','src/turtle-player.js','scripts/render-python-previews.mjs',...catalog.map(sample=>'gallery/previews/'+sample.id+'.svg')],
  async renderCover(page,example){await page.goto(new URL(example.cover,process.env.GALLERY_BASE_URL??'http://127.0.0.1:8000/').href);return page.locator('svg');}
};
