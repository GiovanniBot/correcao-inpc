import { renderToString } from "react-dom/server"
import App from "./App"
import Conferencia from "./conferencia"
import { Protecao } from "@/components/protecao"
export const paginas: Record<string, () => string> = { "index.html": () => renderToString(<Protecao><App /></Protecao>), "conferencia.html": () => renderToString(<Conferencia />) }
