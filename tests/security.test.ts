import { describe, it, expect } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { verifyMessage } from "viem";
import { SiweMessage } from "siwe";
import { validateSiwe } from "../src/lib/siwe-policy";
import { parseRecord, canonical } from "../src/lib/model";
import { contentHash, hash } from "../src/lib/db";
import { SchemaEncoder } from "@ethereum-attestation-service/eas-sdk";
import { schemaText, schemaNames, ZERO_HASH } from "../src/lib/config";
const account = privateKeyToAccount(("0x" + "11".repeat(32)) as `0x${string}`);
const now = Date.now();
const fields = {
  domain: "localhost:3000",
  address: account.address,
  uri: "http://localhost:3000",
  version: "1",
  chainId: 84532,
  nonce: "abcdefgh12345678",
  issuedAt: new Date(now).toISOString(),
  expirationTime: new Date(now + 300000).toISOString(),
};
describe("SIWE trust boundary", () => {
  it("accepts correct audience, chain and freshness", () =>
    expect(() =>
      validateSiwe(
        new SiweMessage(fields),
        "http://localhost:3000",
        84532,
        fields.nonce,
        now,
      ),
    ).not.toThrow());
  for (const [field, value] of Object.entries({
    domain: "evil.example",
    uri: "https://evil.example",
    chainId: 8453,
    nonce: "anothernonce12345",
    expirationTime: new Date(now - 1).toISOString(),
    issuedAt: new Date(now - 400000).toISOString(),
  }))
    it(`rejects changed ${field}`, () =>
      expect(() =>
        validateSiwe(
          new SiweMessage({ ...fields, [field]: value }),
          "http://localhost:3000",
          84532,
          fields.nonce,
          now,
        ),
      ).toThrow());
  it("rejects overly long expiration", () =>
    expect(() =>
      validateSiwe(
        new SiweMessage({
          ...fields,
          expirationTime: new Date(now + 86400000).toISOString(),
        }),
        "http://localhost:3000",
        84532,
        fields.nonce,
        now,
      ),
    ).toThrow());
  it("validates real wallet signatures and rejects substitution", async () => {
    const message = new SiweMessage(fields).prepareMessage();
    const signature = await account.signMessage({ message });
    expect(
      await verifyMessage({ address: account.address, message, signature }),
    ).toBe(true);
    expect(
      await verifyMessage({
        address: account.address,
        message: message + "tampered",
        signature,
      }),
    ).toBe(false);
  });
});
describe("record privacy and payload policy", () => {
  const input = {
    title: "Manufacturing Quote Agent",
    visibility: "public",
    data: {
      description: "desc",
      background: "background",
      solution: "solution",
      results: "measured results",
      deliveryDate: "2026-12-01",
      clientWallet: account.address,
    },
  };
  it("requires explicit public authorization for cases", () =>
    expect(() => parseRecord("cases", input)).toThrow("授权"));
  it("accepts authorized public case", () =>
    expect(
      parseRecord("cases", {
        ...input,
        data: { ...input.data, publicConsent: true },
      }).visibility,
    ).toBe("public"));
  it("defaults visibility to private", () =>
    expect(
      parseRecord("cases", { title: input.title, data: input.data }).visibility,
    ).toBe("private"));
  it("strips forged certification and ownership fields", () => {
    const p = parseRecord("profiles", {
      title: "Alice",
      username: "alice",
      owner: "attacker",
      status: "approved",
      data: { role: "FDE Engineer", level: 4, verified: true },
    });
    expect(p).not.toHaveProperty("owner");
    expect(p).not.toHaveProperty("status");
    expect(p.data).not.toHaveProperty("verified");
    expect(p.data).not.toHaveProperty("level");
  });
  it("blocks executable URLs", () =>
    expect(() =>
      parseRecord("profiles", {
        title: "Alice",
        username: "alice",
        data: { role: "FDE Engineer", website: "javascript:alert(1)" },
      }),
    ).toThrow());
  it("restricts certification levels", () =>
    expect(() =>
      parseRecord("verifications", {
        title: "Verify me",
        data: {
          profileId: "de305d54-75b4-431b-adb2-eb6b9e546014",
          level: 5,
          description: "x".repeat(25),
          evidenceId: "de305d54-75b4-431b-adb2-eb6b9e546014",
        },
      }),
    ).toThrow());
  it("uses canonical object hashes independent of key insertion order", () => {
    expect(contentHash({ a: 1, b: { c: 2, d: 3 } })).toBe(
      contentHash({ b: { d: 3, c: 2 }, a: 1 }),
    );
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
    expect(canonical([2, 1])).not.toBe(canonical([1, 2]));
  });
  it("computes the standard SHA-256 file digest", () =>
    expect(hash("abc")).toBe(
      "0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    ));
  it("uses distinct schemas and encodes only opaque identifiers/hashes", () => {
    const schemas = Object.keys(schemaNames) as (keyof typeof schemaNames)[];
    expect(new Set(schemas.map(schemaText)).size).toBe(5);
    for (const kind of schemas) {
      const encoder = new SchemaEncoder(schemaText(kind));
      const encoded = encoder.encodeData([
        { name: schemaNames[kind], type: "string", value: "record-123" },
        { name: "contentHash", type: "bytes32", value: ZERO_HASH },
        { name: "evidenceHash", type: "bytes32", value: ZERO_HASH },
        { name: "level", type: "uint8", value: 0 },
      ]);
      expect(encoder.decodeData(encoded)[0].value.value).toBe("record-123");
    }
  });
});
