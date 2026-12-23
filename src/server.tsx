import { renderToString } from "react-dom/server"
import App from "./App"
import { Protecao } from "@/components/protecao"
export const html = () => renderToString(<Protecao><App /></Protecao>)
