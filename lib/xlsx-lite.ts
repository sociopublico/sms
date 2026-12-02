import { inflateRawSync } from "node:zlib";

/** Lee un xlsx (zip) sin dependencias. Alcanza para las fichas de proyecto. */
export function unzip(data: Buffer): Map<string, Buffer> {
  const eocdSig = 0x06054b50;
  let eocd = -1;
  const min = Math.max(0, data.length - 22 - 65535);
  for (let i = data.length - 22; i >= min; i--) {
    if (data.readUInt32LE(i) === eocdSig) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("El archivo no es un spreadsheet válido.");

  const count = data.readUInt16LE(eocd + 10);
  const cdOffset = data.readUInt32LE(eocd + 16);
  if (cdOffset === 0xffffffff) throw new Error("Ese spreadsheet es demasiado grande para leerlo acá.");

  const files = new Map<string, Buffer>();
  let pointer = cdOffset;
  for (let n = 0; n < count; n++) {
    if (pointer + 46 > data.length || data.readUInt32LE(pointer) !== 0x02014b50) {
      throw new Error("El spreadsheet está dañado.");
    }
    const method = data.readUInt16LE(pointer + 10);
    const compSize = data.readUInt32LE(pointer + 20);
    const nameLen = data.readUInt16LE(pointer + 28);
    const extraLen = data.readUInt16LE(pointer + 30);
    const commentLen = data.readUInt16LE(pointer + 32);
    const localOffset = data.readUInt32LE(pointer + 42);
    const name = data.subarray(pointer + 46, pointer + 46 + nameLen).toString("utf8");
    const localNameLen = data.readUInt16LE(localOffset + 26);
    const localExtraLen = data.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = data.subarray(start, start + compSize);
    const content =
      method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed) : null;
    if (!content) throw new Error(`No pude leer ${name} dentro del spreadsheet.`);
    files.set(name, content);
    pointer += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}
