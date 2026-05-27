import type { Config } from "jest";

const config: Config = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: "test",
  testRegex: ".*\\.integration\\.ts$",
  transform: { "^.+\\.(t|j)s$": "ts-jest" },
  testEnvironment: "node",
  testTimeout: 60000,
  setupFiles: ["<rootDir>/setup-env.ts"],
  globalSetup: "<rootDir>/global-setup.ts",
  moduleNameMapper: {
    "^@emissions/shared$":
      "<rootDir>/../../../packages/shared/src/index.ts",
  },
};

export default config;
