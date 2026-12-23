// O HTML já sai com a tela desenhada: a primeira imagem não espera o JavaScript.
import { readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs"
import { pathToFileURL } from "node:url"
const { html } = await import(pathToFileURL(".ssr/server.js"))
let p = readFileSync("dist/index.html", "utf8")
const css = p.match(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+)"[^>]*>/)
p = p.replace(css[0], () => `<style>${readFileSync("dist/" + css[1], "utf8").replace(/url\(\.?\/?(?=[\w-]+\.woff2)/g, "url(./assets/")}</style>`)
p = p.replace(/(<script type="module") crossorigin/, "$1").replace("<!--app-->", () => html())
writeFileSync("dist/index.html", p); rmSync("dist/" + css[1]); rmSync(".ssr", { recursive: true })
