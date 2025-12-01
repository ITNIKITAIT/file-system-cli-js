import { FileDescriptor } from "../models/FileDescriptor.js";
import { DirectoryEntry } from "../models/DirectoryEntry.js";
import { OpenFile } from "../models/OpenFile.js";
import { BlockManager } from "./BlockManager.js";
import { PathResolver } from "./PathResolver.js";

export class FileSystem {
  constructor() {
    this.BLOCK_SIZE = 128;
    this.blockManager = new BlockManager(this.BLOCK_SIZE);
    this.inodes = [];
    this.openFiles = new Map();
    this.nextFd = 0;
    this.currentDirInode = 0;
    this.pathResolver = new PathResolver(this);

    this.encoder = new TextEncoder();
    this.decoder = new TextDecoder();
  }

  mkfs(n) {
    this.blockManager.clear();
    this.inodes = [];
    this.openFiles.clear();
    this.nextFd = 0;

    for (let i = 0; i < n; i++) {
      this.inodes.push(null);
    }

    const rootInode = new FileDescriptor(0, "directory");
    rootInode.nlink = 2;

    this.inodes[0] = rootInode;

    this._writeDirectory(0, [
      new DirectoryEntry(".", 0),
      new DirectoryEntry("..", 0),
    ]);

    this.currentDirInode = 0;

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

  _readInodeBytes(inode) {
    if (!inode) return new Uint8Array(0);
    const buffer = new Uint8Array(inode.size);
    let offset = 0;

    for (const blockId of inode.blocks) {
      if (offset >= inode.size) break;

      let bytesToRead = Math.min(this.BLOCK_SIZE, inode.size - offset);

      if (blockId !== -1) {
        const block = this.blockManager.getBlock(blockId);
        buffer.set(block.subarray(0, bytesToRead), offset);
      }

      offset += bytesToRead;
    }
    return buffer;
  }

  _writeInodeBytes(inode, data) {
    const size = data.length;
    inode.size = size;

    const neededBlocks = Math.ceil(size / this.BLOCK_SIZE);

    while (inode.blocks.length > neededBlocks) {
      const blockId = inode.blocks.pop();
      if (blockId !== -1) this.blockManager.freeBlock(blockId);
    }

    while (inode.blocks.length < neededBlocks) {
      inode.blocks.push(-1);
    }

    let offset = 0;
    for (let i = 0; i < neededBlocks; i++) {
      let blockId = inode.blocks[i];
      if (blockId === -1) {
        blockId = this.blockManager.allocateBlock();
        inode.blocks[i] = blockId;
      }

      const start = offset;
      const end = Math.min(size, offset + this.BLOCK_SIZE);
      const chunk = data.subarray(start, end);

      this.blockManager.writeToBlock(blockId, chunk, 0);
      offset += end - start;
    }
  }

  _readDirectory(inodeId) {
    const inode = this.inodes[inodeId];
    if (!inode || inode.type !== "directory") return [];

    const data = this._readInodeBytes(inode);
    if (data.length === 0) return [];

    try {
      const json = this.decoder.decode(data);
      if (!json) return [];
      const entries = JSON.parse(json);
      return entries.map((e) => {
        const de = new DirectoryEntry(e.name, e.inodeId);
        return de;
      });
    } catch (e) {
      console.error("Error reading directory:", e);
      return [];
    }
  }

  _writeDirectory(inodeId, entries) {
    const inode = this.inodes[inodeId];
    if (!inode || inode.type !== "directory") return;

    const json = JSON.stringify(entries);
    const data = this.encoder.encode(json);
    this._writeInodeBytes(inode, data);
  }

  _readSymlink(inodeId) {
    const inode = this.inodes[inodeId];
    if (!inode || inode.type !== "symlink") return "";
    const data = this._readInodeBytes(inode);
    return this.decoder.decode(data);
  }

  resolvePath(pathname, options) {
    return this.pathResolver.resolve(pathname, options);
  }

  stat(pathname) {
    const result = this.resolvePath(pathname);
    if (!result) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[result.inodeId];
    if (!inode) {
      console.log("Error: inode not found");
      return;
    }

    const nblocks = inode.getRealBlocksCount();
    console.log(
      `id=${inode.id}, type=${inode.type}, nlink=${inode.nlink}, size=${inode.size}, nblocks=${nblocks}`
    );
  }

  ls(pathname = ".") {
    const result = this.resolvePath(pathname);
    if (!result) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[result.inodeId];
    if (!inode) {
      console.log("Error: No such file or directory");
      return;
    }

    if (inode.type !== "directory") {
      console.log(`${result.name} => ${inode.type}, ${result.inodeId}`);
      return;
    }

    const entries = this._readDirectory(result.inodeId);
    if (entries.length === 0) {
      console.log("(empty)");
      return;
    }

    for (const entry of entries) {
      const entryInode = this.inodes[entry.inodeId];
      if (entryInode) {
        let extra = "";
        if (entryInode.type === "symlink") {
          const target = this._readSymlink(entry.inodeId);
          extra = ` -> ${target}`;
        }
        console.log(
          `${entry.name} => ${entryInode.type}, ${entry.inodeId}${extra}`
        );
      }
    }
  }

  create(pathname) {
    if (pathname.endsWith("/")) {
      console.log("Error: cannot create file with trailing slash");
      return;
    }

    const lastSlash = pathname.lastIndexOf("/");
    let parentPath, name;

    if (lastSlash === -1) {
      parentPath = ".";
      name = pathname;
    } else if (lastSlash === 0) {
      parentPath = "/";
      name = pathname.substring(1);
    } else {
      parentPath = pathname.substring(0, lastSlash);
      name = pathname.substring(lastSlash + 1);
    }

    if (name.length > 255) {
      console.log("Error: filename too long");
      return;
    }

    const inodeId = this.findFreeInode();
    if (inodeId === -1) {
      console.log("Error: no free inodes");
      return;
    }

    const parentResult = this.resolvePath(parentPath);
    if (!parentResult) {
      console.log("Error: parent directory not found");
      return;
    }

    const parentInode = this.inodes[parentResult.inodeId];
    if (parentInode.type !== "directory") {
      console.log("Error: parent is not a directory");
      return;
    }

    const entries = this._readDirectory(parentResult.inodeId);
    if (entries.find((e) => e.name === name)) {
      console.log("Error: file already exists");
      return;
    }

    const inode = new FileDescriptor(inodeId, "regular");
    inode.nlink = 1;
    inode.size = 0;
    inode.blocks = [];
    this.inodes[inodeId] = inode;

    entries.push(new DirectoryEntry(name, inodeId));
    this._writeDirectory(parentResult.inodeId, entries);

    console.log(`File created: ${name} (inode=${inodeId})`);
  }

  mkdir(pathname) {
    if (pathname.endsWith("/")) pathname = pathname.slice(0, -1);

    const lastSlash = pathname.lastIndexOf("/");
    let parentPath, name;

    if (lastSlash === -1) {
      parentPath = ".";
      name = pathname;
    } else if (lastSlash === 0) {
      parentPath = "/";
      name = pathname.substring(1);
    } else {
      parentPath = pathname.substring(0, lastSlash);
      name = pathname.substring(lastSlash + 1);
    }

    const parentResult = this.resolvePath(parentPath);
    if (!parentResult) {
      console.log("Error: parent directory not found");
      return;
    }

    const inodeId = this.findFreeInode();
    if (inodeId === -1) {
      console.log("Error: no free inodes");
      return;
    }

    const parentInode = this.inodes[parentResult.inodeId];
    if (parentInode.type !== "directory") {
      console.log("Error: parent is not a directory");
      return;
    }

    const entries = this._readDirectory(parentResult.inodeId);
    if (entries.find((e) => e.name === name)) {
      console.log("Error: directory already exists");
      return;
    }

    const inode = new FileDescriptor(inodeId, "directory");
    inode.nlink = 2;
    this.inodes[inodeId] = inode;

    this._writeDirectory(inodeId, [
      new DirectoryEntry(".", inodeId),
      new DirectoryEntry("..", parentResult.inodeId),
    ]);

    entries.push(new DirectoryEntry(name, inodeId));
    this._writeDirectory(parentResult.inodeId, entries);
    parentInode.nlink++;

    console.log(`Directory created: ${name}`);
  }

  rmdir(pathname) {
    const result = this.resolvePath(pathname, { noFollowLast: true });
    if (!result) {
      console.log("Error: path not found");
      return;
    }

    const inode = this.inodes[result.inodeId];
    if (inode.type !== "directory") {
      console.log("Error: not a directory");
      return;
    }

    if (result.name === "." || result.name === "..") {
      console.log("Error: cannot remove . or ..");
      return;
    }

    const entries = this._readDirectory(result.inodeId);
    if (entries.length > 2) {
      console.log("Error: directory not empty");
      return;
    }

    const parentInode = this.inodes[result.parentInodeId];
    const parentEntries = this._readDirectory(result.parentInodeId);
    const newParentEntries = parentEntries.filter(
      (e) => e.name !== result.name
    );
    this._writeDirectory(result.parentInodeId, newParentEntries);

    parentInode.nlink--;

    this.deleteInode(result.inodeId);
    console.log(`Directory removed: ${result.name}`);
  }

  cd(pathname) {
    const result = this.resolvePath(pathname);
    if (!result) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[result.inodeId];
    if (inode.type !== "directory") {
      console.log("Error: not a directory");
      return;
    }

    this.currentDirInode = result.inodeId;
  }

  symlink(target, pathname) {
    if (pathname.endsWith("/")) {
      console.log("Error: invalid path");
      return;
    }

    const lastSlash = pathname.lastIndexOf("/");
    let parentPath, name;

    if (lastSlash === -1) {
      parentPath = ".";
      name = pathname;
    } else if (lastSlash === 0) {
      parentPath = "/";
      name = pathname.substring(1);
    } else {
      parentPath = pathname.substring(0, lastSlash);
      name = pathname.substring(lastSlash + 1);
    }

    const parentResult = this.resolvePath(parentPath);
    if (!parentResult) {
      console.log("Error: parent directory not found");
      return;
    }

    const entries = this._readDirectory(parentResult.inodeId);
    if (entries.find((e) => e.name === name)) {
      console.log("Error: file already exists");
      return;
    }

    const inodeId = this.findFreeInode();
    if (inodeId === -1) {
      console.log("Error: no free inodes");
      return;
    }

    const inode = new FileDescriptor(inodeId, "symlink");
    inode.nlink = 1;
    this.inodes[inodeId] = inode;

    const data = this.encoder.encode(target);
    this._writeInodeBytes(inode, data);

    entries.push(new DirectoryEntry(name, inodeId));
    this._writeDirectory(parentResult.inodeId, entries);

    console.log(`Symlink created: ${name} -> ${target}`);
  }

  open(pathname) {
    const result = this.resolvePath(pathname);
    if (!result) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[result.inodeId];
    if (!inode || inode.type === "directory") {
      console.log("Error: cannot open directory");
      return;
    }

    const fd = this.nextFd;
    this.nextFd++;

    const openFile = new OpenFile(fd, result.inodeId);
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
    if (!inode) return;

    const buffer = this._readInodeBytes(inode);
    const start = Math.min(openFile.offset, buffer.length);
    const end = Math.min(start + size, buffer.length);

    const chunk = buffer.subarray(start, end);
    openFile.offset += chunk.length;

    let output = "";
    for (let i = 0; i < chunk.length; i++) {
      if (chunk[i] === 0) output += "\\0";
      else output += String.fromCharCode(chunk[i]);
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
    if (!inode) return;

    let buffer = this._readInodeBytes(inode);

    const requiredSize = openFile.offset + size;
    if (requiredSize > buffer.length) {
      const newBuffer = new Uint8Array(requiredSize);
      newBuffer.set(buffer);
      buffer = newBuffer;
    }

    for (let i = 0; i < size && i < data.length; i++) {
      buffer[openFile.offset + i] = data.charCodeAt(i);
    }

    this._writeInodeBytes(inode, buffer);
    openFile.offset += size;

    console.log(`Written ${size} bytes`);
  }

  link(pathname1, pathname2) {
    const res1 = this.resolvePath(pathname1, { noFollowLast: true });
    if (!res1) {
      console.log("Error: source file not found");
      return;
    }

    const inode = this.inodes[res1.inodeId];
    if (inode.type === "directory") {
      console.log("Error: cannot link to directory");
      return;
    }

    if (pathname2.endsWith("/")) {
      console.log("Error");
      return;
    }
    const lastSlash = pathname2.lastIndexOf("/");
    let parentPath =
      lastSlash === -1
        ? "."
        : lastSlash === 0
        ? "/"
        : pathname2.substring(0, lastSlash);
    let name =
      lastSlash === -1 ? pathname2 : pathname2.substring(lastSlash + 1);

    const res2 = this.resolvePath(parentPath);
    if (!res2) {
      console.log("Error: target directory not found");
      return;
    }

    const entries = this._readDirectory(res2.inodeId);
    if (entries.find((e) => e.name === name)) {
      console.log("Error: target name already exists");
      return;
    }

    entries.push(new DirectoryEntry(name, inode.id));
    this._writeDirectory(res2.inodeId, entries);

    inode.nlink++;
    console.log(`Link created: ${name} -> inode ${inode.id}`);
  }

  unlink(pathname) {
    const res = this.resolvePath(pathname, { noFollowLast: true });
    if (!res) {
      console.log("Error: file not found");
      return;
    }

    const inode = this.inodes[res.inodeId];
    if (inode.type === "directory") {
      console.log("Error: cannot unlink directory (use rmdir)");
      return;
    }

    const parentEntries = this._readDirectory(res.parentInodeId);
    const newEntries = parentEntries.filter((e) => e.name !== res.name);
    this._writeDirectory(res.parentInodeId, newEntries);

    inode.nlink--;
    console.log(`Unlinked: ${res.name}`);

    if (inode.nlink === 0) {
      const isOpen = Array.from(this.openFiles.values()).some(
        (openFile) => openFile.inodeId === inode.id
      );
      if (!isOpen) {
        this.deleteInode(inode.id);
      }
    }
  }

  truncate(pathname, size) {
    const res = this.resolvePath(pathname);
    if (!res) {
      console.log("Error: file not found");
      return;
    }
    const inode = this.inodes[res.inodeId];
    if (!inode || inode.type !== "regular") {
      console.log("Error: invalid file type");
      return;
    }

    if (size < 0) return;

    let buffer = this._readInodeBytes(inode);
    if (size < buffer.length) {
      buffer = buffer.subarray(0, size);
    } else if (size > buffer.length) {
      const newBuffer = new Uint8Array(size);
      newBuffer.set(buffer);
      buffer = newBuffer;
    }

    this._writeInodeBytes(inode, buffer);
    console.log(`Size changed to ${size} bytes`);
  }
}
