// No dependencies: copy the tested static site, then make public OGP URLs absolute.
import {cp, mkdir, readFile, writeFile, readdir, rm} from 'node:fs/promises';
import {resolve, basename, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

export function pagesBase(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error('BASE_URL must be a public HTTPS site URL without credentials, query or fragment');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

const attr = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export async function preparePages({baseUrl, source, output}) {
  const base = pagesBase(baseUrl);
  if (resolve(output) === resolve(source)) throw new Error('Output must differ from source');
  await mkdir(output, {recursive:true});
  // Only copy regular static files and directories; exclude hidden hosting config.
  for (const entry of await readdir(source,{withFileTypes:true})) {
    if (entry.name.startsWith('.') || (!entry.isFile() && !entry.isDirectory())) continue;
    await cp(join(source,entry.name),join(output,entry.name),{
      recursive:true,
      filter:path=>!basename(path).startsWith('.')
    });
  }
  const indexPath=join(output,'index.html');
  let html=await readFile(indexPath,'utf8');
  const ogp=attr(new URL('ogp.png',base).href), canonical=attr(base.href);
  if (!html.includes('content="./ogp.png"') || !html.includes('<!-- PAGES_CANONICAL -->'))
    throw new Error('Missing OGP markers in index.html');
  html=html.replaceAll('content="./ogp.png"',`content="${ogp}"`)
    .replace('<!-- PAGES_CANONICAL -->',`<meta property="og:url" content="${canonical}">\n<link rel="canonical" href="${canonical}">`);
  await writeFile(indexPath,html);
  // Same game without link-card metadata, linked from score posts so X lets players attach the result image.
  const play=(await readFile(join(source,'index.html'),'utf8'))
    .replace(/^<meta (?:property="og:|name="twitter:)[^>]*>\n/gm,'')
    .replace('<!-- PAGES_CANONICAL -->','<meta name="robots" content="noindex">');
  if (/og:|twitter:/.test(play)) throw new Error('Link card metadata left in play.html');
  await writeFile(join(output,'play.html'),play);
  await writeFile(join(output,'.nojekyll'),'');
  return base.href;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const output=join(root,'_site');
  const baseUrl=process.env.BASE_URL;
  pagesBase(baseUrl); // Validate before removing an old generated directory.
  await rm(output,{recursive:true,force:true});
  console.log('Pages prepared:',await preparePages({baseUrl,source:join(root,'dist'),output}));
}
