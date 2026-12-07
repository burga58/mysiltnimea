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
const mangayomiSources = [{
  "name": "MangaDex (sample)",
  "lang": "en",
  "baseUrl": "https://mangadex.org",
  "apiUrl": "https://api.mangadex.org",
  "iconUrl": "https://raw.githubusercontent.com/burga58/mysiltnimea/main/javascript/icon/en.mangadex.png",
  "typeSource": "single",
  "itemType": 0,
  "isNsfw": false,
  "version": "0.0.1",
  "dateFormat": "",
  "dateFormatLocale": "",
  "pkgPath": "manga/src/en/mangadex.js"
}];

class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }

  get api() { return this.source.apiUrl; }

  async _getJson(url) {
    const res = await this.client.get(url);
    return JSON.parse(res.body);
  }

  _cover(m) {
    const rel = (m.relationships || []).find((r) => r.type === "cover_art");
    const file = rel && rel.attributes ? rel.attributes.fileName : null;
    return file ? `https://uploads.mangadex.org/covers/${m.id}/${file}.256.jpg` : "";
  }

  _parseList(json, page) {
    const list = json.data.map((m) => ({
      name: m.attributes.title.en || Object.values(m.attributes.title)[0],
      imageUrl: this._cover(m),
      link: `${this.source.baseUrl}/title/${m.id}`,
    }));
    return { list, hasNextPage: json.offset + json.limit < json.total };
  }

  async _browse(page, extra) {
    const limit = 20;
    const url = `${this.api}/manga?limit=${limit}&offset=${(page - 1) * limit}&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive${extra}`;
    return this._parseList(await this._getJson(url), page);
  }

  async getPopular(page) {
    return this._browse(page, "&order[followedCount]=desc");
  }

  async getLatestUpdates(page) {
    return this._browse(page, "&order[latestUploadedChapter]=desc");
  }

  async search(query, page, filters) {
    return this._browse(page, `&title=${encodeURIComponent(query)}`);
  }

  async getDetail(url) {
    const id = url.split("/title/")[1].split("/")[0];
    const m = (await this._getJson(`${this.api}/manga/${id}?includes[]=cover_art&includes[]=author`)).data;
    const a = m.attributes;
    const author = (m.relationships || []).filter((r) => r.type === "author" && r.attributes).map((r) => r.attributes.name).join(", ");

    const chapters = [];
    let offset = 0, total = 1;
    while (offset < total) {
      const c = await this._getJson(`${this.api}/manga/${id}/feed?translatedLanguage[]=en&order[chapter]=desc&limit=500&offset=${offset}`);
      total = c.total;
      offset += c.limit;
      for (const ch of c.data) {
        const t = ch.attributes;
        chapters.push({
          name: `Ch. ${t.chapter || "?"}${t.title ? " - " + t.title : ""}`,
          url: ch.id,
          dateUpload: String(new Date(t.publishAt).valueOf()),
        });
      }
    }

    return {
      name: a.title.en || Object.values(a.title)[0],
      imageUrl: this._cover(m),
      description: (a.description && a.description.en) || "",
      author,
      status: a.status === "completed" ? 1 : 0, // 0 ongoing, 1 completed
      genre: a.tags.map((t) => t.attributes.name.en),
      chapters,
    };
  }

  async getPageList(url) {
    const j = await this._getJson(`${this.api}/at-home/server/${url}`);
    return j.chapter.data.map((f) => `${j.baseUrl}/data/${j.chapter.hash}/${f}`);
  }

  getFilterList() { return []; }
  getSourcePreferences() { return []; }
}
