// Generate an isolated, ignored Wrangler config. No network or deployment.
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const root=fileURLToPath(new URL("../",import.meta.url));
export function stagingConfig(template,production,id,origin,enableLogin=false){
  if(typeof enableLogin!=="boolean")throw Error("Explicit boolean activation required");
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  if(!uuid.test(id)||production.d1_databases.some(db=>db.database_id.toLowerCase()===id.toLowerCase()))throw Error("Use a separate staging D1 UUID, never production");
  const url=new URL(origin);
  if(url.origin!==origin||url.protocol!=="https:"||!/^learnstep-staging\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname))throw Error("Use the exact HTTPS learnstep-staging workers.dev origin");
  if(template.name!=="learnstep-staging"||template.routes||template.route||template.env||template.account_id)throw Error("Unexpected staging template");
  return {...template,workers_dev:true,preview_urls:false,d1_databases:[{binding:"LEARNERS_DB",database_name:"learnstep-learners-staging",database_id:id,migrations_dir:"migrations/learners"}],vars:{ACCOUNT_ORIGIN:origin,ACCOUNT_D1_ENABLED:enableLogin?"true":"false"},...(enableLogin?{secrets:{required:["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","ACCOUNT_SESSION_SECRET"]}}:{})};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [id,origin]=process.argv.slice(2);
  const load=name=>JSON.parse(readFileSync(resolve(root,name),"utf8"));
  const config=stagingConfig(load("wrangler.staging.json"),load("wrangler.json"),id,origin);
  writeFileSync(resolve(root,"wrangler.staging.local.json"),JSON.stringify(config,null,2)+"\n",{flag:"wx"});
  console.log("Generated wrangler.staging.local.json; account login disabled until explicit activation.");
}
