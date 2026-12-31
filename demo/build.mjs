import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { madeUp } from "./records.mjs";
import { localDay } from "../crm/shared/views.js";
import { resolve } from "node:path";
const dir="demo/dist";
mkdirSync(dir,{recursive:true});
const m=await madeUp(localDay(new Date(),"America/New_York"));
const file=m.file({made_up:true});
writeFileSync(dir+"/sample.json",JSON.stringify(file));
console.log(Object.fromEntries(Object.entries(file.tables).map(([k,v])=>[k,v.length])));
// Use the shipped offline entry and stylesheet. Substitute only its fictional dataset.
const js=await build({entryPoints:["crm/web/preview.js"],write:false,format:"esm",bundle:true,minify:true,target:"es2022",charset:"utf8",
  plugins:[{name:"fictional-records",setup(b){b.onResolve({filter:/made-up\.js$/},args=>args.importer.endsWith("preview.js")?{path:resolve("demo/records.mjs")}:undefined)}}]});
const preview=readFileSync("crm/dist/preview.html","utf8");
const html=preview.replace(/<script type="module">[\s\S]*<\/script>/,()=>'<script type="module">'+js.outputFiles[0].text.replaceAll("</script","<\\/script")+"</script>");
writeFileSync(dir+"/JonahOS-Capital-Demo.html",html);
