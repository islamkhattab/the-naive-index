/**
 * Loads the board at build time (static export) and validates it against the contract.
 * A board that doesn't match the schema fails the build (principle 6).
 */
import raw from "@/data/latest.json";
import { Latest } from "@/lib/schema";

export const board = Latest.parse(raw);
