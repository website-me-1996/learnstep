// A trusted browser-build manifest for the authored Cinema Angular 22 course.
// Keep the learner's original files and ZIP unchanged. Never install dependencies
// or execute scripts from an edited/imported package.json.
export const installArgs=["install","--ignore-scripts","--no-audit","--no-fund","--no-progress","--legacy-peer-deps"];
export const compileArgs=["run","build","--","--configuration","production"];
export function browserBuildManifest(source:string):string {
  const authored=JSON.parse(source);
  if(authored.name!=="khotwa-cinema-booking"||authored.scripts?.build!=="ng build")throw Error("config");
  const dependencies={
    "@angular/common":"22.3.3","@angular/compiler":"22.3.3","@angular/core":"22.3.3",
    "@angular/forms":"22.3.3","@angular/platform-browser":"22.3.3","@angular/router":"22.3.3",
    "rxjs":"7.8.2","tslib":"2.8.1","zone.js":"0.15.1"
  };
  const devDependencies={
    "@angular/build":"22.3.1","@angular/cli":"22.3.1","@angular/compiler-cli":"22.3.3",
    "@types/node":"26.6.11","jsdom":"31.0.0","typescript":"6.0.3","vitest":"5.1.2","vite":"7.3.7"
  };
  // Explicit direct peer packages avoid the npm Arborist edgesOut failure
  // observed with floating versions. The actual compiler remains the judge.
  return JSON.stringify({name:authored.name,version:authored.version,private:true,
    scripts:{build:"ng build"},dependencies,devDependencies},null,2)+"\n";
}
