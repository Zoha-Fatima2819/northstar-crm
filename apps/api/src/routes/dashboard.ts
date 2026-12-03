import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { getDashboard } from "../repositories/dashboard.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get("/", async (_req, res) => {
  const dashboard = await getDashboard();
  res.json({ dashboard });
});
