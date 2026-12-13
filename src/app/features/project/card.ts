import { offlineTools } from "./offline-tools";
import type { Tool } from "../../shared/models/project-tools";
import { LearnerGrowthProjectPart, parseLearnerGrowth } from "../../shared/models/learner-growth";
import { parseLearnerProfileCard, type LearnerProfileCardRecord as Card } from "../../shared/models/learner-records";

export const colors={forest:"#286b56",ocean:"#35658f",plum:"#79527e",sunset:"#a65d32"};

export function openCard(raw:string|null){
  const value=raw===null?{}:JSON.parse(raw);
  if(!value || typeof value!=="object" || Array.isArray(value)) throw new Error("Invalid card");
  const card=parseLearnerProfileCard(value);
  for(const key of ["name","role","about","image","color"] as const){
    if(value[key]!==undefined && value[key]!==card[key]) throw new Error("Unsupported card");
  }
  return card;
}

export function complete(card:Card){
  return [card.name,card.role,card.about].every(field=>field.trim().length>0);
}

export interface ProjectExport {
  data: unknown;
  personal: boolean;
  tools?: readonly Tool[];
  snippets?: readonly LearnerGrowthProjectPart[];
}

export async function projectArchive(html: string, parts: readonly LearnerGrowthProjectPart[]) {
  const zip = new (await import("jszip")).default();
  zip.file("index.html", html);
  // Keep learner-authored code inert. Neither filenames nor paths come from the record.
  parts.filter(part => part.code.trim()).forEach((part, index) => {
    zip.file("snippets/" + String(index + 1).padStart(3, "0") + ".txt", part.label + "\n\n" + part.code);
  });
  return zip;
}

export function exportCard(input:Card,english:boolean, project?: ProjectExport){

  const card=parseLearnerProfileCard(input);
  const safe=(value:string)=>value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  let sections = "";
  let policy = "";
  if (project) {
    const parsed = parseLearnerGrowth({ projectData: project.data });
    if (!parsed.ok) throw new Error("Invalid project");
    const { pageSection, gallery, todos, note } = parsed.value.projectData;
    if (pageSection.title || pageSection.description) {
      sections += `<section><h2 dir="auto">${safe(pageSection.title)}</h2><p dir="auto">${safe(pageSection.description)}</p></section>`;
    }
    for (const photo of gallery) {
      sections += `<figure><img src="${photo.src}" alt="${safe(photo.alt).replaceAll('"',"&quot;")}"><figcaption dir="auto">${safe(photo.caption)}</figcaption></figure>`;
    }
    const tools = project.tools ?? [];
    const tasks = project.personal ? todos.map(item => '<li dir="auto">' + safe(item) + '</li>').join("") : "";
    const memo = project.personal ? safe(note) : "";
    if (tasks && !tools.includes("todos")) sections += `<h2>${english ? "Tasks" : "المهام"}</h2><ul>${tasks}</ul>`;
    if (memo && !tools.includes("note")) sections += `<h2>${english ? "Notes" : "الملاحظات"}</h2><p dir="auto">${memo}</p>`;
    const offline = offlineTools(tools, english, tasks, memo);
    sections += offline.markup;
    policy = offline.policy;
  }
  const image=card.image?'<img alt="" src="'+card.image+'">':"";
  return `<!doctype html><html lang="${english?"en":"ar"}" dir="${english?"ltr":"rtl"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; ${policy}">
<title>${safe(card.name)}</title>
<style>body{margin:0;background:#eff4f2;font:1.1rem/1.7 system-ui;color:#16312d}
main{box-sizing:border-box;width:min(92%,32rem);margin:10vh auto;background:white;padding:2rem;
border-radius:1rem;border-top:8px solid ${colors[card.color]};overflow-wrap:anywhere}
img{width:6rem;height:6rem;border-radius:50%;object-fit:cover}strong{color:${colors[card.color]}}p{white-space:pre-wrap}figure{margin:1rem 0}figure img{width:100%;height:auto;border-radius:.5rem}form,aside{margin-top:1rem;padding:1rem;border-radius:.8rem;background:#eff4f2}form h2{margin:0 0 .6rem;font-size:1.25rem}
input,textarea,button{box-sizing:border-box;padding:.5rem;font:inherit;border:1px solid #82968d;border-radius:.5rem;max-width:100%;margin-block:.3rem}
input,textarea,output{display:block;width:100%;white-space:pre-wrap}button{cursor:pointer;background:${colors[card.color]};color:white}
ul{padding-inline-start:1.3rem}@media(max-width:420px){main{padding:1rem;margin:1rem auto}}</style></head>
<body><main>${image}<h1 dir="auto">${safe(card.name)}</h1><strong dir="auto">${safe(card.role)}</strong><p dir="auto">${safe(card.about)}</p>${sections}</main></body></html>`;
}

export async function cardPhoto(file: File, gallery = false): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error("Unsupported photo");
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, (gallery ? 360 : 480) / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of gallery ? [0.7, 0.48] : [0.78, 0.52]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.startsWith("data:image/jpeg;base64,") && data.length <= (gallery ? 80000 : 349999)) return data;
    }
    throw new Error("Photo too large");
  } finally {
    image.close();
  }
}
