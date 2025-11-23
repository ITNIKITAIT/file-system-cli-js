export class OpenFile {
  constructor(fd, inodeId) {
    this.fd = fd;
    this.inodeId = inodeId;
    this.offset = 0;
  }
}
