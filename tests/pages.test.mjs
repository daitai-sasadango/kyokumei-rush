import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {preparePages, pagesBase} from '../scripts/prepare-pages.mjs';
import {resultPageURL} from '../dist/result-share.js';
import {newRound,replayCode} from '../dist/replay.js';
const source=fileURLToPath(new URL('../dist',import.meta.url));
const output=await mkdtemp(join(tmpdir(),'kyokumei-pages-'));
try {
  const base='https://example.github.io/kyokumei-rush';
  assert.equal(pagesBase(base).href,base+'/');
  assert.equal(pagesBase('https://example.test').href,'https://example.test/');
  for (const invalid of ['http://example.test','javascript:alert(1)','https://a:b@example.test','https://example.test/?x=1','https://example.test/#x']) assert.throws(()=>pagesBase(invalid));
  assert.equal(await preparePages({baseUrl:base,source,output}),base+'/');
  const index=await readFile(join(output,'index.html'),'utf8'), card=await readFile(join(output,'card.html'),'utf8'), play=await readFile(join(output,'play.html'),'utf8');
  assert.ok(!/og:|twitter:|canonical/.test(play));assert.ok(play.includes('noindex'));assert.ok(play.includes('src="./app.js"'));
  assert.ok(index.includes('property="og:url" content="'+base+'/"'));
  assert.ok(index.includes('property="og:image" content="'+base+'/ogp.png"'));
  assert.ok(index.includes('name="twitter:image" content="'+base+'/ogp.png"'));
  assert.ok(index.includes('href="'+base+'/"'));
  for (const html of [index,card,play]) {
    for (const [,reference] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (/^https:\/\//.test(reference)) continue;
      assert.ok(reference.startsWith('./'),'not a relative path: '+reference);
      if (reference !== './') assert.ok((await stat(join(output,reference))).isFile());
    }
  }
  // Every character on screen must be in the bundled fonts, or it falls back to a device font.
  const covered=new Set(await readFile(join(output,'fonts/chars.txt'),'utf8')),missing=new Set();
  for (const file of await readdir(output)) if (/\.(js|html)$/.test(file))
    for (const ch of await readFile(join(output,file),'utf8')) if (!/[\r\n\t]/.test(ch)&&!covered.has(ch)) missing.add(ch);
  assert.deepEqual([...missing],[],'run scripts/build-fonts.py');
  assert.ok((await stat(join(output,'fonts/OFL.txt'))).isFile());
  assert.ok((await stat(join(output,'.nojekyll'))).isFile());
  assert.ok(!(await readdir(output)).includes('.openai'));
  const png=await readFile(join(output,'ogp.png'));
  assert.equal(png.readUInt32BE(16),1200); assert.equal(png.readUInt32BE(20),630);
  const url=new URL(resultPageURL({replay:replayCode(newRound(1))},base+'/?ignore=true'));
  assert.equal(url.pathname,'/kyokumei-rush/card.html');assert.equal(url.search,'');
  assert.equal(new URL('./audio/ambient.mp3',base+'/audio.js').href,base+'/audio/ambient.mp3');
} finally { await rm(output,{recursive:true,force:true}); }
console.log('Pages tests passed: project subpath, static assets, absolute OGP URLs, PNG size, result page and URL validation.');
