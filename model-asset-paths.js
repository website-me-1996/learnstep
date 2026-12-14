import {tutorModels} from "./tutor-models.js";
export const stagingModelOrigin="https://learnstep-staging.ahmed-esssam-ashour.workers.dev";
export const productionModelOrigin="https://learn-step.dev";
export function isPublishedModelOrigin(origin){return origin===stagingModelOrigin||origin===productionModelOrigin;}
export const modelAssetPrefix="/api/model-assets/v1/";
export const modelChunkBytes=8*1024*1024;
const metadata=new Set(["config.json","tokenizer_config.json","tokenizer.json","generation_config.json","special_tokens_map.json","added_tokens.json","vocab.json","merges.txt","chat_template.jinja","quantize_config.json"]);
const weights=new Set(["onnx/model_quantized.onnx","onnx/model_int8.onnx","onnx/model_q8.onnx"]);
export function assetInfo(profile,file){
 if(!Object.hasOwn(tutorModels,profile)||!(metadata.has(file)||weights.has(file)))return null;
 const model=tutorModels[profile];
 return {profile,file,revision:model.revision,binary:weights.has(file),
  url:"https://huggingface.co/"+model.repository+"/resolve/"+model.revision+"/"+file,
  path:modelAssetPrefix+profile+"/"+model.revision+"/"+file,
  limit:weights.has(file)?600*1024*1024:16*1024*1024};
}
export function hubAsset(input){
 let url;try{url=new URL(typeof input==="string"||input instanceof URL?input:input.url);}catch{return null;}
 if(url.origin!=="https://huggingface.co"||url.username||url.password||url.search||url.hash)return null;
 for(const [profile,model] of Object.entries(tutorModels)){
  const prefix="/"+model.repository+"/resolve/";
  if(!url.pathname.startsWith(prefix))continue;
  const rest=url.pathname.slice(prefix.length),i=rest.indexOf("/");
  if(i<0||!["main",model.revision].includes(rest.slice(0,i)))return null;
  return assetInfo(profile,rest.slice(i+1));
 }
 return null;
}
export function routeAsset(url){
 if(!isPublishedModelOrigin(url.origin)||url.search||!url.pathname.startsWith(modelAssetPrefix))return null;
 const [profile,revision,...file]=url.pathname.slice(modelAssetPrefix.length).split("/");
 const info=assetInfo(profile,file.join("/"));
 return info&&info.revision===revision&&info.path===url.pathname?info:null;
}

// Both pinned q8 artifacts are packaged from verified Hub LFS entries.
export const publishedQwenBytes=512096557;
export function publishedWeightRoot(info){
 if(!Object.hasOwn(tutorModels,info.profile)||info.file!=="onnx/model_quantized.onnx"||info.revision!==tutorModels[info.profile].revision)return null;
 return "/model-weights/"+info.profile+"/"+info.revision;
}
export function publishedPartName(index){return "part-"+String(index).padStart(3,"0")+".bin";}
export function validPublishedManifest(value,info){
 const total=value?.bytes;
 const sizeOk=info.profile==="balanced"?total===publishedQwenBytes:Number.isSafeInteger(total)&&total>0&&total<=200*1024*1024;
 return !!publishedWeightRoot(info)&&sizeOk&&value?.version===1&&value.revision===info.revision&&
  value.chunkBytes===modelChunkBytes&&/^[a-f0-9]{64}$/.test(value.sha256)&&Array.isArray(value.parts)&&
  value.parts.length===Math.ceil(total/modelChunkBytes)&&value.parts.every((p,i)=>p&&
   p.name===publishedPartName(i)&&p.bytes===Math.min(modelChunkBytes,total-i*modelChunkBytes)&&
   /^[a-f0-9]{64}$/.test(p.sha256));
}

// Metadata is pinned to the same revision as the published balanced weights.
export const publishedMetadataFiles=["config.json","tokenizer_config.json","tokenizer.json","generation_config.json"];
export function publishedMetadataPath(info){
 return Object.hasOwn(tutorModels,info.profile)&&info.revision===tutorModels[info.profile].revision&&publishedMetadataFiles.includes(info.file)
  ? "/model-weights/"+info.profile+"/"+info.revision+"/metadata/"+info.file:null;
}
