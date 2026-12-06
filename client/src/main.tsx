import { createRoot } from "react-dom/client";
import App from "./App";
import { registerWebMCP } from "./lib/webmcp";
import "./index.css";

registerWebMCP();

createRoot(document.getElementById("root")!).render(<App />);
