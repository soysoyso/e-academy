import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { AdminApp } from "./AdminApp.jsx";
import "./styles.css";
import "./b-editorial.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {location.pathname.startsWith('/admin')?<AdminApp/>:<App/>}
  </React.StrictMode>,
);
