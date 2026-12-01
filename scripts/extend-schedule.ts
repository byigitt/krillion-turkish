import { writeFileSync } from "node:fs";
import { extendSchedule } from "../src/core/schedule.ts";
import { SCHEDULE_PATH, loadPool, loadSchedule } from "../src/data/load-fs.ts";

const pool = loadPool();
const before = loadSchedule();
const after = extendSchedule(before, pool);
writeFileSync(SCHEDULE_PATH, `[\n${after.map((d) => `  ${JSON.stringify(d)}`).join(",\n")}\n]\n`);
const unscheduled = pool.length - after.flat().length;
console.log(`program: ${before.length} → ${after.length} gün · programa girmeyen soru: ${unscheduled}`);
