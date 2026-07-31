import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMethod, postMethod } from '../utils/apiService';
import { ShoppingBag, Heart, Star, Search, AlertCircle } from 'lucide-react';

export default function Shop() {
  const { token } = useAuthStore();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistedIds, setWishlistedIds] = useState(new Set());
  const [pendingCartId, setPendingCartId] = useState(null);
  const [pendingWishlistId, setPendingWishlistId] = useState(null);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await getMethod('/client/shop/products', token);
      const data = Array.isArray(response?.data) ? response.data : [];
      setProducts(data);
    } catch (err) {
      console.error('Error fetching products:', err);
      setError(err?.message || 'Failed to load products');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchWishlistIds = useCallback(async () => {
    if (!token) return;
    try {
      const response = await getMethod('/client/shop/wishlist', token);
      const products = Array.isArray(response?.data?.products) ? response.data.products : [];
      setWishlistedIds(new Set(products.map((p) => String(p.productId?._id || p.productId))));
    } catch (err) {
      console.error('Error fetching wishlist:', err);
    }
  }, [token]);

  useEffect(() => {
    fetchProducts();
    fetchWishlistIds();
  }, [fetchProducts, fetchWishlistIds]);

  const handleAddToCart = async (productId) => {
    if (!token) {
      alert('Please log in to add items to your cart');
      return;
    }
    try {
      setPendingCartId(productId);
      const response = await postMethod('/client/shop/cart/add', { productId, quantity: 1 }, token);
      if (response?.error) {
        alert(response.error);
      } else if (response?.success === false) {
        alert(response?.message || 'Failed to add to cart');
      } else {
        alert('Added to cart');
      }
    } catch (err) {
      console.error('Error adding to cart:', err);
      alert('Failed to add to cart');
    } finally {
      setPendingCartId(null);
    }
  };

  const handleToggleWishlist = async (productId) => {
    if (!token) {
      alert('Please log in to use your wishlist');
      return;
    }
    const isWishlisted = wishlistedIds.has(String(productId));
    try {
      setPendingWishlistId(productId);
      const path = isWishlisted ? '/client/shop/wishlist/remove' : '/client/shop/wishlist/add';
      const response = await postMethod(path, { productId }, token);
      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to update wishlist');
        return;
      }
      setWishlistedIds((prev) => {
        const next = new Set(prev);
        if (isWishlisted) {
          next.delete(String(productId));
        } else {
          next.add(String(productId));
        }
        return next;
      });
    } catch (err) {
      console.error('Error updating wishlist:', err);
      alert('Failed to update wishlist');
    } finally {
      setPendingWishlistId(null);
    }
  };

  const filteredProducts = products.filter((product) =>
    product.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Shop</h1>
        <p className="text-gray-600">Browse our collection of products</p>
      </div>

      <div className="relative mb-8">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Search products..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-gray-200 animate-pulse rounded-2xl h-80" />
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Couldn't load products</h3>
          <p className="text-gray-500 mb-4">{error}</p>
          <button
            onClick={fetchProducts}
            className="bg-[#4D55CC] text-white px-6 py-2 rounded-full font-semibold hover:opacity-90"
          >
            Retry
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-20">
          <ShoppingBag className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No products found</h3>
          <p className="text-gray-500">Check back later for new products!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProducts.map((product) => {
            const image = product.images?.[0]?.url;
            const isWishlisted = wishlistedIds.has(String(product._id));
            return (
              <div
                key={product._id}
                className="bg-white rounded-2xl shadow-sm hover:shadow-lg transition-shadow overflow-hidden"
              >
                <div className="h-48 bg-gray-200 relative">
                  {image && (
                    <img src={image} alt={product.name} className="w-full h-full object-cover" />
                  )}
                  <button
                    onClick={() => handleToggleWishlist(product._id)}
                    disabled={pendingWishlistId === product._id}
                    className="absolute top-3 right-3 bg-white rounded-full p-2 shadow-md hover:bg-red-50 disabled:opacity-50"
                  >
                    <Heart
                      className={`w-5 h-5 ${isWishlisted ? 'text-red-500 fill-red-500' : 'text-gray-600'}`}
                    />
                  </button>
                  {!product.inStock && (
                    <span className="absolute bottom-3 left-3 bg-gray-900/80 text-white text-xs font-semibold px-2 py-1 rounded-full">
                      Out of stock
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 mb-1">{product.name}</h3>
                  <div className="flex items-center mb-2">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    <span className="text-sm text-gray-600 ml-1">
                      {product.rating?.average ? product.rating.average.toFixed(1) : 'New'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold text-gray-900">₹{product.price}</span>
                    <button
                      onClick={() => handleAddToCart(product._id)}
                      disabled={!product.inStock || pendingCartId === product._id}
                      className="bg-[#4D55CC] text-white px-4 py-2 rounded-full text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                    >
                      {pendingCartId === product._id ? 'Adding…' : 'Add to Cart'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
