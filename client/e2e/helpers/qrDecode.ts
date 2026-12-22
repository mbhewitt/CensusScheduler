import jsQR from "jsqr";
import sharp from "sharp";

// What the QR code in an <img> data URI (SVG or PNG) says when scanned.
export const decodeQr = async (dataUri: string): Promise<string | null> => {
  const [meta, body] = dataUri.split(/,([\s\S]*)/);
  const bytes = meta.includes(";base64")
    ? Buffer.from(body, "base64")
    : Buffer.from(decodeURIComponent(body));
  const { data, info } = await sharp(bytes, { density: 300 })
    .flatten({ background: "#fff" })
    .resize(600, 600, { kernel: "nearest" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return (
    jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null
  );
};
