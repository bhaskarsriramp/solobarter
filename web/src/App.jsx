import React, { useState, useEffect } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Landing from "./pages/Landing";
import Verify from "./pages/Verify";
import Matches from "./pages/Matches";
import TradeRoom from "./pages/TradeRoom";
import Wallet from "./pages/Wallet";

export default function App() {
  const [user, setUser] = useState(null);
  const [startup, setStartup] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setUser(data.user);
          setStartup(data.startup);
          setWalletBalance(data.walletBalance || 0);
        }
      })
      .catch(() => {});
  }, []);

  const handleLoginSuccess = (usr, strt, bal) => {
    setUser(usr);
    setStartup(strt);
    setWalletBalance(bal || 0);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setStartup(null);
      setWalletBalance(0);
      navigate("/");
    } catch (err) {
      console.error(err);
    }
  };

  // The public landing page is light (SoloSaaS ink on white); app pages keep their dark theme.
  const light = location.pathname === "/";

  useEffect(() => {
    document.body.classList.toggle("theme-light", light);
  }, [light]);

  return (
    <div className={`flex flex-col min-h-screen ${light ? "bg-white text-neutral-950" : "bg-slate-950 text-slate-100"}`}>
      <Navbar
        user={user}
        startup={startup}
        walletBalance={walletBalance}
        onLogout={handleLogout}
        onLoginSuccess={handleLoginSuccess}
        light={light}
      />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route
            path="/account/verify"
            element={<Verify onLoginSuccess={handleLoginSuccess} />}
          />
          <Route
            path="/matches"
            element={<Matches user={user} startup={startup} />}
          />
          <Route
            path="/trades"
            element={<Matches user={user} startup={startup} />}
          />
          <Route
            path="/trades/:id"
            element={<TradeRoom user={user} startup={startup} />}
          />
          <Route
            path="/wallet"
            element={
              <Wallet
                user={user}
                startup={startup}
                walletBalance={walletBalance}
                setWalletBalance={setWalletBalance}
              />
            }
          />
        </Routes>
      </main>

      <Footer light={light} />
    </div>
  );
}
