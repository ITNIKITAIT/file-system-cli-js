import readline from "readline";

export class Commands {
  constructor(fileSystem) {
    this.fs = fileSystem;
    this.rl = null;
  }

  init() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: "> ",
    });

    this.rl.prompt();

    this.rl.on("line", async (line) => {
      const trimmed = line.trim();
      if (trimmed === "") {
        this.rl.prompt();
        return;
      }

      try {
        await this.processCommand(trimmed);
      } catch (error) {
        console.log(`Error: ${error.message}`);
      }

      this.rl.prompt();
    });

    this.rl.on("close", () => {
      console.log("\nGoodbye!");
      process.exit(0);
    });
  }

  async processCommand(line) {
    const parts = line.split(/\s+/);
    const command = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (command) {
      case "help":
        this.showHelp();
        break;

      case "exit":
      case "quit":
        this.rl.close();
        break;

      case "mkfs":
        if (args.length !== 1) {
          console.log("Usage: mkfs <n>");
          return;
        }
        const n = parseInt(args[0], 10);
        if (isNaN(n) || n <= 0) {
          console.log("Error: n must be a positive integer");
          return;
        }
        this.fs.mkfs(n);
        break;

      case "stat":
        if (args.length !== 1) {
          console.log("Usage: stat <name>");
          return;
        }
        this.fs.stat(args[0]);
        break;

      case "ls":
        this.fs.ls();
        break;

      case "create":
        if (args.length !== 1) {
          console.log("Usage: create <name>");
          return;
        }
        this.fs.create(args[0]);
        break;

      case "open":
        if (args.length !== 1) {
          console.log("Usage: open <name>");
          return;
        }
        this.fs.open(args[0]);
        break;

      case "close":
        if (args.length !== 1) {
          console.log("Usage: close <fd>");
          return;
        }
        const fd = parseInt(args[0], 10);
        if (isNaN(fd)) {
          console.log("Error: fd must be a number");
          return;
        }
        this.fs.close(fd);
        break;

      case "seek":
        if (args.length !== 2) {
          console.log("Usage: seek <fd> <offset>");
          return;
        }
        const seekFd = parseInt(args[0], 10);
        const offset = parseInt(args[1], 10);
        if (isNaN(seekFd) || isNaN(offset)) {
          console.log("Error: fd and offset must be numbers");
          return;
        }
        this.fs.seek(seekFd, offset);
        break;

      case "read":
        if (args.length !== 2) {
          console.log("Usage: read <fd> <size>");
          return;
        }
        const readFd = parseInt(args[0], 10);
        const readSize = parseInt(args[1], 10);
        if (isNaN(readFd) || isNaN(readSize) || readSize < 0) {
          console.log(
            "Error: fd must be a number, size must be a non-negative number"
          );
          return;
        }
        this.fs.read(readFd, readSize);
        break;

      case "write":
        if (args.length !== 2) {
          console.log("Usage: write <fd> <size>");
          return;
        }
        const writeFd = parseInt(args[0], 10);
        const writeSize = parseInt(args[1], 10);
        if (isNaN(writeFd) || isNaN(writeSize) || writeSize < 0) {
          console.log(
            "Error: fd must be a number, size must be a non-negative number"
          );
          return;
        }
        const data = await this.prompt("Enter data: ");
        this.fs.write(writeFd, writeSize, data);
        break;

      case "link":
        if (args.length !== 2) {
          console.log("Usage: link <name1> <name2>");
          return;
        }
        this.fs.link(args[0], args[1]);
        break;

      case "unlink":
        if (args.length !== 1) {
          console.log("Usage: unlink <name>");
          return;
        }
        this.fs.unlink(args[0]);
        break;

      case "truncate":
        if (args.length !== 2) {
          console.log("Usage: truncate <name> <size>");
          return;
        }
        const truncateSize = parseInt(args[1], 10);
        if (isNaN(truncateSize) || truncateSize < 0) {
          console.log("Error: size must be a non-negative number");
          return;
        }
        this.fs.truncate(args[0], truncateSize);
        break;

      default:
        console.log(`Unknown command: ${command}`);
        console.log('Type "help" for list of commands');
        break;
    }
  }

  prompt(question) {
    return new Promise((resolve) => {
      this.rl.question(question, (answer) => {
        resolve(answer);
      });
    });
  }

  showHelp() {
    console.log("Available commands:");
    console.log(
      "  mkfs <n>              - Initialize filesystem with n inodes"
    );
    console.log("  stat <name>           - Show file information");
    console.log("  ls                    - List all files");
    console.log("  create <name>         - Create a regular file");
    console.log("  open <name>           - Open a file");
    console.log("  close <fd>            - Close a file");
    console.log("  seek <fd> <offset>    - Set file position");
    console.log("  read <fd> <size>      - Read data from file");
    console.log("  write <fd> <size>     - Write data to file");
    console.log("  link <name1> <name2>  - Create hard link");
    console.log("  unlink <name>         - Remove hard link");
    console.log("  truncate <name> <size> - Change file size");
    console.log("  help                  - Show this help");
    console.log("  exit/quit             - Exit the program");
  }
}
