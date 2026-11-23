import React, { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Landing from "./pages/Landing";
import Verify from "./pages/Verify";
import Matches from "./pages/Matches";
import TradeRoom from "./pages/TradeRoom";
import Wallet from "./pages/Wallet";
import Seats from "./pages/Seats";
import Claims from "./pages/Claims";
import ClaimRoom from "./pages/ClaimRoom";
import AdminApp from "./pages/admin/AdminApp";
import useActivity from "./activity";
import Privacy from "./pages/legal/Privacy";
import Terms from "./pages/legal/Terms";
import Refunds from "./pages/legal/Refunds";
import Delivery from "./pages/legal/Delivery";
import Team from "./pages/legal/Team";
import Contact from "./pages/legal/Contact";
import { LEGAL_LINKS } from "./pages/legal/company";
import { SkRegion, SkPageHead, SkStartupCard } from "./components/Skeleton";

// Old /trades links keep working.
function OldTradeLink() {
  const { id } = useParams();
  return <Navigate to={id ? `/proposals/${id}` : "/proposals"} replace />;
}

/** Generic page skeleton while we check who is signed in. */
function PageSkeleton() {
  return (
    <SkRegion className="gutter py-10 sm:py-14">
      <SkPageHead />
      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <SkStartupCard key={i} />)}
      </div>
    </SkRegion>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [startup, setStartup] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [authChecked, setAuthChecked] = useState(false);
  // Credit Pool status (balance, limits, whether this founder can claim yet). Refreshed on every page change.
  const [pool, setPool] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  // Time in the app and screens opened, for the admin panel (only while signed in).
  useActivity(!!user);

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

  const refreshPool = () =>
    fetch("/api/pool/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPool(d))
      .catch(() => {});

  useEffect(() => {
    if (user && startup) refreshPool();
    else setPool(null);
  }, [user, startup?._id, location.pathname]);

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

  // Every page uses the light SoloSaaS style.
  const light = true;

  useEffect(() => {
    document.body.classList.toggle("theme-light", light);
  }, [light]);

  // Signed-in founders skip the landing page; signed-out visitors can't open app pages.
  // Until /api/auth/me answers we render nothing, so neither page flashes first.
  const publicOnly = (el) => (!authChecked ? null : user ? <Navigate to="/explore" replace /> : el);
  // Signed out on a private page (e.g. /admin): open the sign-in box, then come back here.
  const signedIn = (el) =>
    !authChecked ? <PageSkeleton /> : user ? el : <Navigate to={`/?signin&next=${encodeURIComponent(location.pathname + location.search)}`} replace />;

  // Landing page and the public policy pages carry the footer.
  const showFooter = location.pathname === "/" || LEGAL_LINKS.some((l) => l.to === location.pathname);

  return (
    <div className={`flex flex-col min-h-screen ${light ? "bg-white text-neutral-950" : "bg-slate-950 text-slate-100"}`}>
      <Navbar
        authLoading={!authChecked}
        user={user}
        startup={startup}
        walletBalance={walletBalance}
        pool={pool}
        onLogout={handleLogout}
        onLoginSuccess={handleLoginSuccess}
        light={light}
      />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={publicOnly(<Landing />)} />
          <Route path="/account/verify" element={<Verify onLoginSuccess={handleLoginSuccess} />} />
          <Route path="/explore" element={signedIn(<Matches user={user} startup={startup} pool={pool} />)} />
          <Route path="/matches" element={<Navigate to="/explore" replace />} />
          <Route path="/seats" element={signedIn(<Seats startup={startup} pool={pool} refreshPool={refreshPool} />)} />
          <Route path="/claims" element={signedIn(<Claims startup={startup} />)} />
          <Route path="/claims/:id" element={signedIn(<ClaimRoom startup={startup} refreshPool={refreshPool} />)} />
          <Route path="/admin/*" element={signedIn(user?.role === "admin" ? <AdminApp /> : <Navigate to="/explore" replace />)} />
          {/* 1-to-1 swaps were replaced by the Credit Pool; old proposal links still open read-only. */}
          <Route path="/swap/:startupId" element={<Navigate to="/explore" replace />} />
          <Route path="/proposals" element={<Navigate to="/claims" replace />} />
          <Route path="/proposals/:id" element={signedIn(<TradeRoom user={user} startup={startup} />)} />
          <Route path="/trades" element={<OldTradeLink />} />
          <Route path="/trades/:id" element={<OldTradeLink />} />
          <Route
            path="/wallet"
            element={signedIn(
              <Wallet user={user} startup={startup} pool={pool} walletBalance={walletBalance} setWalletBalance={setWalletBalance} />
            )}
          />
          {/* Policy pages: public, readable without an account. */}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/refunds" element={<Refunds />} />
          <Route path="/shipping" element={<Delivery />} />
          <Route path="/team" element={<Team />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {showFooter && <Footer light={light} />}
    </div>
  );
}
