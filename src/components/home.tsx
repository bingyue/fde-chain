import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Fingerprint,
  Network,
  Check,
  FileCheck,
  Braces,
  Layers,
} from "lucide-react";
import { modules } from "@/lib/modules";
import { chain } from "@/lib/config";
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Home({ counts }: { counts: number[] }) {
  return (
    <main>
      <section className="hero container">
        <div className="hero-copy">
          <div className="hero-badge">
            <span className="pulse" /> THE TRUST LAYER FOR AI DELIVERY{" "}
            <ArrowUpRight size={14} />
          </div>
          <h1>
            让真实能力<span>被验证。</span>
            <br />
            让真实交付<span>被记录。</span>
          </h1>
          <p className="hero-en">Trusted AI Delivery Network</p>
          <p className="hero-description">
            连接 FDE 工程师、独立开发者与企业。
            <br />
            以链上身份、可信案例和交付证明，建立属于 AI 时代的信任网络。
          </p>
          <div className="hero-actions">
            <Link href="/dashboard/profile" className="btn btn-primary">
              创建我的 Passport <ArrowUpRight size={17} />
            </Link>
            <Link href="/explore" className="btn btn-outline">
              探索可信网络 <ArrowRight size={16} />
            </Link>
          </div>
          <div className="hero-caption">
            <span className="base-dot" /> Built on Base <i /> Open identity.
            Verifiable delivery.
          </div>
        </div>
        <div
          className="trust-visual"
          aria-label="身份、能力、交付构成可验证信任的示意图"
        >
          <div className="visual-grid" />
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <svg
            className="network-lines"
            viewBox="0 0 560 500"
            aria-hidden="true"
          >
            <path d="M120 110L280 240L440 100M280 240L460 370M280 240L100 390M120 110L440 100L460 370L100 390Z" />
          </svg>
          <div className="node node-top">
            <Fingerprint size={21} />
            <div>
              <b>Identity</b>
              <small>由你的钱包定义</small>
            </div>
            <span className="mini-check">
              <Check size={11} />
            </span>
          </div>
          <div className="node node-right">
            <Braces size={21} />
            <div>
              <b>Capability</b>
              <small>由真实证据支持</small>
            </div>
          </div>
          <div className="passport-visual">
            <div className="passport-top">
              <span>FDE PASSPORT</span>
              <span className="visual-chip">IDENTITY</span>
            </div>
            <div className="passport-center">
              <div className="passport-symbol">
                <Fingerprint size={49} strokeWidth={1.25} />
              </div>
              <div>
                <h3>
                  Your work.
                  <br />
                  Your reputation.
                </h3>
                <p>一份跟随你的可信履历</p>
              </div>
            </div>
            <div className="passport-bottom">
              <span>
                <ShieldCheck size={15} />
                Proof, not promises.
              </span>
              <span>↗</span>
            </div>
          </div>
          <div className="node node-bottom">
            <FileCheck size={21} />
            <div>
              <b>Proof of Delivery</b>
              <small>让每一次交付留下凭证</small>
            </div>
            <span className="blue-dot" />
          </div>
          <span className="diagram-caption">
            IDENTITY → EVIDENCE → TRUST / CONCEPT
          </span>
        </div>
      </section>
      <section className="network-stats container">
        <div className="stat-label">
          <span className="eyebrow">THE NETWORK</span>
          <span>
            <i className="pulse" /> {chain.name}
          </span>
        </div>
        {[
          "FDE Passports",
          "OPC & Studios",
          "Service Providers",
          "Delivery Cases",
          "AI Agents",
        ].map((label, i) => (
          <div className="stat" key={label}>
            <b>
              {counts[i] ?? 0}
              <span>↗</span>
            </b>
            <small>{label}</small>
          </div>
        ))}
      </section>
      <section className="container section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">01 / EXPLORE THE ECOSYSTEM</span>
            <h2>从身份到交付，信任环环相扣。</h2>
            <p>六个产品模块，让每一份能力与贡献有迹可循。</p>
          </div>
          <Link href="/explore" className="text-link">
            探索全部 <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="module-grid">
          {modules.map((m, i) => (
            <Link href={m.href} key={m.name} className="module-card">
              <div className="card-top">
                <div className="icon-tile">
                  <m.icon size={23} />
                </div>
                <span>
                  0{i + 1} <ArrowUpRight size={16} />
                </span>
              </div>
              <h3>
                {m.name}
                <span>{m.cn}</span>
              </h3>
              <p>{m.description}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="discovery-band">
        <div className="container section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">02 / BUILT ON REAL WORK</span>
              <h2>发现下一位合作伙伴。</h2>
              <p>从具体的交付记录出发，了解团队与智能资产。</p>
            </div>
            <Link href="/providers" className="text-link">
              进入服务商网络 <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="discovery-grid">
            {[
              {
                n: "服务商网络",
                en: "People who deliver.",
                icon: Network,
                href: "/providers",
                desc: "FDE · OPC · AI Studio",
                color: "blue",
              },
              {
                n: "可信项目案例",
                en: "Work that speaks.",
                icon: Layers,
                href: "/cases",
                desc: "业务场景 · 交付成果 · 来源证明",
                color: "navy",
              },
              {
                n: "Agent 资产库",
                en: "Intelligence, registered.",
                icon: Braces,
                href: "/agents",
                desc: "Agent · Skill · Workflow",
                color: "mint",
              },
            ].map((m) => (
              <Link
                href={m.href}
                className={`discovery-card ${m.color}`}
                key={m.n}
              >
                <span className="eyebrow">{m.desc}</span>
                <m.icon size={60} strokeWidth={1} />
                <h3>{m.en}</h3>
                <div>
                  <span>{m.n}</span>
                  <ArrowUpRight size={21} />
                </div>
              </Link>
            ))}
          </div>
          <p className="caption">
            网络处于开放建设阶段。公开目录仅展示已发布的真实记录，不预置虚构认证或链上交易。
          </p>
        </div>
      </section>
      <section className="container section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">03 / HOW TRUST IS BUILT</span>
            <h2>信任不来自承诺，来自可验证的证据。</h2>
          </div>
          <Link href="/verified" className="text-link">
            了解认证机制 <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="steps">
          {[
            ["01", "连接身份", "使用钱包签名，创建自己的 FDE Passport。"],
            ["02", "记录真实工作", "登记案例与资产，上传私有证明材料。"],
            ["03", "完成独立验证", "客户或可信签发方审核并签署证明。"],
            ["04", "积累可信履历", "通过 EAS 链上凭证验证来源与完整性。"],
          ].map(([n, t, d]) => (
            <div key={n}>
              <span>{n}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="join container">
        <div>
          <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
          <h2>
            让你的下一次交付，
            <br />
            成为下一次机会的起点。
          </h2>
          <p>Build the network. Verify the people. Prove the delivery.</p>
        </div>
        <Link href="/dashboard" className="btn btn-white">
          加入 FDE Chain <ArrowUpRight size={18} />
        </Link>
      </section>
    </main>
  );
}
