import { describe, it, expect } from "vitest";
import { GET, POST } from "../app/api/actions/check/route";

describe("Solana Action", () => {
  it("GET returns the card with Actions headers and an external-link action", async () => {
    const r = GET(new Request("https://lagan.test/api/actions/check"));
    expect(r.headers.get("X-Action-Version")).toBeTruthy();
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const b = await r.json();
    expect(b.title).toMatch(/losses/);
    expect(b.links.actions[0].type).toBe("external-link");
  });
  it("POST with an account returns an external link and never a transaction", async () => {
    const acct = "27Uxj4LHnB8j5rBkXqbFG1FCnqeZj367MZUzMta8G299";
    const r = await POST(new Request("https://lagan.test/api/actions/check", { method: "POST", body: JSON.stringify({ account: acct }) }));
    const b = await r.json();
    expect(b.type).toBe("external-link");
    expect(b.externalLink).toContain(`/w/${acct}`);
    expect(b.transaction).toBeUndefined();
  });
  it("POST rejects a bad account", async () => {
    const r = await POST(new Request("https://lagan.test/api/actions/check", { method: "POST", body: JSON.stringify({ account: "nope" }) }));
    expect(r.status).toBe(400);
  });
});
