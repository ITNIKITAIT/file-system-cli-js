export class DirectoryEntry {
  constructor(name, inodeId) {
    this.name = name;
    this.inodeId = inodeId;
  }

  isDeleted() {
    return this.inodeId === -1;
  }
}
