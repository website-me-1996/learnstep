// Local integration fixture ONLY. Never deploy this Worker.
import {accountD1Snapshot} from "../../../account-d1-storage.js";
export default {fetch(request,env){
  const url=new URL(request.url);
  if(url.hostname!=="127.0.0.1"||url.port!=="8796")return new Response("local only",{status:403});
  const match=/^\/fixture\/([AB])$/.exec(url.pathname);
  if(!match)return new Response("not found",{status:404});
  return accountD1Snapshot(request,env.LEARNERS_DB,match[1].repeat(43));
}};
