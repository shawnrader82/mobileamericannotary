import CleanCSS from "./node_modules/clean-css/index.js";
import { minify } from "./node_modules/terser/main.js";
import fs from "fs";
const cc = new CleanCSS({ level: 1 });
const css = fs.readFileSync("../assets/css/services/document-recording/research-order-form.css", "utf8");
fs.writeFileSync("../assets/css/services/document-recording/research-order-form.v2.min.css", cc.minify(css).styles);
const out = await minify(fs.readFileSync("../assets/js/research-order-form.js", "utf8"), { compress: true, mangle: true });
if (out.error) throw out.error;
fs.writeFileSync("../assets/js/research-order-form.v2.min.js", out.code);
console.log("minified ok",
  fs.statSync("../assets/js/research-order-form.v2.min.js").size,
  fs.statSync("../assets/css/services/document-recording/research-order-form.v2.min.css").size);
