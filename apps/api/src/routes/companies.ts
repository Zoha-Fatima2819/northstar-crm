import { Router } from "express";
import { HttpError } from "../lib/http-error.js";
import { validate } from "../lib/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { companySchema, idParamSchema } from "../schemas.js";
import {
  createCompany,
  deleteCompany,
  listCompanies,
  updateCompany,
} from "../repositories/companies.js";

export const companiesRouter = Router();

companiesRouter.use(requireAuth);

companiesRouter.get("/", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const companies = await listCompanies(search);
  res.json({ companies });
});

companiesRouter.post("/", async (req, res) => {
  const input = validate(companySchema, req.body);
  const company = await createCompany(input, req.user!.id);
  res.status(201).json({ company });
});

companiesRouter.put("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const input = validate(companySchema, req.body);
  const company = await updateCompany(id, input, req.user!.id);

  if (!company) {
    throw new HttpError(404, "Company not found");
  }

  res.json({ company });
});

companiesRouter.delete("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const deleted = await deleteCompany(id);

  if (!deleted) {
    throw new HttpError(404, "Company not found");
  }

  res.status(204).end();
});
