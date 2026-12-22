import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadOnCloudinary = async (buffer: Buffer, filename: string) => {
  try {
    const isDocx =
      /\.docx$/i.test(filename) ||
      (buffer.byteLength >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04);

    const rawBase = filename.replace(/\.(pdf|docx|png|jpe?g|webp)$/i, "") || "document";
    const safeBase = rawBase.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "document";
    const publicId = isDocx
      ? `${Date.now()}-${safeBase}.docx`
      : `${Date.now()}-${safeBase}`;

    const response = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: isDocx ? "raw" : "auto",
          folder: "recruitment",
          public_id: publicId,
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      uploadStream.end(buffer);
    });

    return (response as { secure_url?: string })?.secure_url ?? null;
  } catch {
    return null;
  }
};