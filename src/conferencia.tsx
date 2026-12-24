import type { ReactNode } from "react"
import { ArrowLeftIcon, CircleAlertIcon, CircleCheckIcon, MinusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ICONE, RODADAS, ultima, useSituacao } from "@/components/conferido"
import { A_MAO, REPO, TITULO, dataBR, nota, quanto } from "@/lib/conferencia"

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="space-y-3 leading-7"><h2 className="text-xl font-bold">{titulo}</h2>{children}</section>
const Link = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} className="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">{children}</a>

export default function Conferencia() {
  const r = ultima("INPC"), s = useSituacao(r), Icone = ICONE[s]
  return (
    <>
      <header className="bg-laranja text-ameixa">
        <div className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <p className="font-bold">Conferência da conta</p>
            <Button asChild variant="faixaLeve" className="-my-2.5 -mr-3 px-3"><a href="./"><ArrowLeftIcon />Corrigir planilha</a></Button>
          </div>
          <div className="mt-7 flex items-start gap-3 sm:gap-4">
            <span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-white sm:size-12 ${s === "certo" ? "text-[#1a7340]" : s === "diferente" ? "text-[#b3123a]" : "text-ameixa"}`}><Icone className="size-7 sm:size-8" aria-hidden="true" /></span>
            <div>
              <h1 className="text-[1.75rem] leading-tight font-bold text-balance sm:text-[2.25rem]">{!r ? "Ainda não houve conferência" : s === "certo" ? `Tudo igual em ${dataBR(r.dia)}` : s === "diferente" ? `Há diferença desde ${dataBR(r.dia)}` : "Conferência atrasada"}</h1>
              {r && <p className="mt-2 text-lg leading-7">{s === "certo" ? `INPC de ${r.de} a ${r.ate}, comparado com o Banco Central e o Ipea.` : s === "diferente" ? "Confira o resultado em outro lugar antes de usar." : `A última foi em ${dataBR(r.dia)}. O certo é uma por mês.`}</p>}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-10 px-4 pt-6 pb-16 sm:px-6">
        {r && <section className="space-y-4">
          <Table>
            <TableHeader><TableRow><TableHead className="pl-0">O que foi conferido</TableHead><TableHead className="pr-0 text-right">Resultado</TableHead></TableRow></TableHeader>
            <TableBody>
              {r.itens.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="py-3 pl-0 align-top whitespace-normal">
                    <div className="flex gap-2.5">
                      {i.semResposta ? <MinusIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label="Sem resposta" /> : i.ok ? <CircleCheckIcon className="mt-0.5 size-5 shrink-0 text-certo" aria-label="Igual" /> : <CircleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" aria-label="Diferente" />}
                      <div className="leading-6">{TITULO[i.id]}{nota(i) && <p className="mt-1 text-[0.9375rem] text-muted-foreground">{nota(i)}</p>}</div>
                    </div>
                  </TableCell>
                  <TableCell className="py-3 pr-0 text-right align-top leading-6 font-bold">{quanto(i)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button asChild variant="outline"><a href={`${REPO}/blob/main/conferencias/${r.pdf ? `pdf/${r.pdf}` : r.arquivo}`}>{r.pdf ? "Abrir o relatório em PDF" : "Abrir o relatório no GitHub"}</a></Button>
        </section>}

        <Parte titulo="O que a conferência testa">
          <p>Se os índices são os oficiais e se a conta do site está certa.</p>
          <p>Ela não diz se o INPC é o índice do seu caso, nem qual é a data de início. Isso quem decide é quem cuida do processo.</p>
        </Parte>

        <Parte titulo="Deu centavos de diferença em outro lugar?">
          <p>O Banco Central arredonda o fator em 7 casas antes de multiplicar. Este site e o DrCalc usam o fator inteiro. Até R$ 100 mil, a diferença é de no máximo R$ 0,01. Em R$ 10 milhões, pode chegar a R$ 0,50.</p>
          <p>Tabelas de tribunais podem fazer a conta de outro jeito. Se o processo manda usar uma delas, use a dela.</p>
        </Parte>

        <Parte titulo="Conferido à mão">
          <ul className="divide-y border-y">{A_MAO.map((m) => <li key={m.com} className="flex flex-wrap justify-between gap-x-4 py-3"><span>{m.com}, em {dataBR(m.dia)}</span><b>{m.deu}</b></li>)}</ul>
        </Parte>

        <Parte titulo="Todas as conferências">
          <p>Todo mês, quando sai o índice novo, o GitHub refaz a conferência e grava o resultado, dando certo ou não.</p>
          <ul className="divide-y border-y">{RODADAS.map((h) => <li key={h.arquivo} className="flex flex-wrap items-center justify-between gap-x-4 py-3"><Link href={`${REPO}/blob/main/conferencias/${h.arquivo}`}>{h.indice}, {dataBR(h.dia)}</Link><b className={h.ok ? "text-certo" : "text-destructive"}>{h.ok ? "Tudo igual" : "Há diferença"}</b></li>)}</ul>
          <p>O <Link href={`${REPO}/blob/main/confere.mjs`}>código da conferência</Link> é público. Qualquer pessoa pode repetir.</p>
        </Parte>
      </main>
    </>
  )
}
