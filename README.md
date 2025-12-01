# File System

Complete implementation of an in-memory file system driver with support for directories, symbolic links, hard links, and sparse files.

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
    ├── PathResolver.js      # Path resolution logic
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

## Features

- **Directories**: Support for nested directories, `.` and `..` navigation.
- **Symbolic Links**: Support for soft links pointing to files or directories.
- **Hard Links**: Support for multiple filenames pointing to the same inode.
- **Sparse Files**: Efficient storage for files with gaps.
- **Path Resolution**: Absolute and relative path navigation.

## Available Commands

- `mkfs <n>` - Initialize filesystem with n inodes
- `stat <pathname>` - Show file/directory information
- `ls [pathname]` - List directory content
- `cd <pathname>` - Change current working directory
- `mkdir <pathname>` - Create a new directory
- `rmdir <pathname>` - Remove an empty directory
- `create <pathname>` - Create a regular file
- `symlink <target> <pathname>` - Create a symbolic link
- `open <pathname>` - Open a file
- `close <fd>` - Close a file
- `seek <fd> <offset>` - Set file position
- `read <fd> <size>` - Read data from file
- `write <fd> <size>` - Write data to file (then enter data)
- `link <pathname1> <pathname2>` - Create hard link
- `unlink <pathname>` - Remove hard link (or symlink)
- `truncate <pathname> <size>` - Change file size
- `help` - Show list of commands
- `exit` / `quit` - Exit the program

## Usage Example

```
> mkfs 20
FS initialized with 20 inodes

> mkdir documents
Directory created: documents

> cd documents

> create note.txt
File created: note.txt (inode=2)

> write 0 12
Enter data: Hello World!
Written 12 bytes

> cd ..

> symlink documents/note.txt linkToNote
Symlink created: linkToNote -> documents/note.txt

> ls
. => directory, 0
.. => directory, 0
documents => directory, 1
linkToNote => symlink, 3 -> documents/note.txt

> cat linkToNote
(using read/open)
Hello World!
```

## Requirements

- Node.js >= 12.0.0
- ES6 modules support
