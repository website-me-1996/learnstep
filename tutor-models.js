export const tutorModels = {
  light: {
    name: "SmolLM2 · 135M",
    repository: "onnx-community/SmolLM2-135M-Instruct-ONNX",
    revision: "b8a5c0f183b78c55955a5364f610c36668b5e681",
    megabytes: 160
  },
  balanced: {
    name: "Qwen2.5 · 0.5B",
    repository: "onnx-community/Qwen2.5-0.5B-Instruct",
    revision: "22942cb7d7ba4cc81bb4673549ca4d4614469b5e",
    megabytes: 525
  }
};

// Browser memory is approximate and can be missing. Never start a download based on it.
export function recommendTutor(device, freeBytes) {
  if (device.connection?.saveData || !(device.deviceMemory >= 8) ||
      !(device.hardwareConcurrency >= 6) || freeBytes < 1_100_000_000) return "light";
  return "balanced";
}

// Keep the verified packaged profiles separate from experimental Hub downloads.
export const localTutorProfiles=Object.freeze({
 light:Object.freeze({...tutorModels.light,dtype:"q8",roleAr:"تلميحات خفيفة ومساعدة سريعة",roleEn:"Light hints and quick help"}),
 balanced:Object.freeze({...tutorModels.balanced,dtype:"q8",roleAr:"شرح الأخطاء والتخصيص اليومي",roleEn:"Error explanations and everyday personalization"}),
 advanced:Object.freeze({
  name:"Qwen2.5 · 1.5B (Q4)",repository:"onnx-community/Qwen2.5-1.5B-Instruct",
  revision:"f6b862994338db1eed27bf59497abead7ea39caa",megabytes:1800,dtype:"q4",
  roleAr:"شرح الأخطاء المعقدة والتوضيح المتقدم ومراجعة خطة الأسبوع (تجريبي)",
  roleEn:"Complex error explanations, deeper clarification and weekly plan review (experimental)"
 })
});
// Release hold: retain the model metadata and future implementation, but
// never permit advanced downloads/inference until independent QA is approved.
export const ADVANCED_TUTOR_RELEASED=false;
export function advancedTutorAvailable(origin){
 if(!ADVANCED_TUTOR_RELEASED)return false;
 try{
  const url=new URL(origin);
  return url.origin==="https://learnstep-staging.ahmed-esssam-ashour.workers.dev"||
   ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
 }catch{return false;}
}
export function advancedTutorResourceIssue(device,freeBytes){
 if(device?.connection?.saveData)return "save_data";
 if(Number.isFinite(device?.deviceMemory)&&device.deviceMemory<8)return "memory";
 if(Number.isFinite(device?.hardwareConcurrency)&&device.hardwareConcurrency<4)return "cpu";
 if(Number.isFinite(freeBytes)&&freeBytes<3_000_000_000)return "storage";
 return null;
}
export function tutorRoleAllows(profile,assessment){
 if(profile!=="advanced")return true;
 if(!ADVANCED_TUTOR_RELEASED)return false;
 return ["error","detail","explain","weekly"].includes(assessment?.purpose)||
  (assessment?.purpose==="hint"&&assessment.stage===2);
}
