// Mount the same interactive scene for the browser build and the offline edition.
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { IslandApp } from "./IslandApp";
import "./style.css";
createRoot(document.getElementById("root")!).render(createElement(IslandApp));
