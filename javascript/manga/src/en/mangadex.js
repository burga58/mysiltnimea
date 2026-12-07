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
