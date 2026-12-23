import { useState, type ReactNode } from "react"
import { PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

const T = ({ t }: { t: string }) => <KbdGroup className="align-middle">{t.split(" ").map((k) => <Kbd key={k} className="border border-input bg-card">{k}</Kbd>)}</KbdGroup>

/** Pedaço de planilha desenhado: colunas marcadas como no Excel e a do resultado em laranja. */
function Folha({ linhas, marca = [], novo = -1, abas }: { linhas: string[][]; marca?: number[]; novo?: number; abas?: ReactNode }) {
  const n = linhas[0].length
  return (
    <div aria-hidden="true" className="w-full overflow-hidden rounded-md border border-input bg-card text-sm leading-5 select-none max-sm:text-[0.8125rem]">
      <div className="grid" style={{ gridTemplateColumns: n === 4 ? "1.5rem minmax(0,.55fr) minmax(0,.75fr) minmax(0,1.1fr) minmax(0,1.1fr)" : `1.5rem repeat(${n}, minmax(0, 1fr))` }}>
        <span className="border-r border-b bg-secondary" />
        {linhas[0].map((_, c) => <span key={c} className={cn("border-b py-0.5 text-center", c < n - 1 && "border-r", marca.includes(c) ? "bg-primary font-bold text-primary-foreground" : c === novo ? "bg-laranja font-bold text-ameixa" : "bg-secondary")}>{"ABCDEFG"[c]}</span>)}
        {linhas.map((l, i) => [
          <span key={`n${i}`} className={cn("border-r bg-secondary py-0.5 text-center text-muted-foreground", i < linhas.length - 1 && "border-b")}>{i + 1}</span>,
          ...l.map((t, c) => <span key={`${i}-${c}`} className={cn("truncate px-1 py-0.5 sm:px-1.5", c < n - 1 && "border-r", i < linhas.length - 1 && "border-b", i === 0 && "font-bold", marca.includes(c) && "bg-accent", c === novo && "bg-laranja/20 font-bold")}>{t || "\u00a0"}</span>),
        ])}
      </div>
      {abas && <div className="flex items-center gap-1 border-t bg-secondary px-2 py-1">{abas}</div>}
    </div>
  )
}
const Aba = ({ t, ativa }: { t: string; ativa?: boolean }) => <span className={cn("rounded-sm px-2 py-0.5", ativa ? "bg-card font-bold" : "text-muted-foreground")}>{t}</span>

const GRANDE = [["Nº", "Parte", "Data", "Valor"], ["101", "Ana", "03/11/22", "3.199,90"], ["102", "Rui", "15/03/18", "1.500,00"]]
const NOVA = [["Data", "Valor", ""], ["03/11/22", "3.199,90", ""], ["15/03/18", "1.500,00", ""]]
const PRONTA = [["Data", "Valor", "Corrigido"], ["03/11/22", "3.199,90", "3.821,47"], ["15/03/18", "1.500,00", "2.347,28"]]

function Passos({ passos }: { passos: [string, ReactNode, ReactNode?][] }) {
  return (
    <ol className="divide-y">
      {passos.map(([t, d, f], i) => (
        <li key={t} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-y-3 py-5 first:pt-1 sm:grid-cols-[1.75rem_minmax(0,1fr)_18rem] sm:gap-x-5">
          <b className="text-xl leading-6 text-valor max-sm:mr-2 sm:-mr-5">{i + 1}</b>
          <div className="space-y-2 leading-7"><h3 className="font-bold leading-6">{t}</h3>{d}</div>
          {f && <div className="max-sm:col-start-2">{f}</div>}
        </li>
      ))}
    </ol>
  )
}
const Quadro = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="mb-5 space-y-2 rounded-lg bg-secondary p-4 leading-7"><h3 className="font-bold">{titulo}</h3>{children}</section>

export default function Ajuda({ aberta, fecha }: { aberta: boolean; fecha(): void }) {
  const [aba, setAba] = useState("excel")
  return (
    <Dialog open={aberta} onOpenChange={(v) => !v && fecha()}>
      <DialogContent className="h-[min(46rem,calc(100dvh-2rem))] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-4 p-0 pt-5 sm:max-w-3xl" onCloseAutoFocus={(e) => { e.preventDefault(); document.getElementById("como")?.focus() }}>
        <Tabs value={aba} onValueChange={setAba} className="contents">
          <DialogHeader className="px-4 pr-14 sm:px-6">
            <DialogTitle>Como usar</DialogTitle>
            <DialogDescription>Seus dados não saem deste aparelho.</DialogDescription>
            <TabsList className="mt-1"><TabsTrigger value="excel">Com Excel</TabsTrigger><TabsTrigger value="csv">Com CSV</TabsTrigger></TabsList>
          </DialogHeader>
          <div key={aba} className="troca overflow-y-auto border-t px-4 pt-5 sm:px-6">
            <TabsContent value="excel">
              <Quadro titulo="Antes de começar"><p>Se a planilha estiver com filtro, o Excel copia só as linhas que aparecem. Para corrigir todas, tire o filtro.</p></Quadro>
              <Passos passos={[
                ["Crie uma aba nova", <p>Na planilha grande, clique no <b>+</b> ao lado dos nomes das abas, embaixo.</p>,
                  <Folha linhas={GRANDE} abas={<><Aba t="Processos" ativa /><span className="grid size-6 place-items-center rounded-full bg-laranja text-ameixa"><PlusIcon className="size-4" /></span></>} />],
                ["Copie a data", <><p>Volte à aba da planilha grande. Clique na <b>letra</b> em cima da coluna da data: a coluna toda fica marcada. Aperte <T t="Ctrl C" />.</p><p>Vá para a aba nova, clique no quadradinho <b>A1</b> e aperte <T t="Ctrl V" />.</p></>,
                  <Folha linhas={GRANDE} marca={[2]} abas={<><Aba t="Processos" ativa /><Aba t="Planilha2" /></>} />],
                ["Copie o valor", <p>Faça igual com a coluna do valor. Na aba nova, cole no <b>B1</b>.</p>,
                  <Folha linhas={NOVA} abas={<><Aba t="Processos" /><Aba t="Planilha2" ativa /></>} />],
                ["Cole aqui no site", <><p>Na aba nova, clique na letra <b>A</b>, segure e arraste até a <b>B</b>. Aperte <T t="Ctrl C" />.</p><p>Volte para esta página, clique na caixa de texto e aperte <T t="Ctrl V" />.</p></>,
                  <Folha linhas={NOVA} marca={[0, 1]} />],
                ["Escolha até quando corrigir", <p>Em <b>Corrigir até</b>, escolha o mês e o ano. O total muda na hora.</p>],
                ["Leve o resultado para o Excel", <><p>Clique em <b>Copiar corrigidos</b>. Na aba nova, clique no <b>C1</b> e aperte <T t="Ctrl V" />. Cada valor cai na linha certa.</p><p>Para pôr na planilha grande, copie a coluna C e cole na linha 1 de uma coluna vazia, com o filtro desligado.</p></>,
                  <Folha linhas={PRONTA} novo={2} />],
              ]} />
              <Quadro titulo="Tem um jeito mais curto"><p>Em vez de copiar, clique em <b>Abrir planilha</b> e escolha a planilha grande. O site procura a data e o valor, e você baixa uma cópia dela já com o corrigido. A original não muda.</p></Quadro>
              <Quadro titulo="Se algo der errado">
                <p><b>Apareceu ####.</b> A coluna está estreita. Dê dois cliques no risco entre a letra dela e a próxima, e copie de novo.</p>
                <p><b>Apareceu #REF! no valor.</b> Ele vem de uma fórmula. Aperte <T t="Ctrl Z" />, clique no B1 com o botão direito e escolha colar <b>Valores</b>.</p>
                <p><b>O Excel não deixa mexer.</b> Clique no botão da barra amarela, no topo.</p>
              </Quadro>
            </TabsContent>
            <TabsContent value="csv">
              <Quadro titulo="O que é CSV"><p>É um arquivo de tabela mais simples, que muitos sistemas geram. O nome dele termina em <b>.csv</b>. Se você já tem um, comece no passo 3.</p></Quadro>
              <Passos passos={[
                ["Deixe só a data e o valor", <><p>Na planilha grande, copie a data e o valor para uma aba nova. É igual aos passos 1, 2 e 3 do Excel.</p><Button variant="outline" size="sm" onClick={() => setAba("excel")}>Ver esses passos</Button></>,
                  <Folha linhas={NOVA.map((l) => l.slice(0, 2))} abas={<><Aba t="Processos" /><Aba t="Planilha2" ativa /></>} />],
                ["Salve como CSV", <><p>Com a aba nova aberta, aperte <T t="F12" />. Em <b>Tipo</b>, escolha <b>CSV UTF-8 (delimitado por vírgulas)</b> e salve.</p><p>O Excel avisa que só essa aba vai para o arquivo. Clique em <b>OK</b>. A planilha grande continua no arquivo dela.</p></>],
                ["Abra aqui no site", <p>Clique em <b>Abrir planilha</b> e escolha o arquivo .csv.</p>],
                ["Confira", <><p>Abaixo do total, o site diz de quais colunas leu a data e o valor. Se não for a certa, troque em <b>Opções</b>.</p><p>Em <b>Corrigir até</b>, escolha o mês e o ano.</p></>],
                ["Baixe", <p>Clique em <b>Baixar CSV</b>. Vem uma cópia do arquivo com o valor corrigido em outra coluna. Dê dois cliques nela para abrir no Excel.</p>,
                  <Folha linhas={PRONTA} novo={2} />],
              ]} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
