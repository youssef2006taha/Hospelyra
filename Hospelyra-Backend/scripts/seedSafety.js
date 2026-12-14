export class SeedSafetyError extends Error {
  constructor(message) {
    super(message);
    this.name = "SeedSafetyError";
  }
}

export const assertSafeSeedTarget = ({ NODE_ENV, MONGO_URL } = {}) => {
  if (typeof NODE_ENV !== "string" || NODE_ENV.trim() !== "development") {
    throw new SeedSafetyError(
      "Seeding is allowed only when NODE_ENV is explicitly set to development."
    );
  }

  if (typeof MONGO_URL !== "string" || !MONGO_URL.trim()) {
    throw new SeedSafetyError(
      "MONGO_URL must explicitly identify a local development database."
    );
  }

  const connectionString = MONGO_URL.trim();
  if (!connectionString.startsWith("mongodb://")) {
    throw new SeedSafetyError(
      "Seeding requires a single local MongoDB connection, not a remote or SRV target."
    );
  }

  const authority = connectionString.slice("mongodb://".length).split(/[/?#]/, 1)[0];
  const hosts = authority.slice(authority.lastIndexOf("@") + 1);
  if (hosts.includes(",")) {
    throw new SeedSafetyError(
      "Seeding requires a single local MongoDB connection, not a remote or SRV target."
    );
  }

  let target;
  try {
    target = new URL(connectionString);
  } catch {
    throw new SeedSafetyError("MONGO_URL is not a valid MongoDB connection string.");
  }

  const host = target.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new SeedSafetyError(
      "Seeding is allowed only against a local MongoDB host."
    );
  }

  const database = decodeURIComponent(target.pathname.slice(1).split("/")[0] || "");
  if (!database || /prod|production|live/i.test(database)) {
    throw new SeedSafetyError(
      "MONGO_URL must name an explicit, non-production development database."
    );
  }
};
