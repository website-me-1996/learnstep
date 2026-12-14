import {it,expect,vi} from "vitest";
import type {WebContainer} from "@webcontainer/api";
import {buildCourse} from "./course-build";

const files={"package.json":"{}","src/main.ts":"export {}"};
function container(exit=0,html="<html></html>"){
  const spawn=vi.fn(async()=>({exit:Promise.resolve(exit),output:new ReadableStream({start(c){c.close();}})}));
  const teardown=vi.fn();
  const fs={mkdir:vi.fn(),writeFile:vi.fn(),readFile:vi.fn(async()=>html)};
  const boot=vi.fn(async()=>({spawn,teardown,fs}) as unknown as WebContainer);
  return {boot,teardown,spawn,fs};
}
it("only awards build evidence after install, build and output validation",async()=>{
  const vm=container();
  await buildCourse(files,files,new AbortController().signal,vi.fn(),vm.boot);
  expect(vm.spawn.mock.calls).toEqual([["npm",["install","--ignore-scripts","--no-audit","--no-fund"]],["npm",["run","build"]]]);
  expect(vm.fs.readFile).toHaveBeenCalledWith("dist/cinema/browser/index.html","utf-8");
  expect(vm.teardown).toHaveBeenCalledOnce();
});
it("rejects changed package scripts before boot and fails closed on errors",async()=>{
  const vm=container();
  await expect(buildCourse({...files,"package.json":"changed"},files,new AbortController().signal,vi.fn(),vm.boot)).rejects.toThrow("config");
  expect(vm.boot).not.toHaveBeenCalled();
  for(const runner of [container(1),container(0,"")]){
    await expect(buildCourse(files,files,new AbortController().signal,vi.fn(),runner.boot)).rejects.toThrow();
    expect(runner.teardown).toHaveBeenCalledOnce();
  }
});
it("cancels a pending build and releases its container",async()=>{
  const vm=container();
  const controller=new AbortController();
  const result=buildCourse(files,files,controller.signal,vi.fn(),vm.boot);
  controller.abort();
  await expect(result).rejects.toThrow("cancelled");
  expect(vm.teardown).toHaveBeenCalledOnce();
});

it("bounds startup time and tears down a late container without running commands",async()=>{
  vi.useFakeTimers();
  try{
    const vm=container();
    let finish!:(instance:WebContainer)=>void;
    const boot=()=>new Promise<WebContainer>(resolve=>{finish=resolve;});
    const run=buildCourse(files,files,new AbortController().signal,vi.fn(),boot);
    const failed=expect(run).rejects.toThrow("boot_timeout");
    await vi.advanceTimersByTimeAsync(15000);
    await failed;
    finish(await vm.boot());
    await Promise.resolve();
    expect(vm.teardown).toHaveBeenCalledOnce();
    expect(vm.spawn).not.toHaveBeenCalled();
  }finally{vi.useRealTimers();}
});

// Teardown does not guarantee an already pending operation settles immediately.
it("does not start a build after a timed-out installation eventually resolves",async()=>{
  vi.useFakeTimers();
  try {
    const vm=container();
    let finish!:(exit:number)=>void;
    vm.spawn.mockImplementationOnce(async()=>({
      exit:new Promise<number>(resolve=>{finish=resolve;}),
      output:new ReadableStream({start(c){c.close();}})
    }));
    const run=buildCourse(files,files,new AbortController().signal,vi.fn(),vm.boot);
    const failed=expect(run).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(0);
    expect(vm.spawn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(180000);
    await failed;
    finish(0);
    await vi.advanceTimersByTimeAsync(0);
    expect(vm.spawn).toHaveBeenCalledTimes(1);
    expect(vm.fs.readFile).not.toHaveBeenCalled();
    expect(vm.teardown).toHaveBeenCalledOnce();
  } finally {vi.useRealTimers();}
});
