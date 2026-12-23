import type { ReactNode } from "react"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type Opcao = { v: number | string; t: string; off?: boolean }
export function Lista({ id, valor, opcoes, onChange, rotulo, erro, descrito, size }: { id: string; valor: number | string; opcoes: Opcao[]; onChange(v: string): void; rotulo?: string; erro?: boolean; descrito?: string; size?: "sm" }) {
  const atual = opcoes.find((o) => String(o.v) === String(valor))
  return (
    <Select value={atual ? String(valor) : ""} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger id={id} size={size} className="w-full" aria-label={rotulo} aria-invalid={erro || undefined} aria-describedby={descrito}><SelectValue placeholder="Escolha">{atual?.t}</SelectValue></SelectTrigger>
      <SelectContent position="popper" className="max-h-80"><SelectGroup>{opcoes.map((o) => <SelectItem key={o.v} value={String(o.v)} disabled={o.off}>{o.t}</SelectItem>)}</SelectGroup></SelectContent>
    </Select>
  )
}
export function CampoLista({ rotulo, dica, erro, ...p }: Omit<Parameters<typeof Lista>[0], "rotulo" | "erro"> & { rotulo: string; dica?: ReactNode; erro?: string }) {
  const d = dica || erro ? p.id + "-d" : undefined
  return (
    <Field data-invalid={!!erro || undefined}>
      <FieldLabel htmlFor={p.id}>{rotulo}</FieldLabel>
      <Lista {...p} erro={!!erro} descrito={d} />
      {erro ? <FieldError id={d}>{erro}</FieldError> : dica && <FieldDescription id={d}>{dica}</FieldDescription>}
    </Field>
  )
}
