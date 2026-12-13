import * as loader from "node:module";
import { load } from "./css-loader.mjs";

if (loader.registerHooks) loader.registerHooks({ load });
else loader.register("./css-loader.mjs", import.meta.url); // Node 20 production baseline
