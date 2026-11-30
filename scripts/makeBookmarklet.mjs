import { readFile, writeFile } from "node:fs/promises";

const js = await readFile("dist/index.js", "utf8");

const bookmarklet =
  "javascript:" +
  js
    .replace(/\n/g, "")
    .replace(/\r/g, "")
    .replace(/\s+/g, " ");

await writeFile("dist/bookmarklet.txt", bookmarklet);