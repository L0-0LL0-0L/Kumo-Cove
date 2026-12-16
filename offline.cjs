// Run after the browser build to inline the local artwork, fonts and renderer for offline
// visits.
const fs = require("node:fs"),
  path = require("node:path");
const src = "dist";
const text = (rel) => fs.readFileSync(path.join(src, rel), "utf8");
let page = text("index.html");
page = page.replace(
  /<script[^>]+src="([^"]+)"[^>]*><\/script>/g,
  (_, src) =>
    '<script defer>window.addEventListener("DOMContentLoaded",()=>{\n' +
    text(src).replace(/<\/script/gi, "<\\/script") +
    "\n},{once:true});</script>",
);
page = page.replace(
  /<link\s+[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
  (_, src) =>
    "<style>" +
    text(src).replace(/url\(\s*["']?([^"')]+)["']?\)/g, (z, f) => {
      if (f.startsWith("data:")) return z;
      let abs = path.join("dist", path.dirname(src), f);
      let type = f.endsWith(".woff2")
        ? "font/woff2"
        : f.endsWith(".woff")
          ? "font/woff"
          : "image/svg+xml";
      return (
        "url(data:" +
        type +
        ";base64," +
        fs.readFileSync(abs).toString("base64") +
        ")"
      );
    }) +
    "</style>",
);
page = page.replace(
  /<link\s+[^>]*rel="icon"[^>]*href="([^"]+)"[^>]*>/g,
  (raw, src) => src.startsWith("data:")?raw:
    '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,' +
    Buffer.from(text(src)).toString("base64") +
    '">',
);
page = page.replace(/<link\s+[^>]*modulepreload[^>]*>/g, "");
// No network dependencies should remain after the export.
const notices = fs.readFileSync("THIRD-PARTY-NOTICES.txt", "utf8");
page = page.replace(
  "</body>",
  () =>
    '<script type="text/plain" id="notices">' + notices + "</script>\n</body>",
);
const markup = page.replace(
  /(<script\b[^>]*>)[\s\S]*?<\/script>/gi,
  "$1</script>",
);
if (
  /(?:src|href)="(?!data:)[^"]+"/g.test(markup) ||
  /import\(\s*"\.\/?[^"]*"/g.test(page)
)
  throw new Error("Export still references external resources.");
const output = path.resolve(src, "Kumo-Cove-v1.2.html");
fs.writeFileSync(output, page);
console.log("Offline export written to", output);
