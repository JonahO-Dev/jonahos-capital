// Extra checks for the distribution. Use only a new local D1 database.
import { strict as assert } from "node:assert";
import { randomBytes,randomUUID } from "node:crypto";
import { start } from "./runtime.mjs";
import { seed } from "../demo/seed.mjs";
import { localDay } from "../crm/shared/views.js";
import { SCHEMA,columns } from "../crm/shared/model.js";
import { madeUp } from "../demo/records.mjs";
import { memory } from "../crm/shared/memory.js";
const key=randomBytes(32).toString("hex"), today=localDay(new Date(),"America/New_York");
const {mf,db}=await start({key,empty:true,caller:false});
try {
  const origin="https://crm.example";
  assert.equal((await mf.dispatchFetch(origin+"/api/load")).status,401);
  const {file,Cookie}=await seed(mf,key,today);
  const call=(path,body)=>mf.dispatchFetch(origin+"/api/"+path,{
    headers:{Origin:origin,Cookie,"X-CRM":"1","Content-Type":"application/json"},
    ...(body===undefined?{}:{method:"POST",body:JSON.stringify(body)})
  });
  assert.equal(file.format,SCHEMA);
  assert.ok(file.made_up);
  assert.equal((await db.prepare("PRAGMA foreign_key_check").all()).results.length,0);
  const data=memory(structuredClone(file)).rows();
  assert.deepEqual([data.person.length,data.firm.length,data.application.length],[49,21,21]);
  for(const c of data.contact.filter(c=>c.kind==="email"))assert.match(c.value,/@example\.(com|org|net)$/);
  const friend=data.person.find(p=>p.name==="Elia Fern");
  assert.ok(friend && !friend.firm);
  assert.equal(data.keep.find(k=>k.person===friend.id).circle,"friend");
  assert.equal(data.meeting_person.filter(w=>w.person===friend.id).length,2);
  assert.ok(data.promise.some(p=>p.person===friend.id&&p.state==="open"));
  const check=async()=>db.prepare("SELECT count(*) FROM applications").first("count(*)");
  const count=await check();
  const request=randomUUID(),changes=[{do:"add",type:"note",set:{person:friend.id,body:"Bring the linocuts",day:today,kind:"personal"}}];
  const payload={request,day:today,changes};
  const result=await (await call("commit",payload)).json();
  assert.ok(result.seq);
  assert.equal((await (await call("commit",payload)).json()).repeated,true);
  assert.equal(await check(),count);
  const undone=await call("commit",{request:randomUUID(),day:today,undo:result.seq});
  assert.equal(undone.status,200);
  assert.equal(await check(),count);
  assert.equal(await db.prepare("SELECT count(*) FROM notes WHERE body=? AND archived=0").bind("Bring the linocuts").first("count(*)"),0);
  const status=await call("load?v="+SCHEMA);
  assert.equal(status.status,200);
  const tables=(await status.json()).tables;
  assert.equal(tables.person.find(p=>p[0]===friend.id)[columns("person").indexOf("firm")],null);
  const home=await mf.dispatchFetch(origin+"/",{headers:{Cookie}});
  assert.match(await home.text(),/JonahOS Capital/);
  const sign=await mf.dispatchFetch(origin+"/");
  assert.doesNotMatch(await sign.text(),/Elia Fern/);
  for(const day of ["2026-01-01","2028-02-29","2029-12-31"]){
    const m=await madeUp(day);
    assert.equal(m.rows().person.length,49);
  }
  console.log("PASS Capital demo, access, data integrity, contact-only note, replay, undo and date boundaries");
} finally {await mf.dispose()}
