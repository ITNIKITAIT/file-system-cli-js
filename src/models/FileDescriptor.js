export class FileDescriptor {
  constructor(id, type = "regular") {
    this.id = id;
    this.type = type;
    this.nlink = 0;
    this.size = 0;
    this.blocks = [];
  }

  getRealBlocksCount() {
    return this.blocks.filter((blockId) => blockId !== -1).length;
  }
}
