import express from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../db/connection.js";

const router = express.Router();

const COLLECTION_NAME = "records";
const MAX_TEXT_LENGTH = 120;
const MAX_LEVEL_LENGTH = 50;

function getRecordsCollection() {
  return getDb().collection(COLLECTION_NAME);
}

function parseObjectId(rawId) {
  if (typeof rawId !== "string" || !ObjectId.isValid(rawId)) {
    return null;
  }
  const objectId = new ObjectId(rawId);
  return objectId.toHexString() === rawId.toLowerCase() ? objectId : null;
}

function validateNonEmptyString(value, fieldName, maxLength) {
  if (typeof value !== "string") {
    return { error: `"${fieldName}" must be a string.` };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { error: `"${fieldName}" is required and cannot be empty.` };
  }
  if (trimmed.length > maxLength) {
    return { error: `"${fieldName}" must be at most ${maxLength} characters.` };
  }
  return { value: trimmed };
}

function validateRecordPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const fieldSpecs = [
    ["name", MAX_TEXT_LENGTH],
    ["position", MAX_TEXT_LENGTH],
    ["level", MAX_LEVEL_LENGTH],
  ];

  const sanitized = {};
  for (const [field, maxLength] of fieldSpecs) {
    const rawValue = body[field];
    if (rawValue === undefined) {
      if (!partial) {
        return { error: `"${field}" is required.` };
      }
      continue;
    }

    const result = validateNonEmptyString(rawValue, field, maxLength);
    if (result.error) {
      return { error: result.error };
    }
    sanitized[field] = result.value;
  }

  if (partial && Object.keys(sanitized).length === 0) {
    return { error: "At least one updatable field (name, position, level) must be provided." };
  }

  return { value: sanitized };
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Retrieve all employee records
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const results = await getRecordsCollection().find({}).toArray();
    res.status(200).json(results);
  })
);

// Retrieve a single employee record by ID
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const objectId = parseObjectId(req.params.id);
    if (!objectId) {
      return res.status(400).json({ error: "Invalid record ID format." });
    }

    const result = await getRecordsCollection().findOne({ _id: objectId });
    if (!result) {
      return res.status(404).json({ error: "Record not found." });
    }

    res.status(200).json(result);
  })
);

// Create a new employee record
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { value, error } = validateRecordPayload(req.body, { partial: false });
    if (error) {
      return res.status(400).json({ error });
    }

    const result = await getRecordsCollection().insertOne(value);
    res.status(201).json(result);
  })
);

// Update an employee record by ID
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const objectId = parseObjectId(req.params.id);
    if (!objectId) {
      return res.status(400).json({ error: "Invalid record ID format." });
    }

    const { value, error } = validateRecordPayload(req.body, { partial: true });
    if (error) {
      return res.status(400).json({ error });
    }

    const result = await getRecordsCollection().updateOne(
      { _id: objectId },
      { $set: value }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: "Record not found." });
    }

    res.status(200).json(result);
  })
);

// Delete an employee record by ID
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const objectId = parseObjectId(req.params.id);
    if (!objectId) {
      return res.status(400).json({ error: "Invalid record ID format." });
    }

    const result = await getRecordsCollection().deleteOne({ _id: objectId });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Record not found." });
    }

    res.status(200).json(result);
  })
);

export default router;
