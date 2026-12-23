import { hydrateRoot } from "react-dom/client"
import App from "./App"
import { Protecao } from "@/components/protecao"
import "./index.css"
hydrateRoot(document.getElementById("root")!, <Protecao><App /></Protecao>)
