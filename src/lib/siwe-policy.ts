import { SiweMessage } from "siwe";
export function validateSiwe(
  message: SiweMessage,
  origin: string,
  chainId: number,
  nonce: string,
  now = Date.now(),
) {
  const url = new URL(origin);
  const issued = Date.parse(message.issuedAt || "");
  const expires = Date.parse(message.expirationTime || "");
  if (
    message.domain !== url.host ||
    message.uri !== url.origin ||
    message.chainId !== chainId ||
    message.nonce !== nonce ||
    message.version !== "1" ||
    !Number.isFinite(issued) ||
    !Number.isFinite(expires) ||
    issued > now + 30000 ||
    now - issued > 300000 ||
    expires <= now ||
    expires - issued > 300000 ||
    expires <= issued
  )
    throw new Error("SIWE 域名、网络、Nonce 或有效期校验失败");
  if (message.notBefore && Date.parse(message.notBefore) > now)
    throw new Error("签名尚未生效");
}
