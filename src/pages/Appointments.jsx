import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Calendar, 
  Plus, 
  Search, 
  Filter,
  Clock,
  User,
  Video,
  Edit,
  Trash2,
  Check,
  X,
  MoreVertical,
  CheckCircle,
  XCircle,
  FileText,
  Save,
  Mail
} from 'lucide-react';

const Appointments = () => {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    // Part A: Patient Details
    patientType: 'new', // 'new' or 'existing'
    selectedPatientId: '', // For existing patient selection
    firstName: '',
    middleName: '',
    lastName: '',
    contactNumber: '',
    email: '',
    birthday: '',
    gender: '',
    // Part B: Appointment Details
    date: '',
    time: '',
    type: ''
  });
  const [duplicateError, setDuplicateError] = useState('');
  const [currentPart, setCurrentPart] = useState('A');
  const [patients, setPatients] = useState([]);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [showBillingForm, setShowBillingForm] = useState(false);
  const [createdMedicalRecordId, setCreatedMedicalRecordId] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [billingFormData, setBillingFormData] = useState({
    treatment_procedure: '',
    service_charges: '',
    total_amount_due: '',
    amount_paid: '',
    payment_status: '',
    payment_method: '',
    invoice_number: '',
    receipt_number: '',
    balance_due: '',
    payment_plan_enabled: false,
    payment_plan_duration: '',
    payment_plan_period: 'months', // 'months' or 'years'
    payment_plan_installment_amount: ''
  });
  const [medicalRecordForm, setMedicalRecordForm] = useState({
    patient_id: '',
    record_date: '',
    diagnosis: '',
    // Medical History
    has_medical_conditions: '',
    medical_conditions: '',
    has_allergies: '',
    allergies: '',
    taking_medications: '',
    medications: '',
    // Dental History
    reason_for_visit: '',
    previous_dental_treatments: '',
    previous_dental_treatments_specify: '',
    smokes: '',
    consumes_alcohol: '',
    // Current Visit
    dentist_name: '',
    clinical_findings: '',
    treatment_performed: '',
    xrays_taken: '',
    tooth_numbers: '',
    anesthesia_used: ''
  });

  const appointmentTypes = [
    'Routine Check-up & Cleaning',
    'Fillings (Restorative Treatment)',
    'Tooth Extractions',
    'Root Canal Treatment',
    'Emergency Dental Care',
    'Teeth Whitening',
    'Preventive Care (Fluoride, Sealants)',
    'Orthodontic Consultation',
    'Periodontal Treatment',
    'Follow-up Appointments',
    'Denture Fitting and Adjustments',
    'Braces Appointments'
  ];


  const getStatusColor = (status) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'confirmed':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'pending':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'in-progress':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'completed':
        return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'no show':
      case 'No Show':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'cancelled':
        return 'bg-red-100 text-red-700 border-red-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    // Clear duplicate error when date or time changes
    if (name === 'date' || name === 'time') {
      setDuplicateError('');
    }
  };

  // Generate automatic patient ID
  const generatePatientId = () => {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `PAT${timestamp}${random}`;
  };

  // Get patient ID based on patient type selection
  const getPatientId = async () => {
    if (!token) return null;

    if (formData.patientType === 'existing') {
      // Return selected existing patient ID
      return formData.selectedPatientId;
    } else {
      // Create new patient
      const { firstName, middleName, lastName, contactNumber, email, birthday, gender } = formData;
      
      try {
        const patientId = generatePatientId();
        const response = await fetch('http://localhost:5001/api/patients', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            patient_id: patientId,
            first_name: firstName,
            middle_name: middleName || null,
            last_name: lastName,
            email: email,
            phone: contactNumber,
            date_of_birth: birthday || null,
            gender: gender || ''
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          
          if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
            logout();
            navigate('/login', { replace: true });
            alert('Your session has expired. Please log in again.');
            return null;
          }
          
          // Log the full error for debugging
          console.error('Patient creation failed:', {
            status: response.status,
            statusText: response.statusText,
            data: data,
            requestBody: {
              patient_id: patientId,
              first_name: firstName,
              middle_name: middleName || null,
              last_name: lastName,
              email: email,
              phone: contactNumber,
              date_of_birth: birthday || null,
              gender: gender || ''
            }
          });
          
          throw new Error(data.message || `Failed to create patient (Status: ${response.status})`);
        }

        const data = await response.json();
        return patientId;
      } catch (err) {
        console.error('Create patient error:', err);
        // Show more detailed error message
        const errorMessage = err.message || 'An error occurred while creating patient';
        alert('Unable to create patient record: ' + errorMessage);
        return null;
      }
    }
  };

  // Check for duplicate appointments
  const checkDuplicateAppointment = (date, time) => {
    if (!date || !time || appointments.length === 0) return false;
    
    const normalizedTime = time.padStart(2, '0') + ':00'; // Convert hour to HH:00 format
    const hourPrefix = normalizedTime.slice(0, 2); // Get HH from HH:00
    
    return appointments.some(apt => {
      // Compare dates - handle both string and Date object formats
      let aptDate = apt.date || apt.appointment_date;
      if (aptDate instanceof Date) {
        aptDate = aptDate.toISOString().split('T')[0];
      }
      
      // Compare times - check if hour matches (time format could be HH:MM or HH:MM:SS)
      const aptTime = apt.time || apt.appointment_time || '';
      const aptHour = aptTime.slice(0, 2);
      
      return aptDate === date && aptHour === hourPrefix;
    });
  };

  // Fetch patients for dropdown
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
        console.log('Patients fetched:', data); // Debug log
        setPatients(data.patients || []);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        console.error('Failed to fetch patients:', data.message || 'Unknown error');
      }
    } catch (err) {
      console.error('Fetch patients error:', err);
    }
  };

  // Fetch appointments and patients from API
  useEffect(() => {
    if (token) {
      fetchAppointments();
      fetchPatients();
    }
  }, [token]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAppointments();
    }, 500); // Wait 500ms after user stops typing

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchAppointments = async () => {
    if (!token) return;
    
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      // Status filter removed - using separate tables for each status instead
      if (searchTerm) {
        params.append('search', searchTerm);
      }
      
      const response = await fetch(`http://localhost:5001/api/appointments?${params.toString()}`, {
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
        setError(data.message || 'Failed to fetch appointments');
      }
    } catch (err) {
      console.error('Fetch appointments error:', err);
      setError('Unable to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    // Validate Part A fields before moving to Part B
    if (formData.patientType === 'new') {
      // Validate new patient fields
      if (!formData.firstName || !formData.lastName || !formData.contactNumber || !formData.email) {
        alert('Please fill in all required fields in Part A: Patient Details');
        return;
      }
    } else {
      // Validate existing patient selection
      if (!formData.selectedPatientId) {
        alert('Please select an existing patient');
        return;
      }
    }
    setCurrentPart('B');
  };

  const handleBack = () => {
    setCurrentPart('A');
    setDuplicateError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!token) {
      alert('Please login to create appointments');
      return;
    }

    // Validate patient details based on patient type
    if (formData.patientType === 'existing') {
      if (!formData.selectedPatientId) {
        alert('Please select an existing patient');
        return;
      }
    } else {
      // Validate new patient fields
      if (!formData.firstName || !formData.lastName || !formData.contactNumber || !formData.email) {
        alert('Please fill in all required patient details');
        return;
      }
    }
    
    if (!formData.date || !formData.time || !formData.type) {
      alert('Please fill in all required appointment details');
      return;
    }

    // Check for duplicate appointment
    if (checkDuplicateAppointment(formData.date, formData.time)) {
      setDuplicateError('There is already an appointment scheduled for this date and time. Please choose a different time.');
      return;
    }

    // Get patient ID based on selection
    const patientId = await getPatientId();
    if (!patientId) {
      return; // Error already handled in getPatientId
    }

    // Get patient details for appointment creation
    let patientName = '';
    let patientEmail = '';
    let patientPhone = '';
    
    if (formData.patientType === 'existing') {
      const selectedPatient = patients.find(p => p.patient_id === patientId);
      if (selectedPatient) {
        patientName = [selectedPatient.first_name, selectedPatient.middle_name, selectedPatient.last_name].filter(Boolean).join(' ');
        patientEmail = selectedPatient.email || '';
        patientPhone = selectedPatient.phone || '';
      }
    } else {
      patientName = [formData.firstName, formData.middleName, formData.lastName].filter(Boolean).join(' ');
      patientEmail = formData.email;
      patientPhone = formData.contactNumber;
    }

    const appointmentTime = formData.time.padStart(2, '0') + ':00'; // Convert hour to HH:00 format

    try {
      const response = await fetch('http://localhost:5001/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          patient_name: patientName,
          patient_email: patientEmail,
          patient_phone: patientPhone,
          patient_id: patientId,
          appointment_date: formData.date,
          appointment_time: appointmentTime,
          appointment_type: formData.type,
          duration: 30, // Default duration
          status: 'scheduled', // Default status
          is_online: false,
          notes: ''
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setFormData({
          patientType: 'new',
          selectedPatientId: '',
          date: '',
          time: '',
          firstName: '',
          middleName: '',
          lastName: '',
          contactNumber: '',
          email: '',
          birthday: '',
          gender: '',
          type: ''
        });
        setDuplicateError('');
        setCurrentPart('A');
        setShowForm(false);
        fetchAppointments(); // Refresh the list
        fetchPatients(); // Refresh patients list
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to create appointment');
      }
    } catch (err) {
      console.error('Create appointment error:', err);
      alert('Unable to connect to server');
    }
  };

  const handleDelete = async (id) => {
    if (!token) {
      alert('Please login to delete appointments');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this appointment?')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/appointments/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        fetchAppointments(); // Refresh the list
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to delete appointment');
      }
    } catch (err) {
      console.error('Delete appointment error:', err);
      alert('Unable to connect to server');
    }
  };

  const handleTestReminders = async () => {
    if (!token) {
      alert('Please login to send reminders');
      return;
    }

    if (!window.confirm('This will send reminder emails to all patients with appointments scheduled for tomorrow. Continue?')) {
      return;
    }

    try {
      const response = await fetch('http://localhost:5001/api/appointments/send-reminders', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        let message = `Reminder emails processed: ${data.sent || 0} sent, ${data.failed || 0} failed\nTotal appointments found: ${data.total_found || 0}`;
        
        // Show error details if available
        if (data.error_details && data.error_details.length > 0) {
          message += '\n\nError details:\n' + data.error_details.slice(0, 3).join('\n');
          if (data.error_details.length > 3) {
            message += `\n... and ${data.error_details.length - 3} more errors`;
          }
        }
        
        alert(message);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        
        // Show more detailed error message
        let errorMessage = data.message || 'Failed to send reminder emails';
        if (data.error_details && data.error_details.length > 0) {
          errorMessage += '\n\nDetails:\n' + data.error_details.slice(0, 3).join('\n');
        }
        alert(errorMessage);
      }
    } catch (err) {
      console.error('Send reminders error:', err);
      alert(`Unable to connect to server: ${err.message || 'Network error'}`);
    }
  };

  const handleComplete = (appointment) => {
    setSelectedAppointment(appointment);
    // Get current user info for dentist name
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const dentistName = currentUser.first_name && currentUser.last_name 
      ? `${currentUser.first_name} ${currentUser.last_name}` 
      : '';
    
    setMedicalRecordForm({
      patient_id: appointment.patientId || '',
      record_date: new Date().toISOString().split('T')[0],
      diagnosis: '',
      // Medical History
      has_medical_conditions: '',
      medical_conditions: '',
      has_allergies: '',
      allergies: '',
      taking_medications: '',
      medications: '',
      // Dental History
      reason_for_visit: appointment.type || '',
      previous_dental_treatments: '',
      previous_dental_treatments_specify: '',
      smokes: '',
      consumes_alcohol: '',
      // Current Visit
      dentist_name: dentistName,
      clinical_findings: '',
      treatment_performed: '',
      xrays_taken: '',
      tooth_numbers: '',
      anesthesia_used: ''
    });
    setShowCompleteModal(true);
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    
    if (!token || !selectedAppointment) {
      alert('Please login to complete appointments');
      return;
    }

    // Validate required fields
    if (!medicalRecordForm.record_date || !medicalRecordForm.dentist_name) {
      alert('Please fill in all required fields (Date of Visit, Dentist Name)');
      return;
    }

    try {
      // Compile simplified form data into backend format
      const comprehensiveData = {
        // Medical History
        medical_history: {
          has_medical_conditions: medicalRecordForm.has_medical_conditions,
          medical_conditions: medicalRecordForm.medical_conditions,
          has_allergies: medicalRecordForm.has_allergies,
          allergies: medicalRecordForm.allergies,
          taking_medications: medicalRecordForm.taking_medications,
          medications: medicalRecordForm.medications
        },
        // Dental History
        dental_history: {
          reason_for_visit: medicalRecordForm.reason_for_visit,
          previous_dental_treatments: medicalRecordForm.previous_dental_treatments,
          previous_dental_treatments_specify: medicalRecordForm.previous_dental_treatments_specify,
          smokes: medicalRecordForm.smokes,
          consumes_alcohol: medicalRecordForm.consumes_alcohol
        },
        // Current Visit
        current_visit: {
          date_of_visit: medicalRecordForm.record_date,
          dentist_name: medicalRecordForm.dentist_name,
          clinical_findings: medicalRecordForm.clinical_findings,
          treatment_performed: medicalRecordForm.treatment_performed,
          xrays_taken: medicalRecordForm.xrays_taken,
          tooth_numbers: medicalRecordForm.tooth_numbers,
          anesthesia_used: medicalRecordForm.anesthesia_used
        }
      };

      // Prepare data for backend (using existing fields)
      const recordPayload = {
        patient_id: medicalRecordForm.patient_id,
        record_date: medicalRecordForm.record_date,
        treatment_type: medicalRecordForm.treatment_performed || medicalRecordForm.reason_for_visit || '',
        diagnosis: medicalRecordForm.diagnosis || '',
        treatment_details: JSON.stringify({
          clinical_findings: medicalRecordForm.clinical_findings,
          treatment_performed: medicalRecordForm.treatment_performed,
          tooth_numbers: medicalRecordForm.tooth_numbers,
          anesthesia_used: medicalRecordForm.anesthesia_used,
          xrays_taken: medicalRecordForm.xrays_taken
        }),
        prescriptions: '',
        procedures: medicalRecordForm.treatment_performed || '',
        notes: JSON.stringify(comprehensiveData) // Store all comprehensive data in notes as JSON
      };

      // Create medical record
      const recordResponse = await fetch('http://localhost:5001/api/medical-records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(recordPayload),
      });

      const recordData = await recordResponse.json();

      if (!recordResponse.ok) {
        if (recordResponse.status === 401) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        throw new Error(recordData.message || 'Failed to create medical record');
      }

      // Update appointment status to completed
      const appointmentResponse = await fetch(`http://localhost:5001/api/appointments/${selectedAppointment.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: 'completed' }),
      });

      const appointmentData = await appointmentResponse.json();

      if (!appointmentResponse.ok) {
        if (appointmentResponse.status === 401) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        throw new Error(appointmentData.message || 'Failed to update appointment');
      }

      // Success - prepare billing form with auto-populated data
      const treatmentProcedure = medicalRecordForm.treatment_performed || medicalRecordForm.reason_for_visit || selectedAppointment.type || '';
      const serviceCharges = '';
      const totalAmountDue = '';
      
      setBillingFormData({
        treatment_procedure: treatmentProcedure,
        service_charges: serviceCharges,
        total_amount_due: totalAmountDue,
        amount_paid: '',
        payment_status: 'Unpaid',
        payment_method: '',
        invoice_number: '',
        receipt_number: '',
        balance_due: totalAmountDue || '',
        payment_plan_enabled: false,
        payment_plan_duration: '',
        payment_plan_period: 'months',
        payment_plan_installment_amount: ''
      });
      
      setCreatedMedicalRecordId(recordData.record_id || recordData.id);
      
      // Close medical record modal and show billing form
      setShowCompleteModal(false);
      setShowBillingForm(true);
    } catch (err) {
      console.error('Complete appointment error:', err);
      alert('Error: ' + err.message);
    }
  };

  const calculatePaymentPlan = (balanceDue, duration, period) => {
    if (!duration || duration <= 0 || !balanceDue) return '';
    const numPayments = period === 'years' ? parseInt(duration) * 12 : parseInt(duration);
    if (numPayments <= 0) return '';
    const installmentAmount = parseFloat(balanceDue) / numPayments;
    return installmentAmount.toFixed(2);
  };

  const handleBillingFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    const fieldValue = type === 'checkbox' ? checked : value;
    
    const updatedData = {
      ...billingFormData,
      [name]: fieldValue
    };
    
    // Handle payment plan changes
    if (name === 'payment_plan_enabled' && checked === true) {
      // Enable payment plan - calculate installment
      const balanceDue = parseFloat(updatedData.total_amount_due) || 0;
      const duration = updatedData.payment_plan_duration || '1';
      const period = updatedData.payment_plan_period || 'months';
      const installmentAmount = calculatePaymentPlan(balanceDue, duration, period);
      
      updatedData.payment_plan_installment_amount = installmentAmount;
      updatedData.amount_paid = installmentAmount; // First payment is today
    } else if (name === 'payment_plan_duration' || name === 'payment_plan_period') {
      // Recalculate installment when duration or period changes
      if (updatedData.payment_plan_enabled) {
        const balanceDue = parseFloat(updatedData.total_amount_due) || 0;
        const duration = name === 'payment_plan_duration' ? value : updatedData.payment_plan_duration;
        const period = name === 'payment_plan_period' ? value : updatedData.payment_plan_period;
        const installmentAmount = calculatePaymentPlan(balanceDue, duration, period);
        
        updatedData.payment_plan_installment_amount = installmentAmount;
        updatedData.amount_paid = installmentAmount; // Update first payment
      }
    }
    
    // Auto-calculate balance due when amount paid or total amount due changes
    if (name === 'amount_paid' || name === 'total_amount_due' || name === 'payment_plan_enabled' || name === 'payment_plan_duration' || name === 'payment_plan_period') {
      const totalAmount = parseFloat(updatedData.total_amount_due) || 0;
      const amountPaid = parseFloat(updatedData.amount_paid) || 0;
      updatedData.balance_due = (totalAmount - amountPaid).toFixed(2);
      
      // Check if this is a partial payment
      const isPartialPayment = amountPaid > 0 && amountPaid < totalAmount && totalAmount > 0;
      const balanceDue = totalAmount - amountPaid;
      
      // Auto-enable payment plan if partial payment detected and not already enabled
      if (isPartialPayment && !updatedData.payment_plan_enabled && name === 'amount_paid') {
        updatedData.payment_plan_enabled = true;
        // Calculate initial installment based on balance due (remaining amount)
        const duration = updatedData.payment_plan_duration || '1';
        const period = updatedData.payment_plan_period || 'months';
        const installmentAmount = calculatePaymentPlan(balanceDue, duration, period);
        updatedData.payment_plan_installment_amount = installmentAmount;
      }
      
      // Recalculate installment if payment plan is enabled and amount paid changes
      if (updatedData.payment_plan_enabled && name === 'amount_paid' && isPartialPayment) {
        const duration = updatedData.payment_plan_duration || '1';
        const period = updatedData.payment_plan_period || 'months';
        const installmentAmount = calculatePaymentPlan(balanceDue, duration, period);
        updatedData.payment_plan_installment_amount = installmentAmount;
      }
      
      // Auto-update payment status based on balance (unless payment plan is enabled)
      if (!updatedData.payment_plan_enabled) {
        if (amountPaid >= totalAmount && totalAmount > 0) {
          updatedData.payment_status = 'Paid';
        } else if (amountPaid > 0 && amountPaid < totalAmount) {
          updatedData.payment_status = 'Partial Payment';
        } else {
          updatedData.payment_status = updatedData.payment_status || 'Unpaid';
        }
      } else {
        // If payment plan enabled, set status to Partial Payment
        updatedData.payment_status = 'Partial Payment';
      }
    }
    
    setBillingFormData(updatedData);
  };

  const handleBillingSubmit = async (e) => {
    e.preventDefault();
    
    if (!token || !selectedAppointment) {
      alert('Please login to create billing');
      return;
    }

    // Validate required fields
    if (!billingFormData.total_amount_due) {
      alert('Total Amount Due is required');
      return;
    }

    // Check if this is a partial payment
    const totalAmount = parseFloat(billingFormData.total_amount_due) || 0;
    const amountPaid = parseFloat(billingFormData.amount_paid) || 0;
    const isPartialPayment = amountPaid > 0 && amountPaid < totalAmount && totalAmount > 0;

    // Require payment plan for partial payments
    if (isPartialPayment && !billingFormData.payment_plan_enabled) {
      alert('Payment plan is required for partial payments. Please set up a payment plan.');
      return;
    }

    // Validate payment plan fields if enabled
    if (billingFormData.payment_plan_enabled) {
      if (!billingFormData.payment_plan_duration || parseInt(billingFormData.payment_plan_duration) <= 0) {
        alert('Please enter a valid payment plan duration');
        return;
      }
    }

    try {
      const balanceDue = totalAmount - amountPaid;
      
      // Set due date to today (or can be customized)
      const invoiceDate = new Date().toISOString().split('T')[0];
      const dueDate = new Date().toISOString().split('T')[0]; // Can be customized
      
      // Determine status based on payment
      let status = 'pending';
      if (balanceDue <= 0) {
        status = 'paid';
      } else if (amountPaid > 0) {
        status = 'partial';
      }

      // Build payment notes with invoice and receipt numbers if provided
      let paymentNotes = '';
      if (billingFormData.invoice_number || billingFormData.receipt_number) {
        const parts = [];
        if (billingFormData.invoice_number) parts.push(`Invoice: ${billingFormData.invoice_number}`);
        if (billingFormData.receipt_number) parts.push(`Receipt: ${billingFormData.receipt_number}`);
        paymentNotes = parts.join(', ');
      }

      // Build payment plan notes if enabled
      let finalPaymentNotes = paymentNotes;
      if (billingFormData.payment_plan_enabled && billingFormData.payment_plan_duration) {
        const planInfo = `Payment Plan: ${billingFormData.payment_plan_duration} ${billingFormData.payment_plan_period}, Installment: ₱${billingFormData.payment_plan_installment_amount}`;
        finalPaymentNotes = paymentNotes ? `${paymentNotes}. ${planInfo}` : planInfo;
      }

      const invoicePayload = {
        patient_id: selectedAppointment.patientId || selectedAppointment.patient_id,
        appointment_id: selectedAppointment.id,
        invoice_date: invoiceDate,
        due_date: dueDate,
        subtotal: totalAmount,
        total_amount: totalAmount,
        amount_paid: amountPaid,
        balance_due: balanceDue,
        payment_method: billingFormData.payment_method || null,
        payment_date: billingFormData.payment_status === 'Paid' ? invoiceDate : (billingFormData.payment_plan_enabled ? invoiceDate : null),
        payment_notes: finalPaymentNotes,
        description: billingFormData.treatment_procedure || (billingFormData.service_charges ? `Service Charges: ${billingFormData.service_charges}` : ''),
        invoice_number: billingFormData.invoice_number || null,
        payment_plan: billingFormData.payment_plan_enabled ? {
          enabled: true,
          duration: billingFormData.payment_plan_duration,
          period: billingFormData.payment_plan_period,
          installment_amount: billingFormData.payment_plan_installment_amount,
          total_payments: billingFormData.payment_plan_period === 'years' 
            ? parseInt(billingFormData.payment_plan_duration) * 12 
            : parseInt(billingFormData.payment_plan_duration),
          remaining_balance: balanceDue
        } : null
      };

      const response = await fetch('http://localhost:5001/api/invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(invoicePayload),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        throw new Error(data.message || 'Failed to create invoice');
      }

      // Success - close billing form and refresh
      setShowBillingForm(false);
      setSelectedAppointment(null);
      setBillingFormData({
        treatment_procedure: '',
        service_charges: '',
        total_amount_due: '',
        amount_paid: '',
        payment_status: '',
        payment_method: '',
        invoice_number: '',
        receipt_number: '',
        balance_due: '',
        payment_plan_enabled: false,
        payment_plan_duration: '',
        payment_plan_period: 'months',
        payment_plan_installment_amount: ''
      });
      setCreatedMedicalRecordId(null);
      fetchAppointments();
      
      if (billingFormData.payment_plan_enabled) {
        alert(`Billing record created successfully! Payment plan set up: First payment of ₱${parseFloat(billingFormData.amount_paid).toFixed(2)} recorded. Remaining balance will be paid in ${billingFormData.payment_plan_period === 'years' ? parseInt(billingFormData.payment_plan_duration) * 12 - 1 : parseInt(billingFormData.payment_plan_duration) - 1} monthly installments.`);
      } else {
        alert('Billing record created successfully.');
      }
    } catch (err) {
      console.error('Create billing error:', err);
      alert('Error: ' + err.message);
    }
  };

  const handleNoShow = async (appointmentId) => {
    if (!token) {
      alert('Please login to update appointments');
      return;
    }

    if (!window.confirm('Mark this appointment as No Show? This will not create any medical records.')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/appointments/${appointmentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: 'No Show' }),
      });

      const data = await response.json();

      if (response.ok) {
        fetchAppointments();
      } else {
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to update appointment');
      }
    } catch (err) {
      console.error('No Show error:', err);
      alert('Unable to connect to server');
    }
  };

  // Filtering is now done on the backend, but we can also filter client-side if needed
  const filteredAppointments = appointments;
  
  const today = new Date().toISOString().split('T')[0];
  
  // Separate into four sections: Today's, Pending, No Show, and Completed
  // First, filter out completed and no show appointments for today's and pending
  const todaysAppointments = filteredAppointments.filter(apt => 
    apt.date === today && 
    apt.status !== 'completed' && 
    apt.status !== 'No Show' && 
    apt.status !== 'no show'
  );
  
  // Pending appointments: all non-completed, non-no-show appointments that are NOT today's appointments
  const pendingAppointments = filteredAppointments.filter(apt => 
    apt.date !== today && 
    apt.status !== 'completed' && 
    apt.status !== 'No Show' && 
    apt.status !== 'no show'
  );
  
  // No Show appointments: appointments where patient didn't show up
  const noShowAppointments = filteredAppointments.filter(apt => 
    apt.status === 'No Show' || apt.status === 'no show'
  );
  
  // Completed appointments: appointments that have been completed
  const completedAppointments = filteredAppointments.filter(apt => apt.status === 'completed');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
    <div>
      <h1 className="text-2xl font-semibold text-gray-900">Appointments</h1>
          <p className="text-gray-500 mt-1">Manage and schedule appointments</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleTestReminders}
            className="px-4 py-2 rounded-lg font-medium transition-colors flex items-center space-x-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            title="Test sending reminder emails for tomorrow's appointments"
          >
            <Mail className="w-5 h-5" />
            <span>Test Reminders</span>
          </button>
          <button
            onClick={() => {
              if (!showForm) {
                fetchPatients(); // Refresh patients list when opening form
              }
              setShowForm(!showForm);
            }}
            className="px-4 py-2 rounded-lg font-medium transition-colors flex items-center space-x-2"
            style={{ backgroundColor: '#0047ff', color: 'white' }}
            onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
            onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
          >
            <Plus className="w-5 h-5" />
            <span>Schedule Appointment</span>
          </button>
        </div>
      </div>

      {/* Schedule Form Modal */}
      {showForm && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowForm(false);
              setFormData({
                patientType: 'new',
                selectedPatientId: '',
                date: '',
                time: '',
                firstName: '',
                middleName: '',
                lastName: '',
                contactNumber: '',
                email: '',
                birthday: '',
                gender: '',
                type: ''
              });
              setDuplicateError('');
              setCurrentPart('A');
            }
          }}
        >
          <div className="bg-white rounded-lg border border-gray-200 shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-xl font-semibold text-gray-900">Appointment Form</h2>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setFormData({
                    patientType: 'new',
                    selectedPatientId: '',
                    date: '',
                    time: '',
                    firstName: '',
                    middleName: '',
                    lastName: '',
                    contactNumber: '',
                    email: '',
                    birthday: '',
                    gender: '',
                    type: ''
                  });
                  setDuplicateError('');
                  setCurrentPart('A');
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6">
              {/* Progress Indicator */}
              <div className="mb-6">
                <div className="flex items-center justify-center space-x-4">
                  <div className={`flex items-center ${currentPart === 'A' ? 'text-blue-600' : 'text-gray-400'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${currentPart === 'A' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      A
                    </div>
                    <span className="ml-2 font-medium">Patient Details</span>
                  </div>
                  <div className="w-12 h-0.5 bg-gray-300"></div>
                  <div className={`flex items-center ${currentPart === 'B' ? 'text-blue-600' : 'text-gray-400'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${currentPart === 'B' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
                      B
                    </div>
                    <span className="ml-2 font-medium">Appointment Details</span>
                  </div>
                </div>
              </div>

              {/* Part A: Patient Details */}
              {currentPart === 'A' && (
                <div className="space-y-6">
                  <div className="border-b border-gray-200 pb-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Part A: Patient Details</h3>
                    
                    {/* Patient Type Selection */}
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-700 mb-3">
                        Patient Type <span className="text-red-500">*</span>
                      </label>
                      <div className="flex space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="patientType"
                            value="new"
                            checked={formData.patientType === 'new'}
                            onChange={handleInputChange}
                            className="mr-2 w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-gray-700">New Patient</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="patientType"
                            value="existing"
                            checked={formData.patientType === 'existing'}
                            onChange={handleInputChange}
                            className="mr-2 w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-gray-700">Existing Patient</span>
                        </label>
                      </div>
                    </div>

                    {/* Existing Patient Selection */}
                    {formData.patientType === 'existing' && (
                      <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Select Patient <span className="text-red-500">*</span>
                        </label>
                        <select
                          name="selectedPatientId"
                          value={formData.selectedPatientId}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        >
                          <option value="">Select a patient...</option>
                          {patients && patients.length > 0 ? (
                            patients.map(patient => {
                              const fullName = [patient.first_name, patient.middle_name, patient.last_name].filter(Boolean).join(' ');
                              const patientId = patient.patient_id || '';
                              return (
                                <option key={patient.patient_id || patient.id} value={patient.patient_id || patient.id}>
                                  {fullName} {patientId ? `(${patientId})` : ''}
                                </option>
                              );
                            })
                          ) : (
                            <option value="" disabled>No patients found</option>
                          )}
                        </select>
                        {patients && patients.length === 0 && (
                          <p className="text-xs text-gray-500 mt-1">No patients available. Please create a new patient first.</p>
                        )}
                      </div>
                    )}

                    {/* New Patient Form Fields */}
                    {formData.patientType === 'new' && (
                      <>
                        <div className="border-b border-gray-200 pb-4">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                First Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                name="firstName"
                                value={formData.firstName}
                                onChange={handleInputChange}
                                required
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="First Name"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Middle Name
                              </label>
                              <input
                                type="text"
                                name="middleName"
                                value={formData.middleName}
                                onChange={handleInputChange}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="Middle Name"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Last Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                name="lastName"
                                value={formData.lastName}
                                onChange={handleInputChange}
                                required
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="Last Name"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="border-b border-gray-200 pb-4">
                          <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Contact Information</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Contact Number <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="tel"
                                name="contactNumber"
                                value={formData.contactNumber}
                                onChange={handleInputChange}
                                required
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="Contact Number"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Email <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleInputChange}
                                required
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="Email Address"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wide">Additional Information</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Birthday <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="date"
                                name="birthday"
                                value={formData.birthday}
                                onChange={handleInputChange}
                                required
                                max={today}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Gender <span className="text-red-500">*</span>
                              </label>
                              <select
                                name="gender"
                                value={formData.gender}
                                onChange={handleInputChange}
                                required
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                              >
                                <option value="">Select gender</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                                <option value="Prefer not to say">Prefer not to say</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex justify-end space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setFormData({
                          patientType: 'new',
                          selectedPatientId: '',
                          date: '',
                          time: '',
                          firstName: '',
                          middleName: '',
                          lastName: '',
                          contactNumber: '',
                          email: '',
                          birthday: '',
                          gender: '',
                          type: ''
                        });
                        setDuplicateError('');
                        setCurrentPart('A');
                      }}
                      className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-6 py-2 rounded-lg text-white font-medium transition-colors"
                      style={{ backgroundColor: '#0047ff' }}
                      onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                      onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                    >
                      Next: Appointment Details
                    </button>
                  </div>
                </div>
              )}

              {/* Part B: Appointment Details */}
              {currentPart === 'B' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Part B: Appointment Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Date <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          name="date"
                          value={formData.date}
                          onChange={handleInputChange}
                          min={today}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Time (Hour) <span className="text-red-500">*</span>
                        </label>
                        <select
                          name="time"
                          value={formData.time}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        >
                          <option value="">Select hour</option>
                          {Array.from({ length: 24 }, (_, i) => {
                            const hour = i.toString().padStart(2, '0');
                            return (
                              <option key={i} value={hour}>
                                {hour}:00
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Appointment Type <span className="text-red-500">*</span>
                        </label>
                        <select
                          name="type"
                          value={formData.type}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        >
                          <option value="">Select appointment type</option>
                          {appointmentTypes.map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {duplicateError && (
                      <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-sm text-red-700">{duplicateError}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={handleBack}
                      className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setFormData({
                          patientType: 'new',
                          selectedPatientId: '',
                          date: '',
                          time: '',
                          firstName: '',
                          middleName: '',
                          lastName: '',
                          contactNumber: '',
                          email: '',
                          birthday: '',
                          gender: '',
                          type: ''
                        });
                        setDuplicateError('');
                        setCurrentPart('A');
                      }}
                      className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2 rounded-lg text-white font-medium transition-colors"
                      style={{ backgroundColor: '#0047ff' }}
                      onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                      onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                    >
                      Schedule Appointment
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Filters and Search */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by patient name, type, or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Loading and Error States */}
      {loading && (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <p className="text-gray-500">Loading appointments...</p>
        </div>
      )}

      {error && !loading && (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <p className="text-red-500">{error}</p>
          <button
            onClick={fetchAppointments}
            className="mt-4 px-4 py-2 rounded-lg text-white font-medium transition-colors"
            style={{ backgroundColor: '#0047ff' }}
            onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
            onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
          >
            Retry
          </button>
        </div>
      )}

      {/* Today's Appointments List */}
      {!loading && !error && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 bg-blue-50">
            <h2 className="text-lg font-semibold text-gray-900">
              Today's Appointments ({todaysAppointments.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-200">
            {todaysAppointments.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No appointments scheduled for today</p>
              </div>
            ) : (
              todaysAppointments.map((appointment) => (
              <div key={appointment.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    <div className="text-center min-w-[100px]">
                      <p className="text-sm font-semibold text-gray-900">
                        {new Date(appointment.date).toLocaleDateString('en-US', { 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </p>
                      <p className="text-sm font-semibold text-gray-900">{appointment.time}</p>
                    </div>
                    
                    <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                      <User className="w-6 h-6 text-gray-600" />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium text-gray-900">{appointment.patient}</p>
                        {appointment.patientId && (
                          <span className="text-xs text-gray-500">({appointment.patientId})</span>
                        )}
                        {appointment.isOnline && (
                          <Video className="w-4 h-4 text-blue-600 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-sm text-gray-500">{appointment.type}</p>
                      {appointment.notes && (
                        <p className="text-xs text-gray-400 mt-1">{appointment.notes}</p>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(appointment.status)}`}>
                        {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1).replace('-', ' ')}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2 ml-4">
                    {appointment.status === 'scheduled' || appointment.status === 'pending' || appointment.status === 'confirmed' ? (
                      <>
                        <button
                          onClick={() => handleComplete(appointment)}
                          className="px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition-colors border border-green-200"
                          title="Complete"
                        >
                          Complete
                        </button>
                        <button
                          onClick={() => handleNoShow(appointment.id)}
                          className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border border-red-200"
                          title="No Show"
                        >
                          No Show
                        </button>
                      </>
                    ) : null}
                    <button
                      onClick={() => handleDelete(appointment.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Pending Appointments List */}
      {!loading && !error && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 bg-orange-50">
            <h2 className="text-lg font-semibold text-gray-900">
              Pending Appointments ({pendingAppointments.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-200">
            {pendingAppointments.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No pending appointments found</p>
              </div>
            ) : (
              pendingAppointments.map((appointment) => (
                <div key={appointment.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 flex-1">
                      <div className="text-center min-w-[100px]">
                        <p className="text-sm font-semibold text-gray-900">
                          {new Date(appointment.date).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric' 
                          })}
                        </p>
                        <p className="text-sm font-semibold text-gray-900">{appointment.time}</p>
                      </div>
                      
                      <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                        <User className="w-6 h-6 text-gray-600" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className="text-sm font-medium text-gray-900">{appointment.patient}</p>
                          {appointment.patientId && (
                            <span className="text-xs text-gray-500">({appointment.patientId})</span>
                          )}
                          {appointment.isOnline && (
                            <Video className="w-4 h-4 text-blue-600 flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-sm text-gray-500">{appointment.type}</p>
                        {appointment.notes && (
                          <p className="text-xs text-gray-400 mt-1">{appointment.notes}</p>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(appointment.status)}`}>
                          {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1).replace('-', ' ')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 ml-4">
                      {appointment.status === 'scheduled' || appointment.status === 'pending' || appointment.status === 'confirmed' ? (
                        <>
                          <button
                            onClick={() => handleComplete(appointment)}
                            className="px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition-colors border border-green-200"
                            title="Complete"
                          >
                            Complete
                          </button>
                          <button
                            onClick={() => handleNoShow(appointment.id)}
                            className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border border-red-200"
                            title="No Show"
                          >
                            No Show
                          </button>
                        </>
                      ) : null}
                      <button
                        onClick={() => handleDelete(appointment.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Completed Appointments List */}
      {!loading && !error && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-lg font-semibold text-gray-900">
              Completed Appointments ({completedAppointments.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-200">
            {completedAppointments.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <CheckCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No completed appointments found</p>
              </div>
            ) : (
              completedAppointments.map((appointment) => (
                <div key={appointment.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    <div className="text-center min-w-[100px]">
                      <p className="text-sm font-semibold text-gray-900">
                        {new Date(appointment.date).toLocaleDateString('en-US', { 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </p>
                      <p className="text-sm font-semibold text-gray-900">{appointment.time}</p>
                    </div>
                    
                    <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                      <User className="w-6 h-6 text-gray-600" />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium text-gray-900">{appointment.patient}</p>
                        {appointment.patientId && (
                          <span className="text-xs text-gray-500">({appointment.patientId})</span>
                        )}
                        {appointment.isOnline && (
                          <Video className="w-4 h-4 text-blue-600 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-sm text-gray-500">{appointment.type}</p>
                      {appointment.notes && (
                        <p className="text-xs text-gray-400 mt-1">{appointment.notes}</p>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(appointment.status)}`}>
                        {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1).replace('-', ' ')}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2 ml-4">
                    <button
                      onClick={() => handleDelete(appointment.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* No Show Appointments List */}
      {!loading && !error && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 bg-red-50">
            <h2 className="text-lg font-semibold text-gray-900">
              No Show Appointments ({noShowAppointments.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-200">
            {noShowAppointments.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <XCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No "No Show" appointments found</p>
              </div>
            ) : (
              noShowAppointments.map((appointment) => (
                <div key={appointment.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 flex-1">
                      <div className="text-center min-w-[100px]">
                        <p className="text-sm font-semibold text-gray-900">
                          {new Date(appointment.date).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </p>
                        <p className="text-sm font-semibold text-gray-900">{appointment.time}</p>
                      </div>
                      
                      <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                        <User className="w-6 h-6 text-gray-600" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className="text-sm font-medium text-gray-900">{appointment.patient}</p>
                          {appointment.patientId && (
                            <span className="text-xs text-gray-500">({appointment.patientId})</span>
                          )}
                          {appointment.isOnline && (
                            <Video className="w-4 h-4 text-blue-600 flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-sm text-gray-500">{appointment.type}</p>
                        {appointment.notes && (
                          <p className="text-xs text-gray-400 mt-1">{appointment.notes}</p>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(appointment.status)}`}>
                          {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1).replace('-', ' ')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => handleDelete(appointment.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Complete Appointment Modal with Medical Record Form */}
      {showCompleteModal && selectedAppointment && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCompleteModal(false);
              setSelectedAppointment(null);
            }
          }}
        >
          <div className="bg-white rounded-lg border border-gray-200 shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-xl font-semibold text-gray-900">Complete Appointment - Medical Record</h2>
              <button
                type="button"
                onClick={() => {
                  setShowCompleteModal(false);
                  setSelectedAppointment(null);
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCompleteSubmit} className="p-6 space-y-6">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800">
                  <strong>Patient:</strong> {selectedAppointment.patient} | 
                  <strong> Type:</strong> {selectedAppointment.type} | 
                  <strong> Date:</strong> {new Date(selectedAppointment.date).toLocaleDateString()} {selectedAppointment.time}
                </p>
              </div>

              {/* Medical History Section */}
              <div className="border-b border-gray-200 pb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Medical History</h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Do you have any medical conditions?
                    </label>
                    <div className="flex items-center space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="has_medical_conditions"
                          value="yes"
                          checked={medicalRecordForm.has_medical_conditions === 'yes'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, has_medical_conditions: e.target.value})}
                          className="mr-2"
                        />
                        <span>Yes</span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="has_medical_conditions"
                          value="no"
                          checked={medicalRecordForm.has_medical_conditions === 'no'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, has_medical_conditions: e.target.value})}
                          className="mr-2"
                        />
                        <span>No</span>
                      </label>
                    </div>
                    {medicalRecordForm.has_medical_conditions === 'yes' && (
                      <input
                        type="text"
                        value={medicalRecordForm.medical_conditions}
                        onChange={(e) => setMedicalRecordForm({...medicalRecordForm, medical_conditions: e.target.value})}
                        className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="If Yes, specify..."
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Do you have any allergies?
                    </label>
                    <div className="flex items-center space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="has_allergies"
                          value="yes"
                          checked={medicalRecordForm.has_allergies === 'yes'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, has_allergies: e.target.value})}
                          className="mr-2"
                        />
                        <span>Yes</span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="has_allergies"
                          value="no"
                          checked={medicalRecordForm.has_allergies === 'no'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, has_allergies: e.target.value})}
                          className="mr-2"
                        />
                        <span>No</span>
                      </label>
                    </div>
                    {medicalRecordForm.has_allergies === 'yes' && (
                      <input
                        type="text"
                        value={medicalRecordForm.allergies}
                        onChange={(e) => setMedicalRecordForm({...medicalRecordForm, allergies: e.target.value})}
                        className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="If Yes, specify..."
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Are you currently taking any medications?
                    </label>
                    <div className="flex items-center space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="taking_medications"
                          value="yes"
                          checked={medicalRecordForm.taking_medications === 'yes'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, taking_medications: e.target.value})}
                          className="mr-2"
                        />
                        <span>Yes</span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="taking_medications"
                          value="no"
                          checked={medicalRecordForm.taking_medications === 'no'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, taking_medications: e.target.value})}
                          className="mr-2"
                        />
                        <span>No</span>
                      </label>
                    </div>
                    {medicalRecordForm.taking_medications === 'yes' && (
                      <input
                        type="text"
                        value={medicalRecordForm.medications}
                        onChange={(e) => setMedicalRecordForm({...medicalRecordForm, medications: e.target.value})}
                        className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="If Yes, list medications..."
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Dental History Section */}
              <div className="border-b border-gray-200 pb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Dental History</h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Reason for Visit
                    </label>
                    <input
                      type="text"
                      value={medicalRecordForm.reason_for_visit}
                      onChange={(e) => setMedicalRecordForm({...medicalRecordForm, reason_for_visit: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="e.g., routine check-up, tooth pain, emergency"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Have you had previous dental treatments?
                    </label>
                    <div className="flex items-center space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="previous_dental_treatments"
                          value="yes"
                          checked={medicalRecordForm.previous_dental_treatments === 'yes'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, previous_dental_treatments: e.target.value})}
                          className="mr-2"
                        />
                        <span>Yes</span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="previous_dental_treatments"
                          value="no"
                          checked={medicalRecordForm.previous_dental_treatments === 'no'}
                          onChange={(e) => setMedicalRecordForm({...medicalRecordForm, previous_dental_treatments: e.target.value})}
                          className="mr-2"
                        />
                        <span>No</span>
                      </label>
                    </div>
                    {medicalRecordForm.previous_dental_treatments === 'yes' && (
                      <input
                        type="text"
                        value={medicalRecordForm.previous_dental_treatments_specify}
                        onChange={(e) => setMedicalRecordForm({...medicalRecordForm, previous_dental_treatments_specify: e.target.value})}
                        className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="If Yes, specify..."
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Do you smoke?
                      </label>
                      <div className="flex items-center space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="smokes"
                            value="yes"
                            checked={medicalRecordForm.smokes === 'yes'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, smokes: e.target.value})}
                            className="mr-2"
                          />
                          <span>Yes</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="smokes"
                            value="no"
                            checked={medicalRecordForm.smokes === 'no'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, smokes: e.target.value})}
                            className="mr-2"
                          />
                          <span>No</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Do you consume alcohol?
                      </label>
                      <div className="flex items-center space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="consumes_alcohol"
                            value="yes"
                            checked={medicalRecordForm.consumes_alcohol === 'yes'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, consumes_alcohol: e.target.value})}
                            className="mr-2"
                          />
                          <span>Yes</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="consumes_alcohol"
                            value="no"
                            checked={medicalRecordForm.consumes_alcohol === 'no'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, consumes_alcohol: e.target.value})}
                            className="mr-2"
                          />
                          <span>No</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Current Visit Information Section */}
              <div className="border-b border-gray-200 pb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Visit Information</h3>
                
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date of Visit <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        name="record_date"
                        value={medicalRecordForm.record_date}
                        onChange={(e) => setMedicalRecordForm({...medicalRecordForm, record_date: e.target.value})}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Dentist Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={medicalRecordForm.dentist_name}
                        onChange={(e) => setMedicalRecordForm({...medicalRecordForm, dentist_name: e.target.value})}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="Dentist name..."
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Clinical Findings
                    </label>
                    <input
                      type="text"
                      value={medicalRecordForm.clinical_findings}
                      onChange={(e) => setMedicalRecordForm({...medicalRecordForm, clinical_findings: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="e.g., no cavities, gum inflammation"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Treatment/Procedure Performed
                    </label>
                    <input
                      type="text"
                      value={medicalRecordForm.treatment_performed}
                      onChange={(e) => setMedicalRecordForm({...medicalRecordForm, treatment_performed: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="e.g., cleaning, filling, extraction"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        X-rays Taken?
                      </label>
                      <div className="flex items-center space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="xrays_taken"
                            value="yes"
                            checked={medicalRecordForm.xrays_taken === 'yes'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, xrays_taken: e.target.value})}
                            className="mr-2"
                          />
                          <span>Yes</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="xrays_taken"
                            value="no"
                            checked={medicalRecordForm.xrays_taken === 'no'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, xrays_taken: e.target.value})}
                            className="mr-2"
                          />
                          <span>No</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Anesthesia Used?
                      </label>
                      <div className="flex items-center space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="anesthesia_used"
                            value="yes"
                            checked={medicalRecordForm.anesthesia_used === 'yes'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, anesthesia_used: e.target.value})}
                            className="mr-2"
                          />
                          <span>Yes</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="anesthesia_used"
                            value="no"
                            checked={medicalRecordForm.anesthesia_used === 'no'}
                            onChange={(e) => setMedicalRecordForm({...medicalRecordForm, anesthesia_used: e.target.value})}
                            className="mr-2"
                          />
                          <span>No</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Tooth Number(s)
                    </label>
                    <input
                      type="text"
                      value={medicalRecordForm.tooth_numbers}
                      onChange={(e) => setMedicalRecordForm({...medicalRecordForm, tooth_numbers: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="e.g., Tooth #36, #45"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowCompleteModal(false);
                    setSelectedAppointment(null);
                  }}
                  className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-lg text-white font-medium transition-colors"
                  style={{ backgroundColor: '#0047ff' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                >
                  Save Record & Complete Appointment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Billing Form Modal */}
      {showBillingForm && selectedAppointment && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowBillingForm(false);
              setSelectedAppointment(null);
              setBillingFormData({
                treatment_procedure: '',
                service_charges: '',
                total_amount_due: '',
                amount_paid: '',
                payment_status: '',
                payment_method: '',
                invoice_number: '',
                receipt_number: '',
                balance_due: ''
              });
              setCreatedMedicalRecordId(null);
            }
          }}
        >
          <div className="bg-white rounded-lg border border-gray-200 shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-xl font-semibold text-gray-900">Billing Information</h2>
              <button
                type="button"
                onClick={() => {
                  setShowBillingForm(false);
                  setSelectedAppointment(null);
                  setBillingFormData({
                    treatment_procedure: '',
                    service_charges: '',
                    total_amount_due: '',
                    amount_paid: '',
                    payment_status: '',
                    payment_method: '',
                    invoice_number: '',
                    receipt_number: '',
                    balance_due: ''
                  });
                  setCreatedMedicalRecordId(null);
                }}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBillingSubmit} className="p-6 space-y-6">
              {/* Treatment/Procedure Performed */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Treatment/Procedure Performed <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="treatment_procedure"
                  value={billingFormData.treatment_procedure}
                  onChange={handleBillingFormChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-gray-50"
                  placeholder="e.g., Dental Cleaning, Filling, Extraction"
                  readOnly
                />
                <p className="text-xs text-gray-500 mt-1">Auto-populated from medical record</p>
              </div>

              {/* Service Charges */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Service Charges
                </label>
                <textarea
                  name="service_charges"
                  value={billingFormData.service_charges}
                  onChange={handleBillingFormChange}
                  rows="2"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="Enter service charges (e.g., Dental Cleaning: ₱500, X-ray: ₱300)"
                />
              </div>

              {/* Total Amount Due */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Total Amount Due <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="total_amount_due"
                  value={billingFormData.total_amount_due}
                  onChange={handleBillingFormChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder="0.00"
                />
              </div>

              {/* Amount Paid */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {billingFormData.payment_plan_enabled ? 'Amount Paid (First Installment - Today)' : 'Amount Paid'}
                  {billingFormData.payment_plan_enabled && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="amount_paid"
                  value={billingFormData.amount_paid}
                  onChange={handleBillingFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  placeholder={billingFormData.payment_plan_enabled ? billingFormData.payment_plan_installment_amount ? `Recommended: ₱${billingFormData.payment_plan_installment_amount}` : '0.00' : '0.00'}
                  required={billingFormData.payment_plan_enabled}
                />
                {billingFormData.payment_plan_enabled && billingFormData.payment_plan_installment_amount && (
                  <p className="text-xs text-gray-500 mt-1">
                    Recommended: ₱{billingFormData.payment_plan_installment_amount} (calculated installment)
                  </p>
                )}
              </div>

              {/* Payment Status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Status
                </label>
                <select
                  name="payment_status"
                  value={billingFormData.payment_status}
                  onChange={handleBillingFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="Unpaid">Unpaid</option>
                  <option value="Paid">Paid</option>
                  <option value="Partial Payment">Partial Payment</option>
                </select>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Method
                </label>
                <select
                  name="payment_method"
                  value={billingFormData.payment_method}
                  onChange={handleBillingFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="">Select payment method</option>
                  <option value="Cash">Cash</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="Debit Card">Debit Card</option>
                  <option value="Insurance">Insurance</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Invoice Number / Receipt Number */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Invoice Number (Optional)
                  </label>
                  <input
                    type="text"
                    name="invoice_number"
                    value={billingFormData.invoice_number}
                    onChange={handleBillingFormChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="e.g., INV-2024-001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Receipt Number (Optional)
                  </label>
                  <input
                    type="text"
                    name="receipt_number"
                    value={billingFormData.receipt_number}
                    onChange={handleBillingFormChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="e.g., RCP-2024-001"
                  />
                </div>
              </div>

              {/* Payment Plan Options */}
              {parseFloat(billingFormData.total_amount_due) > 0 && (
                <div className="border-t border-gray-200 pt-4">
                  {(() => {
                    const totalAmount = parseFloat(billingFormData.total_amount_due) || 0;
                    const amountPaid = parseFloat(billingFormData.amount_paid) || 0;
                    const isPartialPayment = amountPaid > 0 && amountPaid < totalAmount && totalAmount > 0;
                    return (
                      <>
                        <div className="flex items-center mb-4">
                          <input
                            type="checkbox"
                            id="payment_plan_enabled"
                            name="payment_plan_enabled"
                            checked={billingFormData.payment_plan_enabled}
                            onChange={handleBillingFormChange}
                            disabled={isPartialPayment}
                            className={`mr-2 w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 ${isPartialPayment ? 'opacity-50 cursor-not-allowed' : ''}`}
                          />
                          <label htmlFor="payment_plan_enabled" className={`text-sm font-medium ${isPartialPayment ? 'text-gray-900' : 'text-gray-700'}`}>
                            Set up Payment Plan {isPartialPayment && <span className="text-red-500">*</span>}
                          </label>
                        </div>
                        {isPartialPayment && !billingFormData.payment_plan_enabled && (
                          <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <p className="text-sm text-yellow-800">
                              <strong>Payment plan is required for partial payments.</strong> Please set up a payment plan to proceed.
                            </p>
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {billingFormData.payment_plan_enabled && (
                    <div className="ml-6 space-y-4 p-4 bg-gray-50 rounded-lg">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Duration <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="number"
                            min="1"
                            name="payment_plan_duration"
                            value={billingFormData.payment_plan_duration}
                            onChange={handleBillingFormChange}
                            required={billingFormData.payment_plan_enabled}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                            placeholder="Enter number"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Period
                          </label>
                          <select
                            name="payment_plan_period"
                            value={billingFormData.payment_plan_period}
                            onChange={handleBillingFormChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          >
                            <option value="months">Months</option>
                            <option value="years">Years</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Installment Amount
                          </label>
                          <input
                            type="text"
                            value={billingFormData.payment_plan_installment_amount ? `₱${billingFormData.payment_plan_installment_amount}` : ''}
                            readOnly
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-700"
                          />
                        </div>
                      </div>

                      {billingFormData.payment_plan_duration && billingFormData.payment_plan_installment_amount && (
                        <div className="mt-4 p-3 bg-white rounded-lg border border-blue-200">
                          <p className="text-sm font-semibold text-gray-900 mb-2">Payment Plan Summary:</p>
                          <div className="space-y-1 text-xs text-gray-600">
                            <p>• Total Balance: <span className="font-medium">₱{parseFloat(billingFormData.total_amount_due).toFixed(2)}</span></p>
                            <p>• Payment Duration: <span className="font-medium">{billingFormData.payment_plan_duration} {billingFormData.payment_plan_period}</span></p>
                            <p>• Number of Payments: <span className="font-medium">{billingFormData.payment_plan_period === 'years' ? parseInt(billingFormData.payment_plan_duration || 0) * 12 : billingFormData.payment_plan_duration}</span></p>
                            <p>• Installment Amount: <span className="font-medium">₱{billingFormData.payment_plan_installment_amount}</span></p>
                            <p className="text-blue-600 font-medium mt-2">• First Payment (Today): <span>₱{billingFormData.payment_plan_installment_amount}</span></p>
                            <p className="text-gray-500 mt-1">• Remaining payments will be scheduled monthly</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Balance Due */}
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Balance Due
                </label>
                <div className="text-2xl font-bold text-gray-900">
                  ₱{parseFloat(billingFormData.balance_due || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Auto-calculated: Total Amount Due - Amount Paid
                </p>
                {billingFormData.payment_plan_enabled && billingFormData.payment_plan_duration && (
                  <p className="text-xs text-blue-600 mt-2">
                    Payment Plan: {billingFormData.payment_plan_period === 'years' ? parseInt(billingFormData.payment_plan_duration || 0) * 12 - 1 : parseInt(billingFormData.payment_plan_duration || 0) - 1} remaining monthly installments
                  </p>
                )}
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowBillingForm(false);
                    setSelectedAppointment(null);
                    setBillingFormData({
                      treatment_procedure: '',
                      service_charges: '',
                      total_amount_due: '',
                      amount_paid: '',
                      payment_status: '',
                      payment_method: '',
                      invoice_number: '',
                      receipt_number: '',
                      balance_due: '',
                      payment_plan_enabled: false,
                      payment_plan_duration: '',
                      payment_plan_period: 'months',
                      payment_plan_installment_amount: ''
                    });
                    setCreatedMedicalRecordId(null);
                  }}
                  className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                >
                  Skip Billing
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
                  style={{ backgroundColor: '#0047ff' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                >
                  <Save className="w-5 h-5" />
                  <span>Save Billing Record</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Appointments;
