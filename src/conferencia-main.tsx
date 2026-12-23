import { hydrateRoot } from "react-dom/client"
import Conferencia from "./conferencia"
import "./index.css"
hydrateRoot(document.getElementById("root")!, <Conferencia />)
