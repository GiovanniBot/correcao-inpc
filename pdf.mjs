// Relatório da conferência em PDF, impresso pelo Chrome que já vem no servidor do GitHub: nenhum pacote é instalado.
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { REPO, TITULO, dataBR, nota, quanto } from "./src/lib/conferencia.ts"

const MES = "jan fev mar abr mai jun jul ago set out nov dez".split(" ")
/** INPC-2026-11.pdf: índice, ano e mês do último índice conferido. Outra rodada no mesmo mês vira -2, -3... */
export function nomePdf(r, h) {
  const [m, a] = r.ate.split("/"), vez = h.filter((o) => o.indice === r.indice && o.ate === r.ate).length + 1
  return `${r.indice}-${a}-${String(MES.indexOf(m) + 1).padStart(2, "0")}${vez > 1 ? `-${vez}` : ""}.pdf`
}
const t = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
export const html = (r, fora = []) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Conferência do ${t(r.indice)}, ${t(r.ate)}</title><style>
@page{size:A4;margin:20mm}body{font:11pt/1.5 Arial,"Liberation Sans",sans-serif;color:#2b0d26;margin:0}h1{font-size:20pt;line-height:1.2;margin:0 0 4pt}h2{font-size:13pt;margin:20pt 0 4pt}p{margin:0 0 6pt}
table{width:100%;border-collapse:collapse;margin-top:14pt}th,td{text-align:left;vertical-align:top;padding:7pt 0;border-bottom:.75pt solid #cbb9c7}th:last-child,td:last-child{text-align:right;white-space:nowrap;padding-left:14pt}tr,li{break-inside:avoid}small{display:block;font-size:9.5pt;color:#6b4a64}
.certo{color:#1a7340}.erro{color:#b3123a}</style>
<h1>Conferência do ${t(r.indice)}: <span class="${r.ok ? "certo" : "erro"}">${r.ok ? "tudo igual" : "há diferença"}</span></h1>
<p>Feita em ${dataBR(r.dia)}, com os índices de ${t(r.de)} a ${t(r.ate)}.</p>
<table><tr><th>O que foi conferido</th><th>Resultado</th></tr>${r.itens.map((i) => `<tr><td>${t(TITULO[i.id])}${nota(i) ? `<small>${t(nota(i))}</small>` : ""}</td><td class="${i.semResposta ? "" : i.ok ? "certo" : "erro"}"><b>${t(quanto(i))}</b></td></tr>`).join("")}</table>
${fora.length ? `<h2>Diferenças</h2><p>Até 20 por item.</p><ul>${fora.map((f) => `<li>${t(f.t)}</li>`).join("")}</ul>` : ""}
<h2>O que a conferência testa</h2><p>Se os índices são os oficiais e se a conta do site está certa. Ela não diz se o ${t(r.indice)} é o índice do seu caso, nem qual é a data de início.</p>
<h2>Para repetir esta rodada</h2><p>Os valores são sorteados, sem dados de clientes ou de processos. O número do sorteio é ${r.semente}. O código é público: ${REPO}</p></html>`
export function gravaPdf(r, fora, arq) {
  const d = mkdtempSync(join(tmpdir(), "conf-")), destino = fileURLToPath(arq)
  try {
    writeFileSync(join(d, "r.html"), html(r, fora)); mkdirSync(dirname(destino), { recursive: true })
    execFileSync(process.env.CHROME ?? "google-chrome", ["--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", `--user-data-dir=${d}/p`, `--print-to-pdf=${destino}`, join(d, "r.html")], { stdio: "ignore", timeout: 60_000 })
    return true
  } catch (e) { console.log(`PDF não saiu: ${e.message.slice(0, 200)}`); return false } // o relatório em texto continua valendo
  finally { rmSync(d, { recursive: true, force: true, maxRetries: 5 }) }
}
