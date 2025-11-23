import { FileDescriptor } from "../models/FileDescriptor.js";
import { DirectoryEntry } from "../models/DirectoryEntry.js";
import { OpenFile } from "../models/OpenFile.js";
import { BlockManager } from "./BlockManager.js";

export class FileSystem {
  constructor() {
    this.BLOCK_SIZE = 128;
    this.blockManager = new BlockManager(this.BLOCK_SIZE);
    this.inodes = [];
    this.rootDirectory = [];
    this.openFiles = new Map();
    this.nextFd = 0;
  }

  mkfs(n) {
    this.blockManager.clear();
    this.inodes = [];
    this.rootDirectory = [];
    this.openFiles.clear();
    this.nextFd = 0;

    for (let i = 0; i < n; i++) {
      this.inodes.push(null);
    }

    console.log(`FS initialized with ${n} inodes`);
  }

  findFreeInode() {
    for (let i = 0; i < this.inodes.length; i++) {
      if (this.inodes[i] === null) {
        return i;
      }
    }
    return -1;
  }

  findDirectoryEntry(name) {
    return this.rootDirectory.find(
      (entry) => entry.name === name && !entry.isDeleted()
    );
  }

  isNameTaken(name) {
    return this.findDirectoryEntry(name) !== undefined;
  }

  stat(name) {
    const entry = this.findDirectoryEntry(name);
    if (!entry) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[entry.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const nblocks = inode.getRealBlocksCount();
    console.log(
      `id=${inode.id}, type=${inode.type}, nlink=${inode.nlink}, size=${inode.size}, nblocks=${nblocks}`
    );
  }

  ls() {
    const entries = this.rootDirectory.filter((entry) => !entry.isDeleted());

    if (entries.length === 0) {
      console.log("(empty)");
      return;
    }

    for (const entry of entries) {
      const inode = this.inodes[entry.inodeId];
      if (inode) {
        console.log(`${entry.name} => ${inode.type}, ${entry.inodeId}`);
      }
    }
  }

  create(name) {
    if (name.length > 255) {
      console.log("Error: filename too long (max 255 characters)");
      return;
    }

    if (this.isNameTaken(name)) {
      console.log("Error: file already exists");
      return;
    }

    const inodeId = this.findFreeInode();
    if (inodeId === -1) {
      console.log("Error: no free inodes");
      return;
    }

    const inode = new FileDescriptor(inodeId, "regular");
    inode.nlink = 1;
    inode.size = 0;
    inode.blocks = [];
    this.inodes[inodeId] = inode;

    const entry = new DirectoryEntry(name, inodeId);
    this.rootDirectory.push(entry);

    console.log(`File created: ${name} (inode=${inodeId})`);
  }

  open(name) {
    const entry = this.findDirectoryEntry(name);
    if (!entry) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[entry.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const fd = this.nextFd;
    this.nextFd++;

    const openFile = new OpenFile(fd, entry.inodeId);
    openFile.offset = 0;
    this.openFiles.set(fd, openFile);

    console.log(`fd = ${fd}`);
  }

  close(fd) {
    const openFile = this.openFiles.get(fd);
    if (!openFile) {
      console.log("Error: invalid file descriptor");
      return;
    }

    const inode = this.inodes[openFile.inodeId];
    this.openFiles.delete(fd);

    console.log(`fd ${fd} closed`);

    if (inode && inode.nlink === 0) {
      this.deleteInode(inode.id);
    }
  }

  deleteInode(inodeId) {
    const inode = this.inodes[inodeId];
    if (!inode) return;

    for (const blockId of inode.blocks) {
      if (blockId !== -1) {
        this.blockManager.freeBlock(blockId);
      }
    }

    this.inodes[inodeId] = null;
  }

  seek(fd, offset) {
    const openFile = this.openFiles.get(fd);
    if (!openFile) {
      console.log("Error: invalid file descriptor");
      return;
    }

    openFile.offset = Math.max(0, offset);
    console.log(`Position set to ${openFile.offset}`);
  }

  read(fd, size) {
    const openFile = this.openFiles.get(fd);
    if (!openFile) {
      console.log("Error: invalid file descriptor");
      return;
    }

    const inode = this.inodes[openFile.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const availableSize = Math.max(0, inode.size - openFile.offset);
    const readSize = Math.min(size, availableSize);

    if (readSize === 0) {
      console.log("");
      return;
    }

    const result = new Uint8Array(readSize);
    let bytesRead = 0;
    let currentOffset = openFile.offset;

    while (bytesRead < readSize) {
      const blockIndex = Math.floor(currentOffset / this.BLOCK_SIZE);
      const offsetInBlock = currentOffset % this.BLOCK_SIZE;
      const bytesToRead = Math.min(
        readSize - bytesRead,
        this.BLOCK_SIZE - offsetInBlock
      );

      if (blockIndex < inode.blocks.length) {
        const blockId = inode.blocks[blockIndex];
        const block = this.blockManager.getBlock(blockId);
        result.set(
          block.subarray(offsetInBlock, offsetInBlock + bytesToRead),
          bytesRead
        );
      } else {
        result.fill(0, bytesRead, bytesRead + bytesToRead);
      }

      bytesRead += bytesToRead;
      currentOffset += bytesToRead;
    }

    openFile.offset += readSize;

    let output = "";
    for (let i = 0; i < result.length; i++) {
      if (result[i] === 0) {
        output += "\\0";
      } else {
        output += String.fromCharCode(result[i]);
      }
    }
    console.log(output);
  }

  write(fd, size, data) {
    const openFile = this.openFiles.get(fd);
    if (!openFile) {
      console.log("Error: invalid file descriptor");
      return;
    }

    const inode = this.inodes[openFile.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const dataArray = new Uint8Array(size);
    for (let i = 0; i < size && i < data.length; i++) {
      dataArray[i] = data.charCodeAt(i);
    }

    let bytesWritten = 0;
    let currentOffset = openFile.offset;

    while (bytesWritten < size) {
      const blockIndex = Math.floor(currentOffset / this.BLOCK_SIZE);
      const offsetInBlock = currentOffset % this.BLOCK_SIZE;
      const bytesToWrite = Math.min(
        size - bytesWritten,
        this.BLOCK_SIZE - offsetInBlock
      );

      while (inode.blocks.length <= blockIndex) {
        inode.blocks.push(-1);
      }

      let blockId = inode.blocks[blockIndex];
      if (blockId === -1) {
        const chunk = dataArray.subarray(
          bytesWritten,
          bytesWritten + bytesToWrite
        );
        const isZero = chunk.every((byte) => byte === 0);

        if (!isZero) {
          blockId = this.blockManager.allocateBlock();
          inode.blocks[blockIndex] = blockId;
        }
      }

      if (blockId !== -1) {
        const chunk = dataArray.subarray(
          bytesWritten,
          bytesWritten + bytesToWrite
        );
        this.blockManager.writeToBlock(blockId, chunk, offsetInBlock);
      }

      bytesWritten += bytesToWrite;
      currentOffset += bytesToWrite;
    }

    const newSize = Math.max(inode.size, openFile.offset + size);
    inode.size = newSize;

    openFile.offset += size;

    console.log(`Written ${size} bytes`);
  }

  link(name1, name2) {
    if (name2.length > 255) {
      console.log("Error: filename too long (max 255 characters)");
      return;
    }

    const entry1 = this.findDirectoryEntry(name1);
    if (!entry1) {
      console.log("Error: source file not found");
      return;
    }

    if (this.isNameTaken(name2)) {
      console.log("Error: target name already exists");
      return;
    }

    const inode = this.inodes[entry1.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const entry2 = new DirectoryEntry(name2, entry1.inodeId);
    this.rootDirectory.push(entry2);

    inode.nlink++;

    console.log(`Link created: ${name2} -> inode ${inode.id}`);
  }

  unlink(name) {
    const entry = this.findDirectoryEntry(name);
    if (!entry) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[entry.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    entry.inodeId = -1;

    inode.nlink--;

    console.log(`Unlinked: ${name}`);

    if (inode.nlink === 0) {
      const isOpen = Array.from(this.openFiles.values()).some(
        (openFile) => openFile.inodeId === inode.id
      );

      if (!isOpen) {
        this.deleteInode(inode.id);
      }
    }
  }

  truncate(name, size) {
    if (size < 0) {
      console.log("Error: size cannot be negative");
      return;
    }

    const entry = this.findDirectoryEntry(name);
    if (!entry) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[entry.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const oldSize = inode.size;

    if (size > oldSize) {
      inode.size = size;
    } else if (size < oldSize) {
      const oldBlockCount = Math.ceil(oldSize / this.BLOCK_SIZE);
      const newBlockCount = Math.ceil(size / this.BLOCK_SIZE);

      for (let i = newBlockCount; i < oldBlockCount; i++) {
        if (i < inode.blocks.length) {
          const blockId = inode.blocks[i];
          if (blockId !== -1) {
            this.blockManager.freeBlock(blockId);
          }
          inode.blocks[i] = -1;
        }
      }

      if (newBlockCount < inode.blocks.length) {
        inode.blocks = inode.blocks.slice(0, newBlockCount);
      }

      inode.size = size;
    }

    console.log(`Size changed to ${size} bytes`);
  }
}
