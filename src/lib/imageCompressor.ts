/**
 * Client-Side Image Compression & Optimization Utility
 * Mengompresi file foto/gambar dari laptop atau kamera smartphone (2MB - 12MB)
 * menjadi format JPEG/WebP yang ringan (~50KB - 120KB) dengan resolusi tetap tajam (max dimension 1200px).
 *
 * Menjamin:
 * 1. Gambar terunggah cepat tanpa terkena limit request/payload Supabase (HTTP 413)
 * 2. Gambar tersinkronisasi mulus ke smartphone (HP) via cloud
 * 3. Tidak membebani kuota localStorage browser
 */
export async function compressImageForNote(
  file: File | Blob,
  maxDimension = 1200,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    // Jika file SVG atau GIF animasi, jangan ubah ke canvas
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        // Latar belakang putih untuk menangani PNG transparan saat dikonversi ke JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        try {
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch {
          resolve(e.target?.result as string);
        }
      };
      img.onerror = () => {
        resolve(e.target?.result as string);
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
