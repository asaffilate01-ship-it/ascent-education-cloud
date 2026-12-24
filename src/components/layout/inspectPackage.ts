// Local ZIP preflight. Never extract executable resources or mount untrusted content.
export async function inspect(file: File, school: string) {
  if (!file || file.size > 32 * 1024 * 1024)
    throw Error("Choose a standard ZIP up to 32 MiB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = (i: number) => view.getUint16(i, true),
    u32 = (i: number) => view.getUint32(i, true);
  const text = (i: number, n: number) =>
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(i, i + n));
  function check(x: unknown): asserts x {
    if (!x)
      throw Error("Unsupported ZIP, unsafe path or incomplete SCORM manifest.");
  }
  const end = bytes.length - 22;
  check(
    end >= 0 &&
      u32(end) === 0x06054b50 &&
      !u16(end + 20) &&
      !u32(end + 4) &&
      u16(end + 8) === u16(end + 10),
  );
  const n = u16(end + 10),
    start = u32(end + 16);
  check(n > 0 && n <= 5000 && start + u32(end + 12) === end);
  const files = new Set<string>();
  const pages = new Map<string, () => Promise<string>>();
  let pos = start,
    manifest = "",
    total = 0;
  const safe = (s: string) =>
    s &&
    !s.includes(":") &&
    !s.includes("\\") &&
    !Array.from(s).some((c) => c.charCodeAt(0) < 32) &&
    !s.startsWith("/") &&
    !s.split("/").some((x) => x === ".." || x === ".");
  for (let i = 0; i < n; i++) {
    check(
      u32(pos) === 0x02014b50 &&
        !(u16(pos + 8) & 1) &&
        [0, 8].includes(u16(pos + 10)),
    );
    const size = u32(pos + 24),
      compressed = u32(pos + 20),
      len = u16(pos + 28);
    total += size;
    const name = text(pos + 46, len);
    check(
      total <= 128 * 1024 * 1024 &&
        safe(name) &&
        safe(decodeURIComponent(name)) &&
        !files.has(name),
    );
    files.add(name);
    if (
      name === "imsmanifest.xml" ||
      name === "index.html" ||
      /^S[1-9][0-9]{0,2}\.html$/.test(name)
    ) {
      const header = pos;
      const read = async () => {
        const local = u32(header + 42),
          method = u16(header + 10);
        check(
          size <=
            (name !== "imsmanifest.xml" ? 12 * 1024 * 1024 : 512 * 1024) &&
            compressed <= 12 * 1024 * 1024 &&
            u32(local) === 0x04034b50 &&
            u16(local + 8) === method &&
            text(local + 30, u16(local + 26)) === name,
        );
        const offset = local + 30 + u16(local + 26) + u16(local + 28);
        check(offset + compressed <= start);
        const blob = file.slice(offset, offset + compressed);
        const stream = method
          ? blob.stream().pipeThrough(new DecompressionStream("deflate-raw"))
          : blob.stream();
        const output = new Uint8Array(size);
        let at = 0;
        const reader = stream.getReader();
        while (true) {
          const { value: chunk, done } = await reader.read();
          if (done) break;
          check(at + chunk.length <= size);
          output.set(chunk, at);
          at += chunk.length;
        }
        check(at === size);
        return new TextDecoder("utf-8", { fatal: true }).decode(output);
      };
      if (name !== "imsmanifest.xml") pages.set(name, read);
      else manifest = await read();
    }
    pos += 46 + len + u16(pos + 30) + u16(pos + 32);
  }
  check(pos === end && manifest && !/<!DOCTYPE|<!ENTITY/i.test(manifest));
  const xml = new DOMParser().parseFromString(manifest, "application/xml");
  const nodes = (name: string) =>
    Array.from(xml.getElementsByTagNameNS("*", name));
  check(
    xml.documentElement.localName === "manifest" &&
      !nodes("parsererror").length,
  );
  const version = nodes("schemaversion")[0]?.textContent?.trim() ?? "";
  check(/^1\.2$|^2004(?: (?:[234](?:nd|rd|th) Edition))?$/i.test(version));
  const resources = nodes("resource").filter((r) =>
    Array.from(r.attributes).some(
      (a) =>
        a.localName.toLowerCase() === "scormtype" &&
        a.value.toLowerCase() === "sco",
    ),
  );
  check(resources.length);
  const refs = new Set(
    nodes("item").map((item) => item.getAttribute("identifierref")),
  );
  for (const resource of resources) {
    const path = decodeURIComponent(
      (resource.getAttribute("href") || "").split(/[?#]/)[0],
    );
    check(
      safe(path) &&
        files.has(path) &&
        resource.getAttribute("identifier") &&
        refs.has(resource.getAttribute("identifier")),
    );
  }
  const title = nodes("title")[0]?.textContent?.slice(0, 1500) ?? "";
  const slides: {
    lesson: string;
    start: number;
    title: string;
    body: string;
    support: string;
  }[] = [];
  // Read only the JSON payload. Never mount the HTML or execute vendor code.
  const identifier = xml.documentElement.getAttribute("identifier") ?? "";
  const series = /^OQSEQ[a-f0-9]{24}$/.test(identifier);
  if (series || /^OQ[a-f0-9]{24}$/.test(identifier)) {
    // Destination labels support editorial checking only. They do not authenticate a file.
    check(
      title.startsWith(school + " · ") &&
        resources.length <= 120 &&
        files.size === resources.length + 1,
    );
    check(series ? version.startsWith("2004") : resources.length === 1);
    const items = nodes("item");
    check(items.length === resources.length && refs.size === items.length);
    for (const [i, item] of items.entries()) {
      const resource = resources.find(
        (r) =>
          r.getAttribute("identifier") === item.getAttribute("identifierref"),
      );
      const path = series ? "S" + (i + 1) + ".html" : "index.html";
      check(resource?.getAttribute("href") === path);
      const page = pages.get(path);
      check(page);
      const html = await page();
      const line = html.split("\n").find((x) => x.startsWith("const data="));
      check(line && line.lastIndexOf(",de=") > 11);
      const data = JSON.parse(line.slice(11, line.lastIndexOf(",de=")));
      check(
        Array.isArray(data?.classes) &&
          data.classes.length > 0 &&
          data.classes.length <= (series ? 1 : 120),
      );
      for (const lesson of data.classes) {
        check(
          typeof lesson?.title === "string" &&
            lesson.title.length <= 300 &&
            Array.isArray(lesson.slides) &&
            lesson.slides.length > 0 &&
            lesson.slides.length <= 30,
        );
        const start = slides.length;
        for (const row of lesson.slides) {
          check(
            row &&
              [row.title, row.body, row.support].every(
                (v) => typeof v === "string" && v.length <= 400,
              ),
          );
          slides.push({
            lesson: lesson.title,
            start,
            title: row.title,
            body: row.body,
            support: row.support,
          });
        }
      }
    }
  }
  return { version, title, launches: resources.length, slides };
}
