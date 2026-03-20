import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  FileText, 
  Search, 
  User,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Heart,
  Pill,
  X,
  ChevronDown,
  ChevronUp,
  Plus,
  Edit,
  Trash2,
  Save,
  Stethoscope
} from 'lucide-react';

const Records = () => {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [expandedSections, setExpandedSections] = useState({});
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [allMedicalRecords, setAllMedicalRecords] = useState([]); // All records for table
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [showPatientDetailsModal, setShowPatientDetailsModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [recordFormData, setRecordFormData] = useState({
    patient_id: '',
    record_date: '',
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

  // Fetch patients, appointments, and all medical records
  useEffect(() => {
    if (token) {
      fetchPatients();
      fetchAppointments();
      fetchAllMedicalRecords();
    }
  }, [token]);

  // Fetch all medical records for table display
  const fetchAllMedicalRecords = async () => {
    if (!token) return;
    
    try {
      const response = await fetch('http://localhost:5001/api/medical-records', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setAllMedicalRecords(data.records || []);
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
      console.error('Fetch all medical records error:', err);
    }
  };

  // Debounce search
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => {
      fetchPatients();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchPatients = async () => {
    if (!token) return;
    
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchTerm) {
        params.append('search', searchTerm);
      }
      
      const response = await fetch(`http://localhost:5001/api/patients?${params.toString()}`, {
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
        setError(data.message || 'Failed to fetch patients');
      }
    } catch (err) {
      console.error('Fetch patients error:', err);
      setError('Unable to connect to server');
    } finally {
      setLoading(false);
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

  const fetchPatientDetails = async (patientId) => {
    if (!token) return;
    
    try {
      const response = await fetch(`http://localhost:5001/api/patients/${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setSelectedPatient(data.patient);
        // Fetch medical records for this patient
        fetchMedicalRecords(data.patient.patient_id);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to fetch patient details');
      }
    } catch (err) {
      console.error('Fetch patient details error:', err);
      alert('Unable to connect to server');
    }
  };

  const fetchMedicalRecords = async (patientId) => {
    if (!token || !patientId) return;
    
    try {
      const response = await fetch(`http://localhost:5001/api/medical-records?patient_id=${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setMedicalRecords(data.records || []);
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
      console.error('Fetch medical records error:', err);
    }
  };

  const handlePatientSelect = async (patient) => {
    // Fetch patient details and medical records
    await fetchPatientDetails(patient.id);
    // Fetch medical records for this patient
    await fetchMedicalRecords(patient.patient_id);
    // Show modal
    setShowPatientDetailsModal(true);
  };

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const getPatientAppointments = (patientId) => {
    if (!selectedPatient) return [];
    return appointments.filter(apt => 
      apt.patientId === selectedPatient.patient_id || 
      apt.patient?.toLowerCase().includes(selectedPatient.first_name.toLowerCase()) ||
      apt.patient?.toLowerCase().includes(selectedPatient.last_name.toLowerCase())
    );
  };

  // Filter patients based on search term
  const filteredPatients = patients.filter(patient => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      patient.full_name?.toLowerCase().includes(searchLower) ||
      patient.patient_id?.toLowerCase().includes(searchLower) ||
      patient.email?.toLowerCase().includes(searchLower) ||
      patient.phone?.toLowerCase().includes(searchLower)
    );
  });

  const handleRecordInputChange = (e) => {
    const { name, value } = e.target;
    setRecordFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRecordSubmit = async (e) => {
    e.preventDefault();
    
    if (!token) {
      alert('Please login to manage medical records');
      return;
    }

    // Validate required fields
    if (!recordFormData.record_date || !recordFormData.dentist_name) {
      alert('Please fill in all required fields (Date of Visit, Dentist Name)');
      return;
    }

    try {
      // Compile comprehensive form data into backend format (simplified structure)
      const comprehensiveData = {
        // Medical History
        medical_history: {
          has_medical_conditions: recordFormData.has_medical_conditions,
          medical_conditions: recordFormData.medical_conditions,
          has_allergies: recordFormData.has_allergies,
          allergies: recordFormData.allergies,
          taking_medications: recordFormData.taking_medications,
          medications: recordFormData.medications
        },
        // Dental History
        dental_history: {
          reason_for_visit: recordFormData.reason_for_visit,
          previous_dental_treatments: recordFormData.previous_dental_treatments,
          previous_dental_treatments_specify: recordFormData.previous_dental_treatments_specify,
          smokes: recordFormData.smokes,
          consumes_alcohol: recordFormData.consumes_alcohol
        },
        // Current Visit
        current_visit: {
          date_of_visit: recordFormData.record_date,
          dentist_name: recordFormData.dentist_name,
          clinical_findings: recordFormData.clinical_findings,
          treatment_performed: recordFormData.treatment_performed,
          xrays_taken: recordFormData.xrays_taken,
          tooth_numbers: recordFormData.tooth_numbers,
          anesthesia_used: recordFormData.anesthesia_used
        }
      };

      // Prepare data for backend (using existing fields)
      const recordPayload = {
        patient_id: recordFormData.patient_id,
        record_date: recordFormData.record_date,
        treatment_type: recordFormData.treatment_performed || recordFormData.reason_for_visit || '',
        diagnosis: '',
        treatment_details: JSON.stringify({
          clinical_findings: recordFormData.clinical_findings,
          treatment_performed: recordFormData.treatment_performed,
          tooth_numbers: recordFormData.tooth_numbers,
          anesthesia_used: recordFormData.anesthesia_used,
          xrays_taken: recordFormData.xrays_taken
        }),
        prescriptions: '',
        procedures: recordFormData.treatment_performed || '',
        notes: JSON.stringify(comprehensiveData) // Store all comprehensive data in notes as JSON
      };

      const url = editingRecord 
        ? `http://localhost:5001/api/medical-records/${editingRecord.id}`
        : 'http://localhost:5001/api/medical-records';
      
      const method = editingRecord ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(recordPayload),
      });

      const data = await response.json();

      if (response.ok) {
        resetRecordForm();
        if (selectedPatient) {
          fetchMedicalRecords(selectedPatient.patient_id);
        }
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to save medical record');
      }
    } catch (err) {
      console.error('Save medical record error:', err);
      alert('Unable to connect to server');
    }
  };

  const handleEditRecord = (record) => {
    setEditingRecord(record);
    
    // Parse comprehensive data from notes JSON if it exists
    let comprehensiveData = {};
    try {
      if (record.notes) {
        comprehensiveData = JSON.parse(record.notes);
      }
    } catch (e) {
      // If notes is not JSON, treat it as plain text
      comprehensiveData = {};
    }
    
    // Parse treatment_details JSON if it exists
    let treatmentDetailsData = {};
    try {
      if (record.treatment_details) {
        treatmentDetailsData = JSON.parse(record.treatment_details);
      }
    } catch (e) {
      // If treatment_details is not JSON, treat it as plain text
      treatmentDetailsData = {};
    }
    
    setRecordFormData({
      patient_id: record.patient_id,
      record_date: record.record_date,
      // Medical History
      has_medical_conditions: comprehensiveData?.medical_history?.has_medical_conditions || '',
      medical_conditions: comprehensiveData?.medical_history?.medical_conditions || '',
      has_allergies: comprehensiveData?.medical_history?.has_allergies || '',
      allergies: comprehensiveData?.medical_history?.allergies || '',
      taking_medications: comprehensiveData?.medical_history?.taking_medications || '',
      medications: comprehensiveData?.medical_history?.medications || '',
      // Dental History
      reason_for_visit: comprehensiveData?.dental_history?.reason_for_visit || '',
      previous_dental_treatments: comprehensiveData?.dental_history?.previous_dental_treatments || '',
      previous_dental_treatments_specify: comprehensiveData?.dental_history?.previous_dental_treatments_specify || '',
      smokes: comprehensiveData?.dental_history?.smokes || '',
      consumes_alcohol: comprehensiveData?.dental_history?.consumes_alcohol || '',
      // Current Visit
      dentist_name: comprehensiveData?.current_visit?.dentist_name || record.dentist_name || record.doctor_name || '',
      clinical_findings: comprehensiveData?.current_visit?.clinical_findings || treatmentDetailsData?.clinical_findings || '',
      xrays_taken: comprehensiveData?.current_visit?.xrays_taken || treatmentDetailsData?.xrays_taken || '',
      treatment_performed: comprehensiveData?.current_visit?.treatment_performed || treatmentDetailsData?.treatment_performed || record.procedures || '',
      tooth_numbers: comprehensiveData?.current_visit?.tooth_numbers || treatmentDetailsData?.tooth_numbers || '',
      anesthesia_used: comprehensiveData?.current_visit?.anesthesia_used || treatmentDetailsData?.anesthesia_used || ''
    });
    setShowRecordForm(true);
  };

  const handleDeleteRecord = async (recordId) => {
    if (!token) {
      alert('Please login to delete medical records');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this medical record? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/medical-records/${recordId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        if (selectedPatient) {
          fetchMedicalRecords(selectedPatient.patient_id);
        }
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to delete medical record');
      }
    } catch (err) {
      console.error('Delete medical record error:', err);
      alert('Unable to connect to server');
    }
  };

  const resetRecordForm = () => {
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const dentistName = currentUser.first_name && currentUser.last_name 
      ? `${currentUser.first_name} ${currentUser.last_name}` 
      : '';
    
    setRecordFormData({
      patient_id: '',
      record_date: new Date().toISOString().split('T')[0],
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
      dentist_name: dentistName,
      clinical_findings: '',
      treatment_performed: '',
      xrays_taken: '',
      tooth_numbers: '',
      anesthesia_used: ''
    });
    setEditingRecord(null);
    setShowRecordForm(false);
  };

  const treatmentTypes = [
    'Routine Checkup',
    'Teeth Cleaning',
    'Root Canal',
    'Filling',
    'Extraction',
    'Crown Placement',
    'Bridge',
    'Dentures',
    'Orthodontic Treatment',
    'Gum Treatment',
    'Oral Surgery',
    'Emergency Treatment',
    'Consultation',
    'Follow-up',
    'Other'
  ];

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Medical Records</h1>
          <p className="text-gray-500 mt-1">Access patient medical histories</p>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="p-4 border-b border-gray-200">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search patients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Birth</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center">
                    <p className="text-gray-500">Loading patients...</p>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center">
                    <p className="text-red-500 text-sm">{error}</p>
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center">
                    <User className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-500 text-sm">No patients found</p>
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => (
                  <tr 
                    key={patient.id} 
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => handlePatientSelect(patient)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 mr-3">
                          <User className="w-5 h-5 text-gray-600" />
                        </div>
                        <div className="text-sm font-medium text-gray-900">
                          {patient.full_name}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {patient.patient_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {patient.phone || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {patient.email || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {patient.date_of_birth 
                        ? new Date(patient.date_of_birth).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })
                        : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePatientSelect(patient);
                        }}
                        className="text-blue-600 hover:text-blue-800 font-medium"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patient Details Modal */}
      {showPatientDetailsModal && selectedPatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowPatientDetailsModal(false);
            }
          }}
        >
          <div className="bg-white rounded-lg border border-gray-200 shadow-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-xl font-semibold text-gray-900">Patient Details</h2>
              <button
                onClick={() => setShowPatientDetailsModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Patient Header */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center">
                      <User className="w-8 h-8 text-gray-600" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-gray-900">
                        {selectedPatient.first_name} {selectedPatient.last_name}
                      </h2>
                      <p className="text-sm text-gray-500">Patient ID: {selectedPatient.patient_id}</p>
                      {selectedPatient.date_of_birth && (
                        <p className="text-sm text-gray-500">
                          Age: {calculateAge(selectedPatient.date_of_birth)} years
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Contact Information */}
                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-200">
                  {selectedPatient.email && (
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Mail className="w-4 h-4" />
                      <span>{selectedPatient.email}</span>
                    </div>
                  )}
                  {selectedPatient.phone && (
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Phone className="w-4 h-4" />
                      <span>{selectedPatient.phone}</span>
                    </div>
                  )}
                  {selectedPatient.address && (
                    <div className="flex items-start space-x-2 text-sm text-gray-600 col-span-2">
                      <MapPin className="w-4 h-4 mt-0.5" />
                      <span>{selectedPatient.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Insurance Information */}
              {(selectedPatient.insurance_provider || selectedPatient.insurance_number) && (
                <div className="bg-white rounded-lg border border-gray-200">
                  <button
                    onClick={() => toggleSection('insurance')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <Heart className="w-5 h-5 text-gray-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Insurance Information</h3>
                    </div>
                    {expandedSections.insurance ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {expandedSections.insurance && (
                    <div className="px-6 py-4 border-t border-gray-200 space-y-2">
                      {selectedPatient.insurance_provider && (
                        <div>
                          <p className="text-xs text-gray-500">Provider</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.insurance_provider}
                          </p>
                        </div>
                      )}
                      {selectedPatient.insurance_number && (
                        <div>
                          <p className="text-xs text-gray-500">Policy Number</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.insurance_number}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Emergency Contact */}
              {(selectedPatient.emergency_contact_name || selectedPatient.emergency_contact_phone) && (
                <div className="bg-white rounded-lg border border-gray-200">
                  <button
                    onClick={() => toggleSection('emergency')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <Phone className="w-5 h-5 text-gray-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Emergency Contact</h3>
                    </div>
                    {expandedSections.emergency ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {expandedSections.emergency && (
                    <div className="px-6 py-4 border-t border-gray-200 space-y-2">
                      {selectedPatient.emergency_contact_name && (
                        <div>
                          <p className="text-xs text-gray-500">Contact Name</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.emergency_contact_name}
                          </p>
                        </div>
                      )}
                      {selectedPatient.emergency_contact_phone && (
                        <div>
                          <p className="text-xs text-gray-500">Contact Phone</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.emergency_contact_phone}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Medical Records Section */}
              <div className="bg-white rounded-lg border border-gray-200">
                <div className="px-6 py-4 flex items-center justify-between border-b border-gray-200">
                  <button
                    onClick={() => toggleSection('medical_records')}
                    className="flex items-center space-x-3 flex-1 text-left hover:bg-gray-50 -mx-6 -my-4 px-6 py-4"
                  >
                    <FileText className="w-5 h-5 text-gray-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Medical Records</h3>
                    {medicalRecords.length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                        {medicalRecords.length}
                      </span>
                    )}
                    {expandedSections.medical_records ? (
                      <ChevronUp className="w-5 h-5 text-gray-400 ml-auto" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400 ml-auto" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
                      const dentistName = currentUser.first_name && currentUser.last_name 
                        ? `${currentUser.first_name} ${currentUser.last_name}` 
                        : '';
                      setRecordFormData(prev => ({ 
                        ...prev, 
                        patient_id: selectedPatient.patient_id, 
                        record_date: new Date().toISOString().split('T')[0],
                        dentist_name: dentistName,
                        has_medical_conditions: '',
                        medical_conditions: '',
                        has_allergies: '',
                        allergies: '',
                        taking_medications: '',
                        medications: '',
                        reason_for_visit: '',
                        smokes: '',
                        consumes_alcohol: '',
                        dental_issues: [],
                        clinical_findings: '',
                        xrays_taken: '',
                        treatment_performed: '',
                        tooth_numbers: '',
                        anesthesia_used: '',
                        treatment_outcome: '',
                        recommended_treatment_plan: '',
                        follow_up_appointment: '',
                        follow_up_date: '',
                        service_charges: '',
                        total_amount_due: '',
                        payment_status: '',
                        payment_method: ''
                      }));
                      setShowRecordForm(true);
                    }}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Add Medical Record"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                {expandedSections.medical_records && (
                  <div className="px-6 py-4 border-t border-gray-200">
                    {medicalRecords.length === 0 ? (
                      <p className="text-sm text-gray-500 italic">No medical records found</p>
                    ) : (
                      <div className="space-y-4">
                        {medicalRecords.map((record) => (
                          <div key={record.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <div className="flex items-center space-x-2 mb-1">
                                  <p className="text-sm font-semibold text-gray-900">
                                    {new Date(record.record_date).toLocaleDateString('en-US', {
                                      month: 'long',
                                      day: 'numeric',
                                      year: 'numeric'
                                    })}
                                  </p>
                                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                    {record.treatment_type}
                                  </span>
                                </div>
                                {(record.dentist_name || record.doctor_name) && (
                                  <p className="text-xs text-blue-600 font-medium flex items-center space-x-1">
                                    <Stethoscope className="w-3 h-3" />
                                    <span>{record.dentist_name || `Dr. ${record.doctor_name}`}</span>
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                <button
                                  onClick={() => handleEditRecord(record)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                  title="Edit record"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteRecord(record.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Delete record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            {(() => {
                              // Parse comprehensive data from notes
                              let comprehensiveData = {};
                              let treatmentDetailsData = {};
                              try {
                                if (record.notes) {
                                  comprehensiveData = JSON.parse(record.notes);
                                }
                                if (record.treatment_details) {
                                  treatmentDetailsData = JSON.parse(record.treatment_details);
                                }
                              } catch (e) {
                                // Not JSON, use as is
                              }
                              
                              const medicalHistory = comprehensiveData?.medical_history || {};
                              const dentalHistory = comprehensiveData?.dental_history || {};
                              const currentVisit = comprehensiveData?.current_visit || treatmentDetailsData || {};
                              const treatmentPlan = comprehensiveData?.treatment_plan || {};
                              const payment = comprehensiveData?.payment || {};
                              
                              return (
                                <div className="space-y-3">
                                  {/* Dental History */}
                                  {(dentalHistory.reason_for_visit || dentalHistory.smokes || dentalHistory.consumes_alcohol || (dentalHistory.dental_issues && dentalHistory.dental_issues.length > 0)) && (
                                    <div className="border-b border-gray-200 pb-3">
                                      <p className="text-xs font-semibold text-gray-700 uppercase mb-2">Dental History</p>
                                      {dentalHistory.reason_for_visit && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Reason for Visit:</p>
                                          <p className="text-sm text-gray-700 font-medium">{dentalHistory.reason_for_visit}</p>
                                        </div>
                                      )}
                                      <div className="grid grid-cols-2 gap-2 text-xs mb-1">
                                        <div>
                                          <span className="text-gray-500">Smokes:</span> <span className="text-gray-700">{dentalHistory.smokes || 'N/A'}</span>
                                        </div>
                                        <div>
                                          <span className="text-gray-500">Alcohol:</span> <span className="text-gray-700">{dentalHistory.consumes_alcohol || 'N/A'}</span>
                                        </div>
                                      </div>
                                      {dentalHistory.dental_issues && dentalHistory.dental_issues.length > 0 && (
                                        <div>
                                          <p className="text-xs text-gray-500 mb-1">Dental Issues:</p>
                                          <div className="flex flex-wrap gap-1">
                                            {dentalHistory.dental_issues.map((issue, idx) => (
                                              <span key={idx} className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded">
                                                {issue}
                                              </span>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  
                                  {/* Current Visit */}
                                  {(currentVisit.clinical_findings || currentVisit.treatment_performed || currentVisit.tooth_numbers || currentVisit.treatment_outcome) && (
                                    <div className="border-b border-gray-200 pb-3">
                                      <p className="text-xs font-semibold text-gray-700 uppercase mb-2">Current Visit</p>
                                      {currentVisit.clinical_findings && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Clinical Findings:</p>
                                          <p className="text-sm text-gray-700">{currentVisit.clinical_findings}</p>
                                        </div>
                                      )}
                                      {currentVisit.treatment_performed && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Treatment Performed:</p>
                                          <p className="text-sm text-gray-700">{currentVisit.treatment_performed}</p>
                                        </div>
                                      )}
                                      {currentVisit.tooth_numbers && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Tooth Number(s):</p>
                                          <p className="text-sm text-gray-700 font-medium">{currentVisit.tooth_numbers}</p>
                                        </div>
                                      )}
                                      <div className="grid grid-cols-2 gap-2 text-xs mb-1">
                                        {currentVisit.xrays_taken && (
                                          <div>
                                            <span className="text-gray-500">X-rays Taken:</span> <span className="text-gray-700">{currentVisit.xrays_taken}</span>
                                          </div>
                                        )}
                                        {currentVisit.anesthesia_used && (
                                          <div>
                                            <span className="text-gray-500">Anesthesia Used:</span> <span className="text-gray-700">{currentVisit.anesthesia_used}</span>
                                          </div>
                                        )}
                                      </div>
                                      {currentVisit.treatment_outcome && (
                                        <div>
                                          <p className="text-xs text-gray-500">Treatment Outcome:</p>
                                          <p className="text-sm text-gray-700">{currentVisit.treatment_outcome}</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  
                                  {/* Diagnosis */}
                                  {/* Treatment Plan */}
                                  {(treatmentPlan.recommended_treatment_plan || record.prescriptions || treatmentPlan.follow_up_appointment) && (
                                    <div className="border-b border-gray-200 pb-3">
                                      <p className="text-xs font-semibold text-gray-700 uppercase mb-2">Treatment Plan</p>
                                      {treatmentPlan.recommended_treatment_plan && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Recommended Treatment Plan:</p>
                                          <p className="text-sm text-gray-700">{treatmentPlan.recommended_treatment_plan}</p>
                                        </div>
                                      )}
                                      {record.prescriptions && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Prescriptions:</p>
                                          <p className="text-sm text-gray-700">{record.prescriptions}</p>
                                        </div>
                                      )}
                                      {treatmentPlan.follow_up_appointment === 'yes' && treatmentPlan.follow_up_date && (
                                        <div>
                                          <p className="text-xs text-gray-500">Follow-up Appointment:</p>
                                          <p className="text-sm text-gray-700 font-medium">
                                            {new Date(treatmentPlan.follow_up_date).toLocaleDateString('en-US', {
                                              month: 'long',
                                              day: 'numeric',
                                              year: 'numeric'
                                            })}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  
                                  {/* Payment (if exists) */}
                                  {(payment.service_charges || payment.total_amount_due || payment.payment_status) && (
                                    <div>
                                      <p className="text-xs font-semibold text-gray-700 uppercase mb-2">Payment & Billing</p>
                                      {payment.service_charges && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Service Charges:</p>
                                          <p className="text-sm text-gray-700">{payment.service_charges}</p>
                                        </div>
                                      )}
                                      {payment.total_amount_due && (
                                        <div className="mb-1">
                                          <p className="text-xs text-gray-500">Total Amount Due:</p>
                                          <p className="text-sm font-semibold text-gray-900">₱{parseFloat(payment.total_amount_due).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                                        </div>
                                      )}
                                      <div className="grid grid-cols-2 gap-2 text-xs">
                                        {payment.payment_status && (
                                          <div>
                                            <span className="text-gray-500">Status:</span> <span className={`font-medium ${payment.payment_status === 'Paid' ? 'text-green-600' : 'text-red-600'}`}>{payment.payment_status}</span>
                                          </div>
                                        )}
                                        {payment.payment_method && (
                                          <div>
                                            <span className="text-gray-500">Method:</span> <span className="text-gray-700">{payment.payment_method}</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* Legacy fields (fallback for old records) */}
                                  {!comprehensiveData.medical_history && !comprehensiveData.dental_history && !comprehensiveData.current_visit && (
                                    <>
                                      {record.treatment_details && (
                                        <div className="mb-2">
                                          <p className="text-xs font-medium text-gray-500 mb-1">Treatment Details:</p>
                                          <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.treatment_details}</p>
                                        </div>
                                      )}
                                      {record.procedures && (
                                        <div className="mb-2">
                                          <p className="text-xs font-medium text-gray-500 mb-1">Procedures:</p>
                                          <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.procedures}</p>
                                        </div>
                                      )}
                                      {record.prescriptions && (
                                        <div className="mb-2">
                                          <p className="text-xs font-medium text-gray-500 mb-1">Prescriptions:</p>
                                          <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.prescriptions}</p>
                                        </div>
                                      )}
                                      {record.notes && typeof record.notes === 'string' && !record.notes.startsWith('{') && (
                                        <div>
                                          <p className="text-xs font-medium text-gray-500 mb-1">Notes:</p>
                                          <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.notes}</p>
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Appointment History */}
              <div className="bg-white rounded-lg border border-gray-200">
                <button
                  onClick={() => toggleSection('appointments')}
                  className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <Calendar className="w-5 h-5 text-gray-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Appointment History</h3>
                    {getPatientAppointments(selectedPatient.id).length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                        {getPatientAppointments(selectedPatient.id).length}
                      </span>
                    )}
                  </div>
                  {expandedSections.appointments ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>
                {expandedSections.appointments && (
                  <div className="px-6 py-4 border-t border-gray-200">
                    {getPatientAppointments(selectedPatient.id).length > 0 ? (
                      <div className="space-y-3">
                        {getPatientAppointments(selectedPatient.id).map((apt) => (
                          <div key={apt.id} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                            <div className="flex items-center justify-between mb-2">
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {new Date(apt.date).toLocaleDateString('en-US', {
                                    month: 'long',
                                    day: 'numeric',
                                    year: 'numeric'
                                  })}
                                </p>
                                <p className="text-xs text-gray-500">{apt.time}</p>
                              </div>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                apt.status === 'completed' ? 'bg-green-100 text-green-700' :
                                apt.status === 'confirmed' ? 'bg-blue-100 text-blue-700' :
                                apt.status === 'pending' ? 'bg-orange-100 text-orange-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {apt.status}
                              </span>
                            </div>
                            <p className="text-sm text-gray-700">{apt.type}</p>
                            {apt.notes && (
                              <p className="text-xs text-gray-500 mt-1">{apt.notes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 italic">No appointment history</p>
                    )}
                  </div>
                )}
              </div>

              {/* Notes */}
              {selectedPatient.notes && (
                <div className="bg-white rounded-lg border border-gray-200">
                  <button
                    onClick={() => toggleSection('notes')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <FileText className="w-5 h-5 text-gray-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Additional Notes</h3>
                    </div>
                    {expandedSections.notes ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {expandedSections.notes && (
                    <div className="px-6 py-4 border-t border-gray-200">
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">
                        {selectedPatient.notes}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Medical Record Form */}
      {showRecordForm && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              resetRecordForm();
            }
          }}
        >
          <div className="bg-white rounded-lg border border-gray-200 shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
              <h3 className="text-xl font-semibold text-gray-900 flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>{editingRecord ? 'Edit Medical Record' : 'Add Medical Record'}</span>
              </h3>
              <button
                onClick={resetRecordForm}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRecordSubmit} className="p-6 space-y-6">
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
                                checked={recordFormData.has_medical_conditions === 'yes'}
                                onChange={(e) => setRecordFormData({...recordFormData, has_medical_conditions: e.target.value})}
                                className="mr-2"
                              />
                              <span>Yes</span>
                            </label>
                            <label className="flex items-center">
                              <input
                                type="radio"
                                name="has_medical_conditions"
                                value="no"
                                checked={recordFormData.has_medical_conditions === 'no'}
                                onChange={(e) => setRecordFormData({...recordFormData, has_medical_conditions: e.target.value})}
                                className="mr-2"
                              />
                              <span>No</span>
                            </label>
                          </div>
                          {recordFormData.has_medical_conditions === 'yes' && (
                            <input
                              type="text"
                              value={recordFormData.medical_conditions}
                              onChange={(e) => setRecordFormData({...recordFormData, medical_conditions: e.target.value})}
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
                                checked={recordFormData.has_allergies === 'yes'}
                                onChange={(e) => setRecordFormData({...recordFormData, has_allergies: e.target.value})}
                                className="mr-2"
                              />
                              <span>Yes</span>
                            </label>
                            <label className="flex items-center">
                              <input
                                type="radio"
                                name="has_allergies"
                                value="no"
                                checked={recordFormData.has_allergies === 'no'}
                                onChange={(e) => setRecordFormData({...recordFormData, has_allergies: e.target.value})}
                                className="mr-2"
                              />
                              <span>No</span>
                            </label>
                          </div>
                          {recordFormData.has_allergies === 'yes' && (
                            <input
                              type="text"
                              value={recordFormData.allergies}
                              onChange={(e) => setRecordFormData({...recordFormData, allergies: e.target.value})}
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
                                checked={recordFormData.taking_medications === 'yes'}
                                onChange={(e) => setRecordFormData({...recordFormData, taking_medications: e.target.value})}
                                className="mr-2"
                              />
                              <span>Yes</span>
                            </label>
                            <label className="flex items-center">
                              <input
                                type="radio"
                                name="taking_medications"
                                value="no"
                                checked={recordFormData.taking_medications === 'no'}
                                onChange={(e) => setRecordFormData({...recordFormData, taking_medications: e.target.value})}
                                className="mr-2"
                              />
                              <span>No</span>
                            </label>
                          </div>
                          {recordFormData.taking_medications === 'yes' && (
                            <input
                              type="text"
                              value={recordFormData.medications}
                              onChange={(e) => setRecordFormData({...recordFormData, medications: e.target.value})}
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
                            value={recordFormData.reason_for_visit}
                            onChange={(e) => setRecordFormData({...recordFormData, reason_for_visit: e.target.value})}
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
                                checked={recordFormData.previous_dental_treatments === 'yes'}
                                onChange={(e) => setRecordFormData({...recordFormData, previous_dental_treatments: e.target.value})}
                                className="mr-2"
                              />
                              <span>Yes</span>
                            </label>
                            <label className="flex items-center">
                              <input
                                type="radio"
                                name="previous_dental_treatments"
                                value="no"
                                checked={recordFormData.previous_dental_treatments === 'no'}
                                onChange={(e) => setRecordFormData({...recordFormData, previous_dental_treatments: e.target.value})}
                                className="mr-2"
                              />
                              <span>No</span>
                            </label>
                          </div>
                          {recordFormData.previous_dental_treatments === 'yes' && (
                            <input
                              type="text"
                              value={recordFormData.previous_dental_treatments_specify}
                              onChange={(e) => setRecordFormData({...recordFormData, previous_dental_treatments_specify: e.target.value})}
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
                                  checked={recordFormData.smokes === 'yes'}
                                  onChange={(e) => setRecordFormData({...recordFormData, smokes: e.target.value})}
                                  className="mr-2"
                                />
                                <span>Yes</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="radio"
                                  name="smokes"
                                  value="no"
                                  checked={recordFormData.smokes === 'no'}
                                  onChange={(e) => setRecordFormData({...recordFormData, smokes: e.target.value})}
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
                                  checked={recordFormData.consumes_alcohol === 'yes'}
                                  onChange={(e) => setRecordFormData({...recordFormData, consumes_alcohol: e.target.value})}
                                  className="mr-2"
                                />
                                <span>Yes</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="radio"
                                  name="consumes_alcohol"
                                  value="no"
                                  checked={recordFormData.consumes_alcohol === 'no'}
                                  onChange={(e) => setRecordFormData({...recordFormData, consumes_alcohol: e.target.value})}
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
                              value={recordFormData.record_date}
                              onChange={handleRecordInputChange}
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
                              value={recordFormData.dentist_name}
                              onChange={(e) => setRecordFormData({...recordFormData, dentist_name: e.target.value})}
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
                            value={recordFormData.clinical_findings}
                            onChange={(e) => setRecordFormData({...recordFormData, clinical_findings: e.target.value})}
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
                            value={recordFormData.treatment_performed}
                            onChange={(e) => setRecordFormData({...recordFormData, treatment_performed: e.target.value})}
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
                                  checked={recordFormData.xrays_taken === 'yes'}
                                  onChange={(e) => setRecordFormData({...recordFormData, xrays_taken: e.target.value})}
                                  className="mr-2"
                                />
                                <span>Yes</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="radio"
                                  name="xrays_taken"
                                  value="no"
                                  checked={recordFormData.xrays_taken === 'no'}
                                  onChange={(e) => setRecordFormData({...recordFormData, xrays_taken: e.target.value})}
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
                                  checked={recordFormData.anesthesia_used === 'yes'}
                                  onChange={(e) => setRecordFormData({...recordFormData, anesthesia_used: e.target.value})}
                                  className="mr-2"
                                />
                                <span>Yes</span>
                              </label>
                              <label className="flex items-center">
                                <input
                                  type="radio"
                                  name="anesthesia_used"
                                  value="no"
                                  checked={recordFormData.anesthesia_used === 'no'}
                                  onChange={(e) => setRecordFormData({...recordFormData, anesthesia_used: e.target.value})}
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
                            value={recordFormData.tooth_numbers}
                            onChange={(e) => setRecordFormData({...recordFormData, tooth_numbers: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                            placeholder="e.g., Tooth #36, #45"
                          />
                        </div>

                      </div>
                    </div>

                    <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                      <button
                        type="button"
                        onClick={resetRecordForm}
                        className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
                        style={{ backgroundColor: '#0047ff' }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                        onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                      >
                        <Save className="w-5 h-5" />
                        <span>{editingRecord ? 'Update Record' : 'Save Record'}</span>
                      </button>
                    </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Records;
