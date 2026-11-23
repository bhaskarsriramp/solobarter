import React, { useEffect } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Activity as ActivityIcon, BarChart3, ClipboardCheck, CreditCard, Flag, Globe, Mail, Rocket, Send, Ticket, ListOrdered, MessageCircle, Users as UsersIcon } from "lucide-react";
import Overview from "./Overview";
import Users from "./Users";
import UserDetail from "./UserDetail";
import { Payments, Scans, Emails, Activity } from "./Lists";
import Reports from "./Reports";
import Outreach from "./Outreach";
import Waitlist from "./Waitlist";
import PersonalDm from "./PersonalDm";
import { SeatCodes, StartupsTab, ClaimsTab } from "../Admin";

/**
 * The admin panel at /admin. Who gets in is decided by the server (role "admin", checked on
 * every request); this screen only decides what to draw.
 */
const NAV = [
  { to: "/admin", label: "Overview", icon: BarChart3, end: true },
  { to: "/admin/users", label: "Users", icon: UsersIcon },
  { to: "/admin/activity", label: "Activity", icon: ActivityIcon },
  { to: "/admin/seats", label: "Seat codes", icon: ClipboardCheck },
  { to: "/admin/startups", label: "Startups", icon: Rocket },
  { to: "/admin/claims", label: "Claims", icon: Ticket },
  { to: "/admin/reports", label: "Seat reports", icon: Flag },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/scans", label: "Website checks", icon: Globe },
  { to: "/admin/emails", label: "Emails", icon: Mail },
  { to: "/admin/waitlist", label: "Waitlist", icon: ListOrdered },
  { to: "/admin/outreach", label: "Outreach", icon: Send },
  { to: "/admin/dms", label: "Personal DM", icon: MessageCircle },
];

const linkCls = ({ isActive }) =>
  `flex items-center gap-2.5 h-9 px-3 rounded-lg text-sm whitespace-nowrap transition ${isActive ? "bg-neutral-950 text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"}`;

export default function AdminApp() {
  useEffect(() => {
    const before = document.title;
    document.title = "SoloSaaS Admin";
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <div className="gutter py-6 sm:py-8 text-neutral-950">
      <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Admin" className="mb-5 lg:mb-0">
          <div className="hidden lg:block text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400 px-3 mb-2">Admin</div>
          <ul className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible -mx-1 px-1 pb-1 lg:sticky lg:top-24">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={linkCls}>
                  <Icon className="w-4 h-4 shrink-0" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="users" element={<Users />} />
            <Route path="users/:id" element={<UserDetail />} />
            <Route path="activity" element={<Activity />} />
            <Route path="seats" element={<SeatCodes />} />
            <Route path="startups" element={<StartupsTab />} />
            <Route path="claims" element={<ClaimsTab />} />
            <Route path="reports" element={<Reports />} />
            <Route path="payments" element={<Payments />} />
            <Route path="scans" element={<Scans />} />
            <Route path="emails" element={<Emails />} />
            <Route path="outreach" element={<Outreach />} />
            <Route path="waitlist" element={<Waitlist />} />
            <Route path="dms" element={<PersonalDm />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
