import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMethod, postMethod } from '../utils/apiService';
import { Heart, Trash2, AlertCircle } from 'lucide-react';

export default function Wishlist() {
  const { token } = useAuthStore();
  const [wishlistItems, setWishlistItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState(null);

  const fetchWishlist = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const response = await getMethod('/client/shop/wishlist', token);
      const products = Array.isArray(response?.data?.products) ? response.data.products : [];
      setWishlistItems(products);
    } catch (err) {
      console.error('Error fetching wishlist:', err);
      setError(err?.message || 'Failed to load wishlist');
      setWishlistItems([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  const removeItem = async (productId) => {
    try {
      setPendingId(productId);
      const response = await postMethod('/client/shop/wishlist/remove', { productId }, token);
      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to remove from wishlist');
        return;
      }
      setWishlistItems((items) => items.filter((item) => String(item.productId?._id) !== String(productId)));
    } catch (err) {
      console.error('Error removing from wishlist:', err);
      alert('Failed to remove from wishlist');
    } finally {
      setPendingId(null);
    }
  };

  const addToCart = async (productId) => {
    try {
      setPendingId(productId);
      const response = await postMethod('/client/shop/cart/add', { productId, quantity: 1 }, token);
      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to add to cart');
        return;
      }
      alert('Added to cart');
    } catch (err) {
      console.error('Error adding to cart:', err);
      alert('Failed to add to cart');
    } finally {
      setPendingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-20">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#4D55CC]" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">My Wishlist</h1>
        <p className="text-gray-600">Items you've saved for later</p>
      </div>

      {error ? (
        <div className="text-center py-20 bg-white rounded-2xl">
          <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Couldn't load your wishlist</h3>
          <p className="text-gray-500 mb-4">{error}</p>
          <button
            onClick={fetchWishlist}
            className="bg-[#4D55CC] text-white px-6 py-2 rounded-full font-semibold hover:opacity-90"
          >
            Retry
          </button>
        </div>
      ) : wishlistItems.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl">
          <Heart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Your wishlist is empty</h3>
          <p className="text-gray-500">Add items to your wishlist to see them here</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlistItems.map((entry) => {
            const product = entry.productId || {};
            const image = product.images?.[0]?.url;
            return (
              <div
                key={entry._id || product._id}
                className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden"
              >
                <div className="h-48 bg-gray-200 relative">
                  {image && (
                    <img src={image} alt={product.name} className="w-full h-full object-cover" />
                  )}
                  <button
                    onClick={() => removeItem(product._id)}
                    disabled={pendingId === product._id}
                    className="absolute top-3 right-3 bg-white rounded-full p-2 shadow-md hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="w-5 h-5 text-red-600" />
                  </button>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 mb-1">{product.name || 'Product'}</h3>
                  <p className="text-lg font-bold text-gray-900">₹{product.price ?? 0}</p>
                  <button
                    onClick={() => addToCart(product._id)}
                    disabled={!product.inStock || pendingId === product._id}
                    className="w-full mt-3 bg-[#4D55CC] text-white py-2 rounded-full text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                  >
                    {product.inStock === false ? 'Out of stock' : 'Add to Cart'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
