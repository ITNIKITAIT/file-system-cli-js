import { FileSystem } from "./fs/FileSystem.js";

function runTests() {
  const fs = new FileSystem();

  console.log("=== File System Lab 5 Testing ===\n");

  console.log("--- Test 1: Initialization ---");
  fs.mkfs(20);
  console.log("Root directory created (inode 0). CWD is /");
  console.log("");

  console.log("--- Test 2: Directory Tree Creation ---");
  console.log("> mkdir dir1");
  fs.mkdir("dir1");
  console.log("> mkdir dir1/dir2");
  fs.mkdir("dir1/dir2");

  console.log("--- Test 3: Navigation and File Creation ---");
  console.log("> cd dir1/dir2");
  fs.cd("dir1/dir2");
  console.log("> create file.txt");
  fs.create("file.txt");
  console.log("> ls");
  fs.ls();
  console.log("");

  console.log("--- Test 4: Symbolic Links ---");
  console.log("> cd /");
  fs.cd("/");
  console.log("> symlink /dir1/dir2/file.txt /linkToKeys");
  fs.symlink("/dir1/dir2/file.txt", "linkToKeys");
  console.log("> ls");
  fs.ls();
  console.log("");

  console.log("--- Test 5: Follow Symlink (open/read) ---");
  console.log("> open linkToKeys");
  fs.open("linkToKeys");
  console.log("> write 0 10 'HelloWorld'");
  fs.write(0, 10, "HelloWorld");
  console.log("> seek 0 0");
  fs.seek(0, 0);
  console.log("> read 0 10");
  fs.read(0, 10);
  console.log("> close 0");
  fs.close(0);
  console.log("");

  console.log("--- Test 6: Symlink to Directory ---");
  console.log("> symlink /dir1 /dirLink");
  fs.symlink("/dir1", "dirLink");
  console.log("> ls dirLink");
  fs.ls("dirLink");
  console.log("");

  console.log("--- Test 7: Link/Unlink with Symlinks ---");
  console.log("> link linkToKeys hardLinkToSymlink");
  fs.link("linkToKeys", "hardLinkToSymlink");
  console.log("> stat hardLinkToSymlink");
  fs.stat("hardLinkToSymlink");
  console.log("> unlink hardLinkToSymlink");
  fs.unlink("hardLinkToSymlink");
  console.log("> stat linkToKeys");
  fs.stat("linkToKeys");
  console.log("");

  console.log("--- Test 8: Relative Paths and Parent (..) ---");
  console.log("> cd dir1");
  fs.cd("dir1");
  console.log("> ls ../dir1/dir2");
  fs.ls("../dir1/dir2");
  console.log("");

  console.log("--- Test 9: Error Handling (rmdir non-empty) ---");
  console.log("> rmdir dir2 (inside dir1, dir2 has file.txt)");
  fs.rmdir("dir2");
  console.log("");

  console.log("--- Test 10: Cleanup ---");
  console.log("> unlink dir2/file.txt");
  fs.unlink("dir2/file.txt");
  console.log("> rmdir dir2");
  fs.rmdir("dir2");
  console.log("> cd /");
  fs.cd("/");
  console.log("> rmdir dir1");
  fs.rmdir("dir1");
  console.log("> ls");
  fs.ls();

  console.log("\n=== Tests Completed ===");
}

runTests();
