"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Search,
  ExternalLink,
  Check,
  X,
  Copy,
} from "lucide-react";
import { api, RevokeButton, useAuth } from "./web3";
import { Button } from "./ui/button";
import { txUrl } from "@/lib/config";
export function VerifySearch() {
  const [uid, setUid] = useState("");
  const router = useRouter();
  return (
    <form
      className="verify-search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/verify/${uid}`);
      }}
    >
      <input
        aria-label="Attestation UID"
        required
        pattern="0x[0-9a-fA-F]{64}"
        placeholder="输入完整 Attestation UID：0x…"
        value={uid}
        onChange={(e) => setUid(e.target.value)}
      />
      <Button type="submit">
        <Search size={16} />
        链上核验
      </Button>
    </form>
  );
}
type Proof = {
  uid: string;
  schema: string;
  issuer: string;
  recipient: string;
  time: string;
  revocationTime: string;
  expirationTime: string;
  active: boolean;
  issuerTrusted: boolean;
  registered: boolean;
  integrity: boolean;
  recognized: boolean;
  kind: string;
  level: number;
  txHash: string | null;
  contentHash: string | null;
  evidenceHash: string | null;
  chainId: number;
  revocable: boolean;
};
export function CredentialView({ uid }: { uid: string }) {
  const [proof, setProof] = useState<Proof>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [fileResult, setFileResult] = useState("");
  async function refresh() {
    setBusy(true);
    setError("");
    try {
      setProof(await api(`/api/verify/${uid}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, [uid]);
  return (
    <div className="panel credential-view">
      {busy && <p>正在从 Base 读取 EAS 合约…</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {proof && (
        <>
          <div
            className={`credential-result ${proof.recognized ? "good" : ""}`}
          >
            <ShieldCheck size={42} />
            <div>
              <h2>
                {proof.recognized
                  ? "凭证有效，内容匹配"
                  : !proof.active
                    ? "凭证已撤销或过期"
                    : "链上存在 · 未通过平台信任校验"}
              </h2>
              <p>
                {proof.kind === "agent"
                  ? "资产登记证明不等于第三方能力认证。"
                  : proof.kind === "contribution"
                    ? "贡献由参与者签名声明，客户验收需查看独立背书。"
                    : "以下信息直接来自 EAS 合约及平台来源校验。"}
              </p>
            </div>
          </div>
          <div className="proof-checks">
            {[
              ["链上有效", proof.active],
              ["平台登记", proof.registered],
              ["内容一致", proof.integrity],
              ["可信签发方", proof.issuerTrusted],
            ].map(([label, value]) => (
              <span key={String(label)}>
                {value ? <Check size={14} /> : <X size={14} />} {label}
              </span>
            ))}
          </div>
          <dl className="detail-list">
            {Object.entries({
              UID: proof.uid,
              Schema: proof.schema,
              Issuer: proof.issuer,
              Recipient: proof.recipient,
              "Chain ID": proof.chainId,
              签发时间: new Date(Number(proof.time) * 1000).toLocaleString(),
              撤销时间:
                proof.revocationTime === "0"
                  ? "未撤销"
                  : new Date(
                      Number(proof.revocationTime) * 1000,
                    ).toLocaleString(),
              过期时间:
                proof.expirationTime === "0"
                  ? "不过期"
                  : new Date(
                      Number(proof.expirationTime) * 1000,
                    ).toLocaleString(),
              "Content SHA-256": proof.contentHash || "未知来源",
              "Evidence SHA-256": proof.evidenceHash || "未知来源",
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{String(v)}</dd>
              </div>
            ))}
          </dl>
          {proof.txHash && (
            <a
              className="text-link"
              href={txUrl(proof.txHash)}
              target="_blank"
              rel="noreferrer"
            >
              Base Explorer / 真实交易 <ExternalLink size={14} />
            </a>
          )}
          <div className="panel hash-verify">
            <h3>验证原始文件完整性</h3>
            <p>
              在本地计算文件 SHA-256，与链上关联的证据摘要比较。文件不会上传。
            </p>
            <input
              aria-label="选择文件校验摘要"
              type="file"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const digest = await crypto.subtle.digest(
                  "SHA-256",
                  await file.arrayBuffer(),
                );
                const hash =
                  "0x" +
                  Array.from(new Uint8Array(digest))
                    .map((b) => b.toString(16).padStart(2, "0"))
                    .join("");
                setFileResult(
                  hash === proof.evidenceHash
                    ? "摘要一致，文件完整性通过。"
                    : `摘要不匹配：${hash}`,
                );
              }}
            />
            <p className="hash-box">{fileResult}</p>
          </div>
          {proof.active && proof.revocable && (
            <RevokeButton
              uid={proof.uid}
              schema={proof.schema}
              issuer={proof.issuer}
              onDone={refresh}
            />
          )}
        </>
      )}
      <Button variant="outline" onClick={refresh} disabled={busy}>
        重新读取链上状态
      </Button>
    </div>
  );
}
export function Settings() {
  const [status, setStatus] = useState<Record<string, unknown>>();
  const [error, setError] = useState("");
  const { session } = useAuth();
  useEffect(() => {
    api("/api/status")
      .then(setStatus)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <>
      <div className="panel">
        <h2>钱包与账户</h2>
        <p className="hash-box">{session?.wallet || "未登录"}</p>
        <p>
          登录会话最长 24
          小时。切换钱包后需要重新签名。断开连接会同时注销服务端会话。
        </p>
      </div>
      <div className="panel">
        <h2>部署配置状态</h2>
        <p>缺少配置的功能会明确报错；不会生成模拟交易。</p>
        {error && <p className="error">{error}</p>}
        {status && (
          <dl className="detail-list">
            {Object.entries(status).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>
                  {typeof value === "object"
                    ? Object.entries(value as object)
                        .map(([k, v]) => `${k}: ${v ? "已配置" : "缺失"}`)
                        .join(" / ")
                    : typeof value === "boolean"
                      ? value
                        ? "已配置"
                        : "缺失"
                      : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="caption">
          配置名称存在不代表远端连接已通过。数据库迁移、RPC、Schema
          与真实签名请按 README 验收。
        </p>
      </div>
    </>
  );
}
export function Issuers() {
  const [rows, setRows] = useState<
    { wallet: string; name: string; active: boolean }[]
  >([]);
  const [wallet, setWallet] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      setRows((await api("/api/admin")).issuers);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function save(data: { wallet: string; name: string; active: boolean }) {
    setBusy(true);
    try {
      await api("/api/admin", data);
      setMessage("签发方权限已更新");
      await refresh();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form
        className="panel form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ wallet, name, active: true });
        }}
      >
        <label>
          签发方钱包
          <input
            required
            pattern="0x[0-9a-fA-F]{40}"
            value={wallet}
            onChange={(e) => setWallet(e.target.value)}
          />
        </label>
        <label>
          名称
          <input
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <Button disabled={busy}>添加可信签发方</Button>
      </form>
      <p role="status">{message}</p>
      {rows.map((r) => (
        <div className="panel" key={r.wallet}>
          <h3>{r.name}</h3>
          <code className="hash-box">{r.wallet}</code>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => save({ ...r, active: !r.active })}
          >
            {r.active ? "停用签发权限" : "启用签发权限"}
          </Button>
        </div>
      ))}
      <p className="caption">
        停用后不再视为可信签发方，已存在的链上凭证仍保留原始记录。环境变量
        ADMIN_WALLETS 中的管理员由部署配置管理。
      </p>
    </>
  );
}
export function AuditLog() {
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/api/admin")
      .then((r) => setRows(r.audit))
      .catch((e) => setError(e.message));
  }, []);
  return (
    <div className="panel">
      <h2>最近操作审计</h2>
      {error && <p className="error">{error}</p>}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>时间</th>
              <th>操作人</th>
              <th>对象</th>
              <th>动作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.actor || "链上同步"}</td>
                <td>{r.entity}</td>
                <td>{r.action}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p>尚无审计记录。</p>}
      </div>
    </div>
  );
}
export function ShareButton() {
  const [label, setLabel] = useState("复制公开链接");
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(location.href);
          setLabel("链接已复制");
        } catch {
          setLabel("请从地址栏复制链接");
        }
      }}
    >
      <Copy size={14} />
      {label}
    </Button>
  );
}

export function ReputationBadge({ wallet }: { wallet: string }) {
  const [value, setValue] = useState<{ level: number; cases: number }>();
  const [error, setError] = useState("");
  useEffect(() => {
    api(`/api/reputation?wallet=${wallet}`)
      .then((r) => setValue(r.owners[wallet] || { level: 0, cases: 0 }))
      .catch(() => setError("暂时无法读取链上状态，请逐一核验凭证"));
  }, [wallet]);
  return (
    <div className="notice">
      {error ||
        (!value
          ? "正在读取实时认证…"
          : `L${value.level} · ${value.level ? "当前有效认证" : "Self Claimed / 尚无有效认证"} · ${value.cases} 个有效项目证明`)}
    </div>
  );
}
