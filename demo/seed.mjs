import { madeUp } from "./records.mjs";
import { ORDER } from "../crm/shared/model.js";
// Only call the Worker in the supplied disposable Miniflare instance. No external URL is accepted.
export async function seed(mf, key, today) {
  const site="https://crm.example";
  const file=(await madeUp(today)).file({made_up:true});
  const res=await mf.dispatchFetch(site+"/signin",{method:"POST",redirect:"manual",headers:{Origin:site},body:new URLSearchParams({key})});
  const Cookie=res.headers.get("set-cookie")?.split(";")[0];
  if(!Cookie) throw Error("Local sign-in failed");
  const home=await mf.dispatchFetch(site+"/",{headers:{Cookie}});
  if(!home.ok) throw Error("Demo initialization failed");
  await home.text();
  async function restore(body) {
    const r=await mf.dispatchFetch(site+"/api/restore",{method:"POST",headers:{Origin:site,Cookie,"X-CRM":"1","Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!r.ok) throw Error("Demo restore failed for "+(body.type??body.step)+": "+await r.text());
    return r.json();
  }
  const keys=["seq","request","at","who","reason","summary","undoes","undone"];
  await restore({step:"begin",made_up:true});
  const parts=[["changes",file.changes.map(c=>keys.map(k=>c[k]??null))], ...ORDER.map(t=>[t,file.tables[t]]),["revisions",file.revisions]];
  for(const [type,rows] of parts) for(let i=0;i<rows.length;i+=150) await restore({step:"rows",type,rows:rows.slice(i,i+150)});
  await restore({step:"finish"});
  return {file,Cookie};
}
