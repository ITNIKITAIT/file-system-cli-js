# File System

Complete implementation of an in-memory file system driver with support for hard links and sparse files.

## Project Structure

```
src/
├── main.js              # Entry point, CLI
├── models/
│   ├── FileDescriptor.js    # File descriptor (inode)
│   ├── DirectoryEntry.js    # Directory entry
│   └── OpenFile.js          # Open file
└── fs/
    ├── FileSystem.js        # Main file system class
    ├── BlockManager.js      # Block management
    └── Commands.js          # CLI command handler
```

## Installation and Running

```bash
# Run the program
npm start

# Or directly
node src/main.js

# Run tests
npm test
```

## Available Commands

- `mkfs <n>` - Initialize filesystem with n inodes
- `stat <name>` - Show file information
- `ls` - List all files
- `create <name>` - Create a regular file
- `open <name>` - Open a file
- `close <fd>` - Close a file
- `seek <fd> <offset>` - Set file position
- `read <fd> <size>` - Read data from file
- `write <fd> <size>` - Write data to file (then enter data)
- `link <name1> <name2>` - Create hard link
- `unlink <name>` - Remove link
- `truncate <name> <size>` - Change file size
- `help` - Show list of commands
- `exit` / `quit` - Exit the program

## Usage Example

```
> mkfs 10
FS initialized with 10 inodes

> create test.txt
File created: test.txt (inode=0)

> open test.txt
fd = 0

> write 0 5
Enter data: Hello
Written 5 bytes

> seek 0 0
Position set to 0

> read 0 5
Hello

> stat test.txt
id=0, type=regular, nlink=1, size=5, nblocks=1

> link test.txt copy.txt
Link created: copy.txt -> inode 0

> ls
test.txt => regular, 0
copy.txt => regular, 0

> stat test.txt
id=0, type=regular, nlink=2, size=5, nblocks=1

> unlink test.txt
Unlinked: test.txt

> ls
copy.txt => regular, 0

> truncate copy.txt 256
Size changed to 256 bytes

> stat copy.txt
id=0, type=regular, nlink=1, size=256, nblocks=1

> close 0
fd 0 closed

> exit
```

## Requirements

- Node.js >= 12.0.0
- ES6 modules support
