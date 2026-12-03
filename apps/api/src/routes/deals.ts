import { Router } from "express";
import { DEAL_STAGES, type DealStage } from "@fullstack/shared";
import { HttpError } from "../lib/http-error.js";
import { validate } from "../lib/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { dealSchema, idParamSchema } from "../schemas.js";
import {
  createDeal,
  deleteDeal,
  listDeals,
  updateDeal,
} from "../repositories/deals.js";

export const dealsRouter = Router();

dealsRouter.use(requireAuth);

function parseStage(value: unknown): DealStage | undefined {
  return typeof value === "string" &&
    (DEAL_STAGES as readonly string[]).includes(value)
    ? (value as DealStage)
    : undefined;
}

dealsRouter.get("/", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const stage = parseStage(req.query.stage);
  const deals = await listDeals({ search, stage });
  res.json({ deals });
});

dealsRouter.post("/", async (req, res) => {
  const input = validate(dealSchema, req.body);
  const deal = await createDeal(input, req.user!.id);
  res.status(201).json({ deal });
});

dealsRouter.put("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const input = validate(dealSchema, req.body);
  const deal = await updateDeal(id, input, req.user!.id);

  if (!deal) {
    throw new HttpError(404, "Deal not found");
  }

  res.json({ deal });
});

dealsRouter.delete("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const deleted = await deleteDeal(id);

  if (!deleted) {
    throw new HttpError(404, "Deal not found");
  }

  res.status(204).end();
});
