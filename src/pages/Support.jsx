import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getMethod, postMethod } from '../utils/apiService';
import { ArrowLeft, HelpCircle, Mail, MessageCircle, Phone, Loader2 } from 'lucide-react';

const CATEGORIES = ['general', 'technical', 'billing', 'booking', 'account', 'other'];

const STATUS_STYLES = {
  open: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  resolved: 'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-700',
};

export default function Support() {
  const { token } = useAuthStore();
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ subject: '', category: 'general', message: '' });

  const fetchTickets = useCallback(async () => {
    if (!token) {
      setLoadingTickets(false);
      return;
    }
    try {
      setLoadingTickets(true);
      const response = await getMethod('/client/support/my-tickets', token);
      // Backend response has the tickets payload under `message`, not `data`.
      const list = response?.message?.tickets || response?.data?.tickets || [];
      setTickets(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error('Error fetching tickets:', error);
    } finally {
      setLoadingTickets(false);
    }
  }, [token]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      alert('Please log in to raise a support ticket');
      return;
    }
    if (!form.subject.trim() || !form.message.trim()) {
      alert('Please fill in subject and message');
      return;
    }

    try {
      setSubmitting(true);
      const response = await postMethod(
        '/client/support/create',
        {
          subject: form.subject.trim(),
          category: form.category,
          message: form.message.trim(),
        },
        token
      );

      if (response?.error) {
        alert(response.error);
        return;
      }
      if (response?.success === false) {
        alert(response?.error || response?.message || 'Failed to create ticket');
        return;
      }

      alert('Support ticket created! Our team will get back to you soon.');
      setForm({ subject: '', category: 'general', message: '' });
      fetchTickets();
    } catch (error) {
      console.error('Error creating ticket:', error);
      alert('Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-[#021d5c] via-[#06328c] to-[#4D55CC] text-white pb-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <Link to="/account" className="inline-flex items-center text-white/80 hover:text-white mb-6">
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back
          </Link>
          <h1 className="text-3xl font-bold mb-2">Help & Support</h1>
          <p className="text-white/80">We're here to help you</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <Mail className="w-8 h-8 text-[#4D55CC] mb-4" />
            <h3 className="font-bold text-gray-900 mb-2">Email Support</h3>
            <p className="text-gray-600 text-sm mb-4">Send us an email and we'll get back to you</p>
            <a href="mailto:support@gigzi.com" className="text-[#4D55CC] font-semibold">
              support@gigzi.com
            </a>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <Phone className="w-8 h-8 text-[#4D55CC] mb-4" />
            <h3 className="font-bold text-gray-900 mb-2">Phone Support</h3>
            <p className="text-gray-600 text-sm mb-4">Call us for immediate assistance</p>
            <a href="tel:+917021910311" className="text-[#4D55CC] font-semibold">
              +91 70219 10311
            </a>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <MessageCircle className="w-8 h-8 text-[#4D55CC] mb-4" />
            <h3 className="font-bold text-gray-900 mb-2">Raise a Ticket</h3>
            <p className="text-gray-600 text-sm">Tell us your issue and our team will follow up</p>
          </div>
        </div>

        {/* Create ticket form */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Raise a Support Ticket</h2>
          {!token ? (
            <p className="text-gray-500 text-sm">
              Please <Link to="/login" className="text-[#4D55CC] font-semibold">log in</Link> to raise a support ticket.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Subject</label>
                <input
                  type="text"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Briefly describe your issue"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.charAt(0).toUpperCase() + c.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Message</label>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Describe your issue in detail..."
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4D55CC]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="bg-gradient-to-r from-[#021d5c] to-[#4D55CC] text-white px-6 py-3 rounded-full font-semibold hover:opacity-90 disabled:opacity-60 flex items-center"
              >
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {submitting ? 'Submitting…' : 'Submit Ticket'}
              </button>
            </form>
          )}
        </div>

        {/* My tickets */}
        {token && (
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">My Tickets</h2>
            {loadingTickets ? (
              <div className="space-y-3">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="bg-gray-200 animate-pulse rounded-xl h-16" />
                ))}
              </div>
            ) : tickets.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-6">No support tickets yet</p>
            ) : (
              <div className="space-y-3">
                {tickets.map((ticket) => (
                  <div key={ticket._id} className="border border-gray-100 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-semibold text-gray-900">{ticket.subject}</p>
                      <span className={`text-xs px-2 py-1 rounded-full font-semibold ${STATUS_STYLES[ticket.status] || 'bg-gray-100 text-gray-700'}`}>
                        {(ticket.status || 'open').replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-gray-500 text-xs">
                      #{ticket.ticketNumber} · {ticket.category} · {new Date(ticket.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl p-6 shadow-sm">
          <div className="flex items-center mb-4">
            <HelpCircle className="w-6 h-6 text-[#4D55CC] mr-2" />
            <h2 className="text-xl font-bold text-gray-900">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">How do I book an artist?</h3>
              <p className="text-gray-600 text-sm">
                Browse artists on the home page, select an artist, choose a slot, and complete the booking process.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">How do I cancel a booking?</h3>
              <p className="text-gray-600 text-sm">
                Go to your Orders page, select the booking you want to cancel, and follow the cancellation process.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">What payment methods are accepted?</h3>
              <p className="text-gray-600 text-sm">
                We accept all major credit/debit cards, UPI, and net banking through Razorpay.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
