import { isHostLaunch } from "@/src/agent/install";
import { runHost } from "@/tools/agent/host";
import { runServer } from "@/tools/agent/server";
import { install } from "@/tools/agent/setup";

const args = process.argv.slice(2);

if (args[0] === "install") {
  await install(args.slice(1));
} else if (isHostLaunch(args)) {
  await runHost();
} else {
  await runServer();
}
