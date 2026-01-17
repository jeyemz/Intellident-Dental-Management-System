import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  DollarSign,
  Search,
  Plus,
  Edit,
  Trash2,
  Save,
  X,
  FileText,
  Calendar,
  User,
  CreditCard,
  CheckCircle,
  Clock,
  AlertCircle,
  Filter
} from 'lucide-react';

const Billing = () => {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [invoiceFormData, setInvoiceFormData] = useState({
    patient_id: '',
    appointment_id: '',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: '',
    status: 'pending',
    subtotal: 0,
    tax_rate: 0,
    tax_amount: 0,
    discount: 0,
    total_amount: 0,
    amount_paid: 0,
    payment_method: '',
    payment_date: '',
    payment_notes: '',
    description: '',
    items: []
  });
  const [currentItem, setCurrentItem] = useState({
    description: '',
    quantity: 1,
    unit_price: 0,
    amount: 0
  });
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentFormData, setPaymentFormData] = useState({
    amount_paid: 0,
    payment_method: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_notes: ''
  });
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState(null);

  useEffect(() => {
    if (token) {
      fetchInvoices();
      fetchPatients();
      fetchAppointments();
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchInvoices();
    }
  }, [searchTerm, filterStatus]);

  const fetchInvoices = async () => {
    if (!token) return;
    
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filterStatus) {
        params.append('status', filterStatus);
      }
      
      const response = await fetch(`http://localhost:5001/api/invoices?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        let filteredInvoices = data.invoices || [];
        
        // Filter by search term
        if (searchTerm) {
          filteredInvoices = filteredInvoices.filter(inv =>
            inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
            inv.patient_id.toLowerCase().includes(searchTerm.toLowerCase())
          );
        }
        
        setInvoices(filteredInvoices);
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

  const fetchPatients = async () => {
    if (!token) return;
    
    try {
      const response = await fetch('http://localhost:5001/api/patients', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setPatients(data.patients || []);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
      }
    } catch (err) {
      console.error('Fetch patients error:', err);
    }
  };

  const fetchAppointments = async () => {
    if (!token) return;
    
    try {
      const response = await fetch('http://localhost:5001/api/appointments', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setAppointments(data.appointments || []);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
      }
    } catch (err) {
      console.error('Fetch appointments error:', err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setInvoiceFormData(prev => {
      const updated = { ...prev, [name]: value };
      
      // Recalculate totals when relevant fields change
      if (name === 'subtotal' || name === 'tax_rate' || name === 'discount') {
        const subtotal = parseFloat(updated.subtotal) || 0;
        const taxRate = parseFloat(updated.tax_rate) || 0;
        const discount = parseFloat(updated.discount) || 0;
        const taxAmount = (subtotal - discount) * (taxRate / 100);
        const totalAmount = subtotal - discount + taxAmount;
        
        updated.tax_amount = taxAmount.toFixed(2);
        updated.total_amount = totalAmount.toFixed(2);
      }
      
      return updated;
    });
  };

  const handleItemInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentItem(prev => {
      const updated = { ...prev, [name]: value };
      
      if (name === 'quantity' || name === 'unit_price') {
        const quantity = parseFloat(updated.quantity) || 0;
        const unitPrice = parseFloat(updated.unit_price) || 0;
        updated.amount = (quantity * unitPrice).toFixed(2);
      }
      
      return updated;
    });
  };

  const addItem = () => {
    if (!currentItem.description || !currentItem.quantity || !currentItem.unit_price) {
      alert('Please fill in all item fields');
      return;
    }

    const newItem = {
      ...currentItem,
      amount: parseFloat(currentItem.amount)
    };

    setInvoiceFormData(prev => {
      const newItems = [...prev.items, newItem];
      const newSubtotal = newItems.reduce((sum, item) => sum + parseFloat(item.amount), 0);
      const taxRate = parseFloat(prev.tax_rate) || 0;
      const discount = parseFloat(prev.discount) || 0;
      const taxAmount = (newSubtotal - discount) * (taxRate / 100);
      const totalAmount = newSubtotal - discount + taxAmount;

      return {
        ...prev,
        items: newItems,
        subtotal: newSubtotal.toFixed(2),
        tax_amount: taxAmount.toFixed(2),
        total_amount: totalAmount.toFixed(2)
      };
    });

    setCurrentItem({
      description: '',
      quantity: 1,
      unit_price: 0,
      amount: 0
    });
  };

  const removeItem = (index) => {
    setInvoiceFormData(prev => {
      const newItems = prev.items.filter((_, i) => i !== index);
      const newSubtotal = newItems.reduce((sum, item) => sum + parseFloat(item.amount), 0);
      const taxRate = parseFloat(prev.tax_rate) || 0;
      const discount = parseFloat(prev.discount) || 0;
      const taxAmount = (newSubtotal - discount) * (taxRate / 100);
      const totalAmount = newSubtotal - discount + taxAmount;

      return {
        ...prev,
        items: newItems,
        subtotal: newSubtotal.toFixed(2),
        tax_amount: taxAmount.toFixed(2),
        total_amount: totalAmount.toFixed(2)
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!token) {
      alert('Please login to manage invoices');
      return;
    }

    if (!invoiceFormData.patient_id) {
      alert('Please select a patient');
      return;
    }

    if (!invoiceFormData.due_date) {
      alert('Please select a due date');
      return;
    }

    try {
      const url = editingInvoice 
        ? `http://localhost:5001/api/invoices/${editingInvoice.id}`
        : 'http://localhost:5001/api/invoices';
      
      const method = editingInvoice ? 'PUT' : 'POST';

      const payload = {
        ...invoiceFormData,
        subtotal: parseFloat(invoiceFormData.subtotal),
        tax_rate: parseFloat(invoiceFormData.tax_rate),
        tax_amount: parseFloat(invoiceFormData.tax_amount),
        discount: parseFloat(invoiceFormData.discount),
        total_amount: parseFloat(invoiceFormData.total_amount),
        amount_paid: parseFloat(invoiceFormData.amount_paid),
        appointment_id: invoiceFormData.appointment_id || null
      };

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        resetForm();
        fetchInvoices();
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to save invoice');
      }
    } catch (err) {
      console.error('Save invoice error:', err);
      alert('Unable to connect to server');
    }
  };

  const handleEdit = (invoice) => {
    setEditingInvoice(invoice);
    setInvoiceFormData({
      patient_id: invoice.patient_id,
      appointment_id: invoice.appointment_id || '',
      invoice_date: invoice.invoice_date,
      due_date: invoice.due_date,
      status: invoice.status,
      subtotal: invoice.subtotal.toString(),
      tax_rate: invoice.tax_rate.toString(),
      tax_amount: invoice.tax_amount.toString(),
      discount: invoice.discount.toString(),
      total_amount: invoice.total_amount.toString(),
      amount_paid: invoice.amount_paid.toString(),
      payment_method: invoice.payment_method || '',
      payment_date: invoice.payment_date || '',
      payment_notes: invoice.payment_notes || '',
      description: invoice.description || '',
      items: invoice.items || []
    });
    setShowInvoiceForm(true);
  };

  const handleDelete = async (invoiceId) => {
    if (!token) {
      alert('Please login to delete invoices');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this invoice? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/invoices/${invoiceId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        fetchInvoices();
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to delete invoice');
      }
    } catch (err) {
      console.error('Delete invoice error:', err);
      alert('Unable to connect to server');
    }
  };

  const handleRecordPayment = (invoice) => {
    setSelectedInvoiceForPayment(invoice);
    setPaymentFormData({
      amount_paid: invoice.balance_due,
      payment_method: '',
      payment_date: new Date().toISOString().split('T')[0],
      payment_notes: ''
    });
    setShowPaymentForm(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    
    if (!token || !selectedInvoiceForPayment) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/invoices/${selectedInvoiceForPayment.id}/payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(paymentFormData),
      });

      const data = await response.json();

      if (response.ok) {
        setShowPaymentForm(false);
        setSelectedInvoiceForPayment(null);
        fetchInvoices();
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to record payment');
      }
    } catch (err) {
      console.error('Record payment error:', err);
      alert('Unable to connect to server');
    }
  };

  const resetForm = () => {
    setInvoiceFormData({
      patient_id: '',
      appointment_id: '',
      invoice_date: new Date().toISOString().split('T')[0],
      due_date: '',
      status: 'pending',
      subtotal: 0,
      tax_rate: 0,
      tax_amount: 0,
      discount: 0,
      total_amount: 0,
      amount_paid: 0,
      payment_method: '',
      payment_date: '',
      payment_notes: '',
      description: '',
      items: []
    });
    setCurrentItem({
      description: '',
      quantity: 1,
      unit_price: 0,
      amount: 0
    });
    setEditingInvoice(null);
    setShowInvoiceForm(false);
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      paid: { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle },
      pending: { bg: 'bg-orange-100', text: 'text-orange-700', icon: Clock },
      partial: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Clock },
      overdue: { bg: 'bg-red-100', text: 'text-red-700', icon: AlertCircle }
    };

    const config = statusConfig[status] || statusConfig.pending;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        <Icon className="w-3 h-3" />
        <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
      </span>
    );
  };

  const getPatientName = (patientId) => {
    const patient = patients.find(p => p.patient_id === patientId);
    return patient ? `${patient.first_name} ${patient.last_name}` : patientId;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Billing</h1>
          <p className="text-gray-500 mt-1">Manage invoices and payments</p>
        </div>
        <button
          onClick={() => setShowInvoiceForm(true)}
          className="px-4 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
          style={{ backgroundColor: '#0047ff' }}
          onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
          onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
        >
          <Plus className="w-5 h-5" />
          <span>New Invoice</span>
        </button>
      </div>

      {/* Search and Filter */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by invoice number or patient ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none appearance-none"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>
          <div className="flex items-center space-x-2">
            <DollarSign className="w-5 h-5 text-gray-400" />
            <div>
              <p className="text-xs text-gray-500">Total Outstanding</p>
              <p className="text-lg font-semibold text-gray-900">
                ${invoices.reduce((sum, inv) => sum + parseFloat(inv.balance_due), 0).toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Form */}
      {showInvoiceForm && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              {editingInvoice ? 'Edit Invoice' : 'Create New Invoice'}
            </h2>
            <button
              onClick={resetForm}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Patient <span className="text-red-500">*</span>
                </label>
                <select
                  name="patient_id"
                  value={invoiceFormData.patient_id}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">Select patient</option>
                  {patients.map(patient => (
                    <option key={patient.id} value={patient.patient_id}>
                      {patient.first_name} {patient.last_name} ({patient.patient_id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Appointment (Optional)
                </label>
                <select
                  name="appointment_id"
                  value={invoiceFormData.appointment_id}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">No appointment</option>
                  {appointments
                    .filter(apt => !invoiceFormData.patient_id || apt.patientId === invoiceFormData.patient_id)
                    .map(apt => (
                      <option key={apt.id} value={apt.id}>
                        {apt.date} - {apt.time} - {apt.type}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Invoice Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="invoice_date"
                  value={invoiceFormData.invoice_date}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Due Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="due_date"
                  value={invoiceFormData.due_date}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status
                </label>
                <select
                  name="status"
                  value={invoiceFormData.status}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="pending">Pending</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
            </div>

            {/* Invoice Items */}
            <div className="border-t border-gray-200 pt-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Invoice Items</h3>
              
              {invoiceFormData.items.length > 0 && (
                <div className="mb-4 space-y-2">
                  {invoiceFormData.items.map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{item.description}</p>
                        <p className="text-sm text-gray-500">
                          {item.quantity} x ${parseFloat(item.unit_price).toFixed(2)} = ${parseFloat(item.amount).toFixed(2)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <input
                    type="text"
                    name="description"
                    value={currentItem.description}
                    onChange={handleItemInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="Service/Item name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Quantity</label>
                  <input
                    type="number"
                    name="quantity"
                    value={currentItem.quantity}
                    onChange={handleItemInputChange}
                    min="1"
                    step="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Unit Price</label>
                  <input
                    type="number"
                    name="unit_price"
                    value={currentItem.unit_price}
                    onChange={handleItemInputChange}
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={addItem}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Add Item
                  </button>
                </div>
              </div>
            </div>

            {/* Totals */}
            <div className="border-t border-gray-200 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Subtotal</label>
                  <input
                    type="number"
                    name="subtotal"
                    value={invoiceFormData.subtotal}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tax Rate (%)</label>
                  <input
                    type="number"
                    name="tax_rate"
                    value={invoiceFormData.tax_rate}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tax Amount</label>
                  <input
                    type="number"
                    value={invoiceFormData.tax_amount}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Discount</label>
                  <input
                    type="number"
                    name="discount"
                    value={invoiceFormData.discount}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Total Amount</label>
                  <input
                    type="number"
                    value={invoiceFormData.total_amount}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amount Paid</label>
                  <input
                    type="number"
                    name="amount_paid"
                    value={invoiceFormData.amount_paid}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Description/Notes</label>
              <textarea
                name="description"
                value={invoiceFormData.description}
                onChange={handleInputChange}
                rows="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="Additional notes or description..."
              />
            </div>

            <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
                style={{ backgroundColor: '#0047ff' }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
              >
                <Save className="w-5 h-5" />
                <span>{editingInvoice ? 'Update Invoice' : 'Create Invoice'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Form */}
      {showPaymentForm && selectedInvoiceForPayment && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Record Payment</h2>
            <button
              onClick={() => {
                setShowPaymentForm(false);
                setSelectedInvoiceForPayment(null);
              }}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mb-4 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Invoice: <span className="font-medium">{selectedInvoiceForPayment.invoice_number}</span></p>
            <p className="text-sm text-gray-600">Total: <span className="font-medium">${parseFloat(selectedInvoiceForPayment.total_amount).toFixed(2)}</span></p>
            <p className="text-sm text-gray-600">Balance Due: <span className="font-medium">${parseFloat(selectedInvoiceForPayment.balance_due).toFixed(2)}</span></p>
          </div>
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Amount <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  name="amount_paid"
                  value={paymentFormData.amount_paid}
                  onChange={(e) => setPaymentFormData(prev => ({ ...prev, amount_paid: e.target.value }))}
                  min="0"
                  max={selectedInvoiceForPayment.balance_due}
                  step="0.01"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Method <span className="text-red-500">*</span>
                </label>
                <select
                  name="payment_method"
                  value={paymentFormData.payment_method}
                  onChange={(e) => setPaymentFormData(prev => ({ ...prev, payment_method: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">Select method</option>
                  <option value="cash">Cash</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="debit_card">Debit Card</option>
                  <option value="check">Check</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="insurance">Insurance</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="payment_date"
                  value={paymentFormData.payment_date}
                  onChange={(e) => setPaymentFormData(prev => ({ ...prev, payment_date: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Payment Notes</label>
              <textarea
                name="payment_notes"
                value={paymentFormData.payment_notes}
                onChange={(e) => setPaymentFormData(prev => ({ ...prev, payment_notes: e.target.value }))}
                rows="2"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="Additional payment notes..."
              />
            </div>
            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowPaymentForm(false);
                  setSelectedInvoiceForPayment(null);
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
                style={{ backgroundColor: '#0047ff' }}
                onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
              >
                <CreditCard className="w-5 h-5" />
                <span>Record Payment</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Invoices List */}
      <div className="bg-white rounded-lg border border-gray-200">
        {loading ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">Loading invoices...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-red-500 text-sm">{error}</p>
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No invoices found</h3>
            <p className="text-gray-500">Create your first invoice to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Invoice #</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Due Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Paid</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {invoices.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{invoice.invoice_number}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="w-4 h-4 text-gray-400 mr-2" />
                        <div className="text-sm text-gray-900">{getPatientName(invoice.patient_id)}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {new Date(invoice.invoice_date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {new Date(invoice.due_date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        ${parseFloat(invoice.total_amount).toFixed(2)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        ${parseFloat(invoice.amount_paid).toFixed(2)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className={`text-sm font-medium ${
                        parseFloat(invoice.balance_due) > 0 ? 'text-red-600' : 'text-green-600'
                      }`}>
                        ${parseFloat(invoice.balance_due).toFixed(2)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(invoice.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        {parseFloat(invoice.balance_due) > 0 && (
                          <button
                            onClick={() => handleRecordPayment(invoice)}
                            className="text-blue-600 hover:text-blue-900"
                            title="Record Payment"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleEdit(invoice)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(invoice.id)}
                          className="text-red-600 hover:text-red-900"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Billing;
