import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { runMigrations } from "../src/db/migrate";
import { pool } from "../src/db/pool";

const app = createApp();
const admin = request.agent(app);

const adminEmail = "owner@acme.test";
const adminPassword = "correct-horse-battery";

let adminId = "";
let companyId = "";
let contactId = "";
let dealId = "";
let activityId = "";
let memberId = "";

beforeAll(async () => {
  await runMigrations();
  await pool.query(
    `truncate table sessions, activities, deals, contacts, companies, users
     restart identity cascade`,
  );
});

afterAll(async () => {
  await pool.end();
});

describe("auth", () => {
  it("reports that setup is required", async () => {
    const response = await request(app).get("/api/auth/setup");

    expect(response.status).toBe(200);
    expect(response.body.needsSetup).toBe(true);
  });

  it("registers the first user as an admin", async () => {
    const response = await admin.post("/api/auth/register").send({
      name: "Acme Owner",
      email: adminEmail,
      password: adminPassword,
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("admin");
    expect(response.headers["set-cookie"]).toBeDefined();
    adminId = response.body.user.id;
  });

  it("returns the signed-in user", async () => {
    const response = await admin.get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(adminEmail);
  });

  it("rejects unauthenticated API access", async () => {
    const response = await request(app).get("/api/companies");
    expect(response.status).toBe(401);
  });

  it("rejects duplicate registrations", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Duplicate",
      email: adminEmail,
      password: adminPassword,
      inviteCode: "test-invite-code",
    });

    expect(response.status).toBe(409);
  });

  it("logs out, rejects bad passwords, and logs back in", async () => {
    const logout = await admin.post("/api/auth/logout");
    expect(logout.status).toBe(204);

    const me = await admin.get("/api/auth/me");
    expect(me.status).toBe(401);

    const badLogin = await admin.post("/api/auth/login").send({
      email: adminEmail,
      password: "wrong-password",
    });
    expect(badLogin.status).toBe(401);

    const login = await admin.post("/api/auth/login").send({
      email: adminEmail,
      password: adminPassword,
    });
    expect(login.status).toBe(200);
  });

  it("requires the invite code for additional accounts", async () => {
    const withoutCode = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Team Member",
        email: "member@acme.test",
        password: "another-strong-pass",
      });
    expect(withoutCode.status).toBe(403);

    const wrongCode = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Team Member",
        email: "member@acme.test",
        password: "another-strong-pass",
        inviteCode: "nope",
      });
    expect(wrongCode.status).toBe(403);

    const success = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Team Member",
        email: "member@acme.test",
        password: "another-strong-pass",
        inviteCode: "test-invite-code",
      });
    expect(success.status).toBe(201);
    expect(success.body.user.role).toBe("member");
    memberId = success.body.user.id;
  });
});

describe("crm records", () => {
  it("validates input", async () => {
    const response = await admin.post("/api/companies").send({ name: "" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Validation failed");
    expect(response.body.details.name).toBeDefined();
  });

  it("creates a company", async () => {
    const response = await admin.post("/api/companies").send({
      name: "Acme Corporation",
      website: "https://acme.test",
      industry: "Manufacturing",
      phone: "+1 555 0100",
      notes: "Key account",
    });

    expect(response.status).toBe(201);
    expect(response.body.company.name).toBe("Acme Corporation");
    companyId = response.body.company.id;
  });

  it("creates a contact linked to the company", async () => {
    const response = await admin.post("/api/contacts").send({
      firstName: "Jane",
      lastName: "Doe",
      email: "jane@acme.test",
      title: "Operations Manager",
      companyId,
    });

    expect(response.status).toBe(201);
    expect(response.body.contact.companyName).toBe("Acme Corporation");
    contactId = response.body.contact.id;
  });

  it("creates a deal", async () => {
    const response = await admin.post("/api/deals").send({
      title: "Annual renewal",
      companyId,
      contactId,
      valueCents: 1_250_000,
      currency: "USD",
      stage: "proposal",
      expectedCloseDate: "2026-12-31",
    });

    expect(response.status).toBe(201);
    expect(response.body.deal.stage).toBe("proposal");
    expect(response.body.deal.companyName).toBe("Acme Corporation");
    dealId = response.body.deal.id;
  });

  it("creates a follow-up activity", async () => {
    const response = await admin.post("/api/activities").send({
      type: "call",
      subject: "Discuss renewal terms",
      companyId,
      contactId,
      dealId,
      dueAt: new Date(Date.now() + 86_400_000).toISOString(),
    });

    expect(response.status).toBe(201);
    expect(response.body.activity.completedAt).toBeNull();
    activityId = response.body.activity.id;
  });

  it("completes an activity", async () => {
    const response = await admin
      .patch(`/api/activities/${activityId}/complete`)
      .send({ completed: true });

    expect(response.status).toBe(200);
    expect(response.body.activity.completedAt).toEqual(expect.any(String));
  });

  it("returns dashboard totals and pipeline", async () => {
    const response = await admin.get("/api/dashboard");

    expect(response.status).toBe(200);
    expect(response.body.dashboard.totals.companies).toBe(1);
    expect(response.body.dashboard.totals.contacts).toBe(1);
    expect(response.body.dashboard.totals.openDeals).toBe(1);
    expect(response.body.dashboard.totals.openPipelineValueCents).toBe(
      1_250_000,
    );
    expect(response.body.dashboard.pipeline).toHaveLength(5);
  });

  it("updates a deal stage", async () => {
    const response = await admin.put(`/api/deals/${dealId}`).send({
      title: "Annual renewal",
      companyId,
      contactId,
      valueCents: 1_250_000,
      currency: "USD",
      stage: "won",
      expectedCloseDate: "2026-12-31",
    });

    expect(response.status).toBe(200);
    expect(response.body.deal.stage).toBe("won");
  });

  it("lists companies with search", async () => {
    const found = await admin.get("/api/companies?search=acme");
    expect(found.status).toBe(200);
    expect(found.body.companies).toHaveLength(1);

    const missing = await admin.get("/api/companies?search=nomatch");
    expect(missing.body.companies).toHaveLength(0);
  });

  it("protects the last active admin", async () => {
    const demote = await admin
      .patch(`/api/users/${adminId}`)
      .send({ role: "member" });

    expect(demote.status).toBe(400);
    expect(demote.body.error).toContain("administrator");

    const disableSelf = await admin
      .patch(`/api/users/${adminId}`)
      .send({ isActive: false });
    expect(disableSelf.status).toBe(400);
  });

  it("allows an admin to update another user", async () => {
    const response = await admin
      .patch(`/api/users/${memberId}`)
      .send({ role: "admin" });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("admin");
  });

  it("deletes records", async () => {
    const deal = await admin.delete(`/api/deals/${dealId}`);
    expect(deal.status).toBe(204);

    const contact = await admin.delete(`/api/contacts/${contactId}`);
    expect(contact.status).toBe(204);

    const company = await admin.delete(`/api/companies/${companyId}`);
    expect(company.status).toBe(204);
  });
});

describe("health", () => {
  it("reports readiness with a database connection", async () => {
    const response = await request(app).get("/api/health/ready");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });
});
