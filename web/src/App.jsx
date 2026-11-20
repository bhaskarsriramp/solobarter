import React, { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Landing from "./pages/Landing";
import Verify from "./pages/Verify";
import Matches from "./pages/Matches";
import TradeRoom from "./pages/TradeRoom";
import Wallet from "./pages/Wallet";

// Pages already in the light SoloSaaS style. Trade Room and Wallet are still dark.
const LIGHT_PATHS = new Set(["/", "/account/verify", "/matches", "/trades"]);

export default function App() {
  const [user, setUser] = useState(null);
  const [startup, setStartup] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [authChecked, setAuthChecked] = useState(false);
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
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  const handleLoginSuccess = (usr, strt, bal) => {
    setUser(usr);
    setStartup(strt);
    setWalletBalance(bal || 0);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error(err);
    }
    setUser(null);
    setStartup(null);
    setWalletBalance(0);
    navigate("/");
  };

  const light = LIGHT_PATHS.has(location.pathname);

  useEffect(() => {
    document.body.classList.toggle("theme-light", light);
  }, [light]);

  // Signed-in founders skip the landing page; signed-out visitors can't open app pages.
  // Until /api/auth/me answers we render nothing, so neither page flashes first.
  const publicOnly = (el) => (!authChecked ? null : user ? <Navigate to="/matches" replace /> : el);
  const signedIn = (el) => (!authChecked ? null : user ? el : <Navigate to="/" replace />);

  const showFooter = location.pathname === "/";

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
          <Route path="/" element={publicOnly(<Landing />)} />
          <Route path="/account/verify" element={<Verify onLoginSuccess={handleLoginSuccess} />} />
          <Route path="/matches" element={signedIn(<Matches user={user} startup={startup} />)} />
          <Route path="/trades" element={signedIn(<Matches user={user} startup={startup} />)} />
          <Route path="/trades/:id" element={signedIn(<TradeRoom user={user} startup={startup} />)} />
          <Route
            path="/wallet"
            element={signedIn(
              <Wallet user={user} startup={startup} walletBalance={walletBalance} setWalletBalance={setWalletBalance} />
            )}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {showFooter && <Footer light={light} />}
    </div>
  );
}
