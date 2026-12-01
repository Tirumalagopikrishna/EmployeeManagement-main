/**
 * seed.js — Populate the employees.records collection with sample data.
 *
 * Usage:
 *   node seed.js
 *
 * Requires ATLAS_URI in the environment or mern/server/config.env.
 */

import "./config/env.js";
import { closeDatabase, connectToDatabase } from "./db/connection.js";

const records = [
  { name: "Alice Johnson",  position: "Software Engineer",       level: "Senior" },
  { name: "Bob Martinez",   position: "Product Manager",         level: "Intern" },
  { name: "Carol Lee",      position: "UX Designer",             level: "Junior" },
  { name: "David Kim",      position: "DevOps Engineer",         level: "Intern" },
  { name: "Eva Nguyen",     position: "Data Scientist",          level: "Senior" },
  { name: "Frank Chen",     position: "Frontend Developer",      level: "Junior" },
  { name: "Grace Patel",    position: "Backend Developer",       level: "Intern" },
  { name: "Henry Okafor",   position: "QA Engineer",             level: "Junior" },
  { name: "Iris Müller",    position: "Engineering Manager",     level: "Senior" },
  { name: "James Tanaka",   position: "Security Engineer",       level: "Intern" },
];

try {
  const db = await connectToDatabase({ retries: 1 });
  const collection = db.collection("records");

  // Remove existing records to avoid duplicates on re-runs
  await collection.deleteMany({});
  const result = await collection.insertMany(records);
  console.log(`Inserted ${result.insertedCount} records into employees.records`);
} finally {
  await closeDatabase();
}
