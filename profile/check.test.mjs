import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SaxesParser } from 'saxes';
const read=p=>fs.readFileSync(p,'utf8');
const md=read('README.md');
const cfg=JSON.parse(read('profile/config.json'));
const files=[...md.matchAll(/(?:srcset|src)="(profile\/cards\/[^"]+\.svg)(?:\?v=[a-f0-9]+)?"/g)].map(m=>m[1]);
test('Both visible timelines match the dates, headings and text in config',()=>{
  for (const theme of ['dark','light']) {
    const svg=read('profile/cards/about-'+theme+'.svg');
    const visible=[...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(m=>m[1]);
    let pos=-1;
    for(const {date,title,lines} of cfg.about) {
      assert.ok(md.includes(date+' — '+title));
      for (const text of [date,title,...lines]) {
        const index=visible.indexOf(text,pos+1);
        assert.ok(index>pos,theme+' missing '+text);
        pos=index;
      }
      assert.ok(lines.every(line=>line.length<=72),'Timeline text too long');
    }
  }
});
test('README has matching theme pairs, alt text and links',()=>{
  assert.equal(new Set(files).size,2*(8+cfg.projects.length+cfg.links.length));
  assert.equal((md.match(/alt="[^"]+"/g)||[]).length,files.length/2);
  for (const url of [cfg.website,...cfg.projects.map(p=>p.url),...cfg.links.map(a=>a[2])]) assert.ok(md.includes(url));
  for (const f of files.filter(f=>f.endsWith('-light.svg'))) assert.ok(files.includes(f.replace('-light','-dark')));
});
test('Well-formed standalone SVGs with a static state',()=>{
  for (const f of files){
    const s=read(f);
    new SaxesParser({xmlns:true}).write(s).close();
    assert.match(s,/prefers-reduced-motion:no-preference/);
    assert.match(s,/data:font\/woff2;base64,/);
    assert.doesNotMatch(s,/<script|<foreignObject|url\(http/i, f);
    assert.doesNotMatch(s.replace(/base64,[\w+/=]+/g,''),/\b(NaN|undefined|Infinity)\b/, f);
    if (process.env.GITHUB_ACTIONS) assert.doesNotMatch(s,/Örnek veri/);
  }
});
test('Real numbers and consecutive days', {skip:!fs.existsSync('profile/data/github.json')},()=>{
  const d=JSON.parse(read('profile/data/github.json'));
  for(const k of ['commits','prs','issues','repos','stars','followers']) assert.ok(Number.isInteger(d[k])&&d[k]>=0);
  assert.ok(d.days.length>=360&&d.days.length<=372);
  for(const [i,[date,count]] of d.days.entries()){
    assert.ok(Number.isInteger(count)&&count>=0);
    if(i) assert.equal(Date.parse(date)-Date.parse(d.days[i-1][0]),86400000);
  }
});
