export class PathResolver {
  constructor(fs) {
    this.fs = fs;
  }

  resolve(pathname, options = {}) {
    if (!pathname) return null;

    const { noFollowLast = false } = options;

    let currentInodeId = pathname.startsWith("/") ? 0 : this.fs.currentDirInode;
    let parts = pathname.split("/").filter((p) => p.length > 0);

    if (parts.length === 0) {
      return { inodeId: 0, parentInodeId: 0, name: "." };
    }

    let symlinkCount = 0;
    let parentInodeId = currentInodeId;
    let lastComponentName = ".";

    let queue = [...parts];

    while (queue.length > 0) {
      const part = queue.shift();
      lastComponentName = part;

      if (part === ".") {
        continue;
      }

      if (part === "..") {
        const entries = this.fs._readDirectory(currentInodeId);
        const dotdotEntry = entries.find((e) => e.name === "..");
        if (dotdotEntry) {
          parentInodeId = currentInodeId;
          currentInodeId = dotdotEntry.inodeId;
        }
        continue;
      }

      const currentInode = this.fs.inodes[currentInodeId];
      if (!currentInode || currentInode.type !== "directory") {
        return null;
      }

      const entries = this.fs._readDirectory(currentInodeId);
      const entry = entries.find((e) => e.name === part);

      if (!entry) {
        return null;
      }

      const nextInodeId = entry.inodeId;
      const nextInode = this.fs.inodes[nextInodeId];

      if (!nextInode) return null;

      const isLast = queue.length === 0;
      if (nextInode.type === "symlink") {
        if (isLast && noFollowLast) {
          return {
            inodeId: nextInodeId,
            parentInodeId: currentInodeId,
            name: part,
          };
        }

        if (symlinkCount >= 40) {
          throw new Error("Too many symlinks");
        }
        symlinkCount++;

        const targetPath = this.fs._readSymlink(nextInodeId);
        const targetParts = targetPath.split("/").filter((p) => p.length > 0);

        if (targetPath.startsWith("/")) {
          currentInodeId = 0;
        }

        queue = [...targetParts, ...queue];

        if (targetPath.startsWith("/")) {
          parentInodeId = 0;
        }
      } else {
        parentInodeId = currentInodeId;
        currentInodeId = nextInodeId;
      }
    }

    return {
      inodeId: currentInodeId,
      parentInodeId: parentInodeId,
      name: lastComponentName,
    };
  }
}
