import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";

const Discovery = React.lazy(() => import("./pages/Discovery.jsx"));

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      {["launch","discovery"].includes(import.meta.env.MODE) && location.pathname === "/"
        ? <React.Suspense fallback={null}><Discovery /></React.Suspense>
        : <App />}
    </BrowserRouter>
  </React.StrictMode>
);
