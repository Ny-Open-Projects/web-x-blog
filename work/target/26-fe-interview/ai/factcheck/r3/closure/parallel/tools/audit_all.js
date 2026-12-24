const fs=require('fs'),path=require('path');
const esbuild=require('/Users/Wang/Code/github/web-x-blog/ai/scripts/fe26tools/node_modules/esbuild');
const ROOT='/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview';
const loaderMap={js:'js',javascript:'js',mjs:'js',cjs:'js',jsx:'jsx',ts:'ts',tsx:'tsx'};
let cards=0,blocks=0,fails=[];
function walk(d){ for(const e of fs.readdirSync(d,{withFileTypes:true})){ const p=path.join(d,e.name); if(e.isDirectory()){ if(e.name==='ai'||e.name==='_archive-20261123'||e.name==='_prep'||e.name.startsWith('.')) continue; walk(p);} else if(e.name.endsWith('.md') && /^[A-Z]+\d?-\d{3}-/.test(e.name)){ cards++; const src=fs.readFileSync(p,'utf8'); const re=/^```(\w*)[^\n]*\n([\s\S]*?)^```/gm; let m; while((m=re.exec(src))){ const l=(m[1]||'').toLowerCase(); if(!loaderMap[l]) continue; blocks++; try{ esbuild.transformSync(m[2],{loader:loaderMap[l],format:'esm',target:'es2020'});}catch(e){ const err=(e.errors&&e.errors[0])||{}; if(/Top-level await/.test(err.text||'')) continue; fails.push([path.relative(ROOT,p),l,err.text]);} } } } }
walk(ROOT);
console.log('cards',cards,'blocks',blocks,'fails',fails.length);
fails.forEach(f=>console.log(f.join('\t')));
