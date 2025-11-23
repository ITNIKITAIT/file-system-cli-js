import { FileSystem } from "./fs/FileSystem.js";

function runTests() {
  const fs = new FileSystem();

  console.log("=== File System Testing ===\n");

  console.log("Test 1: Initialization");
  fs.mkfs(10);
  console.log("");

  console.log("Test 2: Create file");
  fs.create("test.txt");
  console.log("");

  console.log("Test 3: Open and write");
  fs.open("test.txt");
  fs.write(0, 5, "Hello");
  console.log("");

  console.log("Test 4: Read");
  fs.seek(0, 0);
  fs.read(0, 5);
  console.log("");

  console.log("Test 5: Statistics");
  fs.stat("test.txt");
  console.log("");

  console.log("Test 6: Hard links");
  fs.link("test.txt", "copy.txt");
  fs.ls();
  fs.stat("test.txt");
  console.log("");

  console.log("Test 7: Unlink");
  fs.unlink("test.txt");
  fs.ls();
  console.log("");

  console.log("Test 8: Truncate (sparse files)");
  fs.truncate("copy.txt", 256);
  fs.stat("copy.txt");
  console.log("");

  console.log("Test 9: Close file");
  fs.close(0);
  console.log("");

  console.log("=== All tests completed ===");
}

runTests();
