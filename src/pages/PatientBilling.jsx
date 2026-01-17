import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DollarSign, CreditCard, Calendar, Search, Filter, Plus, AlertCircle, CheckCircle } from 'lucide-react';

const PatientBilling = () => {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [totalOutstanding, setTotalOutstanding] = useState(0);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amount_paid: '',
    payment_method: 'cash',
    payment_notes: ''
  });

  useEffect(() => {
    fetchInvoices();
  }, [filterStatus, searchTerm]);

  const fetchInvoices = async () => {
    if (!token) return;
    
    setLoading(true);
    setError('');
    try {
      const response = await fetch('http://localhost:5001/api/patient/invoices', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        let filtered = data.invoices || [];
        setTotalOutstanding(data.total_outstanding || 0);
        
        if (filterStatus !== 'all') {
          filtered = filtered.filter(inv => inv.status === filterStatus);
        }
        
        if (searchTerm) {
          const search = searchTerm.toLowerCase();
          filtered = filtered.filter(inv => 
            inv.invoice_number.toLowerCase().includes(search) ||
            inv.patient_id.toLowerCase().includes(search)
          );
        }
        
        setInvoices(filtered);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        setError(data.message || 'Failed to fetch invoices');
      }
    } catch (err) {
      console.error('Fetch invoices error:', err);
      setError('Unable to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedInvoice) return;

    try {
      const response = await fetch(`http://localhost:5001/api/patient/invoices/${selectedInvoice.id}/payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(paymentData)
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess('Payment recorded successfully!');
        setShowPaymentForm(false);
        setSelectedInvoice(null);
        setPaymentData({
          amount_paid: '',
          payment_method: 'cash',
          payment_notes: ''
        });
        setTimeout(() => setSuccess(''), 3000);
        fetchInvoices();
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        setError(data.message || 'Failed to record payment');
      }
    } catch (err) {
      console.error('Record payment error:', err);
      setError('Unable to connect to server');
    }
  };

  const openPaymentForm = (invoice) => {
    setSelectedInvoice(invoice);
    setPaymentData({
      amount_paid: invoice.balance_due > 0 ? invoice.balance_due.toString() : '',
      payment_method: 'cash',
      payment_notes: ''
    });
    setShowPaymentForm(true);
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-800',
      partial: 'bg-blue-100 text-blue-800',
      paid: 'bg-green-100 text-green-800',
      overdue: 'bg-red-100 text-red-800'
    };
    return badges[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Billing</h1>
        <p className="text-gray-600 mt-1">View and pay your invoices</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center space-x-2">
          <CheckCircle className="w-5 h-5" />
          <span>{success}</span>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Total Outstanding</h3>
            <p className="text-3xl font-bold text-primary-600 mt-1">${totalOutstanding.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {showPaymentForm && selectedInvoice && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Record Payment</h2>
          <div className="mb-4 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Invoice: {selectedInvoice.invoice_number}</p>
            <p className="text-sm text-gray-600">Total Amount: ${selectedInvoice.total_amount.toFixed(2)}</p>
            <p className="text-sm text-gray-600">Amount Paid: ${selectedInvoice.amount_paid.toFixed(2)}</p>
            <p className="text-sm font-semibold text-gray-900">Balance Due: ${selectedInvoice.balance_due.toFixed(2)}</p>
          </div>
          <form onSubmit={handlePayment} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={selectedInvoice.balance_due}
                value={paymentData.amount_paid}
                onChange={(e) => setPaymentData({...paymentData, amount_paid: e.target.value})}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Method
              </label>
              <select
                value={paymentData.payment_method}
                onChange={(e) => setPaymentData({...paymentData, payment_method: e.target.value})}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="cash">Cash</option>
                <option value="credit_card">Credit Card</option>
                <option value="debit_card">Debit Card</option>
                <option value="check">Check</option>
                <option value="insurance">Insurance</option>
                <option value="online">Online Payment</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Notes
              </label>
              <textarea
                value={paymentData.payment_notes}
                onChange={(e) => setPaymentData({...paymentData, payment_notes: e.target.value})}
                rows="2"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="Optional notes about this payment..."
              />
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowPaymentForm(false);
                  setSelectedInvoice(null);
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Record Payment
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search invoices..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-gray-500">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No invoices found</div>
        ) : (
          <div className="space-y-3">
            {invoices.map((invoice) => (
              <div key={invoice.id} className="border border-gray-200 rounded-lg p-5 hover:bg-gray-50">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="font-semibold text-gray-900">Invoice #{invoice.invoice_number}</h3>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadge(invoice.status)}`}>
                        {invoice.status}
                      </span>
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div className="flex items-center space-x-2">
                        <Calendar className="w-4 h-4" />
                        <span>Date: {new Date(invoice.invoice_date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <DollarSign className="w-4 h-4" />
                        <span>Total: ${invoice.total_amount.toFixed(2)}</span>
                      </div>
                      {invoice.balance_due > 0 && (
                        <div className="flex items-center space-x-2 text-red-600 font-medium">
                          <span>Balance Due: ${invoice.balance_due.toFixed(2)}</span>
                        </div>
                      )}
                      {invoice.description && (
                        <p className="text-gray-500 mt-2">{invoice.description}</p>
                      )}
                    </div>
                  </div>
                  {invoice.balance_due > 0 && (
                    <button
                      onClick={() => openPaymentForm(invoice)}
                      className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center space-x-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Pay Now</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PatientBilling;
