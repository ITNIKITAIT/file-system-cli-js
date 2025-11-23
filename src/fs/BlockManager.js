export class BlockManager {
  constructor(blockSize = 128) {
    this.BLOCK_SIZE = blockSize;
    this.blocks = [];
  }

  allocateBlock() {
    const blockId = this.blocks.length;
    const block = new Uint8Array(this.BLOCK_SIZE);
    this.blocks.push(block);
    return blockId;
  }

  freeBlock(blockId) {
    if (blockId >= 0 && blockId < this.blocks.length) {
      this.blocks[blockId].fill(0);
    }
  }

  getBlock(blockId) {
    if (blockId === -1) {
      return new Uint8Array(this.BLOCK_SIZE);
    }
    if (blockId >= 0 && blockId < this.blocks.length) {
      return this.blocks[blockId];
    }
    return new Uint8Array(this.BLOCK_SIZE);
  }

  writeToBlock(blockId, data, offset = 0) {
    if (blockId === -1) {
      throw new Error("Cannot write to sparse block");
    }
    if (blockId >= 0 && blockId < this.blocks.length) {
      const block = this.blocks[blockId];
      const writeSize = Math.min(data.length, this.BLOCK_SIZE - offset);
      block.set(data.subarray(0, writeSize), offset);
    }
  }

  clear() {
    this.blocks = [];
  }
}
