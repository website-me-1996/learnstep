import { expect, it } from "vitest";
import { practiceLabs, practiceTracks, practiceTopics, practiceLevels } from "./engine/practice-catalog";
import { buildSteps } from "../lessons/web/engine/guided-web-steps";
import { buildFiles, makeBuildPage } from "../lessons/web/engine/guided-web-engine";
import { checkpoint } from "./catalog.component";
import { restoreProject } from "./build-page.component";

it("covers every exercise and valid level and topic in each track",()=>{
  expect(practiceLabs.length).toBe(350);
  expect(new Set(practiceLabs.map(lab=>lab.id)).size).toBe(350);
  for(const track of Object.keys(practiceTracks)){
    const rows=practiceLabs.filter(lab=>lab.track===track);
    expect(rows.length).toBe(70);
    for(const row of rows){
      expect(practiceTopics[row.topic]).toHaveLength(2);
      expect(practiceLevels[row.level]).toHaveLength(2);
      expect(checkpoint(row,null)).toMatchObject({count:0,done:false,started:false});
    }
  }
});

it("rejects forged completion and restores only the matching draft and cursor",()=>{
  const lab=practiceLabs.find(item=>item.href)!;
  const raw=JSON.stringify({answers:[true,"bad"],pending:"container",draft:"<main",cursor:100});
  expect(checkpoint(lab,raw)).toEqual({count:1,total:17,done:false,started:true});
  expect(restoreProject(raw)).toMatchObject({cursor:1,draft:"<main",answers:[true]});
  expect(restoreProject(JSON.stringify({answers:[true],pending:"other",draft:"wrong"})).draft).toBeNull();
  expect(()=>restoreProject("[]")).toThrow();
  expect(()=>checkpoint(lab,"{")).toThrow();
});

it("counts all 17 steps only after interaction and exports without the preview listener",()=>{
  const answers=buildSteps.map(s=>s.example?.[1]??(s.id==="adjust"?"padding: 12px;":true));
  const lab=practiceLabs.find(item=>item.href)!;
  expect(checkpoint(lab,JSON.stringify({answers:answers.slice(0,-1)})).done).toBe(false);
  const restored=restoreProject(JSON.stringify({answers}));
  expect(restored.cursor).toBe(17);
  expect(checkpoint(lab,JSON.stringify(restored)).done).toBe(true);
  const files=buildFiles(restored.answers);
  expect(files.css).toContain("padding: 12px");
  const page=makeBuildPage(files,{lang:"en",title:"Invite"});
  expect(page).toContain("Main hall");
  expect(page).not.toContain("postMessage");
});
