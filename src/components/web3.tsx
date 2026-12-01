"use client";
import { createPortal } from "react-dom";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import {
  WagmiProvider,
  createConfig,
  http,
  useAccount,
  useConnect,
  useDisconnect,
  useSignMessage,
  useSwitchChain,
  useWriteContract,
  usePublicClient,
} from "wagmi";
import { injected, coinbaseWallet, walletConnect } from "wagmi/connectors";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SiweMessage } from "siwe";
import {
  Wallet,
  ChevronDown,
  X,
  LogOut,
  Check,
  Loader2,
  ExternalLink,
} from "lucide-react";
import {
  chain,
  rpc,
  appUrl,
  easAddress,
  ZERO_HASH,
  txUrl,
  type CredentialKind,
} from "@/lib/config";
import { easAbi } from "@/lib/eas";
import { Button } from "./ui/button";
export async function api(path: string, body?: unknown, method?: string) {
  const res = await fetch(path, {
    method: method || (body ? "POST" : "GET"),
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "请求失败");
  return result;
}
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
const config = createConfig({
  chains: [chain],
  ssr: true,
  transports: { 8453: http(rpc), 84532: http(rpc) },
  connectors: [
    injected(),
    coinbaseWallet({ appName: "FDE Chain", preference: "eoaOnly" }),
    ...(projectId ? [walletConnect({ projectId, showQrModal: true })] : []),
  ],
});
type Session = { wallet: string; admin: boolean };
const AuthContext = createContext<{
  session: Session | null;
  refresh: () => Promise<void>;
  loading: boolean;
}>({ session: null, refresh: async () => {}, loading: true });
export const useAuth = () => useContext(AuthContext);
function Auth({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const { address } = useAccount();
  async function refresh() {
    try {
      setSession((await api("/api/auth/session")).session);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, [address]);
  return (
    <AuthContext.Provider
      value={{
        session:
          session && (!address || session.wallet === address.toLowerCase())
            ? session
            : null,
        refresh,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function Web3Provider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={client}>
        <Auth>{children}</Auth>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
export function WalletButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { address, chainId } = useAccount();
  const { connectAsync, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { signMessageAsync } = useSignMessage();
  const { session, refresh } = useAuth();
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".modal .close")?.focus(),
    );
    return () => {
      cancelAnimationFrame(timer);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open]);
  const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  async function login() {
    setBusy(true);
    setError("");
    try {
      if (chainId !== chain.id) await switchChainAsync({ chainId: chain.id });
      const { nonce } = await api("/api/auth/nonce", {});
      const now = new Date();
      const message = new SiweMessage({
        domain: new URL(appUrl).host,
        address,
        statement:
          "Sign in to FDE Chain. This signature does not authorize a transaction.",
        uri: new URL(appUrl).origin,
        version: "1",
        chainId: chain.id,
        nonce,
        issuedAt: now.toISOString(),
        expirationTime: new Date(now.getTime() + 300000).toISOString(),
      }).prepareMessage();
      const signature = await signMessageAsync({ message });
      await api("/api/auth/verify", { message, signature });
      await refresh();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm">
        <Wallet size={15} />
        {session ? "已登录" : address ? short(address) : "Connect wallet"}
        <ChevronDown size={13} />
      </Button>
      {open &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setOpen(false)}>
            <section
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label="连接钱包"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
                if (e.key === "Tab") {
                  const items = Array.from(
                    e.currentTarget.querySelectorAll<HTMLElement>(
                      "button:not(:disabled),a[href],input,select",
                    ),
                  );
                  const first = items[0],
                    last = items[items.length - 1];
                  if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last?.focus();
                  } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first?.focus();
                  }
                }
              }}
            >
              <button
                className="close"
                aria-label="关闭"
                onClick={() => setOpen(false)}
              >
                <X />
              </button>
              <div className="icon-tile">
                <Wallet />
              </div>
              <h2>你的钱包，你的身份。</h2>
              <p>连接钱包后签名登录，创建自己的可信交付档案。</p>
              {!address ? (
                <div className="stack">
                  {connectors.map((c) => (
                    <Button
                      variant="outline"
                      disabled={busy}
                      key={c.uid}
                      onClick={async () => {
                        setBusy(true);
                        setError("");
                        try {
                          await connectAsync({ connector: c });
                        } catch (e) {
                          setError((e as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {c.name}
                    </Button>
                  ))}
                  {!projectId && (
                    <small>
                      WalletConnect 尚未配置；可使用浏览器钱包或 Coinbase
                      Wallet。
                    </small>
                  )}
                </div>
              ) : (
                <>
                  <div className="hash-box">{address}</div>
                  <p className="caption">
                    目标网络：{chain.name} ·{" "}
                    {chainId === chain.id ? "网络正确" : "需切换网络"}
                  </p>
                  {!session && (
                    <Button disabled={busy} onClick={login}>
                      {busy ? (
                        <Loader2 className="spin" size={16} />
                      ) : (
                        <Check size={16} />
                      )}
                      签名登录 SIWE
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await api("/api/auth/logout", {});
                        disconnect();
                        await refresh();
                        setOpen(false);
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    <LogOut size={16} />
                    退出并断开
                  </Button>
                </>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
export function AttestButton({
  kind,
  id,
  onDone,
}: {
  kind: CredentialKind;
  id: string;
  onDone?: () => void;
}) {
  const { address, chainId } = useAccount();
  const { session } = useAuth();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const client = usePublicClient();
  const [state, setState] = useState("");
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [uid, setUid] = useState("");
  async function run() {
    setBusy(true);
    setState("准备凭证…");
    try {
      if (!address || !session || session.wallet !== address.toLowerCase())
        throw new Error("请先用当前钱包签名登录");
      if (chainId !== chain.id) await switchChainAsync({ chainId: chain.id });
      const key = `fde-pending:${chain.id}:${address}:${kind}:${id}`;
      const saved = localStorage.getItem(key);
      let pending = saved ? JSON.parse(saved) : null;
      if (!pending) {
        const { request: r } = await api("/api/attestations/prepare", {
          kind,
          id,
        });
        setState("请在钱包确认链上交易");
        const tx = await writeContractAsync({
          address: easAddress,
          abi: easAbi,
          functionName: "attest",
          args: [
            {
              schema: r.schema_uid,
              data: {
                recipient: r.recipient,
                expirationTime: 0n,
                revocable: true,
                refUID: ZERO_HASH,
                data: r.encoded_data,
                value: 0n,
              },
            },
          ],
          chainId: chain.id,
        });
        pending = { tx, requestId: r.id };
        localStorage.setItem(key, JSON.stringify(pending));
      }
      setHash(pending.tx);
      setState("交易已提交，等待区块确认…");
      const receipt = await client!.waitForTransactionReceipt({
        hash: pending.tx,
      });
      if (receipt.status !== "success") {
        localStorage.removeItem(key);
        throw new Error("链上交易失败，可重新提交");
      }
      setState("交易成功，核对链上凭证…");
      const result = await api("/api/attestations/sync", {
        requestId: pending.requestId,
        txHash: pending.tx,
      });
      setUid(result.uid);
      localStorage.removeItem(key);
      setState("链上存证成功");
      onDone?.();
    } catch (e) {
      setState((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="tx-control">
      <Button
        size="sm"
        variant="outline"
        disabled={busy || !!uid}
        onClick={run}
      >
        {busy ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
        签名并链上存证
      </Button>
      {state && (
        <p role="status" className="caption">
          {state}
        </p>
      )}
      {hash && (
        <a
          href={txUrl(hash)}
          target="_blank"
          rel="noreferrer"
          className="text-link"
        >
          查看交易 <ExternalLink size={12} />
        </a>
      )}
      {uid && (
        <a className="text-link" href={`/verify/${uid}`}>
          核验凭证 →
        </a>
      )}
    </div>
  );
}
export function RevokeButton({
  uid,
  schema,
  issuer,
  onDone,
}: {
  uid: string;
  schema: string;
  issuer: string;
  onDone: () => void;
}) {
  const { address, chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const client = usePublicClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [hash, setHash] = useState("");
  if (address?.toLowerCase() !== issuer.toLowerCase()) return null;
  return (
    <div>
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            if (chainId !== chain.id)
              await switchChainAsync({ chainId: chain.id });
            setMessage("请在钱包确认撤销");
            const tx = await writeContractAsync({
              address: easAddress,
              abi: easAbi,
              functionName: "revoke",
              args: [
                {
                  schema: schema as `0x${string}`,
                  data: { uid: uid as `0x${string}`, value: 0n },
                },
              ],
              chainId: chain.id,
            });
            setHash(tx);
            setMessage("等待撤销交易确认…");
            const receipt = await client!.waitForTransactionReceipt({
              hash: tx,
            });
            if (receipt.status !== "success") throw new Error("撤销交易失败");
            await api("/api/attestations/refresh", { uid });
            setMessage("链上凭证已撤销");
            onDone();
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        撤销凭证
      </Button>
      <p role="status">{message}</p>
      {hash && (
        <a href={txUrl(hash)} target="_blank" rel="noreferrer">
          查看撤销交易
        </a>
      )}
    </div>
  );
}
