import "../config/env.js";
import { MongoClient, ServerApiVersion } from "mongodb";

const DB_NAME = process.env.DB_NAME?.trim() || "employees";

let client;
let db;
let connectPromise;

function createClient() {
  const uri = process.env.ATLAS_URI?.trim();
  if (!uri) {
    throw new Error(
      "ATLAS_URI environment variable is not set. Configure it in Render Environment Variables or mern/server/config.env."
    );
  }

  return new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
    appName: "devrel-github-javascript-mern",
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    maxPoolSize: 10,
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Connect to MongoDB Atlas (with brief retry for transient startup blips)
 * and cache the database handle.
 */
export async function connectToDatabase({ retries = 3, retryDelayMs = 2000 } = {}) {
  if (db) {
    return db;
  }
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    let lastError;
    for (let attempt = 1; attempt <= retries; attempt += 1) {
      const candidateClient = createClient();
      try {
        await candidateClient.connect();
        const candidateDb = candidateClient.db(DB_NAME);
        await candidateDb.command({ ping: 1 });
        client = candidateClient;
        db = candidateDb;
        console.log(`Connected to MongoDB database "${DB_NAME}".`);
        return db;
      } catch (err) {
        lastError = err;
        await candidateClient.close().catch(() => {});
        console.error(
          `MongoDB connection attempt ${attempt}/${retries} failed: ${err.message}`
        );
        if (attempt < retries) {
          await delay(retryDelayMs);
        }
      }
    }
    throw lastError;
  })();

  try {
    return await connectPromise;
  } finally {
    connectPromise = null;
  }
}

/**
 * Return the active MongoDB database instance.
 */
export function getDb() {
  if (!db) {
    throw new Error("Database has not been initialized. Call connectToDatabase() first.");
  }
  return db;
}

/**
 * Ping MongoDB to verify live database connectivity for health checks.
 */
export async function pingDatabase() {
  await getDb().command({ ping: 1 });
}

/**
 * Close the MongoDB client cleanly on shutdown.
 */
export async function closeDatabase() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}
