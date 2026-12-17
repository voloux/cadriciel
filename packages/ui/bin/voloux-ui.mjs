#!/usr/bin/env node
import { argv, exit } from "node:process";

import { CliOutputView, VolouxCliController } from "../dist/cli/index.js";

const controller = new VolouxCliController(new CliOutputView());
const code = await controller.run(argv.slice(2));
exit(code);
