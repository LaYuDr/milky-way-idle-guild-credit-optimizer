import fs from "node:fs";
import path from "node:path";

function readMetadata(root) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const pkg = read("package.json");
  const lock = read("package-lock.json");
  if (!lock.packages?.[""]) throw new Error("package-lock.json 缺少根包信息，无法同步版本。");
  return { pkg, lock };
}

export function verifyPackageVersion(root) {
  const { pkg, lock } = readMetadata(root);
  if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error(`无效项目版本：${pkg.version}`);
  if (lock.version !== pkg.version || lock.packages[""].version !== pkg.version) {
    throw new Error(
      `版本不一致：package.json=${pkg.version}，锁文件=${lock.version}，锁文件根包=${lock.packages[""].version}`
    );
  }
  return pkg.version;
}

export function writePackageVersion(root, version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`无效项目版本：${version}`);
  // Parse both files before writing either; preserve every dependency record.
  const { pkg, lock } = readMetadata(root);
  pkg.version = lock.version = lock.packages[""].version = version;
  for (const [file, value] of [
    ["package.json", pkg],
    ["package-lock.json", lock]
  ]) {
    fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + "\n");
  }
}
