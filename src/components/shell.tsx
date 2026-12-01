"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Hexagon,
  ArrowUpRight,
  Menu,
  X,
  Compass,
  ShieldCheck,
  Layers,
  Bot,
  Users,
  LayoutDashboard,
  IdCard,
  Briefcase,
  Settings,
  FileCheck,
  Network,
} from "lucide-react";
import { WalletButton } from "./web3";
import { chain } from "@/lib/config";

export function Logo() {
  return (
    <Link href="/" className="logo">
      <span className="logo-mark">
        <Hexagon size={25} />
        <i />
      </span>
      FDE<span className="logo-thin">CHAIN</span>
    </Link>
  );
}
export function Header() {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const links = [
    ["/explore", "探索生态"],
    ["/providers", "服务商"],
    ["/cases", "项目案例"],
    ["/agents", "Agent 资产"],
    ["/verified", "可信认证"],
  ];
  return (
    <header className="header">
      <div className="header-inner">
        <Logo />
        <nav className={menu ? "nav open" : "nav"} aria-label="主导航">
          {links.map(([href, name]) => (
            <Link
              key={href}
              href={href}
              className={path === href ? "active" : ""}
              onClick={() => setMenu(false)}
            >
              {name}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <span className="network-label">
            <i />
            {chain.name}
          </span>
          <WalletButton />
          <button
            className="mobile-menu"
            aria-label="切换菜单"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="footer">
      <div>
        <Logo />
        <p>Proof of Delivery for the AI Economy.</p>
      </div>
      <div>
        <Link href="/verified">
          信任如何建立 <ArrowUpRight size={14} />
        </Link>
        <Link href="/dashboard/settings">
          网络与配置 <ArrowUpRight size={14} />
        </Link>
        <a
          href="https://docs.attest.org/docs/quick--start/contracts"
          target="_blank"
          rel="noreferrer"
        >
          Built on Base · Powered by EAS <ArrowUpRight size={14} />
        </a>
      </div>
      <small>
        FDE CHAIN / 2026
        <br />
        真实能力 · 真实交付 · 可验证的信任
      </small>
    </footer>
  );
}
export function WorkspaceShell({
  children,
  admin = false,
}: {
  children: React.ReactNode;
  admin?: boolean;
}) {
  const path = usePathname();
  const items = admin
    ? [
        ["/admin", "管理概览", LayoutDashboard],
        ["/admin/verifications", "认证审核", ShieldCheck],
        ["/admin/cases", "案例审核", FileCheck],
        ["/admin/issuers", "可信签发方", Network],
      ]
    : [
        ["/dashboard", "总览", LayoutDashboard],
        ["/dashboard/profile", "数字护照", IdCard],
        ["/dashboard/verification", "我的认证", ShieldCheck],
        ["/dashboard/providers", "服务商与组织", Users],
        ["/dashboard/cases", "我的案例", Layers],
        ["/dashboard/agents", "我的 Agent", Bot],
        ["/dashboard/projects", "项目与协作", Briefcase],
        ["/dashboard/issuance", "凭证签发", FileCheck],
        ["/dashboard/settings", "账户与网络", Settings],
      ];
  return (
    <div className="workspace">
      <aside className="sidebar">
        <span className="eyebrow">
          {admin ? "NETWORK ADMIN" : "MY WORKSPACE"}
        </span>
        {items.map(([href, label, Icon]) => {
          const I = Icon as typeof Compass;
          return (
            <Link
              key={String(href)}
              href={String(href)}
              className={path === href ? "selected" : ""}
            >
              <I size={18} />
              {String(label)}
            </Link>
          );
        })}
        <div className="sidebar-note">
          <ShieldCheck size={24} />
          <b>以证据建立信任</b>
          <p>每一份凭证都可以追溯到签发者与原始交付。</p>
          <Link href="/verified">了解认证体系 →</Link>
        </div>
        <Link href={admin ? "/dashboard" : "/admin"}>
          <Settings size={17} />
          {admin ? "返回个人控制台" : "平台管理"}
        </Link>
      </aside>
      <main className="workspace-main">{children}</main>
    </div>
  );
}
