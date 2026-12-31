// Run each independently so a failed assertion cannot mask untested suites.
import { spawnSync } from "node:child_process";
import { existsSync,readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const env={...process.env, NODE_OPTIONS:[process.env.NODE_OPTIONS,"--dns-result-order=ipv4first"].filter(Boolean).join(" "), RELEASE:"1", CLOUDFLARE_CF_FETCH_ENABLED:"false"};
delete env.LIVE;
const failures=[];
function run(label,cmd,args,cwd=".") {
  const r=spawnSync(cmd,args,{cwd,env,stdio:label.endsWith(".py")?"pipe":"inherit",encoding:"utf8",timeout:900000});
  if(r.stdout)process.stdout.write(r.stdout);
  if(r.stderr)process.stderr.write(r.stderr);
  const printedFailure=label.endsWith(".py")&&/(^|\n) *FAIL\b|(?:failed|problems) [1-9]\d*/i.test(r.stdout??"");
  console.log(label, r.status===0&&!printedFailure?"completed":"failed");
  if(r.status!==0||printedFailure) failures.push(label);
}
for(const row of readFileSync("release/SHA256.txt","utf8").trim().split("\n")) {
  const [digest,path]=row.trim().split(/\s+/);
  for(const base of ["release","crm/dist"]) {
    if(!existsSync(base+"/"+path)||createHash("sha256").update(readFileSync(base+"/"+path)).digest("hex")!==digest)failures.push(base+"/"+path);
  }
}
const scripts=["server","findings","review","truth","audit","queue","sheet","mail","prep","keep","stress","assistants","capital","release-guards"];
for(const name of scripts)run(name,process.execPath,["tests/"+name+".mjs"]);
run("names",process.execPath,["scripts/unknown.mjs"]);
run("connector",process.execPath,["tests/verify.mjs"],"jonahos-test");
if(process.argv.includes("--browser"))for(const name of ["site","protection","actions","forms","network","auto","prep","keep","contrast"])run(name+".py",process.env.PYTHON||"python3",["tests/"+name+".py"]);
console.log("Private connector upgrade test excluded. The running bridge is not distributed.");
if(failures.length){console.error("Failed checks",failures);process.exitCode=1;}
