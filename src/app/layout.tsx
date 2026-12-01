import type { Metadata } from "next";
import "./globals.css";
import { Web3Provider } from "@/components/web3";
import { Header, Footer } from "@/components/shell";
export const metadata: Metadata = {
  title: {
    default: "FDE Chain — Trusted AI Delivery Network",
    template: "%s | FDE Chain",
  },
  description:
    "让真实能力被验证，让真实交付被记录。基于 Base 与 EAS 的 AI 可信交付网络。",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <Web3Provider>
          <a className="skip-link" href="#content">
            跳转到内容
          </a>
          <Header />
          <div id="content">{children}</div>
          <Footer />
        </Web3Provider>
      </body>
    </html>
  );
}
