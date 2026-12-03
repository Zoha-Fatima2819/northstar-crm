import { Router } from "express";
import { HttpError } from "../lib/http-error.js";
import { validate } from "../lib/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { contactSchema, idParamSchema } from "../schemas.js";
import {
  createContact,
  deleteContact,
  listContacts,
  updateContact,
} from "../repositories/contacts.js";

export const contactsRouter = Router();

contactsRouter.use(requireAuth);

contactsRouter.get("/", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const contacts = await listContacts(search);
  res.json({ contacts });
});

contactsRouter.post("/", async (req, res) => {
  const input = validate(contactSchema, req.body);
  const contact = await createContact(input, req.user!.id);
  res.status(201).json({ contact });
});

contactsRouter.put("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const input = validate(contactSchema, req.body);
  const contact = await updateContact(id, input, req.user!.id);

  if (!contact) {
    throw new HttpError(404, "Contact not found");
  }

  res.json({ contact });
});

contactsRouter.delete("/:id", async (req, res) => {
  const { id } = validate(idParamSchema, req.params);
  const deleted = await deleteContact(id);

  if (!deleted) {
    throw new HttpError(404, "Contact not found");
  }

  res.status(204).end();
});
