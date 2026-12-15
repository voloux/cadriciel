#!/usr/bin/env node
import { argv, exit } from "node:process";

import { runVolouxCli } from "../dist/cli/index.js";

const code = await runVolouxCli(argv.slice(2));
exit(code);
