import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NeonHttpDatabase<typeof schema>;

let instance: DB | undefined;

function isNeon(url: string) {
  return /\.neon\.tech|\.neon\.build/.test(url);
}

export function getDb(): DB {
  if (!instance) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    instance = isNeon(url)
      ? drizzle(neon(url), { schema })
      : (drizzlePg(new Pool({ connectionString: url, max: 5 }), { schema }) as unknown as DB);
  }
  return instance;
}

export { schema };
