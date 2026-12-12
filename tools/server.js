import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml" };
const port = Number(process.env.PORT || process.argv[2] || 4173);
const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0].slice(1) || "index.html";
  if (!/^(index\.html|style\.css|src\/[a-zA-Z0-9_-]+\.(js|svg))$/.test(path)) {
    res.writeHead(404).end(); return;
  }
  try {
    const data = await readFile(fileURLToPath(new URL(path, root)));
    res.writeHead(200, { "Content-Type": types[path.split(".").pop()] + "; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
server.listen(port, "127.0.0.1", () => console.log("Port Azure is running at http://127.0.0.1:" + port));
