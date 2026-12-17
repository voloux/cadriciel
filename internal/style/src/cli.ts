import { argv, exit } from "node:process";

import { CliUsageView, StyleCliController } from "./cli/index.js";

const controller = new StyleCliController(new CliUsageView());
exit(controller.run(argv.slice(2)));
