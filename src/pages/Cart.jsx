import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMethod, postMethod } from '../utils/apiService';
import { ShoppingCart, Trash2, Plus, Minus, AlertCircle } from 'lucide-react';

export default function Cart() {
  const { token } = useAuthStore();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const fetchCart = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const response = await getMethod('/client/shop/cart', token);
      const items = Array.isArray(response?.data?.items) ? response.data.items : [];
      setCartItems(items);
    } catch (err) {
      console.error('Error fetching cart:', err);
      setError(err?.message || 'Failed to load cart');
      setCartItems([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const updateQuantity = async (itemId, newQuantity) => {
    if (newQuantity < 1) {
      removeItem(itemId);
      return;
    }
    try {
      setUpdatingId(itemId);
      const response = await postMethod('/client/shop/cart/update', { itemId, quantity: newQuantity }, token);
      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to update quantity');
        return;
      }
      setCartItems((items) =>
        items.map((item) => (item._id === itemId ? { ...item, quantity: newQuantity } : item))
      );
    } catch (err) {
      console.error('Error updating quantity:', err);
      alert('Failed to update quantity');
    } finally {
      setUpdatingId(null);
    }
  };

  const removeItem = async (itemId) => {
    try {
      setUpdatingId(itemId);
      const response = await postMethod('/client/shop/cart/remove', { itemId }, token);
      if (response?.error || response?.success === false) {
        alert(response?.error || response?.message || 'Failed to remove item');
        return;
      }
      setCartItems((items) => items.filter((item) => item._id !== itemId));
    } catch (err) {
      console.error('Error removing item:', err);
      alert('Failed to remove item');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCheckout = () => {
    alert('Shop checkout is coming soon. Please check back later.');
  };

  const total = cartItems.reduce(
    (sum, item) => sum + (item.productId?.price ?? item.price ?? 0) * (item.quantity || 1),
    0
  );

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-20">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#4D55CC]" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Shopping Cart</h1>
        <p className="text-gray-600">Review your items</p>
      </div>

      {error ? (
        <div className="text-center py-20 bg-white rounded-2xl">
          <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Couldn't load your cart</h3>
          <p className="text-gray-500 mb-4">{error}</p>
          <button
            onClick={fetchCart}
            className="bg-[#4D55CC] text-white px-6 py-2 rounded-full font-semibold hover:opacity-90"
          >
            Retry
          </button>
        </div>
      ) : cartItems.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl">
          <ShoppingCart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Your cart is empty</h3>
          <p className="text-gray-500 mb-6">Add items to your cart to see them here</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <div className="space-y-4 mb-6">
            {cartItems.map((item) => {
              const product = item.productId || {};
              const image = product.images?.[0]?.url;
              const price = product.price ?? item.price ?? 0;
              return (
                <div key={item._id} className="flex items-center justify-between border-b pb-4">
                  <div className="flex items-center flex-1">
                    <div className="w-20 h-20 bg-gray-200 rounded-xl mr-4 overflow-hidden">
                      {image && (
                        <img src={image} alt={product.name} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">{product.name || 'Product'}</h3>
                      <p className="text-gray-600 text-sm">₹{price}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center border rounded-lg">
                      <button
                        onClick={() => updateQuantity(item._id, (item.quantity || 1) - 1)}
                        disabled={updatingId === item._id}
                        className="p-2 hover:bg-gray-100 disabled:opacity-50"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-4 py-2">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item._id, (item.quantity || 1) + 1)}
                        disabled={updatingId === item._id}
                        className="p-2 hover:bg-gray-100 disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <span className="font-semibold text-gray-900 w-20 text-right">
                      ₹{price * (item.quantity || 1)}
                    </span>
                    <button
                      onClick={() => removeItem(item._id)}
                      disabled={updatingId === item._id}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t pt-6">
            <div className="flex justify-between items-center mb-4">
              <span className="text-lg font-semibold text-gray-900">Total</span>
              <span className="text-2xl font-bold text-gray-900">₹{total}</span>
            </div>
            <button
              onClick={handleCheckout}
              className="w-full bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white py-3 rounded-full font-semibold hover:opacity-90"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
