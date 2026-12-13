import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '../../store/authStore';
import { getMethod, postMethod, deleteMethod } from '../../utils/apiService';
import { Image, Plus, Trash2, Loader2 } from 'lucide-react';

const CLOUDINARY_CLOUD_NAME = 'dkonh16z8';
const CLOUDINARY_UPLOAD_PRESET = 'ARTIST_DOCS';

async function uploadToCloudinary(file) {
  const isVideo = file.type.startsWith('video/');
  const data = new FormData();
  data.append('file', file);
  data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  data.append('cloud_name', CLOUDINARY_CLOUD_NAME);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${isVideo ? 'video' : 'image'}/upload`,
    { method: 'POST', body: data }
  );
  const json = await res.json();
  if (!json.secure_url) {
    throw new Error(json.error?.message || 'Failed to upload media');
  }
  return { url: json.secure_url, mediaType: isVideo ? 'video' : 'image' };
}

export default function ArtistPortfolio() {
  const { token } = useAuthStore();
  const [portfolio, setPortfolio] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const fileInputRef = useRef(null);

  const fetchPortfolio = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await getMethod('/artist/profile/getPortfolio', token);
      setPortfolio(Array.isArray(response?.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching portfolio:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPortfolio();
  }, [fetchPortfolio]);

  const handleAddItem = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setUploading(true);
      const { url, mediaType } = await uploadToCloudinary(file);
      const response = await postMethod(
        '/artist/profile/addPortfolio',
        {
          title: file.name.replace(/\.[^/.]+$/, '') || 'Portfolio Item',
          description: '',
          media: [{ url, mediaType }],
        },
        token
      );

      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to add portfolio item');
        return;
      }

      await fetchPortfolio();
    } catch (error) {
      console.error('Error uploading portfolio item:', error);
      alert(error?.message || 'Failed to upload portfolio item');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this item?')) return;
    try {
      setDeletingId(id);
      const response = await deleteMethod(`/artist/profile/deletePortfolio/${id}`, token);
      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to delete item');
        return;
      }
      setPortfolio((items) => items.filter((item) => item._id !== id));
    } catch (error) {
      console.error('Error deleting item:', error);
      alert('Failed to delete item');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
    <header className="bg-hero text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
        <h1 className="text-3xl font-extrabold mb-1">Portfolio</h1>
        <p className="text-white/70">Photos and videos clients see on your profile</p>
      </div>
    </header>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleFileSelected}
      />
      <button
        onClick={handleAddItem}
        disabled={uploading}
        className="mb-6 bg-gradient-to-r from-brand-600 to-brand-500 text-white px-6 py-3 rounded-full font-semibold hover:opacity-90 flex items-center disabled:opacity-60"
      >
        {uploading ? (
          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
        ) : (
          <Plus className="w-5 h-5 mr-2" />
        )}
        {uploading ? 'Uploading…' : 'Add Item'}
      </button>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-gray-200 animate-pulse rounded-2xl h-64" />
          ))}
        </div>
      ) : portfolio.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl">
          <Image className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-ink mb-2">No portfolio items</h3>
          <p className="text-gray-500">Add items to showcase your work</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {portfolio.map((item) => {
            const media = item.media?.[0] || {};
            return (
              <div key={item._id} className="bg-white rounded-2xl shadow-sm overflow-hidden relative group">
                <div className="h-64 bg-gray-200 relative">
                  {media.mediaType === 'video' ? (
                    <video src={media.url} className="w-full h-full object-cover" controls />
                  ) : (
                    <img src={media.url} alt={item.title || 'Portfolio'} className="w-full h-full object-cover" />
                  )}
                  <button
                    onClick={() => handleDelete(item._id)}
                    disabled={deletingId === item._id}
                    className="absolute top-3 right-3 bg-red-500 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-60"
                  >
                    {deletingId === item._id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {(item.title || item.description) && (
                  <div className="p-4">
                    {item.title && <p className="font-semibold text-ink text-sm">{item.title}</p>}
                    {item.description && <p className="text-gray-600 text-sm">{item.description}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
    </div>
  );
}
