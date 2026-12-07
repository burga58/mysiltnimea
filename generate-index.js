// Builds index.json / anime_index.json / novel_index.json from the
// `mangayomiSources` header of every .js file under javascript/.
// Usage: node scripts/generate-index.js <github-user> <repo> [branch]
const fs = require("fs"), path = require("path");
const [user, repo, branch = "main"] = process.argv.slice(2);
if (!user || !repo) { console.error("usage: node scripts/generate-index.js <user> <repo> [branch]"); process.exit(1); }

const root = path.join(__dirname, "..", "javascript");
const raw = `https://raw.githubusercontent.com/${user}/${repo}/${branch}/javascript`;
const out = { 0: [], 1: [], 2: [] }; // itemType: 0 manga, 1 anime, 2 novel

(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (f.name.endsWith(".js")) {
      const code = fs.readFileSync(p, "utf8");
      const m = code.match(/const\s+mangayomiSources\s*=\s*(\[[\s\S]*?\]);/);
      if (!m) continue;
      const rel = path.relative(root, p).split(path.sep).join("/");
      for (const s of JSON.parse(JSON.stringify(eval(m[1])))) {
        s.id = s.id || Math.abs([...`${s.name}${s.lang}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7));
        s.sourceCodeLanguage = 1; // 1 = JavaScript
        s.sourceCodeUrl = `${raw}/${rel}`;
        s.iconUrl = (s.iconUrl || "").replace("YOUR_USER", user).replace("YOUR_REPO", repo);
        s.hasCloudflare = s.hasCloudflare || false;
        s.isManga = s.itemType === 0;
        out[s.itemType].push(s);
      }
    }
  }
})(root);

const files = { 0: "index.json", 1: "anime_index.json", 2: "novel_index.json" };
for (const t of [0, 1, 2]) {
  fs.writeFileSync(path.join(__dirname, "..", files[t]), JSON.stringify(out[t], null, 2));
  console.log(`${files[t]}: ${out[t].length} source(s)`);
}
