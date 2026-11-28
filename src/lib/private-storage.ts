import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import net from "node:net";

function storageRoot() {
  const configured = process.env.PRIVATE_FILE_STORAGE_DIR;
  if (process.env.NODE_ENV === "production" && !configured) {
    throw new Error("PRIVATE_FILE_STORAGE_DIR در محیط تولید تنظیم نشده است.");
  }
  const root = path.resolve(configured || path.join(process.cwd(), ".private-storage"));
  const publicDir = path.resolve(process.cwd(), "public");
  if (root === publicDir || root.startsWith(publicDir + path.sep)) {
    throw new Error("فضای فایل خصوصی نباید داخل پوشه public باشد.");
  }
  return root;
}

export function newStorageKey(projectId: string, deliveryId: string) {
  return path.posix.join(projectId, deliveryId, randomUUID());
}

function safePath(key: string) {
  if (!key || key.includes("\\") || key.startsWith("/") || key.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("کلید ذخیره‌سازی نامعتبر است.");
  }
  const root = storageRoot();
  const target = path.resolve(root, key);
  if (!target.startsWith(root + path.sep)) throw new Error("مسیر ذخیره‌سازی نامعتبر است.");
  return target;
}

export async function writePrivateFile(key: string, bytes: Buffer) {
  const target = safePath(key);
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  await writeFile(target, bytes, { flag: "wx", mode: 0o600 });
}

export async function readPrivateFile(key: string) {
  return readFile(safePath(key));
}

export async function removePrivateFile(key: string) {
  await rm(safePath(key), { force: true });
}

export function sha256(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

// ClamAV INSTREAM protocol. Production uploads fail closed unless a scanner is configured.
export async function scanWithClamAV(bytes: Buffer): Promise<"CLEAN" | "INFECTED" | "UNAVAILABLE"> {
  const host = process.env.CLAMAV_HOST;
  const port = Number(process.env.CLAMAV_PORT || 3310);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return "UNAVAILABLE";
  return new Promise(resolve => {
    const socket = net.createConnection({ host, port });
    let response = "";
    let settled = false;
    const finish = (result: "CLEAN" | "INFECTED" | "UNAVAILABLE") => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(15000, () => finish("UNAVAILABLE"));
    socket.on("error", () => finish("UNAVAILABLE"));
    socket.on("data", chunk => {
      response += chunk.toString("utf8");
      if (response.includes("OK")) finish("CLEAN");
      else if (response.includes("FOUND")) finish("INFECTED");
      else if (response.includes("ERROR")) finish("UNAVAILABLE");
    });
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      const chunkSize = 64 * 1024;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        const chunk = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
        const length = Buffer.alloc(4);
        length.writeUInt32BE(chunk.length, 0);
        socket.write(length);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}
