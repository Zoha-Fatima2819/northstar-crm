import { Router } from "express";
import type { HelloResponse } from "@fullstack/shared";

export const helloRouter = Router();

helloRouter.get("/", (_req, res) => {
  const body: HelloResponse = {
    message: "Hello from the production-ready API",
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(body);
});
