import fs from "node:fs";
import path from "node:path";

const uploadPath = path.resolve(process.cwd(), "apps/api/uploads");

export function getOptimizedLocalImageUrl(imageUrl: string) {
  try {
    const parsed = new URL(imageUrl);
    if (!parsed.pathname.startsWith("/uploads/")) {
      return imageUrl;
    }

    const fileName = parsed.pathname.split("/").pop();
    if (!fileName) {
      return imageUrl;
    }

    const optimizedFileName = `${fileName}.webp`;
    const optimizedPath = path.join(uploadPath, optimizedFileName);

    if (!fs.existsSync(optimizedPath)) {
      return imageUrl;
    }

    parsed.pathname = `/uploads/${optimizedFileName}`;
    return parsed.toString();
  } catch {
    return imageUrl;
  }
}
