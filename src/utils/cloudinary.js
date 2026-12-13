const CLOUD_NAME = 'dkonh16z8';
const UPLOAD_PRESET = 'ARTIST_DOCS'; // unsigned preset

/** Uploads an image/video File straight to Cloudinary. Returns { url, mediaType }. */
export async function uploadToCloudinary(file, preset = UPLOAD_PRESET) {
  const isVideo = file.type?.startsWith('video/');
  const data = new FormData();
  data.append('file', file);
  data.append('upload_preset', preset);
  data.append('cloud_name', CLOUD_NAME);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${isVideo ? 'video' : 'image'}/upload`, {
    method: 'POST',
    body: data,
  });
  const json = await res.json().catch(() => ({}));
  if (!json.secure_url) throw new Error(json.error?.message || 'Upload failed. Please try again.');
  return { url: json.secure_url, mediaType: isVideo ? 'video' : 'image' };
}
