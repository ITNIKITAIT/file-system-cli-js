import { FileSystem } from "./fs/FileSystem.js";
import { Commands } from "./fs/Commands.js";

function main() {
  console.log("=== File System Driver ===");
  console.log('Type "help" for list of commands');
  console.log("");

  const fs = new FileSystem();
  const commands = new Commands(fs);
  commands.init();
}

main();
