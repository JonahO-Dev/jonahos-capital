import { performance } from "node:perf_hooks";
import { randomBytes } from "node:crypto";
import { start } from "../tests/runtime.mjs";
import { seed } from "../demo/seed.mjs";
import { localDay } from "../crm/shared/views.js";
import { SCHEMA } from "../crm/shared/model.js";
const key=randomBytes(32).toString("hex");
const {mf}=await start({key,empty:true,caller:false});
try {
  const {Cookie,file}=await seed(mf,key,localDay(new Date(),"America/New_York"));
  const target="https://crm.example/api/load?v="+SCHEMA;
  const results={people:file.tables.person.length, applications:file.tables.application.length};
  let etag;
  for (const kind of ["load","unchanged"]) {
    const ms=[];
    for(let i=0;i<33;i++){
      const t=performance.now();
      const resp=await mf.dispatchFetch(target,{headers:{Cookie,...(kind==="unchanged"?{"If-None-Match":etag}:{})}});
      const size=(await resp.arrayBuffer()).byteLength;
      if(resp.status!==(kind==="load"?200:304))throw Error("Unexpected "+resp.status);
      if(kind==="load"){etag=resp.headers.get("etag");results.bytes=size;}
      if(i>=3)ms.push(performance.now()-t);
    }
    ms.sort((a,b)=>a-b);
    results[kind]={n:ms.length,median_ms:+((ms[14]+ms[15])/2).toFixed(2),p95_ms:+ms[28].toFixed(2)};
  }
  console.log(JSON.stringify(results));
}finally{await mf.dispose()}
