import type { ReactNode } from "react"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item"
import { cn } from "@/lib/utils"

/** Uma linha do quadro de avisos acima da tabela. Todos usam a mesma forma. */
export function Aviso({ icone, titulo, erro, acoes, fechar, children }: { icone: ReactNode; titulo: ReactNode; erro?: boolean | "icone"; acoes?: ReactNode; fechar?(): void; children?: ReactNode }) {
  return (
    <Item size="xs" role="listitem" className="rounded-none">
      <ItemMedia variant="inicio" className={erro ? "text-destructive" : undefined}>{icone}</ItemMedia>
      <ItemContent className="min-w-0 basis-56 gap-0 py-1.5"><ItemTitle className={cn("w-auto font-medium", erro === true && "text-destructive")}>{titulo}</ItemTitle>{children}</ItemContent>
      {(acoes || fechar) && <ItemActions className="flex-wrap">{acoes}{fechar && <Button variant="ghost" size="icon-sm" aria-label="Fechar o aviso" onClick={() => { fechar(); setTimeout(() => document.getElementById("t4")?.focus({ preventScroll: true }), 60) }}><XIcon /></Button>}</ItemActions>}
    </Item>
  )
}
