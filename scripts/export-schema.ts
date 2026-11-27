import { mkdirSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { bundleSchema } from "../src/import/bundle-schema";

mkdirSync("schema", { recursive: true });
writeFileSync("schema/import-bundle.schema.json", JSON.stringify(z.toJSONSchema(bundleSchema), null, 2));
console.log("wrote schema/import-bundle.schema.json");
