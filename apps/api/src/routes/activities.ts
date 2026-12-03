import { Router } from "express";
import { HttpError } from "../lib/http-error.js";
import { validate } from "../lib/validate.js";
import { requireAuth } from "../middleware/auth.js";
import {
  activityCompleteSchema,
  activitySchema,
  idParamSchema,
} from "../schemas.js";
import {
  createActivity,
  deleteActivity,
  listActivities,
  setActivityCompleted,
  updateActivity,
  type ActivityFilter,
} from "../repositories/activities.js";

export const activitiesRouter = Router();

activitiesRouter.use(requireAuth);

function parseFilter(value: unknown): ActivityFilter {
  if (value === "completed" || value === "all") {
    return value;
  }
  return "open";
}

activitiesRouter.get("/", async (req, res) => {
  const filter = parseFilter(req.query.filter);
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const activities = await listActivities({ filter, search });
  res.json({ activities });
});

activitiesRouter.post("/", async (req, res) => {
  const input = validate(activitySchema, req.body);
  const activity = await createActivity(input, req.user!.id);
  res.status(201).json({ activity });
});

activitiesRouter.put("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const input = validate(activitySchema, req.body);
  const activity = await updateActivity(id, input);

  if (!activity) {
    throw new HttpError(404, "Activity not found");
  }

  res.json({ activity });
});

activitiesRouter.patch("/:id/complete", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const { completed } = validate(activityCompleteSchema, req.body);
  const activity = await setActivityCompleted(id, completed);

  if (!activity) {
    throw new HttpError(404, "Activity not found");
  }

  res.json({ activity });
});

activitiesRouter.delete("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const deleted = await deleteActivity(id);

  if (!deleted) {
    throw new HttpError(404, "Activity not found");
  }

  res.status(204).end();
});
