import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { getMethod, putMethod } from '../../utils/apiService';
import { Package, Calendar, DollarSign, TrendingUp, ArrowRight } from 'lucide-react';

const STATUS_OPTIONS = ['pending', 'confirmed', 'left_for_event', 'on_going', 'completed', 'cancelled'];

export default function ArtistDashboard() {
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    totalEarnings: 0,
  });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const computeStats = (ordersList) => ({
    totalOrders: ordersList.length,
    pendingOrders: ordersList.filter((o) => o.status === 'pending').length,
    completedOrders: ordersList.filter((o) => o.status === 'completed').length,
    totalEarnings: ordersList
      .filter((o) => o.status === 'completed')
      .reduce((sum, o) => sum + (o.amount || 0), 0),
  });

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await getMethod('/artist/order/getMyOrders', token);
      if (response?.success && response?.data) {
        const ordersList = Array.isArray(response.data) ? response.data : [];
        setOrders(ordersList);
        setStats(computeStats(ordersList));
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      setUpdatingId(orderId);
      const response = await putMethod(`/artist/order/updateOrderStatus/${orderId}`, { status: newStatus }, token);
      if (response?.error) {
        alert(response.error);
        return;
      }
      if (response?.success === false) {
        alert(response?.error || response?.message || 'Failed to update status');
        return;
      }
      setOrders((prev) => {
        const updated = prev.map((o) => (o._id === orderId ? { ...o, status: newStatus } : o));
        setStats(computeStats(updated));
        return updated;
      });
    } catch (error) {
      console.error('Error updating order status:', error);
      alert('Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Artist Dashboard</h1>
        <p className="text-gray-600">Manage your bookings and earnings</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Package className="w-8 h-8 text-[#4D55CC]" />
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.totalOrders}</p>
          <p className="text-sm text-gray-600">Total Orders</p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Calendar className="w-8 h-8 text-yellow-500" />
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.pendingOrders}</p>
          <p className="text-sm text-gray-600">Pending</p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Package className="w-8 h-8 text-green-500" />
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.completedOrders}</p>
          <p className="text-sm text-gray-600">Completed</p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <DollarSign className="w-8 h-8 text-green-500" />
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">₹{stats.totalEarnings}</p>
          <p className="text-sm text-gray-600">Total Earnings</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <button
          onClick={() => navigate('/artist/portfolio')}
          className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow text-left"
        >
          <h3 className="font-bold text-gray-900 mb-2">Portfolio</h3>
          <p className="text-gray-600 text-sm mb-4">Manage your portfolio</p>
          <ArrowRight className="w-5 h-5 text-[#4D55CC]" />
        </button>

        <button
          onClick={() => navigate('/artist/slots')}
          className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow text-left"
        >
          <h3 className="font-bold text-gray-900 mb-2">Slots</h3>
          <p className="text-gray-600 text-sm mb-4">Manage availability</p>
          <ArrowRight className="w-5 h-5 text-[#4D55CC]" />
        </button>

        <button
          onClick={() => navigate('/artist/wallet')}
          className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow text-left"
        >
          <h3 className="font-bold text-gray-900 mb-2">Wallet</h3>
          <p className="text-gray-600 text-sm mb-4">View earnings</p>
          <ArrowRight className="w-5 h-5 text-[#4D55CC]" />
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Orders</h2>
        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-gray-200 animate-pulse rounded-xl h-20" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <p className="text-gray-600 text-center py-8">No orders yet</p>
        ) : (
          <div className="space-y-4">
            {orders.slice(0, 5).map((order) => (
              <div
                key={order._id}
                className="border-b pb-4 last:border-0"
              >
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{order.userId?.name || order.userName || 'Customer'}</p>
                    <p className="text-sm text-gray-600">
                      {typeof order.eventCategory === 'object' 
                        ? order.eventCategory?.name || 'General'
                        : order.eventCategory || 'General'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="font-bold text-gray-900">₹{order.amount || 0}</p>
                    <select
                      value={order.status || 'pending'}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                      disabled={updatingId === order._id || order.status === 'cancelled'}
                      className={`text-xs px-2 py-1 rounded-full border-0 font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                        order.status === 'completed' ? 'bg-green-100 text-green-700' :
                        order.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                        order.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                        'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

