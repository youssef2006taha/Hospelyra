import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeSeedTarget, SeedSafetyError } from "../scripts/seedSafety.js";

const localDevelopment = {
  NODE_ENV: "development",
  MONGO_URL: "mongodb://127.0.0.1:27017/hospelyra",
};

test("seed safety accepts only an explicit local development database", () => {
  assert.doesNotThrow(() => assertSafeSeedTarget(localDevelopment));
  assert.doesNotThrow(() => assertSafeSeedTarget({
    NODE_ENV: "development",
    MONGO_URL: "mongodb://user:password@localhost:27017/hospelyra_dev",
  }));
});

test("seed safety rejects missing or non-development runtime mode", () => {
  for (const environment of [
    {},
    { ...localDevelopment, NODE_ENV: "production" },
    { ...localDevelopment, NODE_ENV: "test" },
  ]) {
    assert.throws(() => assertSafeSeedTarget(environment), SeedSafetyError);
  }
});

test("seed safety rejects remote, multi-host, production-named, and ambiguous targets", () => {
  const unsafeTargets = [
    "mongodb://db.example.com:27017/hospelyra_dev",
    "mongodb://127.0.0.1:27017/hospelyra_prod",
    "mongodb://127.0.0.1:27017/production",
    "mongodb://127.0.0.1:27017",
    "mongodb+srv://cluster.example.com/hospelyra_dev",
    "mongodb://127.0.0.1:27017,127.0.0.2:27017/hospelyra_dev",
  ];

  for (const MONGO_URL of unsafeTargets) {
    assert.throws(
      () => assertSafeSeedTarget({ NODE_ENV: "development", MONGO_URL }),
      SeedSafetyError
    );
  }
});
