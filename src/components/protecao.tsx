import { Component, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { guardar } from "@/lib/sessao"

/** Se algo quebrar na tela, a pessoa vê o que houve e como sair, em vez de uma página branca. */
export class Protecao extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false }
  static getDerivedStateFromError() { return { erro: true } }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <Empty className="min-h-dvh" role="alert">
        <EmptyHeader><EmptyTitle>Algo deu errado nesta planilha</EmptyTitle><EmptyDescription>Seu arquivo original não mudou. Tente de novo ou recomece com outro arquivo.</EmptyDescription></EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button onClick={() => { guardar(null); this.setState({ erro: false }) }}>Recomeçar</Button>
          <Button variant="outline" onClick={() => this.setState({ erro: false })}>Tentar de novo</Button>
        </EmptyContent>
      </Empty>
    )
  }
}
