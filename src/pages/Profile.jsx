import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod, putMethod } from '../utils/apiService';
import { formatMobile, getInitials } from '../utils/authApi';
import { ArrowLeft, User, Mail, MapPin, MessageCircle, Camera } from 'lucide-react';

const CLOUDINARY_CLOUD_NAME = 'dkonh16z8';
const CLOUDINARY_UPLOAD_PRESET = 'ARTIST_DOCS';

function resolveProfilePhoto(data) {
  if (!data || typeof data !== 'object') return null;
  return (
    data.profilePicture ||
    data.profilePhoto ||
    data.profilePic ||
    data.artistProfile?.profilePhoto ||
    data.adharfront ||
    null
  );
}

async function uploadProfileImage(file) {
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  form.append('cloud_name', CLOUDINARY_CLOUD_NAME);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: form }
  );
  const json = await res.json();
  if (!res.ok || !json.secure_url) {
    throw new Error(json?.error?.message || 'Image upload failed');
  }
  return json.secure_url;
}

export default function Profile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const { token, username, city, setUsername, setCity } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [imageError, setImageError] = useState(false);
  const [formData, setFormData] = useState({
    name: username || '',
    mobile: '',
    email: '',
    city: city || '',
    address: '',
  });

  useEffect(() => {
    fetchProfile();
  }, [token]);

  const fetchProfile = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const response = await getMethod('/client/profile', token);
      if (response?.success || response?.data) {
        const data = response.data || response;
        setFormData({
          name: data.name || data.username || username || '',
          mobile: data.mobile || '',
          email: data.email || '',
          city: data.city || city || '',
          address: data.address || '',
        });
        const pic = resolveProfilePhoto(data);
        if (pic) {
          setProfileImage(pic);
          setImageError(false);
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePickPhoto = () => {
    if (!token) {
      alert('Please log in to update your photo');
      return;
    }
    fileInputRef.current?.click();
  };

  const handlePhotoSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setUploadingPhoto(true);
      const url = await uploadProfileImage(file);
      const response = await putMethod('/client/profile', { profilePicture: url }, token);
      if (response?.error) {
        throw new Error(response.error);
      }
      if (response?.success || response?.data) {
        const saved =
          response?.data?.profilePicture ||
          response?.data?.data?.profilePicture ||
          url;
        setProfileImage(saved);
        setImageError(false);
      } else {
        alert(response?.message || 'Failed to update photo');
      }
    } catch (error) {
      console.error('Photo upload error:', error);
      alert(error?.message || 'Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name?.trim()) {
      alert('Please enter your name');
      return;
    }

    try {
      setSaving(true);
      const response = await putMethod(
        '/client/profile',
        {
          name: formData.name.trim(),
          email: formData.email?.trim() || undefined,
          city: formData.city?.trim() || undefined,
          address: formData.address?.trim() || undefined,
        },
        token
      );

      if (response?.success || response?.data) {
        setUsername(formData.name.trim());
        if (formData.city) setCity(formData.city.trim());
        alert('Profile updated');
        navigate('/account');
      } else {
        alert(response?.message || response?.error || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      alert(error?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] flex items-center justify-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#021d5c]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] pb-10">
      <div className="bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#3d4db8] pb-20">
        <div className="max-w-lg mx-auto px-5 pt-6">
          <Link
            to="/account"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/15 text-white mb-5 hover:bg-white/25"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-white text-2xl font-bold">Edit Profile</h1>
          <p className="text-white/70 text-sm mt-1">Keep your Gigzi details up to date</p>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-5 -mt-12">
        <div className="bg-white rounded-3xl pt-5 pb-6 px-5 text-center border border-[#EEF0F6] shadow-lg shadow-[#021d5c]/8">
          <div className="relative inline-block mb-3">
            {!imageError && profileImage ? (
              <img
                src={profileImage}
                alt=""
                className="w-24 h-24 rounded-full object-cover bg-[#EEF0F6]"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[#021d5c] flex items-center justify-center">
                <span className="text-white text-3xl font-bold tracking-widest">
                  {getInitials(formData.name || username)}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={handlePickPhoto}
              disabled={uploadingPhoto}
              className="absolute bottom-0 right-0 bg-white rounded-full p-2 border border-[#EEF0F6] shadow-sm disabled:opacity-60"
              aria-label="Update profile photo"
            >
              {uploadingPhoto ? (
                <span className="block w-4 h-4 rounded-full border-2 border-[#021d5c]/30 border-t-[#021d5c] animate-spin" />
              ) : (
                <Camera className="w-4 h-4 text-[#021d5c]" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoSelected}
            />
          </div>
          <p className="text-gray-900 text-lg font-bold">
            {formData.name || username || 'Your profile'}
          </p>
          <p className="text-gray-400 text-xs mt-1">
            {uploadingPhoto ? 'Uploading photo…' : 'Tap the camera to update your photo'}
          </p>
          {formData.mobile ? (
            <div className="flex items-center justify-center mt-1.5 text-gray-500 text-sm">
              <MessageCircle className="w-3.5 h-3.5 text-[#128C7E] mr-1" />
              {formatMobile(formData.mobile)}
            </div>
          ) : null}
        </div>

        <div className="mt-6">
          <p className="text-[#021d5c] text-sm font-bold mb-3 uppercase tracking-wide">
            Personal details
          </p>

          <div className="mb-4">
            <label className="text-gray-500 text-xs font-semibold mb-2 ml-1 block">Name *</label>
            <div className="bg-white rounded-2xl px-4 py-3.5 border border-[#EEF0F6] flex items-center">
              <User className="w-[18px] h-[18px] text-gray-400 shrink-0" />
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter your full name"
                className="flex-1 ml-3 text-gray-900 outline-none bg-transparent"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="text-gray-500 text-xs font-semibold mb-2 ml-1 block">Mobile</label>
            <div className="bg-[#F3F5FB] rounded-2xl px-4 py-3.5 border border-[#EEF0F6] flex items-center">
              <MessageCircle className="w-[18px] h-[18px] text-[#128C7E] shrink-0" />
              <span className="flex-1 ml-3 text-gray-700">
                {formData.mobile ? formatMobile(formData.mobile) : 'Not linked'}
              </span>
              <span className="text-[10px] text-gray-400 font-semibold uppercase">Via OTP</span>
            </div>
            <p className="text-gray-400 text-xs mt-1.5 ml-1">
              Login number can&apos;t be changed here
            </p>
          </div>

          <div className="mb-4">
            <label className="text-gray-500 text-xs font-semibold mb-2 ml-1 block">
              Email (optional)
            </label>
            <div className="bg-white rounded-2xl px-4 py-3.5 border border-[#EEF0F6] flex items-center">
              <Mail className="w-[18px] h-[18px] text-gray-400 shrink-0" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="Enter your email"
                className="flex-1 ml-3 text-gray-900 outline-none bg-transparent"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="text-gray-500 text-xs font-semibold mb-2 ml-1 block">City</label>
            <div className="bg-white rounded-2xl px-4 py-3.5 border border-[#EEF0F6] flex items-center">
              <MapPin className="w-[18px] h-[18px] text-gray-400 shrink-0" />
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="Enter your city"
                className="flex-1 ml-3 text-gray-900 outline-none bg-transparent"
              />
            </div>
          </div>

          <div className="mb-6">
            <label className="text-gray-500 text-xs font-semibold mb-2 ml-1 block">Address</label>
            <div className="bg-white rounded-2xl px-4 py-3.5 border border-[#EEF0F6] min-h-[100px]">
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Enter street address"
                rows={4}
                className="w-full text-gray-900 outline-none bg-transparent resize-none"
              />
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-gradient-to-r from-[#021d5c] via-[#06328c] to-[#3d4db8] text-white py-4 rounded-2xl font-bold hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
