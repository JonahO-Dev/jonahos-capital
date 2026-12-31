import { randomBytes } from "node:crypto";
import { start } from "../tests/runtime.mjs";
import { localDay } from "../crm/shared/views.js";
import { seed } from "./seed.mjs";
process.env.CLOUDFLARE_CF_FETCH_ENABLED="false";
const key=randomBytes(32).toString("hex");
const {mf}=await start({key,port:8799,empty:true,caller:false});
try {
  const {file}=await seed(mf,key,localDay(new Date(),"America/New_York"));
  console.log("Fictional demo · "+file.tables.person.length+" contacts · https://localhost:8799");
  console.log("Temporary local owner key (keep private):",key);
  console.log("Ctrl+C closes the disposable database.");
  for(const sig of ["SIGINT","SIGTERM"]) process.once(sig,async()=>{await mf.dispose();process.exit(0);});
} catch(error) {await mf.dispose();throw error;}
