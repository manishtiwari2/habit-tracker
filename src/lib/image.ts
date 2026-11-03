/** Largest picture file we will even try to read. */
const MAX_INPUT_BYTES = 8 * 1024 * 1024;

/**
 * Turns any photo into a small square JPEG for a profile picture: cropped to the
 * middle, 256 px wide, about 20-40 KB. That keeps uploads fast on a phone and the
 * storage bucket tiny (its limit is 512 KB). Throws a readable message if the
 * file is not a usable picture.
 */
export async function toAvatarJpeg(file: File, size = 256): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a picture file.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("That picture is too large. Please pick one under 8 MB.");

  let bitmap: ImageBitmap;
  try {
    // "from-image" applies the phone's rotation, so portraits are not sideways.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("We could not read that picture. Try a JPG or PNG.");
  }

  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser cannot resize pictures.");
  ctx.fillStyle = "#000"; // a transparent PNG would otherwise turn black in JPEG anyway
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("We could not prepare that picture.");
  return blob;
}
