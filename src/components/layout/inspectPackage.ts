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
  // Local comparison only. Never substitute this for staff permission or academic approval.
  let aatLessons = 0;
  if (/AAT-R2-/i.test(title)) {
    const code = title.split(" · ")[1];
    check(school === "UniPathway" && title.startsWith(school + " · ") &&
      Object.prototype.hasOwnProperty.call(aatEditions, code) && resources.length === 1);
    const [lessons, legacy, modern] = aatEditions[code];
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const fingerprint = Array.from(new Uint8Array(hash), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    check(fingerprint === (version === "1.2" ? legacy : modern));
    check(slides.length === lessons * 6);
    aatLessons = lessons;
  }
  return { version, title, launches: resources.length, slides, aatLessons };
}

// Private assessment contents stay outside the application. Update only against a reviewed catalogue.
const aatEditions: Record<string, [number, string, string]> = {
  "AAT-R2-9-U3": [44, "d1efe117c3d80b24b4c14ae8531d772224dea163af78bd4f77ed44e99ee4b266", "f86206c7ae3ff568d49819cbbc8e34620ad1da4356f8e99ceedd5a04b2b483d4"],
  "AAT-R2-9-U4": [33, "8f86e8e7024e22dfc682baec5f32f45b6214e3171a7e1795d16809a3397bf6bb", "1269ed2f04eb4dfd2f92cbf0322ae5f75067a54111cdac5f6e75482565c99f5c"],
  "AAT-R2-9-U5": [33, "87dc61cbb29cc667d82efa741a120622f727ba5a336698e2756e22428eb37761", "b8dba8d7088b76a5752646271ac9e8b32c0dd3ef758a287b346599f65c1e2b9d"],
  "AAT-R2-9-U6": [60, "02838a8c3cbf84250f037adfab83c55043d7de9f3d6eea98155cbf7257213647", "093f78745fbdc7ddb4d53496aa5eb790ebafe16b2b3bd47039531601447e65ad"],
  "AAT-R2-13-U10": [47, "ea756c769f137ebd06b919d739bf42a9655b9dcb6c7163bb4e80fb47243cb06c", "e60cebbca19bc9f09d72f7d331d76989dc734d7b670f2f720e1a43117206df3e"],
  "AAT-R2-13-U7": [100, "245fc557badc7e79c925a7af83d173fa537a3f94d21641dde295b49a28a1c249", "661874cb1283666c58f189239db792bf7a7e167380ed5c65f666928d50ee2390"],
  "AAT-R2-13-U8": [80, "c3e2efea843186d63468721412b9566f8d2ccd0d15a728f11344d4a623d76ce0", "e38b1bc8d85ce069a3491cb3a313a02a92fad3f0fc4fbbb996249a7a041568f9"],
  "AAT-R2-13-U9": [40, "1a350def44e026359e23ecdf733b172f452b6dbd514c910a85fafefda356f9a5", "43a18286310d3aa844000594841113e931452ec3918b239f1464440bd2ef20e5"],
  "AAT-R2-20-U19": [54, "28f11c98506451d0700dd8aa84fec1bc46ca12b6cf91a4c253698c9f04deb181", "52cd03a6193a8b23e735a531559f84a07530d6f2c06ee3adf541be444eedb41f"],
  "AAT-R2-20-U20": [73, "aafc6c6a8b39b3f1a76c5248990b7a3495a8a298e5a73efd0fb6a347658d8562", "22b16803f6e6c0ffef7a11dd6317d5a1979757b0f6c63ec8ec4431d81830a852"],
  "AAT-R2-20-U21": [50, "00cf1359cf67c3d70c3b3fdecbda4360c9d41cc691d815d7f1f5ae0b5df77182", "95b7c578207edd1a619c857328989c68f3b2545bebadf286e0221bb1add77970"],
  "AAT-R2-20-U22": [50, "1ad1bd41e6dc1b09f6f786ee6dd56d75312a5edc4e45e37fe93c1e81f133c4e2", "4680ce431b6bb7ffd95ecf6051bad9aaae3d52f3039d4a4123545339f6bc4141"],
  "AAT-R2-20-U23": [40, "ff030854c20cb3b0703611728aa67e4a106f7ef5bb8b7a02ef9880f6d1eefab2", "79bb57de7f84ad4939a7e64edcf7ba76febee7587e8af1386f6958ebad81c0c2"],
  "AAT-R2-12-U3": [44, "afcda043f043d8c2c584937f3ebe31de2fc80549ad63e5201091d8bc0d2fe09a", "2a2bfaf3a70a407257cca80554d2f8cc773334630947d2537390434947d476f7"],
  "AAT-R2-12-U4": [33, "f413bccebc61e5bc94028c4ea51213eb5d8b5dde7e6282e7a90395fc4e3ad681", "29677973eb4b2ad68aefb5adc35ab982e229478d77698802c6b463336574b4c5"],
  "AAT-R2-16-U7": [100, "046fedd0ac013e9ab739e925bd8e737a5f2c5efaf2eb06265b5ad1a4a73a9f1c", "80a91006c763ad2e350c31a090897b58d225bbb580c4f5c6734676ff79475cbf"],
  "AAT-R2-16-U9": [40, "f6f88fdc6c508177c02b933a7641957aa09d613ebd997e28796c5067277e1bf7", "e7d274fee645b78ae423d92d75431420d47d81ec442f9ab23f431dd2044842f2"],
  "AAT-R2-7-U0": [50, "f2c9bdafda9de8ed38681f905039a1bb14843a7e40c9ff91dbfa08b54c8258a8", "15789db52daafe929e886677c9e85988bd91f2d659bc03f9b48eddd58a4912e2"],
  "AAT-R2-8-U1": [30, "58d6948cd52844f39eb0a642bf9d409ca374684c2c0c205bc6a9797ab6a9b736", "c26e551e7c72c8581795cfa9ff1cc19f82203ea9d7817cfe8e74272003e5c10c"],
  "AAT-R2-8-U2": [20, "f3d0bf9abaa4c0ccf5fb6a3e3e2d5e7412c32064df8a9991bbb6d89f7341734c", "5c3705c3380985e76be0e9443c41de40d7a6b2eb52c103c3b26cec2fb0d58dbe"],
  "AAT-R2-17-U11": [80, "d0a1f4669ba4796e594f821641291c3434310dc313a16312571a2210d382e68a", "5bc01df42070e7b93a20330d047eaf24ad4077d4ca6f133a7cfcbb159999271a"],
  "AAT-R2-17-U12": [60, "73b32e7ef21a0591bac18b8077bd38996d62e05615c047ec062ea58b194bb134", "b364a2b583e06b7de1dd0a11013fc4ff0ff5bb1dbb3bd57555d4d838cb1e9d5d"],
  "AAT-R2-17-U13": [40, "9b78739c44a906fbf2626dff311339c1f24cebdf5f2a9070dbda8b3537ee54b1", "cf9b2d4c8cda90dd5a6c16f47efb89d63417b0cf0524bb27b6135acd5aafcb72"],
  "AAT-R2-17-U14": [40, "fcee0f3a06be4cf289037e6961236899e0eeab1f04a0817555200ea9bb945566", "b666132dcdb4b418ff55076f301369fed6509b49afe050a757831ec64eb1a14a"],
  "AAT-R2-17-U15": [40, "9feacb2d1093785997c119aab50b0f8a0f5d74e1975e1b5e8661880f3d700492", "d949a9b99176d4a960f0ba6f12ec25f79963b2d99e7be57840211ac8f3c11ed4"],
  "AAT-R2-17-U16": [40, "ff8ecb95fba6bcbfbf9ee5d42ee6625c2538fd23b12b5878d51e05fe9c3799de", "df728f5e2cce34ffcbf85d5f95f262eb1fb251bcf77038239dd6dd1bb87a19bd"],
  "AAT-R2-17-U17": [40, "60ebad7a265d38ff9293d93acc31d09bbb16b86f82861f99cb522d4d3d84deb9", "05a8239a5da47851b46f13a9acc973c2fde654494db260a72b853cfe480e9212"],
  "AAT-R2-17-U18": [40, "f499f9427e1017164de324bd1cb1410f43a96c9bb714169609991de3ad7c12c9", "2d0b46456e920886deca72481d223d1e2956c1aa105792d56cfb969ae7174640"],
  "AAT-R2-21-U3": [44, "63741bac5bbbc9c575e861ad6083d6742444d3202053a1aabf43c6fecad530fd", "3efa7ed8d4206e6b229c1bc7c2ac01d50af3fd46069edbb288e9fc8c94ea45fb"],
  "AAT-R2-21-U4": [33, "5a1abaad43111a2daece6fc770dc4c2990c62c9d7a8e2f62b5e132dd073707ce", "9fa0d11a7d6db9e4cd3d3966f2797b1c87e1451e04e2e2587322d112f8625924"],
  "AAT-R2-21-U5": [33, "4beb744e0a3f40cfa6f3bd99c1167dfc54ccf753d035741ec318e388f31a1719", "c3feaa0126e48210335d6e3cad7281ab32b7c8fbbf624062606e003101594233"],
  "AAT-R2-21-U6": [60, "b0a5a4e228e7c9368f882c8ae2ceeb9f2c3b04ea3ae71ef8e9a5157ffce53902", "cd91bdf51372232eb5b6cfb7c6b7151f91e826d5481563198c0152703607ee97"],
  "AAT-R2-22-U10": [47, "85e84c429aa817587b4d6824f4b41d86cb3dbe283f4f58d6a6ce4d36a19b39f6", "3ed8a5aef624a009dd841b1a6c4d9a4848c24e77887902a94178b0e6e71218c8"],
  "AAT-R2-22-U7": [100, "6a56a81b1e6f0f2d4a4bea5063e5143b00b270968266d7864370a12fe44f0ae5", "42d38c333591e1c7dc78bcd0fc7b31ee496597f0ccd46428b619d807696db639"],
  "AAT-R2-22-U8": [80, "24d0f7e9039e3ce60bc12f3ddfdcc13f0a89cd57c7d7680be07aad11e86743d0", "b7c12124fb7547f98639fec739db6205b9befe37570008e3e595ecbcc753d158"],
  "AAT-R2-22-U9": [40, "ea8f893364fedc0a0d2d66e7bd2450b2a8256b2528e8dd56300a2bebfa3b88e9", "cba7113e48771df9e5eee86131c5f663b4b86379b6f7689dee3b3d6fe5185fa9"],
  "AAT-R2-23-U19": [54, "33ded1cf09819747296f839cc14a756be10d72b2d01c5317251845a947096924", "b39e6161111f4d0eeb7309c9baec3d47d98cdb9daed40a7df5f9c4ccbc181681"],
  "AAT-R2-23-U20": [73, "c41af72cbdf7d1a483e7984935ae4e633967bb50420f73e10341ebf20b5bed80", "83aea96b289d44f9848d3ce628f1f7ee02b2f39259fe212afc6d31f85edc5252"],
  "AAT-R2-23-U21": [50, "dcbb3af51d4637c779a2faa096191ca978c47c41afce95e43d4c6f466b8af735", "8f0053eef7efa48507a9acb43f4b2a696974874c7ce38ec6d77652c4ce2f5ea8"],
  "AAT-R2-23-U22": [50, "8e2890ad9dd2feacba7c41b680e342507f6e7c8e36da15d3b9f4a02fea0a62ae", "e48ba5538a166328a239d05a1c34b1a893fdaa9bef72006fc8b59bdf00f8f8e6"],
  "AAT-R2-23-U23": [40, "29825ffe57f7fc34edb41ba269fc30e0441d34f77cb29d891f099d64d1c85cc1", "87ff7664d86a4aa38c2c8ed02bdcff70a86fd50ade938cc52adfc2300237522e"],
};
