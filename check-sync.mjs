// Verifies that the copies of app.js and login.js inside index.html match the files.
// Run: node scripts/check-sync.mjs   (exit code 1 = out of sync, fix by re-inlining)
import fs from "fs";
const root = new URL("..", import.meta.url).pathname;
const html = fs.readFileSync(root + "index.html", "utf8");
const app = fs.readFileSync(root + "app.js", "utf8").replace(/<\/script>/g, "<\\/script>");
const login = fs.readFileSync(root + "login.js", "utf8").replace(/<\/script>/g, "<\\/script>");
let ok = true;
if (!html.includes(app)) { console.error("✗ app.js is NOT in sync with index.html"); ok = false; }
else console.log("✓ app.js in sync");
if (!html.includes(login)) { console.error("✗ login.js is NOT in sync with index.html"); ok = false; }
else console.log("✓ login.js in sync");
process.exit(ok ? 0 : 1);
